// Obsidian Prism — Ch23 Prompt Notes Store (0 deps, atomic 0o600 write, symlink guard & corrupt recovery)
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertNoSymlink } from '../../src/security/net-guard.mjs';

export const MAX_NOTES = 100;
export const MAX_NOTE_TITLE_CHARS = 48;
export const MAX_NOTE_CONTENT_CHARS = 4000;
const NOTES_FILENAME = 'obsidian-prism-prompt-notes.json';

function cleanIdToken(raw) {
  const s = String(raw ?? '').trim().replace(/[\r\n\u0000-\u001f\u007f]/g, '').slice(0, 80);
  return s === '__proto__' || s === 'constructor' || s === 'prototype' ? '' : s;
}

function normalizeNoteRecord(raw, fallbackTime = Date.now()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const content = String(raw.content ?? '').trim().slice(0, MAX_NOTE_CONTENT_CHARS);
  if (!content) return null;
  const rawTitle = String(raw.title ?? '').trim();
  const title = (rawTitle || content.split(/\r?\n/)[0].trim()).slice(0, MAX_NOTE_TITLE_CHARS);
  const createdAt = Number.isFinite(Number(raw.createdAt)) && Number(raw.createdAt) > 0 ? Number(raw.createdAt) : fallbackTime;
  const updatedAt = Number.isFinite(Number(raw.updatedAt)) && Number(raw.updatedAt) > 0 ? Number(raw.updatedAt) : createdAt;
  const id = cleanIdToken(raw.id) || `note-${createdAt}-${crypto.randomBytes(2).toString('hex')}`;
  const note = { id, title, content, pinned: Boolean(raw.pinned), createdAt, updatedAt };
  if (typeof raw.tag === 'string' && raw.tag.trim()) note.tag = raw.tag.trim().slice(0, 32);
  return note;
}

const cloneNotes = (notes) => notes.map((n) => ({ ...n }));

function sortAndTrimNotes(notes) {
  const sorted = [...notes].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
    if (b.createdAt !== a.createdAt) return b.createdAt - a.createdAt;
    return String(a.id).localeCompare(String(b.id));
  });
  while (sorted.length > MAX_NOTES) {
    let dropIdx = -1;
    for (let i = sorted.length - 1; i >= 0; i--) {
      if (!sorted[i].pinned) { dropIdx = i; break; }
    }
    if (dropIdx >= 0) sorted.splice(dropIdx, 1);
    else sorted.pop();
  }
  return sorted;
}

export class PromptNotesStore {
  constructor(options = {}) {
    const opts = options && typeof options === 'object' ? options : {};
    const defaultDir = path.join(os.homedir(), '.gemini', 'config', 'plugins', 'obsidian-prism');
    if (opts.filePath) {
      this.filePath = path.resolve(String(opts.filePath));
      this.configDir = opts.configDir ? path.resolve(String(opts.configDir)) : path.dirname(this.filePath);
    } else {
      this.configDir = opts.configDir ? path.resolve(String(opts.configDir)) : defaultDir;
      this.filePath = path.join(this.configDir, NOTES_FILENAME);
    }
    this._fs = opts.fsImpl || fs;
    this._notesVersion = 0;
  }

  _assertPathsSafe() {
    assertNoSymlink(path.dirname(this.filePath), { expectDir: true, fsOps: this._fs });
    assertNoSymlink(this.filePath, { fsOps: this._fs });
  }

  _writeAtomic(notes, nextNotesVersion) {
    const dir = path.dirname(this.filePath);
    this._fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    this._assertPathsSafe();
    const tmpPath = `${this.filePath}.tmp-${process.pid}-${crypto.randomBytes(6).toString('hex')}`;
    const payload = JSON.stringify({ version: 1, notesVersion: nextNotesVersion, notes }, null, 2) + '\n';
    try {
      this._fs.writeFileSync(tmpPath, payload, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
      assertNoSymlink(this.filePath, { fsOps: this._fs });
      for (let attempt = 0; ; attempt++) {
        try { this._fs.renameSync(tmpPath, this.filePath); break; }
        catch (err) {
          if (process.platform !== 'win32' || attempt >= 3 || !['EBUSY', 'EPERM', 'EACCES'].includes(err?.code)) throw err;
          try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 15 * (attempt + 1)); } catch {}
        }
      }
      this._notesVersion = nextNotesVersion;
    } catch (err) {
      try { if (this._fs.existsSync(tmpPath)) this._fs.unlinkSync(tmpPath); } catch {}
      throw err;
    }
  }

  _readFromDisk() {
    this._assertPathsSafe();
    let rawText;
    try { rawText = this._fs.readFileSync(this.filePath, 'utf8'); }
    catch (err) {
      if (err && err.code === 'ENOENT') return { notes: [], notesVersion: this._notesVersion, recoveredFromCorrupt: false };
      throw err;
    }

    let parsed, validStructure = false;
    try {
      parsed = JSON.parse(String(rawText || '').replace(/^\uFEFF/, ''));
      validStructure = Array.isArray(parsed) || (Boolean(parsed && typeof parsed === 'object' && !Array.isArray(parsed)) && Array.isArray(parsed.notes));
    } catch { validStructure = false; }

    if (!validStructure) {
      const bakPath = `${this.filePath}.corrupt-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.bak`;
      try { this._fs.renameSync(this.filePath, bakPath); }
      catch (renameErr) { throw Object.assign(new Error('Failed to quarantine corrupt notes file'), { code: 'corrupt_quarantine_failed', cause: renameErr }); }
      return { notes: [], notesVersion: this._notesVersion, recoveredFromCorrupt: true };
    }

    const diskVer = !Array.isArray(parsed) && Number.isFinite(Number(parsed?.notesVersion)) && Number(parsed.notesVersion) >= 0 ? Math.floor(Number(parsed.notesVersion)) : 0;
    this._notesVersion = Math.max(this._notesVersion, diskVer);

    const rawList = Array.isArray(parsed) ? parsed : parsed.notes;
    const seenIds = new Set(), normalized = [];
    for (const item of rawList) {
      const rec = normalizeNoteRecord(item);
      if (!rec || seenIds.has(rec.id)) continue;
      seenIds.add(rec.id);
      normalized.push(rec);
    }
    return { notes: sortAndTrimNotes(normalized), notesVersion: this._notesVersion, recoveredFromCorrupt: false };
  }

  _readOrFail() {
    try { return { ok: true, ...this._readFromDisk() }; }
    catch (err) {
      if (err?.code === 'corrupt_quarantine_failed') return { ok: false, errorCode: 'corrupt_quarantine_failed', error: 'Failed to quarantine corrupt notes file', notes: [], notesVersion: this._notesVersion };
      throw err;
    }
  }

  _failFull(notes, notesVersion) {
    return { ok: false, errorCode: 'notes_full', error: `Notes capacity limit (${MAX_NOTES}) reached`, notes: cloneNotes(notes), notesVersion };
  }

  listNotes() {
    const disk = this._readOrFail();
    if (!disk.ok) return disk;
    return { ok: true, notes: cloneNotes(disk.notes), notesVersion: disk.notesVersion, ...(disk.recoveredFromCorrupt ? { recoveredFromCorrupt: true } : {}) };
  }

  upsertNote(input = {}) {
    const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    const reqId = cleanIdToken(src.id);
    const hasContent = src.content !== undefined;
    const rawContent = hasContent ? String(src.content ?? '').trim() : '';
    if (hasContent && !rawContent) return { ok: false, errorCode: 'empty_note', error: 'Note content cannot be empty', notesVersion: this._notesVersion };

    const disk = this._readOrFail();
    if (!disk.ok) return disk;
    const { notes, notesVersion } = disk;
    const now = Date.now(), existingIdx = reqId ? notes.findIndex((n) => n.id === reqId) : -1;

    if (existingIdx < 0) {
      if (src.updateOnly === true || (reqId && !hasContent)) {
        return { ok: false, errorCode: 'note_not_found', error: 'Note not found', notes: cloneNotes(notes), notesVersion };
      }
      if (!hasContent) return { ok: false, errorCode: 'empty_note', error: 'Note content cannot be empty', notesVersion };
    }

    let saved;
    const nextList = [...notes];
    if (existingIdx >= 0) {
      const prev = nextList[existingIdx];
      const content = hasContent ? rawContent.slice(0, MAX_NOTE_CONTENT_CHARS) : prev.content;
      const rawTitle = src.title !== undefined ? String(src.title ?? '').trim() : (hasContent ? '' : prev.title);
      const title = (rawTitle || content.split(/\r?\n/)[0].trim()).slice(0, MAX_NOTE_TITLE_CHARS);
      saved = { ...prev, title, content, pinned: src.pinned !== undefined ? Boolean(src.pinned) : Boolean(prev.pinned), updatedAt: Math.max(now, (prev.updatedAt || 0) + 1) };
      if (src.tag !== undefined) {
        const cleanTag = String(src.tag ?? '').trim().slice(0, 32);
        if (cleanTag) saved.tag = cleanTag;
        else delete saved.tag;
      }
      nextList[existingIdx] = saved;
    } else {
      if (notes.reduce((cnt, n) => cnt + (n.pinned ? 1 : 0), 0) >= MAX_NOTES) return this._failFull(notes, notesVersion);
      const content = rawContent.slice(0, MAX_NOTE_CONTENT_CHARS);
      const title = (String(src.title ?? '').trim() || content.split(/\r?\n/)[0].trim()).slice(0, MAX_NOTE_TITLE_CHARS);
      saved = { id: reqId || `note-${now}-${crypto.randomBytes(2).toString('hex')}`, title, content, pinned: Boolean(src.pinned), createdAt: now, updatedAt: now };
      if (typeof src.tag === 'string' && src.tag.trim()) saved.tag = src.tag.trim().slice(0, 32);
      nextList.push(saved);
    }

    const finalNotes = sortAndTrimNotes(nextList);
    if (!finalNotes.some((n) => n.id === saved.id)) return this._failFull(notes, notesVersion);
    const nextVersion = notesVersion + 1;
    this._writeAtomic(finalNotes, nextVersion);
    return { ok: true, note: { ...saved }, notes: cloneNotes(finalNotes), notesVersion: nextVersion };
  }

  deleteNote(id = '') {
    const targetId = cleanIdToken(id), disk = this._readOrFail();
    if (!disk.ok) return disk;
    const { notes, notesVersion } = disk;
    const idx = targetId ? notes.findIndex((n) => n.id === targetId) : -1;
    if (idx < 0) return { ok: true, deletedNote: null, notes: cloneNotes(notes), notesVersion };
    const [deleted] = notes.splice(idx, 1);
    const finalNotes = sortAndTrimNotes(notes), nextVersion = notesVersion + 1;
    this._writeAtomic(finalNotes, nextVersion);
    return { ok: true, deletedNote: { ...deleted }, notes: cloneNotes(finalNotes), notesVersion: nextVersion };
  }

  restoreNote(note, _index = -1) {
    const normalized = normalizeNoteRecord(note);
    if (!normalized) return { ok: false, errorCode: 'empty_note', error: 'Note content cannot be empty', notesVersion: this._notesVersion };
    const disk = this._readOrFail();
    if (!disk.ok) return disk;
    const { notes, notesVersion } = disk;
    const nextList = [...notes], existingIdx = nextList.findIndex((n) => n.id === normalized.id);
    if (existingIdx >= 0) nextList[existingIdx] = normalized;
    else {
      if (notes.reduce((cnt, n) => cnt + (n.pinned ? 1 : 0), 0) >= MAX_NOTES) return this._failFull(notes, notesVersion);
      nextList.push(normalized);
    }
    const finalNotes = sortAndTrimNotes(nextList);
    if (!finalNotes.some((n) => n.id === normalized.id)) return this._failFull(notes, notesVersion);
    const nextVersion = notesVersion + 1;
    this._writeAtomic(finalNotes, nextVersion);
    const restored = finalNotes.find((n) => n.id === normalized.id) || normalized;
    return { ok: true, note: { ...restored }, notes: cloneNotes(finalNotes), notesVersion: nextVersion };
  }
}

export function createPromptNotesStore(options = {}) { return new PromptNotesStore(options); }
export default createPromptNotesStore;
