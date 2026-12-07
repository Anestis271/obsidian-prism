import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');
const peClient = require('../vendor/prompt-enhancer/prompt-enhancer-client.js');
const pePanel = require('../vendor/prompt-enhancer/prompt-enhancer-panel.js');
const peI18n = require('../vendor/prompt-enhancer/prompt-enhancer-i18n.js');
const builders = require('../src/channels/builders-ch23-ch24.cjs');
const TID = 'prism-prompt-enhancer-';
const STYLE_ID = 'ag-prism-prompt-enhancer-css';
const tick = () => new Promise((r) => setTimeout(r, 0));
const HTML_WRITE_RE = new RegExp(['inner', 'HTML', '|', 'outer', 'HTML', '|', 'insert', 'Adjacent', 'HTML'].join(''));
const HAS_SELECTOR = ':has' + '(';
const DIALOG_RE = /\b(?:alert|confirm)\s*\(/;
function createSuiteDom({ initialText = '', language = 'en', shadow = false, cascadeId = 'cid-suite' } = {}) {
 let balance = 0;
 const domBusHandlers = new Set();
 const makeEl = (tag, owner) => {
  const attrs = new Map(), handlers = new Map(), children = [];
  let ownText = '';
  const el = {
   tagName: String(tag).toUpperCase(), nodeType: 1, id: '', className: '', children, childNodes: children,
   parentNode: null, hidden: false, disabled: false, isConnected: true, style: {},
   value: tag === 'textarea' ? initialText : '',
   setAttribute(k, v) { attrs.set(String(k), String(v)); if (k === 'id') el.id = String(v); },
   getAttribute(k) { return attrs.has(String(k)) ? attrs.get(String(k)) : null; },
   hasAttribute(k) { return attrs.has(String(k)); },
   removeAttribute(k) { attrs.delete(String(k)); },
   appendChild(c) { if (!c) return c; c.parentNode = el; c.isConnected = el.isConnected; children.push(c); return c; },
   removeChild(c) { const i = children.indexOf(c); if (i >= 0) children.splice(i, 1); c.parentNode = null; return c; },
   remove() { if (el.parentNode) { const i = el.parentNode.children.indexOf(el); if (i >= 0) el.parentNode.children.splice(i, 1); el.parentNode = null; } el.isConnected = false; },
   contains(n) { return n === el || children.some((c) => c === n || c.contains?.(n)); },
   matches(sel) {
    if (el.tagName[0] === '#') return false;
    return String(sel).split(',').map((s) => s.trim()).filter(Boolean).some((p) => {
     let rest = p, ok = true;
     const tm = /^[a-zA-Z0-9]+/.exec(rest);
     if (tm) { if (el.tagName.toLowerCase() !== tm[0].toLowerCase()) ok = false; rest = rest.slice(tm[0].length); }
     for (const m of rest.matchAll(/#([A-Za-z0-9_-]+)/g)) if (el.id !== m[1]) ok = false;
     for (const m of rest.matchAll(/\.([A-Za-z0-9_-]+)/g)) if (!el.className.split(/\s+/).includes(m[1])) ok = false;
     for (const m of rest.matchAll(/\[([a-zA-Z0-9_-]+)(\^?=)?(?:="([^"]*)")?\]/g)) {
      if (!el.hasAttribute(m[1])) ok = false;
      else if (m[3] !== undefined && (m[2] === '^=' ? !String(el.getAttribute(m[1]) || '').startsWith(m[3]) : el.getAttribute(m[1]) !== m[3])) ok = false;
     }
     return ok;
    });
   },
   closest(sel) { for (let n = el; n; n = n.parentNode) if (n.matches?.(sel)) return n; return null; },
   querySelectorAll(sel) { const out = []; const walk = (n) => { for (const c of n.children || []) { if (c.matches?.(sel)) out.push(c); walk(c); } }; walk(el); return out; },
   querySelector(sel) { return el.querySelectorAll(sel)[0] || null; },
   addEventListener(ev, fn) { if (!handlers.has(ev)) handlers.set(ev, []); handlers.get(ev).push(fn); balance += 1; },
   removeEventListener(ev, fn) { const a = handlers.get(ev); if (!a) return; const i = a.indexOf(fn); if (i >= 0) { a.splice(i, 1); balance -= 1; } },
   dispatchEvent(ev) {
    const evt = typeof ev === 'object' ? ev : { type: String(ev) };
    if (!evt.target) evt.target = el;
    evt.preventDefault = evt.preventDefault || (() => {});
    evt.stopPropagation = evt.stopPropagation || (() => {});
    const route = [];
    for (let n = el; n; n = n.parentNode) route.push(n);
    if (!evt.composedPath) evt.composedPath = () => route;
    for (const n of route) for (const h of [...(n._handlers.get(evt.type) || [])]) h(evt);
    return true;
   },
   click() { el.dispatchEvent({ type: 'click' }); },
   focus() { doc.activeElement = el; },
   getBoundingClientRect() { return { width: 420, height: 80, top: 300, left: 10, right: 430 }; },
   get firstChild() { return children[0] || null; },
   get ownerDocument() { return owner || doc; },
   _handlers: handlers,
  };
  Object.defineProperty(el, 'textContent', {
   get() { return ownText + children.map((c) => c.textContent || '').join(''); },
   set(v) { ownText = String(v); for (const c of children) c.parentNode = null; children.length = 0; },
   enumerable: true,
  });
  if (shadow) el.attachShadow = () => { const sr = makeEl('#shadow-root', el.ownerDocument); sr.parentNode = el; el.shadowRoot = sr; return sr; };
  return el;
 };
 const html = makeEl('html'), head = makeEl('head'), body = makeEl('body');
 html.setAttribute('data-ag-cs-lang', language);
 html.appendChild(head); html.appendChild(body);
 const conv = makeEl('div');
 conv.setAttribute('data-testid', 'conversation-view'); conv.setAttribute('data-cascade-id', cascadeId);
 const rootBox = makeEl('div');
 rootBox.setAttribute('data-testid', 'agent-input-box');
 const editor = makeEl('textarea');
 editor.setAttribute('data-testid', 'composer-editor-input'); editor.value = initialText;
 const footer = makeEl('div');
 footer.setAttribute('data-testid', 'composer-footer');
 rootBox.appendChild(editor); rootBox.appendChild(footer); conv.appendChild(rootBox); body.appendChild(conv);
 const store = new Map();
 const doc = {
  documentElement: html, head, body, title: 'Antigravity', activeElement: body,
  createElement: (t) => makeEl(t),
  createElementNS: (_ns, t) => makeEl(t),
  createDocumentFragment: () => makeEl('#fragment'),
  createTextNode: (t) => ({ nodeType: 3, textContent: String(t), parentNode: null }),
  querySelector: (s) => html.querySelector(s),
  querySelectorAll: (s) => html.querySelectorAll(s),
  getElementById: (id) => html.querySelector(`#${id}`),
  addEventListener: (ev, fn, o) => html.addEventListener(ev, fn, o),
  removeEventListener: (ev, fn, o) => html.removeEventListener(ev, fn, o),
  dispatchEvent: (ev) => html.dispatchEvent(ev),
  execCommand: () => false,
 };
 const win = {
  document: doc,
  navigator: { language, clipboard: { writeText: async () => {} } },
  sessionStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
  Event: class { constructor(type) { this.type = type; } },
  InputEvent: class { constructor(type, init = {}) { this.type = type; Object.assign(this, init); } },
  MutationObserver: class { constructor(cb) { this.cb = cb; } observe() {} disconnect() {} takeRecords() { return []; } },
  requestAnimationFrame: (cb) => { const t = setTimeout(cb, 0); t.unref?.(); return t; },
  cancelAnimationFrame: (t) => clearTimeout(t),
  __agPrismDomBus: { subscribe(id, cb, opts) { const sub = { id, cb, opts }; domBusHandlers.add(sub); return () => domBusHandlers.delete(sub); } },
  get listenerBalance() { return balance; },
  get domBusCount() { return domBusHandlers.size; },
 };
 win.top = win; win.self = win;
 return { win, doc, editor, footer, rootBox, body, conv };
}
function createRuntime(dom, config = {}, onCall = null) {
 const calls = [];
 dom.win.__agPrismPromptEnhancerCall = (raw) => {
  const req = JSON.parse(raw);
  calls.push(req);
  if (onCall) onCall(req, calls);
 };
 const rt = peClient.createRuntime({ win: dom.win, doc: dom.doc, config: { enabled: true, lang: 'en', ...config } });
 return { rt, calls };
}
const stubSuggester = (snap, result) => ({ requestSuggestions: async () => result || { ok: true, suggestions: snap.suggestions }, getSnapshot: () => ({ ...snap }), subscribe: () => () => {} });
const hostOf = (dom) => dom.doc.querySelector(`[data-testid="${TID}suite"]`);
const rootOf = (dom) => { const host = hostOf(dom); return host ? (host.shadowRoot || host) : null; };
const q = (root, sel) => root.querySelector(sel);
const qa = (root, sel) => root.querySelectorAll(sel);
const tid = (root, name) => q(root, `[data-testid="${TID}${name}"]`);
const act = (root, name, arg) => qa(root, `[data-ps-act="${name}"]`).find((n) => arg === undefined || n.getAttribute('data-ps-arg') === arg);
const hotkey = (dom) => dom.doc.dispatchEvent({ type: 'keydown', key: 'e', altKey: true, shiftKey: true });
const titleOf = (card) => card.children[0].children.at(-1).textContent;
test('1. hotkey toggle, draft-aware landing tab, Esc / outside click refocus', () => {
 const dom = createSuiteDom({ initialText: '' });
 const { rt } = createRuntime(dom);
 const host = hostOf(dom);
 assert.equal(host.getAttribute('data-ps-state'), 'collapsed');
 assert.equal(tid(dom.doc, 'panel'), null);
 hotkey(dom);
 assert.equal(rt.getDebugState().psState, 'open-idle');
 assert.equal(rt.getDebugState().psTab, 'suggest', 'empty draft must land on suggest');
 assert.ok(tid(host, 'panel'));
 hotkey(dom);
 assert.equal(rt.getDebugState().psState, 'collapsed');
 dom.editor.value = 'write a retry queue';
 hotkey(dom);
 assert.equal(rt.getDebugState().psTab, 'enhance', 'non-empty draft must land on enhance');
 dom.doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
 assert.equal(rt.getDebugState().psState, 'collapsed');
 assert.equal(dom.doc.activeElement, dom.editor, 'Esc must return focus to editor');
 hotkey(dom);
 assert.equal(rt.getDebugState().psState, 'open-idle');
 const outside = dom.doc.createElement('div');
 dom.body.appendChild(outside);
 outside.dispatchEvent({ type: 'pointerdown' });
 assert.equal(rt.getDebugState().psState, 'collapsed', 'outside pointerdown must collapse');
 hotkey(dom);
 act(host, 'close').click();
 assert.equal(rt.getDebugState().psState, 'collapsed');
 assert.equal(dom.doc.activeElement, dom.editor, 'close button must return focus to editor');
 rt.destroy();
});
test('2. presets + stream:true, stale requestId dropped, rapid click cancels', async () => {
 const dom = createSuiteDom({ initialText: 'draft for presets' });
 const { rt, calls } = createRuntime(dom);
 hotkey(dom);
 const host = hostOf(dom);
 for (const preset of ['architecture', 'debug', 'concise', 'elaborate']) {
  act(host, 'preset', preset).click();
  const req = calls.filter((c) => c.action === 'enhance').at(-1);
  assert.equal(req.payload.preset, preset);
  assert.equal(req.payload.stream, true);
  await tick();
 }
 assert.equal(calls.filter((c) => c.action === 'cancel').length, 3);
 const last = calls.filter((c) => c.action === 'enhance').at(-1);
 const id = last.payload.requestId;
 assert.equal(rt.onChunk(id, { requestId: id, text: 'par' }), true);
 assert.equal(rt.onChunk(id, { requestId: id, delta: 'tial' }), true);
 assert.equal(tid(host, 'content').textContent, 'partial');
 assert.equal(rt.getDebugState().psState, 'open-streaming');
 assert.equal(rt.onChunk('stale-id', { requestId: 'stale-id', text: 'IGNORED' }), false, 'stale requestId must be dropped');
 assert.equal(tid(host, 'content').textContent, 'partial');
 dom.win.__agPrismPromptEnhancerResolve(last.id, { ok: true, enhanced: 'partial done' });
 await tick();
 assert.equal(rt.getDebugState().psState, 'open-review');
 assert.equal(rt.getDebugState().historyCount, 1);
 rt.destroy();
});
test('3. word-level LCS diff del/ins, line-diff degrade, 5-round history', async () => {
 const split = (ops, kind) => ops.filter(([k]) => (kind < 0 ? k < 0 : kind > 0 ? k > 0 : k === 0)).map(([, t]) => t).join('');
 const recon = (ops, drop) => ops.filter(([k]) => k !== drop).map(([, t]) => t).join('');
 const original = 'Fix `src/app.js` bug', enhanced = 'Fix the bug in `src/app.js`';
 const ops = pePanel.wordDiff(original, enhanced);
 assert.equal(recon(ops, 1), original);
 assert.equal(recon(ops, -1), enhanced);
 assert.equal(split(ops, -1), ' bug');
 assert.equal(split(ops, 1), 'the bug in ');
 const mixed = pePanel.wordDiff('优化 retry_queue.ts 的重试逻辑', '优化 retry_queue.ts 的重试逻辑，并补充超时参数');
 assert.equal(split(mixed, 0), '优化 retry_queue.ts 的重试逻辑');
 assert.equal(split(mixed, 1), '，并补充超时参数');
 assert.equal(recon(mixed, 1), '优化 retry_queue.ts 的重试逻辑');
 assert.equal(recon(mixed, -1), '优化 retry_queue.ts 的重试逻辑，并补充超时参数');
 const dom = createSuiteDom({ initialText: 'history draft' });
 const hostEl = dom.doc.createElement('div');
 pePanel.renderDiff(dom.doc, hostEl, ops);
 const tags = hostEl.children.flatMap((f) => f.children || []).map((n) => String(n.tagName || '').toLowerCase());
 assert.ok(tags.includes('del') && tags.includes('ins'));
 assert.equal(hostEl.textContent, ops.map(([, t]) => t).join(''));
 const bigA = Array.from({ length: 260 }, (_, i) => `line ${i} alpha`).join('\n');
 const bigB = Array.from({ length: 260 }, (_, i) => `line ${i} beta`).join('\n');
 assert.ok(pePanel.tokenizeForDiff(bigA).length * pePanel.tokenizeForDiff(bigB).length > 40000);
 const started = Date.now();
 const bigOps = pePanel.wordDiff(bigA, bigB);
 assert.ok(Date.now() - started < 2000);
 assert.ok(bigOps.every(([, t]) => t.endsWith('\n')), 'degraded diff must be line based');
 assert.equal(recon(bigOps, 1).replace(/\n$/, ''), bigA);
 assert.equal(recon(bigOps, -1).replace(/\n$/, ''), bigB);
 const { rt, calls } = createRuntime(dom);
 hotkey(dom);
 const h = hostOf(dom);
 for (let i = 1; i <= 6; i++) {
  act(h, 'preset', 'concise').click();
  await tick();
  const req = calls.filter((c) => c.action === 'enhance').at(-1);
  dom.win.__agPrismPromptEnhancerResolve(req.id, { ok: true, enhanced: `round ${i} output` });
  await tick();
 }
 const stepLabel = () => q(h, '.ag-ps-step').children[1].textContent;
 assert.equal(rt.getDebugState().historyCount, 5, 'session history must cap at 5 rounds');
 assert.equal(stepLabel(), 'v5 / 5');
 for (let i = 0; i < 4; i++) act(h, 'step', '-1').click();
 assert.equal(stepLabel(), 'v1 / 5');
 assert.equal(act(h, 'step', '-1').disabled, true, 'oldest round must disable prev');
 act(h, 'step', '1').click();
 assert.equal(stepLabel(), 'v2 / 5');
 rt.destroy();
});
test('4. notes CRUD RPCs, trim, empty-save hint, pin sort, undo, applyNotes', async () => {
 const dom = createSuiteDom({ initialText: 'draft to save as note' });
 const notes = [
  { id: 'n1', title: 'Alpha', content: 'alpha body', pinned: false, updatedAt: 10 },
  { id: 'n2', title: 'Beta', content: 'beta body', pinned: false, updatedAt: 20 },
 ];
 const { rt, calls } = createRuntime(dom, {}, (req) => {
  const reply = (res) => dom.win.__agPrismPromptEnhancerResolve(req.id, res);
  if (req.action === 'notes-list') queueMicrotask(() => reply({ ok: true, notes: [...notes] }));
  if (req.action === 'notes-upsert') queueMicrotask(() => {
   const note = { id: req.payload.id || 'n3', ...req.payload, updatedAt: 30 };
   notes.splice(0, notes.length, ...notes.filter((n) => n.id !== note.id), note);
   reply({ ok: true, note, notes: [...notes] });
  });
  if (req.action === 'notes-delete') queueMicrotask(() => {
   notes.splice(0, notes.length, ...notes.filter((n) => n.id !== req.payload.id));
   reply({ ok: true, notes: [...notes] });
  });
  if (req.action === 'notes-restore') queueMicrotask(() => {
   notes.splice(Math.min(req.payload.index, notes.length), 0, req.payload.note);
   reply({ ok: true, notes: [...notes] });
  });
 });
 hotkey(dom);
 const h = hostOf(dom);
 const nb = q(h, '[data-ps-body="notes"]');
 act(h, 'tab', 'notes').click();
 await tick();
 assert.equal(calls.at(-1).action, 'notes-list');
 assert.equal(rt.getDebugState().notesCount, 2);
 assert.equal(tid(h, 'note-search').getAttribute('data-ps-in'), 'search');
 act(h, 'noteNew').click();
 assert.equal(q(nb, '.ag-ps-list').hidden, false, 'note editor must open');
 assert.equal(q(nb, '.ag-ps-hint').hidden, true);
 act(h, 'noteSave').click();
 await tick();
 assert.equal(calls.some((c) => c.action === 'notes-upsert'), false, 'empty note must not reach RPC');
 assert.equal(q(nb, '.ag-ps-hint').hidden, false, 'inline hint must stay visible');
 tid(h, 'note-title').value = '   ';
 tid(h, 'note-body').value = '  trimmed body  ';
 act(h, 'noteSave').click();
 await tick();
 const upsert = calls.find((c) => c.action === 'notes-upsert');
 assert.equal(upsert.payload.title, 'trimmed body');
 assert.equal(upsert.payload.content, 'trimmed body');
 assert.equal(upsert.payload.pinned, false);
 assert.equal(rt.getDebugState().notesCount, 3);
 act(h, 'notePin', 'n3').click();
 await tick();
 const pinCall = calls.filter((c) => c.action === 'notes-upsert').at(-1);
 assert.equal(pinCall.payload.id, 'n3');
 assert.equal(pinCall.payload.pinned, true);
 assert.equal(pinCall.payload.title, 'trimmed body');
 assert.equal(pinCall.payload.content, 'trimmed body');
 assert.equal(rt.applyNotes([...notes]), true);
 assert.deepEqual(qa(nb, '.ag-ps-card').map(titleOf), ['trimmed body', 'Beta', 'Alpha'], 'pinned first, then updatedAt desc');
 assert.equal(qa(nb, '.ag-ps-card')[0].getAttribute('data-pinned'), '1');
 assert.equal(rt.applyNotes('not-an-array'), false);
 const search = tid(h, 'note-search');
 const typeSearch = (text) => { search.value = text; search.dispatchEvent({ type: 'input' }); };
 const clearBtn = () => q(nb, '.ag-ps-empty').children[1];
 typeSearch('beta');
 assert.deepEqual(qa(nb, '.ag-ps-card').map(titleOf), ['Beta']);
 assert.equal(q(nb, '.ag-ps-empty').hidden, true);
 assert.equal(clearBtn().getAttribute('data-ps-act'), 'clearSearch');
 typeSearch('zzz-no-match');
 assert.equal(qa(nb, '.ag-ps-card').length, 0);
 assert.equal(q(nb, '.ag-ps-empty').hidden, false);
 assert.equal(clearBtn().hidden, false);
 assert.equal(clearBtn().textContent, 'Clear filter');
 clearBtn().click();
 assert.equal(search.value, '');
 assert.equal(qa(nb, '.ag-ps-card').length, 3);
 assert.equal(q(nb, '.ag-ps-empty').hidden, true);
 const before = qa(nb, '.ag-ps-card').map(titleOf);
 assert.deepEqual(before, ['trimmed body', 'Beta', 'Alpha']);
 act(h, 'noteDelete', 'n2').click();
 await tick();
 assert.equal(calls.at(-1).action, 'notes-delete');
 assert.equal(calls.at(-1).payload.id, 'n2');
 assert.equal(q(h, '.ag-ps-toast').hidden, false);
 assert.match(q(h, '.ag-ps-toast').children[0].textContent, /^Deleted: Beta$/);
 assert.deepEqual(qa(nb, '.ag-ps-card').map(titleOf), ['trimmed body', 'Alpha']);
 act(h, 'undo').click();
 await tick();
 const restore = calls.find((c) => c.action === 'notes-restore');
 assert.equal(restore.payload.note.id, 'n2');
 assert.equal(restore.payload.index, 1);
 assert.equal(q(h, '.ag-ps-toast').hidden, true);
 assert.deepEqual(qa(nb, '.ag-ps-card').map(titleOf), ['trimmed body', 'Beta', 'Alpha']);
 assert.equal(rt.applyNotes([{ id: 'x1', title: 'Remote', content: 'from other window', pinned: false, updatedAt: 99 }]), true);
 assert.deepEqual(qa(nb, '.ag-ps-card').map(titleOf), ['Remote']);
 assert.equal(DIALOG_RE.test(fs.readFileSync(path.join(ROOT, 'vendor/prompt-enhancer/prompt-enhancer-client.js'), 'utf8')), false, 'client must not call alert/confirm');
 rt.destroy();
});
test('5. 8 error codes render title + cause + actions, 0 stack leak', async () => {
 const dom = createSuiteDom({ initialText: 'error probe draft' });
 const { rt, calls } = createRuntime(dom);
 hotkey(dom);
 const h = hostOf(dom);
 for (const code of peI18n.ERROR_CODES) {
  act(h, 'preset', 'concise').click();
  await tick();
  const req = calls.filter((c) => c.action === 'enhance').at(-1);
  dom.win.__agPrismPromptEnhancerResolve(req.id, { ok: false, errorCode: code, error: 'raw backend detail' });
  await tick();
  const notice = tid(h, 'notice');
  assert.equal(rt.getDebugState().psState, 'open-error', `${code} must open the error state`);
  assert.equal(notice.getAttribute('data-tone'), 'error');
  assert.equal(notice.children[0].getAttribute('data-ps-error'), code);
  const [what, cause] = peI18n.errorText('en', code, dom.doc).split('|');
  assert.equal(notice.children[0].children[0].textContent, what, `${code} title`);
  assert.equal(notice.children[0].children[1].textContent, cause, `${code} cause`);
  assert.deepEqual(notice.children[0].children[2].children.map((b) => b.getAttribute('data-ps-act')), ['retry', 'checkAi', 'close']);
  assert.equal(notice.children[0].children[2].children.map((b) => b.textContent).join('|'), 'Retry|Check AI profile|Cancel');
  const text = notice.textContent;
  assert.equal(/TypeError|ReferenceError|\bat \w+ \(/.test(text), false, `${code} must not leak stack traces`);
  assert.equal(text.includes('raw backend detail'), false, `${code} must not leak raw backend error`);
  assert.equal(act(h, 'retry').getAttribute('data-ps-act'), 'retry');
 }
 assert.equal(peI18n.ERROR_CODES.length, 8);
 act(h, 'preset', 'concise').click();
 await tick();
 let req = calls.filter((c) => c.action === 'enhance').at(-1);
 dom.win.__agPrismPromptEnhancerResolve(req.id, { ok: false, errorCode: 'not_a_real_code', error: 'x' });
 await tick();
 assert.equal(tid(h, 'notice').children[0].getAttribute('data-ps-error'), 'provider_error');
 act(h, 'preset', 'concise').click();
 await tick();
 req = calls.filter((c) => c.action === 'enhance').at(-1);
 dom.win.__agPrismPromptEnhancerResolve(req.id, { ok: false, reason: 'rpc-timeout' });
 await tick();
 assert.equal(tid(h, 'notice').children[0].getAttribute('data-ps-error'), 'timeout');
 assert.equal(dom.editor.value, 'error probe draft');
 rt.destroy();
});
test('6. suggester bridge force/draft/context, snapshots, errors, degrade', async () => {
 const dom = createSuiteDom({ initialText: '' });
 const requests = [];
 let snap = { enabled: true, status: 'idle', suggestions: [], errorCode: '', error: '', updatedAt: 0 };
 const subscribers = new Set();
 let suggester = {
  requestSuggestions: async (opts) => { requests.push(opts); snap = { ...snap, status: 'loading', updatedAt: 1 }; return { ok: true, suggestions: [] }; },
  getSnapshot: () => ({ ...snap }),
  subscribe: (fn) => { subscribers.add(fn); return () => subscribers.delete(fn); },
 };
 dom.win.__agPrismSuggester = suggester;
 const { rt } = createRuntime(dom);
 hotkey(dom);
 const h = hostOf(dom);
 const sb = q(h, '[data-ps-body="suggest"]');
 await tick();
 assert.equal(requests.length, 1, 'opening suggest must request suggestions');
 assert.equal(requests[0].force, false);
 assert.equal(requests[0].draft, '');
 assert.equal(typeof requests[0].contextText, 'string');
 assert.equal(subscribers.size, 1, 'must subscribe to suggester snapshots');
 act(h, 'refresh').click();
 await tick();
 assert.equal(requests.at(-1).force, true);
 snap = { enabled: true, status: 'ready', suggestions: ['Try a retry queue', 'Add a timeout'], errorCode: '', error: '', updatedAt: 2 };
 for (const fn of [...subscribers]) fn({ ...snap });
 assert.deepEqual(qa(sb, '.ag-ps-chip').map((n) => n.textContent), ['Try a retry queue', 'Add a timeout']);
 snap = { enabled: true, status: 'error', suggestions: [], errorCode: 'rate_limited', error: 'slow down', updatedAt: 3 };
 for (const fn of [...subscribers]) fn({ ...snap });
 assert.equal(q(sb, '.ag-ps-ntc').getAttribute('data-ps-error'), 'rate_limited');
 assert.equal(q(sb, '.ag-ps-ntc').children[0].textContent, 'Rate limited.');
 assert.deepEqual(q(sb, '.ag-ps-ntc').children[2].children.map((b) => b.getAttribute('data-ps-act')), ['retry', 'checkAi', 'close']);
 suggester.requestSuggestions = async () => { throw new Error('bridge exploded'); };
 act(h, 'refresh').click();
 await tick();
 assert.equal(q(sb, '.ag-ps-ntc').getAttribute('data-ps-error'), 'network_error');
 assert.equal(q(sb, '.ag-ps-ntc').children[0].textContent, 'Cannot reach service.');
 assert.equal(/bridge exploded/.test(sb.textContent), false, 'raw error text must not leak');
 rt.destroy();
 const dom2 = createSuiteDom({ initialText: '' });
 const { rt: rt2 } = createRuntime(dom2);
 hotkey(dom2);
 const h2 = hostOf(dom2);
 await tick();
 const sb2 = q(h2, '[data-ps-body="suggest"]');
 assert.equal(q(sb2, '.ag-ps-hint').hidden, false);
 assert.equal(q(sb2, '.ag-ps-hint').children[0].textContent, 'Suggestions are off');
 assert.equal(q(sb2, '.ag-ps-hint').children[1].textContent, 'Enable in settings; pinned notes still work.');
 rt2.applyNotes([{ id: 'p1', title: 'Pinned one', content: 'pinned body', pinned: true, updatedAt: 1 }]);
 assert.deepEqual(qa(sb2, '.ag-ps-card').map(titleOf), ['Pinned one']);
 assert.equal(rt2.getDebugState().psState, 'open-idle');
 assert.equal(rt2.getDebugState().psTab, 'suggest');
 rt2.destroy();
});
test('7. shadow isolation, owned markers, zero-leak destroy, budgets', () => {
 const dom = createSuiteDom({ initialText: 'shadow draft', shadow: true });
 const { rt } = createRuntime(dom);
 const host = hostOf(dom);
 assert.equal(host.getAttribute('data-ag-prism-pe-owned'), '1');
 assert.equal(host.getAttribute('data-testid'), `${TID}suite`);
 assert.ok(host.shadowRoot, 'host must open an isolated shadow root');
 assert.equal(tid(dom.doc, 'panel'), null);
 assert.equal(q(dom.doc, '#' + STYLE_ID), null);
 assert.ok(q(host.shadowRoot, '#' + STYLE_ID));
 assert.equal(tid(host.shadowRoot, 'btn').getAttribute('aria-label'), 'Enhance current prompt');
 assert.equal(tid(dom.footer, 'controls').hidden, true);
 assert.equal(tid(dom.doc, 'btn'), tid(dom.footer, 'btn'));
 hotkey(dom);
 assert.ok(tid(host.shadowRoot, 'panel'));
 assert.equal(tid(dom.doc, 'panel'), null);
 tid(host.shadowRoot, 'close').click();
 assert.equal(rt.getDebugState().psState, 'collapsed');
 rt.destroy();
 assert.equal(hostOf(dom), null);
 assert.equal(q(dom.doc, `[data-testid^="${TID}"]`), null);
 assert.equal(q(dom.doc, '#' + STYLE_ID), null);
 assert.equal(dom.doc.documentElement.hasAttribute('data-ag-prism-prompt-enhancer'), false);
 assert.equal(dom.win.listenerBalance, 0, 'destroy must remove every listener');
 assert.equal(dom.win.domBusCount, 0, 'destroy must unsubscribe the dom bus');
 assert.equal(rt.getDebugState().activeListeners, 0);
 assert.equal(rt.getDebugState().entryCount, 0);
 const files = ['prompt-enhancer-i18n.js', 'prompt-enhancer-panel.js', 'prompt-enhancer-client.js'].map((n) => path.join('vendor/prompt-enhancer', n));
 for (const rel of [...files, 'test/prompt-suite-ui.test.mjs']) {
  const buf = fs.readFileSync(path.join(ROOT, rel));
  const txt = buf.toString('utf8');
  assert.ok(buf.length <= 40960, `${rel} must be <= 40 KB`);
  assert.ok(txt.split('\n').length <= 800, `${rel} must be <= 800 lines`);
  assert.equal(txt.includes('\r'), false, `${rel} must use LF`);
  assert.equal(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf, false, `${rel} must have no BOM`);
  if (rel.startsWith('test/')) continue;
  assert.equal(HTML_WRITE_RE.test(txt), false, `${rel} must have 0 HTML-string writes`);
  assert.equal(txt.includes(HAS_SELECTOR), false, `${rel} must have 0 ${HAS_SELECTOR} selectors`);
 }
 const css = pePanel.SUITE_CSS;
 assert.equal(/[^\x00-\x7f]/.test(css), false, 'CSS must be pure ASCII');
 assert.equal(css.includes(HAS_SELECTOR), false);
 assert.ok(css.length < 10233, `CSS must stay below the pre-task 10233 B baseline (got ${css.length})`);
 const vars = [...new Set(css.match(/--[a-z0-9-]+/g) || [])];
 assert.ok(vars.length >= 15);
 for (const v of vars) {
  assert.ok(v.startsWith('--ag-prism-ps-'), `CSS var ${v} must use the --ag-prism-ps-* prefix`);
  assert.ok(v.length > 8, `CSS var ${v} must be longer than 8 chars`);
 }
 const compiled = builders.buildPromptEnhancerChannel({ promptEnhancer: 'on', language: 'en' }, { noCache: true });
 assert.ok(Buffer.byteLength(compiled, 'utf8') < 65536);
 assert.equal(HTML_WRITE_RE.test(compiled), false);
 assert.equal(compiled.includes(HAS_SELECTOR), false);
 const locales = ['en', 'es', 'fr', 'de', 'tr'];
 for (const loc of locales) {
  for (const [k, v] of Object.entries(peI18n.CLIENT_TEXT[loc])) assert.equal(/[一-鿿]/.test(v), false, `Han char leaked in ${loc}.${k}`);
 }
 assert.deepEqual(Object.keys(peI18n.CLIENT_TEXT).sort(), ['de', 'en', 'es', 'fr', 'ja', 'ko', 'tr', 'zh-CN', 'zh-TW']);
});
test('8. P1-1 insert captures pre-write draft; restore returns prevDraft', async () => {
 const dom = createSuiteDom({ initialText: 'my real draft' });
 dom.win.__agPrismSuggester = stubSuggester({ enabled: true, status: 'ready', suggestions: ['a suggestion'], errorCode: '', error: '', updatedAt: 1 });
 const { rt } = createRuntime(dom);
 hotkey(dom);
 await tick();
 const h = hostOf(dom);
 act(h, 'useSuggestion', 'a suggestion').click();
 assert.equal(dom.editor.value, 'a suggestion');
 assert.equal(rt.restoreDraft().ok, true);
 assert.equal(dom.editor.value, 'my real draft');
 rt.destroy();
 const dom2 = createSuiteDom({ initialText: '' });
 dom2.editor.remove();
 const lex = dom2.doc.createElement('div');
 delete lex.value;
 lex.setAttribute('data-lexical-editor', 'true');
 lex.setAttribute('contenteditable', 'true');
 lex.__lexicalTextContent = 'lexical prev draft';
 dom2.rootBox.appendChild(lex);
 dom2.win.__agPrismSuggester = stubSuggester({ enabled: true, status: 'ready', suggestions: ['lexical suggestion'], errorCode: '', error: '', updatedAt: 1 });
 const { rt: rt2 } = createRuntime(dom2);
 hotkey(dom2);
 await tick();
 act(hostOf(dom2), 'useSuggestion', 'lexical suggestion').click();
 assert.equal(lex.__lexicalTextContent, 'lexical suggestion');
 assert.equal(rt2.restoreDraft().ok, true);
 assert.equal(lex.__lexicalTextContent, 'lexical prev draft');
 rt2.destroy();
});
test('9. P1-2 session isolation + replace conflict never overwrites draft', async () => {
 const dom = createSuiteDom({ initialText: 'draft A' });
 const { rt, calls } = createRuntime(dom);
 hotkey(dom);
 const h = hostOf(dom);
 act(h, 'preset', 'concise').click();
 await tick();
 dom.win.__agPrismPromptEnhancerResolve(calls.filter((c) => c.action === 'enhance').at(-1).id, { ok: true, enhanced: 'enhanced A' });
 await tick();
 assert.equal(rt.getDebugState().historyCount, 1);
 dom.editor.value = 'user typed something new';
 act(h, 'primary').click();
 assert.equal(dom.editor.value, 'user typed something new');
 assert.equal(tid(h, 'notice').textContent, peI18n.getClientText('en', dom.doc).replaceConflict);
 dom.conv.setAttribute('data-cascade-id', 'cid-other');
 dom.editor.value = 'draft B';
 rt.sync();
 assert.equal(rt.getDebugState().historyCount, 0);
 rt.destroy();
});
test('10. P1-3 suggester sessionKey binding + soft codes never network_error', async () => {
 const { win, doc } = createSuiteDom({ initialText: '' });
 doc.hidden = false;
 const pending = [];
 Object.assign(win, { window: win, addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout, __agPrismSuggestCall: (raw) => pending.push(JSON.parse(raw)) });
 const ctx = vm.createContext(win);
 vm.runInContext(fs.readFileSync(path.join(ROOT, 'vendor/prompt-suggester/suggester-client.js'), 'utf8'), ctx);
 const rt = ctx.__agPrismSuggesterFactory({ window: win, document: doc });
 rt.applyConfig({ enabled: true, ttlMinutes: 15 });
 const reply = (id, res) => win.__agPrismSuggesterResolve(id, res);
 assert.equal(typeof rt.getSnapshot().sessionKey, 'string');
 for (const code of ['empty-conversation', 'empty_conversation', 'no-clear-step', 'no_clear_step', 'no-suggestions', 'no_suggestions']) {
  const p = rt.requestSuggestions({ force: true });
  reply(pending.at(-1).id, { ok: false, errorCode: code });
  await p;
  const snap = rt.getSnapshot();
  assert.notEqual(snap.status, 'error', `${code} must not map to an error state`);
  assert.notEqual(snap.errorCode, 'network_error', `${code} must never be reported as network_error`);
  assert.equal(snap.suggestions.length, 0, 'empty state must carry no suggestions');
  assert.equal(snap.error, '');
 }
 const pEmpty = rt.requestSuggestions({ force: true });
 reply(pending.at(-1).id, { ok: true, suggestions: [] });
 await pEmpty;
 assert.equal(rt.getSnapshot().status, 'ready');
 assert.equal(rt.getSnapshot().errorCode, '');
 const pDis = rt.requestSuggestions({ force: true });
 reply(pending.at(-1).id, { ok: false, errorCode: 'disabled' });
 await pDis;
 assert.equal(rt.getSnapshot().status, 'idle');
 assert.equal(rt.getSnapshot().errorCode, 'disabled');
 assert.notEqual(rt.getSnapshot().errorCode, 'network_error');
 const pCan = rt.requestSuggestions({ force: true });
 reply(pending.at(-1).id, { ok: false, errorCode: 'cancelled' });
 await pCan;
 assert.equal(rt.getSnapshot().status, 'idle');
 assert.equal(rt.getSnapshot().errorCode, 'cancelled');
 for (const code of ['no_profile', 'auth_failed', 'rate_limited', 'timeout', 'provider_error']) {
  const p = rt.requestSuggestions({ force: true });
  reply(pending.at(-1).id, { ok: false, errorCode: code });
  await p;
  assert.equal(rt.getSnapshot().status, 'error', `${code} must be a real error`);
  assert.equal(rt.getSnapshot().errorCode, code);
 }
 rt.destroy();
});
test('11. P1-3 soft suggester codes render empty/guide, 0 error cards', async () => {
 for (const code of ['empty-conversation', 'empty_conversation', 'no-clear-step', 'no_clear_step', 'no-suggestions', 'no_suggestions', 'cancelled']) {
  const dom = createSuiteDom({ initialText: '' });
  const snap = { enabled: true, status: 'ready', suggestions: [], errorCode: '', error: '', updatedAt: 1 };
  dom.win.__agPrismSuggester = {
   requestSuggestions: async () => ({ ok: false, suggestions: [], errorCode: code, error: '' }),
   getSnapshot: () => ({ ...snap }),
   subscribe: () => () => {},
  };
  const { rt } = createRuntime(dom);
  hotkey(dom);
  await tick();
  const sb = q(hostOf(dom), '[data-ps-body="suggest"]');
  assert.equal(q(sb, '.ag-ps-ntc'), null, `${code} must render 0 red error cards`);
  rt.destroy();
 }
 const dom = createSuiteDom({ initialText: '' });
 dom.win.__agPrismSuggester = stubSuggester({ enabled: true, status: 'idle', suggestions: [], errorCode: 'disabled', error: '', updatedAt: 1 }, { ok: false, suggestions: [], errorCode: 'disabled', error: '' });
 const { rt } = createRuntime(dom);
 hotkey(dom);
 await tick();
 const sb = q(hostOf(dom), '[data-ps-body="suggest"]');
 assert.equal(q(sb, '.ag-ps-ntc'), null, 'disabled must not render an error card');
 assert.equal(q(sb, '.ag-ps-hint').children[0].textContent, 'Suggestions are off');
 rt.destroy();
});
test('12. P1-4 notes version gate, updateOnly pin, notes_full keeps input', async () => {
 const dom = createSuiteDom({ initialText: '' });
 const { rt, calls } = createRuntime(dom);
 hotkey(dom);
 const h = hostOf(dom);
 act(h, 'tab', 'notes').click();
 await tick();
 assert.equal(rt.applyNotes([{ id: 'v5', title: 'v5', content: 'c', pinned: false, updatedAt: 1 }], 5), true);
 assert.equal(rt.applyNotes([{ id: 'v3', title: 'v3', content: 'c', pinned: false, updatedAt: 1 }], 3), false, 'a stale lower version must be discarded');
 assert.deepEqual(qa(h, '.ag-ps-card').map(titleOf), ['v5']);
 assert.equal(rt.applyNotes([{ id: 'v6', title: 'v6', content: 'c', pinned: false, updatedAt: 1 }], 6), true);
 assert.deepEqual(qa(h, '.ag-ps-card').map(titleOf), ['v6']);
 assert.equal(rt.applyNotes([{ id: 'legacy', title: 'legacy', content: 'c', pinned: false, updatedAt: 1 }]), true);
 act(h, 'notePin', 'legacy').click();
 await tick();
 const pinCall = calls.filter((c) => c.action === 'notes-upsert').at(-1);
 assert.equal(pinCall.payload.updateOnly, true, 'togglePin must send updateOnly:true');
 assert.equal(pinCall.payload.id, 'legacy');
 rt.destroy();
 const dom2 = createSuiteDom({ initialText: '' });
 const { rt: rt2, calls: calls2 } = createRuntime(dom2, {}, (req) => {
  const res = { 'notes-upsert': { ok: false, errorCode: 'note_not_found', notes: [] }, 'notes-list': { ok: true, notes: [] } }[req.action];
  if (res) queueMicrotask(() => dom2.win.__agPrismPromptEnhancerResolve(req.id, res));
 });
 hotkey(dom2);
 const h2 = hostOf(dom2);
 act(h2, 'tab', 'notes').click();
 await tick();
 rt2.applyNotes([{ id: 'gone', title: 'gone', content: 'c', pinned: false, updatedAt: 1 }]);
 act(h2, 'notePin', 'gone').click();
 await tick();
 assert.equal(calls2.filter((c) => c.action === 'notes-upsert').at(-1).payload.updateOnly, true);
 assert.deepEqual(qa(h2, '.ag-ps-card').map(titleOf), []);
 rt2.destroy();
 const dom3 = createSuiteDom({ initialText: '' });
 const { rt: rt3 } = createRuntime(dom3, {}, (req) => {
  const res = { 'notes-upsert': { ok: false, errorCode: 'notes_full', error: 'Notes are full.|Delete one first.' }, 'notes-list': { ok: true, notes: [] } }[req.action];
  if (res) queueMicrotask(() => dom3.win.__agPrismPromptEnhancerResolve(req.id, res));
 });
 hotkey(dom3);
 const h3 = hostOf(dom3);
 act(h3, 'tab', 'notes').click();
 await tick();
 act(h3, 'noteNew').click();
 tid(h3, 'note-title').value = 'keep my title';
 tid(h3, 'note-body').value = 'keep my body';
 act(h3, 'noteSave').click();
 await tick();
 const nb3 = q(h3, '[data-ps-body="notes"]');
 assert.equal(q(nb3, '.ag-ps-list').hidden, false);
 assert.equal(tid(h3, 'note-title').value, 'keep my title', 'notes_full must not lose the typed title');
 assert.equal(tid(h3, 'note-body').value, 'keep my body', 'notes_full must not lose the typed body');
 assert.match(tid(h3, 'notice').textContent, /Notes are full\./);
 assert.equal(DIALOG_RE.test(tid(h3, 'notice').textContent), false);
 rt3.destroy();
});
test('13. P1-5 0 .innerText reads + runtime reflow trap + destroy removes chunk callback', async () => {
 for (const rel of ['vendor/prompt-enhancer/prompt-enhancer-panel.js', 'vendor/prompt-enhancer/prompt-enhancer-client.js']) {
  assert.equal(/\.innerText\b/.test(fs.readFileSync(path.join(ROOT, rel), 'utf8')), false, `${rel} must have 0 .innerText reads`);
 }
 const dom = createSuiteDom({ initialText: '' });
 dom.editor.remove();
 const ed = dom.doc.createElement('div');
 delete ed.value;
 ed.setAttribute('data-lexical-editor', 'true');
 ed.setAttribute('contenteditable', 'true');
 ed.textContent = 'trap draft';
 let getterHits = 0;
 Object.defineProperty(ed, 'innerText', { configurable: true, get() { getterHits += 1; return 'TRAP'; } });
 dom.rootBox.appendChild(ed);
 dom.win.__agPrismSuggester = stubSuggester({ enabled: true, status: 'ready', suggestions: ['sug text'], errorCode: '', error: '', updatedAt: 1 });
 const { rt } = createRuntime(dom, {}, (req) => {
  if (req.action === 'enhance') queueMicrotask(() => dom.win.__agPrismPromptEnhancerResolve(req.id, { ok: true, enhanced: 'enhanced trap' }));
 });
 assert.equal(typeof dom.win.__agPrismPromptEnhancerChunk, 'function');
 rt.sync();
 assert.equal((await rt.triggerEnhancement()).ok, true);
 assert.equal(ed.textContent, 'enhanced trap');
 assert.equal(rt.restoreDraft().ok, true);
 assert.equal(ed.textContent, 'trap draft');
 hotkey(dom);
 await tick();
 act(hostOf(dom), 'tab', 'suggest').click();
 await tick();
 act(hostOf(dom), 'useSuggestion', 'sug text').click();
 assert.equal(ed.textContent, 'sug text');
 assert.equal(rt.restoreDraft().ok, true);
 assert.equal(ed.textContent, 'trap draft');
 assert.equal(getterHits, 0, 'runtime must trigger 0 innerText getter calls');
 rt.destroy();
 assert.equal(dom.win.__agPrismPromptEnhancerChunk, undefined);
 assert.equal(globalThis.__agPrismPromptEnhancerChunk, undefined);
});
test('14. P1-6 copy disabled on open-error with no output', async () => {
 const dom = createSuiteDom({ initialText: 'error probe' });
 const { rt, calls } = createRuntime(dom);
 hotkey(dom);
 const h = hostOf(dom);
 act(h, 'preset', 'concise').click();
 await tick();
 dom.win.__agPrismPromptEnhancerResolve(calls.filter((c) => c.action === 'enhance').at(-1).id, { ok: false, errorCode: 'rate_limited', error: 'x' });
 await tick();
 assert.equal(rt.getDebugState().psState, 'open-error');
 assert.equal(tid(h, 'copy').disabled, true);
 assert.equal(tid(h, 'replace').disabled, true, 'replace stays disabled on error');
 rt.destroy();
 const dom2 = createSuiteDom({ initialText: 'ok draft' });
 const { rt: rt2, calls: calls2 } = createRuntime(dom2);
 hotkey(dom2);
 const h2 = hostOf(dom2);
 act(h2, 'preset', 'concise').click();
 await tick();
 dom2.win.__agPrismPromptEnhancerResolve(calls2.filter((c) => c.action === 'enhance').at(-1).id, { ok: true, enhanced: 'a real enhanced result' });
 await tick();
 assert.equal(tid(h2, 'copy').disabled, false);
 rt2.destroy();
});