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
function createSuiteDom({ initialText = '', language = 'en', shadow = false, cascadeId = 'cid-suite', innerWidth = 1280, innerHeight = 800 } = {}) {
 let balance = 0;
 const domBusHandlers = new Set();
 const makeEl = (tag, owner) => {
  const attrs = new Map(), handlers = new Map(), children = [];
  let ownText = '';
  const attach = (c, idx = children.length) => {
   if (!c) return c;
   if (c.parentNode) c.parentNode.removeChild?.(c);
   c.parentNode = el; c.isConnected = el.isConnected;
   if (idx < 0 || idx >= children.length) children.push(c); else children.splice(idx, 0, c);
   return c;
  };
  const el = {
   tagName: String(tag).toUpperCase(), nodeType: 1, id: '', className: '', children, childNodes: children,
   parentNode: null, hidden: false, disabled: false, isConnected: true, style: {},
   value: tag === 'textarea' ? initialText : '',
   setAttribute(k, v) { attrs.set(String(k), String(v)); if (k === 'id') el.id = String(v); },
   getAttribute(k) { return attrs.has(String(k)) ? attrs.get(String(k)) : null; },
   hasAttribute(k) { return attrs.has(String(k)); },
   removeAttribute(k) { attrs.delete(String(k)); },
   appendChild(c) { return attach(c); },
   insertBefore(c, ref) { return attach(c, ref ? children.indexOf(ref) : children.length); },
   removeChild(c) { const i = children.indexOf(c); if (i >= 0) children.splice(i, 1); c.parentNode = null; return c; },
   remove() { if (el.parentNode) el.parentNode.removeChild(el); el.isConnected = false; },
   contains(n) { return n === el || children.some((c) => c === n || c.contains?.(n)); },
   matches(sel) {
    if (el.tagName[0] === '#') return false;
    return String(sel).split(',').map((s) => s.trim()).filter(Boolean).some((p) => {
     let rest = p, ok = true;
     const tm = /^[a-zA-Z0-9]+/.exec(rest);
     if (tm) { if (el.tagName.toLowerCase() !== tm[0].toLowerCase()) ok = false; rest = rest.slice(tm[0].length); }
     for (const m of rest.matchAll(/#([A-Za-z0-9_-]+)/g)) if (el.id !== m[1]) ok = false;
     for (const m of rest.matchAll(/\.([A-Za-z0-9_-]+)/g)) if (!el.className.split(/\s+/).includes(m[1])) ok = false;
     for (const m of rest.matchAll(/\[([a-zA-Z0-9_-]+)(?:(\^?)=["']([^"']*)["'])?\]/g)) {
      if (!el.hasAttribute(m[1])) ok = false;
      else if (m[3] !== undefined && (m[2] === '^' ? !String(el.getAttribute(m[1]) || '').startsWith(m[3]) : el.getAttribute(m[1]) !== m[3])) ok = false;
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
   getBoundingClientRect() { return el._rect || { width: 420, height: 80, top: 300, left: 10, right: 430 }; },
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
 const store = new Map(), lsStore = new Map();
 const mkStorage = (m) => ({ getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) });
 const doc = {
  documentElement: html, head, body, title: 'Antigravity', activeElement: body,
  createElement: (t) => makeEl(t), createElementNS: (_ns, t) => makeEl(t), createDocumentFragment: () => makeEl('#fragment'),
  createTextNode: (t) => ({ nodeType: 3, textContent: String(t), parentNode: null }),
  querySelector: (s) => html.querySelector(s), querySelectorAll: (s) => html.querySelectorAll(s), getElementById: (id) => html.querySelector(`#${id}`),
  addEventListener: (ev, fn, o) => html.addEventListener(ev, fn, o), removeEventListener: (ev, fn, o) => html.removeEventListener(ev, fn, o),
  dispatchEvent: (ev) => html.dispatchEvent(ev), execCommand: () => false,
 };
 const win = {
  document: doc, innerWidth, innerHeight,
  getComputedStyle: (el) => ({ position: el?.style?.position || 'static' }),
  navigator: { language, clipboard: { writeText: async () => {} } },
  sessionStorage: mkStorage(store), localStorage: mkStorage(lsStore),
  Event: class { constructor(type) { this.type = type; } },
  InputEvent: class { constructor(type, init = {}) { this.type = type; Object.assign(this, init); } },
  CustomEvent: class { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
  MutationObserver: class { constructor(cb) { this.cb = cb; } observe() {} disconnect() {} takeRecords() { return []; } },
  requestAnimationFrame: (cb) => { const t = setTimeout(cb, 0); t.unref?.(); return t; }, cancelAnimationFrame: (t) => clearTimeout(t),
  __agPrismDomBus: { subscribe(id, cb, opts) { const sub = { id, cb, opts }; domBusHandlers.add(sub); return () => domBusHandlers.delete(sub); } },
  get listenerBalance() { return balance; }, get domBusCount() { return domBusHandlers.size; },
 };
 win.top = win; win.self = win;
 return { win, doc, editor, footer, rootBox, body, conv, makeEl };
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
const q = (root, sel) => root.querySelector(sel);
const qa = (root, sel) => root.querySelectorAll(sel);
const tid = (root, name) => q(root, `[data-testid="${TID}${name}"]`);
const act = (root, name, arg) => qa(root, `[data-ps-act="${name}"]`).find((n) => arg === undefined || n.getAttribute('data-ps-arg') === arg);
const hotkey = (dom) => dom.doc.dispatchEvent({ type: 'keydown', key: 'e', altKey: true, shiftKey: true });
const titleOf = (card) => card.children[0].children.at(-1).textContent;
const { equal: eq, deepEqual: deq, notEqual: neq, ok } = assert;
const reqLast = (calls, action) => calls.filter((c) => c.action === action).at(-1);
const replyLast = (dom, calls, action, res) => dom.win.__agPrismPromptEnhancerResolve(reqLast(calls, action).id, res);
const setDraft = (el, val) => { el.value = val; el.dispatchEvent({ type: 'input' }); };
const dbg = (rt) => rt.getDebugState();
const notesPane = (h) => q(h, '[data-ps-body="notes"]');
const cards = (n) => qa(n, '.ag-ps-card').map(titleOf);
const sugSnap = (over) => ({ enabled: true, status: 'idle', suggestions: [], errorCode: '', error: '', updatedAt: 1, ...over });
const runEnhance = async (dom, h, calls, preset, res) => { act(h, 'preset', preset).click(); await tick(); replyLast(dom, calls, 'enhance', res); await tick(); };
const mkNotesDom = (map) => {
 const dom = createSuiteDom({ initialText: '' });
 return { dom, ...createRuntime(dom, {}, (req) => { if (map[req.action]) queueMicrotask(() => dom.win.__agPrismPromptEnhancerResolve(req.id, map[req.action])); }) };
};
test('1. hotkey toggle, draft-aware landing tab, Esc / outside click refocus', () => {
 const dom = createSuiteDom({ initialText: '' }), { rt } = createRuntime(dom), host = hostOf(dom);
 eq(host.getAttribute('data-ps-state'), 'collapsed'); eq(tid(dom.doc, 'panel'), null);
 hotkey(dom);
 eq(dbg(rt).psState, 'open-idle'); eq(dbg(rt).psTab, 'notes'); ok(tid(host, 'panel'));
 hotkey(dom); eq(dbg(rt).psState, 'collapsed');
 dom.editor.value = 'write a retry queue'; hotkey(dom);
 eq(dbg(rt).psTab, 'enhance');
 dom.doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
 eq(dbg(rt).psState, 'collapsed'); eq(dom.doc.activeElement, dom.editor);
 hotkey(dom); eq(dbg(rt).psState, 'open-idle');
 const outside = dom.doc.createElement('div'); dom.body.appendChild(outside);
 outside.dispatchEvent({ type: 'pointerdown' }); eq(dbg(rt).psState, 'collapsed');
 hotkey(dom); act(host, 'close').click();
 eq(dbg(rt).psState, 'collapsed'); eq(dom.doc.activeElement, dom.editor);
 rt.destroy();
});
test('2. presets select without RPC, Start Enhance streams, stale dropped, rapid click cancels', async () => {
 const dom = createSuiteDom({ initialText: 'draft for presets' }), { rt, calls } = createRuntime(dom);
 hotkey(dom); const host = hostOf(dom);
 act(host, 'preset', 'architecture').click();
 eq(calls.filter((c) => c.action === 'enhance').length, 0);
 eq(act(host, 'preset', 'architecture').getAttribute('data-on'), '1');
 eq(act(host, 'primary').textContent, 'Start Enhance');
 act(host, 'primary').click(); await tick();
 eq(reqLast(calls, 'enhance').payload.preset, 'architecture');
 for (const preset of ['debug', 'concise', 'elaborate']) {
  act(host, 'preset', preset).click(); act(host, 'preset', preset).click();
  const req = reqLast(calls, 'enhance');
  eq(req.payload.preset, preset); eq(req.payload.stream, true);
  await tick();
 }
 eq(calls.filter((c) => c.action === 'cancel').length, 3);
 const last = reqLast(calls, 'enhance'), id = last.payload.requestId;
 eq(rt.onChunk(id, { requestId: id, text: 'par' }), true);
 eq(rt.onChunk(id, { requestId: id, delta: 'tial' }), true);
 eq(tid(host, 'content').textContent, 'partial');
 eq(dbg(rt).psState, 'open-streaming');
 eq(rt.onChunk('stale-id', { requestId: 'stale-id', text: 'IGNORED' }), false);
 eq(tid(host, 'content').textContent, 'partial');
 dom.win.__agPrismPromptEnhancerResolve(last.id, { ok: true, enhanced: 'partial done' });
 await tick();
 eq(dbg(rt).psState, 'open-review');
 eq(act(host, 'primary').textContent, 'Replace draft');
 eq(dbg(rt).historyCount, 1);
 rt.destroy();
});
test('3. word-level LCS diff del/ins, line-diff degrade, 5-round history', async () => {
 const split = (ops, kind) => ops.filter(([k]) => (kind < 0 ? k < 0 : kind > 0 ? k > 0 : k === 0)).map(([, t]) => t).join('');
 const recon = (ops, drop) => ops.filter(([k]) => k !== drop).map(([, t]) => t).join('');
 const original = 'Fix `src/app.js` bug', enhanced = 'Fix the bug in `src/app.js`', ops = pePanel.wordDiff(original, enhanced);
 eq(recon(ops, 1), original); eq(recon(ops, -1), enhanced);
 eq(split(ops, -1), ' bug'); eq(split(ops, 1), 'the bug in ');
 const mixed = pePanel.wordDiff('优化 retry_queue.ts 的重试逻辑', '优化 retry_queue.ts 的重试逻辑，并补充超时参数');
 eq(split(mixed, 0), '优化 retry_queue.ts 的重试逻辑');
 eq(split(mixed, 1), '，并补充超时参数');
 eq(recon(mixed, 1), '优化 retry_queue.ts 的重试逻辑');
 eq(recon(mixed, -1), '优化 retry_queue.ts 的重试逻辑，并补充超时参数');
 const dom = createSuiteDom({ initialText: 'history draft' }), hostEl = dom.doc.createElement('div');
 pePanel.renderDiff(dom.doc, hostEl, ops);
 const tags = hostEl.children.flatMap((f) => f.children || []).map((n) => String(n.tagName || '').toLowerCase());
 ok(tags.includes('del') && tags.includes('ins'));
 eq(hostEl.textContent, ops.map(([, t]) => t).join(''));
 const bigA = Array.from({ length: 260 }, (_, i) => `line ${i} alpha`).join('\n');
 const bigB = Array.from({ length: 260 }, (_, i) => `line ${i} beta`).join('\n');
 ok(pePanel.tokenizeForDiff(bigA).length * pePanel.tokenizeForDiff(bigB).length > 40000);
 const started = Date.now(), bigOps = pePanel.wordDiff(bigA, bigB);
 ok(Date.now() - started < 2000);
 ok(bigOps.every(([, t]) => t.endsWith('\n')));
 eq(recon(bigOps, 1).replace(/\n$/, ''), bigA);
 eq(recon(bigOps, -1).replace(/\n$/, ''), bigB);
 const { rt, calls } = createRuntime(dom);
 hotkey(dom); const h = hostOf(dom);
 for (let i = 1; i <= 6; i++) await runEnhance(dom, h, calls, 'concise', { ok: true, enhanced: `round ${i} output` });
 const stepLabel = () => q(h, '.ag-ps-step').children[1].textContent;
 eq(dbg(rt).historyCount, 5); eq(stepLabel(), 'v5 / 5');
 for (let i = 0; i < 4; i++) act(h, 'step', '-1').click();
 eq(stepLabel(), 'v1 / 5'); eq(act(h, 'step', '-1').disabled, true);
 act(h, 'step', '1').click(); eq(stepLabel(), 'v2 / 5');
 rt.destroy();
});
test('4. notes CRUD RPCs, trim, empty-save hint, pin sort, undo, applyNotes', async () => {
 const dom = createSuiteDom({ initialText: 'draft to save as note' });
 const notes = [{ id: 'n1', title: 'Alpha', content: 'alpha body', pinned: false, updatedAt: 10 }, { id: 'n2', title: 'Beta', content: 'beta body', pinned: false, updatedAt: 20 }];
 const { rt, calls } = createRuntime(dom, {}, (req) => {
  const reply = (res) => dom.win.__agPrismPromptEnhancerResolve(req.id, res);
  if (req.action === 'get-config') queueMicrotask(() => reply({ ok: true, enabled: true }));
  if (req.action === 'notes-list') queueMicrotask(() => reply({ ok: true, notes: [...notes] }));
  if (req.action === 'notes-upsert') queueMicrotask(() => { const note = { id: req.payload.id || 'n3', ...req.payload, updatedAt: 30 }; notes.splice(0, notes.length, ...notes.filter((n) => n.id !== note.id), note); reply({ ok: true, note, notes: [...notes] }); });
  if (req.action === 'notes-delete') queueMicrotask(() => { notes.splice(0, notes.length, ...notes.filter((n) => n.id !== req.payload.id)); reply({ ok: true, notes: [...notes] }); });
  if (req.action === 'notes-restore') queueMicrotask(() => { notes.splice(Math.min(req.payload.index, notes.length), 0, req.payload.note); reply({ ok: true, notes: [...notes] }); });
 });
 hotkey(dom); const h = hostOf(dom), nb = notesPane(h);
 act(h, 'tab', 'notes').click(); await tick();
 eq(calls.some((c) => c.action === 'notes-list'), true); eq(dbg(rt).notesCount, 2);
 eq(tid(h, 'note-search').getAttribute('data-ps-in'), 'search');
 act(h, 'noteNew').click(); eq(q(nb, '.ag-ps-list').hidden, false); eq(q(nb, '.ag-ps-hint').hidden, true);
 act(h, 'noteSave').click(); await tick();
 eq(calls.some((c) => c.action === 'notes-upsert'), false); eq(q(nb, '.ag-ps-hint').hidden, false);
 tid(h, 'note-title').value = '   '; tid(h, 'note-body').value = '  trimmed body  ';
 act(h, 'noteSave').click(); await tick();
 const upsert = calls.find((c) => c.action === 'notes-upsert');
 eq(upsert.payload.title, 'trimmed body'); eq(upsert.payload.content, 'trimmed body'); eq(upsert.payload.pinned, false);
 eq(dbg(rt).notesCount, 3);
 act(h, 'notePin', 'n3').click(); await tick();
 const pinCall = reqLast(calls, 'notes-upsert');
 eq(pinCall.payload.id, 'n3'); eq(pinCall.payload.pinned, true); eq(pinCall.payload.title, 'trimmed body'); eq(pinCall.payload.content, 'trimmed body');
 eq(rt.applyNotes([...notes]), true);
 deq(cards(nb), ['trimmed body', 'Beta', 'Alpha']);
 eq(qa(nb, '.ag-ps-card')[0].getAttribute('data-pinned'), '1');
 eq(rt.applyNotes('not-an-array'), false);
 const search = tid(h, 'note-search'), clearBtn = () => q(nb, '.ag-ps-empty').children[1];
 setDraft(search, 'beta');
 deq(cards(nb), ['Beta']); eq(q(nb, '.ag-ps-empty').hidden, true); eq(clearBtn().getAttribute('data-ps-act'), 'clearSearch');
 setDraft(search, 'zzz-no-match');
 eq(cards(nb).length, 0); eq(q(nb, '.ag-ps-empty').hidden, false); eq(clearBtn().hidden, false); eq(clearBtn().textContent, 'Clear filter');
 clearBtn().click();
 eq(search.value, ''); eq(cards(nb).length, 3); eq(q(nb, '.ag-ps-empty').hidden, true);
 deq(cards(nb), ['trimmed body', 'Beta', 'Alpha']);
 act(h, 'noteDelete', 'n2').click(); await tick();
 eq(reqLast(calls, 'notes-delete').payload.id, 'n2');
 eq(q(h, '.ag-ps-toast').hidden, false); assert.match(q(h, '.ag-ps-toast').children[0].textContent, /^Deleted: Beta$/);
 deq(cards(nb), ['trimmed body', 'Alpha']);
 act(h, 'undo').click(); await tick();
 const restore = calls.find((c) => c.action === 'notes-restore');
 eq(restore.payload.note.id, 'n2'); eq(restore.payload.index, 1); eq(q(h, '.ag-ps-toast').hidden, true);
 deq(cards(nb), ['trimmed body', 'Beta', 'Alpha']);
 eq(rt.applyNotes([{ id: 'x1', title: 'Remote', content: 'from other window', pinned: false, updatedAt: 99 }]), true);
 deq(cards(nb), ['Remote']);
 eq(DIALOG_RE.test(fs.readFileSync(path.join(ROOT, 'vendor/prompt-enhancer/prompt-enhancer-client.js'), 'utf8')), false);
 rt.destroy();
});
test('5. 9 error codes render title + cause + actions, eHttp across 9 locales, 0 stack leak', async () => {
 const dom = createSuiteDom({ initialText: 'error probe draft' }), { rt, calls } = createRuntime(dom);
 hotkey(dom); const h = hostOf(dom);
 for (const code of peI18n.ERROR_CODES) {
  await runEnhance(dom, h, calls, 'concise', { ok: false, errorCode: code, error: 'raw backend detail' });
  const notice = tid(h, 'notice');
  eq(dbg(rt).psState, 'open-error'); eq(notice.getAttribute('data-tone'), 'error');
  eq(notice.children[0].getAttribute('data-ps-error'), code);
  const [what, cause] = peI18n.errorText('en', code, dom.doc).split('|');
  eq(notice.children[0].children[0].textContent, what); eq(notice.children[0].children[1].textContent, cause);
  deq(notice.children[0].children[2].children.map((b) => b.getAttribute('data-ps-act')), ['retry', 'checkAi', 'close']);
  eq(notice.children[0].children[2].children.map((b) => b.textContent).join('|'), 'Retry|Check AI profile|Cancel');
  const text = notice.textContent;
  eq(/TypeError|ReferenceError|\bat \w+ \(/.test(text), false); eq(text.includes('raw backend detail'), false);
  eq(act(h, 'retry').getAttribute('data-ps-act'), 'retry');
 }
 eq(peI18n.ERROR_CODES.length, 9);
 ok(peI18n.ERROR_CODES.includes('insecure_http_blocked'));
 eq(peI18n.errorText('zh-CN', 'insecure_http_blocked', dom.doc), '远端 HTTP 被拦截。|改用 HTTPS 或开启允许 HTTP。');
 for (const loc of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'tr']) {
  const txt = peI18n.errorText(loc, 'insecure_http_blocked', dom.doc);
  const parts = txt.split('|');
  eq(parts.length, 2, `${loc} eHttp format`);
  ok(parts[0].length > 0 && parts[1].length > 0, `${loc} eHttp non-empty`);
  neq(txt, peI18n.CLIENT_TEXT[loc].failed);
  if (['en', 'es', 'fr', 'de', 'tr'].includes(loc)) eq(/[一-鿿]/.test(txt), false, `${loc} eHttp 0 Han`);
 }
 await runEnhance(dom, h, calls, 'concise', { ok: false, errorCode: 'not_a_real_code', error: 'x' });
 eq(tid(h, 'notice').children[0].getAttribute('data-ps-error'), 'provider_error');
 await runEnhance(dom, h, calls, 'concise', { ok: false, reason: 'rpc-timeout' });
 eq(tid(h, 'notice').children[0].getAttribute('data-ps-error'), 'timeout');
 eq(dom.editor.value, 'error probe draft');
 rt.destroy();
});
test('6. suggester bridge force/draft/context, snapshots, errors, degrade', async () => {
 const dom = createSuiteDom({ initialText: '' }), requests = [], subscribers = new Set();
 let snap = sugSnap({ updatedAt: 0 });
 const suggester = {
  requestSuggestions: async (opts) => { requests.push(opts); snap = { ...snap, status: 'loading', updatedAt: 1 }; return { ok: true, suggestions: [] }; },
  getSnapshot: () => ({ ...snap }),
  subscribe: (fn) => { subscribers.add(fn); return () => subscribers.delete(fn); },
 };
 dom.win.__agPrismSuggester = suggester;
 const { rt } = createRuntime(dom);
 hotkey(dom); const h = hostOf(dom), sb = notesPane(h); await tick();
 eq(requests.length, 1); eq(requests[0].force, false); eq(requests[0].draft, '');
 eq(typeof requests[0].contextText, 'string'); eq(subscribers.size, 1);
 act(h, 'refresh').click(); await tick(); eq(requests.at(-1).force, true);
 snap = sugSnap({ status: 'ready', suggestions: ['Try a retry queue', 'Add a timeout'], updatedAt: 2 });
 for (const fn of [...subscribers]) fn({ ...snap });
 deq(qa(sb, '.ag-ps-chip').map((n) => n.textContent), ['Try a retry queue', 'Add a timeout']);
 snap = sugSnap({ status: 'error', errorCode: 'rate_limited', error: 'slow down', updatedAt: 3 });
 for (const fn of [...subscribers]) fn({ ...snap });
 eq(q(sb, '.ag-ps-ntc').getAttribute('data-ps-error'), 'rate_limited');
 eq(q(sb, '.ag-ps-ntc').children[0].textContent, 'Rate limited.');
 deq(q(sb, '.ag-ps-ntc').children[2].children.map((b) => b.getAttribute('data-ps-act')), ['retry', 'checkAi', 'close']);
 suggester.requestSuggestions = async () => { throw new Error('bridge exploded'); };
 act(h, 'refresh').click(); await tick();
 eq(q(sb, '.ag-ps-ntc').getAttribute('data-ps-error'), 'network_error');
 eq(q(sb, '.ag-ps-ntc').children[0].textContent, 'Cannot reach service.');
 eq(/bridge exploded/.test(sb.textContent), false);
 rt.destroy();
 const dom2 = createSuiteDom({ initialText: '' }), { rt: rt2 } = createRuntime(dom2);
 hotkey(dom2); await tick();
 const sb2 = notesPane(hostOf(dom2));
 eq(q(sb2, '.ag-ps-guide').textContent, 'Suggestions off · Settings ->');
 rt2.applyNotes([{ id: 'p1', title: 'Pinned one', content: 'pinned body', pinned: true, updatedAt: 1 }]);
 deq(cards(sb2), ['Pinned one']);
 eq(dbg(rt2).psState, 'open-idle'); eq(dbg(rt2).psTab, 'notes');
 rt2.destroy();
});
test('7. shadow isolation, owned markers, zero-leak destroy, budgets', () => {
 const dom = createSuiteDom({ initialText: 'shadow draft', shadow: true }), { rt } = createRuntime(dom), host = hostOf(dom);
 eq(host.getAttribute('data-ag-prism-pe-owned'), '1'); eq(host.getAttribute('data-testid'), `${TID}suite`);
 ok(host.shadowRoot); eq(tid(dom.doc, 'panel'), null); eq(q(dom.doc, '#' + STYLE_ID), null);
 ok(q(host.shadowRoot, '#' + STYLE_ID));
 eq(tid(host.shadowRoot, 'btn').getAttribute('aria-label'), 'Enhance current prompt');
 eq(tid(dom.footer, 'controls'), null);
 eq(qa(dom.doc, `[data-testid="${TID}btn"]`).length, 0);
 eq(qa(host.shadowRoot, `[data-testid="${TID}btn"]`).length, 1);
 hotkey(dom); ok(tid(host.shadowRoot, 'panel')); eq(tid(dom.doc, 'panel'), null);
 tid(host.shadowRoot, 'close').click(); eq(dbg(rt).psState, 'collapsed');
 rt.destroy();
 eq(hostOf(dom), null); eq(q(dom.doc, `[data-testid^="${TID}"]`), null);
 eq(q(dom.doc, '#' + STYLE_ID), null);
 eq(dom.doc.documentElement.hasAttribute('data-ag-prism-prompt-enhancer'), false);
 eq(dom.win.listenerBalance, 0); eq(dom.win.domBusCount, 0);
 eq(dbg(rt).activeListeners, 0); eq(dbg(rt).entryCount, 0);
 const files = ['prompt-enhancer-i18n.js', 'prompt-enhancer-panel.js', 'prompt-enhancer-client.js'].map((n) => path.join('vendor/prompt-enhancer', n));
 for (const rel of [...files, 'test/prompt-suite-ui.test.mjs']) {
  const buf = fs.readFileSync(path.join(ROOT, rel)), txt = buf.toString('utf8');
  ok(buf.length <= 40960, `${rel} <= 40KB (${buf.length})`);
  ok(txt.split('\n').length <= 800, `${rel} <= 800 lines`);
  eq(txt.includes('\r'), false, `${rel} LF`);
  eq(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf, false, `${rel} no BOM`);
  if (rel.startsWith('test/')) continue;
  eq(HTML_WRITE_RE.test(txt), false); eq(txt.includes(HAS_SELECTOR), false);
 }
 const css = pePanel.SUITE_CSS;
 eq(/[^\x00-\x7f]/.test(css), false); eq(css.includes(HAS_SELECTOR), false);
 ok(css.length < 10233, `CSS ${css.length}`);
 const vars = [...new Set(css.match(/--[a-z0-9-]+/g) || [])];
 ok(vars.length >= 15);
 for (const v of vars) { ok(v.startsWith('--ag-prism-ps-')); ok(v.length > 8); }
 const compiled = builders.buildPromptEnhancerChannel({ promptEnhancer: 'on', language: 'en' }, { noCache: true });
 ok(Buffer.byteLength(compiled, 'utf8') <= 63500);
 eq(HTML_WRITE_RE.test(compiled), false); eq(compiled.includes(HAS_SELECTOR), false);
 for (const loc of ['en', 'es', 'fr', 'de', 'tr']) {
  for (const [k, v] of Object.entries(peI18n.CLIENT_TEXT[loc])) eq(/[一-鿿]/.test(v), false, `Han leaked in ${loc}.${k}`);
 }
 deq(Object.keys(peI18n.CLIENT_TEXT).sort(), ['de', 'en', 'es', 'fr', 'ja', 'ko', 'tr', 'zh-CN', 'zh-TW']);
});
test('8. P1-1 insert captures pre-write draft; restore returns prevDraft', async () => {
 const dom = createSuiteDom({ initialText: 'my real draft' });
 dom.win.__agPrismSuggester = stubSuggester(sugSnap({ status: 'ready', suggestions: ['a suggestion'] }));
 const { rt } = createRuntime(dom); hotkey(dom); await tick();
 act(hostOf(dom), 'useSuggestion', 'a suggestion').click();
 eq(dom.editor.value, 'a suggestion'); eq(rt.restoreDraft().ok, true); eq(dom.editor.value, 'my real draft');
 rt.destroy();
 const dom2 = createSuiteDom({ initialText: '' }); dom2.editor.remove();
 const lex = dom2.doc.createElement('div'); delete lex.value;
 lex.setAttribute('data-lexical-editor', 'true'); lex.setAttribute('contenteditable', 'true');
 lex.__lexicalTextContent = 'lexical prev draft'; dom2.rootBox.appendChild(lex);
 dom2.win.__agPrismSuggester = stubSuggester(sugSnap({ status: 'ready', suggestions: ['lexical suggestion'] }));
 const { rt: rt2 } = createRuntime(dom2); hotkey(dom2); await tick();
 act(hostOf(dom2), 'useSuggestion', 'lexical suggestion').click();
 eq(lex.__lexicalTextContent, 'lexical suggestion');
 eq(rt2.restoreDraft().ok, true); eq(lex.__lexicalTextContent, 'lexical prev draft');
 rt2.destroy();
});
test('9. P1-2 session isolation + replace conflict never overwrites draft', async () => {
 const dom = createSuiteDom({ initialText: 'draft A' }), { rt, calls } = createRuntime(dom);
 hotkey(dom); const h = hostOf(dom);
 await runEnhance(dom, h, calls, 'concise', { ok: true, enhanced: 'enhanced A' });
 eq(dbg(rt).historyCount, 1);
 dom.editor.value = 'user typed something new'; act(h, 'primary').click();
 eq(dom.editor.value, 'user typed something new');
 eq(tid(h, 'notice').textContent, peI18n.getClientText('en', dom.doc).replaceConflict);
 dom.conv.setAttribute('data-cascade-id', 'cid-other'); dom.editor.value = 'draft B';
 rt.sync(); eq(dbg(rt).historyCount, 0);
 rt.destroy();
});
test('10. P1-3 suggester sessionKey binding + soft codes never network_error', async () => {
 const { win, doc } = createSuiteDom({ initialText: '' }), pending = [];
 doc.hidden = false;
 Object.assign(win, { window: win, addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout, __agPrismSuggestCall: (raw) => pending.push(JSON.parse(raw)) });
 const ctx = vm.createContext(win);
 vm.runInContext(fs.readFileSync(path.join(ROOT, 'vendor/prompt-suggester/suggester-client.js'), 'utf8'), ctx);
 const rt = ctx.__agPrismSuggesterFactory({ window: win, document: doc });
 rt.applyConfig({ enabled: true, ttlMinutes: 15 });
 const ask = async (res) => { const p = rt.requestSuggestions({ force: true }); win.__agPrismSuggesterResolve(pending.at(-1).id, res); await p; return rt.getSnapshot(); };
 eq(typeof rt.getSnapshot().sessionKey, 'string');
 for (const code of ['empty-conversation', 'empty_conversation', 'no-clear-step', 'no_clear_step', 'no-suggestions', 'no_suggestions']) {
  const s = await ask({ ok: false, errorCode: code });
  neq(s.status, 'error'); neq(s.errorCode, 'network_error'); eq(s.suggestions.length, 0); eq(s.error, '');
 }
 let s = await ask({ ok: true, suggestions: [] });
 eq(s.status, 'ready'); eq(s.errorCode, '');
 s = await ask({ ok: false, errorCode: 'disabled' });
 eq(s.status, 'idle'); eq(s.errorCode, 'disabled'); neq(s.errorCode, 'network_error');
 s = await ask({ ok: false, errorCode: 'cancelled' });
 eq(s.status, 'idle'); eq(s.errorCode, 'cancelled');
 for (const code of ['no_profile', 'auth_failed', 'rate_limited', 'timeout', 'provider_error']) {
  const errS = await ask({ ok: false, errorCode: code });
  eq(errS.status, 'error'); eq(errS.errorCode, code);
 }
 rt.destroy();
});
test('11. P1-3 soft suggester codes render empty/guide, 0 error cards', async () => {
 for (const code of ['empty-conversation', 'empty_conversation', 'no-clear-step', 'no_clear_step', 'no-suggestions', 'no_suggestions', 'cancelled']) {
  const dom = createSuiteDom({ initialText: '' });
  dom.win.__agPrismSuggester = stubSuggester(sugSnap({ status: 'ready' }), { ok: false, suggestions: [], errorCode: code, error: '' });
  const { rt } = createRuntime(dom); hotkey(dom); await tick();
  eq(q(notesPane(hostOf(dom)), '.ag-ps-ntc'), null, `${code} 0 errors`);
  rt.destroy();
 }
 const dom = createSuiteDom({ initialText: '' });
 dom.win.__agPrismSuggester = stubSuggester(sugSnap({ errorCode: 'disabled' }), { ok: false, suggestions: [], errorCode: 'disabled', error: '' });
 const { rt } = createRuntime(dom); hotkey(dom); await tick();
 const sb = notesPane(hostOf(dom));
 eq(q(sb, '.ag-ps-ntc'), null); eq(q(sb, '.ag-ps-guide').textContent, 'Suggestions off · Settings ->');
 rt.destroy();
});
test('12. P1-4 notes version gate, updateOnly pin, notes_full keeps input', async () => {
 const { dom, rt, calls } = mkNotesDom({});
 hotkey(dom); const h = hostOf(dom); act(h, 'tab', 'notes').click(); await tick();
 eq(rt.applyNotes([{ id: 'v5', title: 'v5', content: 'c', pinned: false, updatedAt: 1 }], 5), true);
 eq(rt.applyNotes([{ id: 'v3', title: 'v3', content: 'c', pinned: false, updatedAt: 1 }], 3), false);
 deq(cards(h), ['v5']);
 eq(rt.applyNotes([{ id: 'v6', title: 'v6', content: 'c', pinned: false, updatedAt: 1 }], 6), true);
 deq(cards(h), ['v6']);
 eq(rt.applyNotes([{ id: 'legacy', title: 'legacy', content: 'c', pinned: false, updatedAt: 1 }]), true);
 act(h, 'notePin', 'legacy').click(); await tick();
 const pinCall = reqLast(calls, 'notes-upsert');
 eq(pinCall.payload.updateOnly, true); eq(pinCall.payload.id, 'legacy');
 rt.destroy();
 const { dom: dom2, rt: rt2, calls: calls2 } = mkNotesDom({ 'notes-upsert': { ok: false, errorCode: 'note_not_found', notes: [] }, 'notes-list': { ok: true, notes: [] } });
 hotkey(dom2); const h2 = hostOf(dom2); act(h2, 'tab', 'notes').click(); await tick();
 rt2.applyNotes([{ id: 'gone', title: 'gone', content: 'c', pinned: false, updatedAt: 1 }]);
 act(h2, 'notePin', 'gone').click(); await tick();
 eq(reqLast(calls2, 'notes-upsert').payload.updateOnly, true); deq(cards(h2), []);
 rt2.destroy();
 const { dom: dom3, rt: rt3 } = mkNotesDom({ 'notes-upsert': { ok: false, errorCode: 'notes_full', error: 'Notes are full.|Delete one first.' }, 'notes-list': { ok: true, notes: [] } });
 hotkey(dom3); const h3 = hostOf(dom3); act(h3, 'tab', 'notes').click(); await tick();
 act(h3, 'noteNew').click();
 tid(h3, 'note-title').value = 'keep my title'; tid(h3, 'note-body').value = 'keep my body';
 act(h3, 'noteSave').click(); await tick();
 eq(q(notesPane(h3), '.ag-ps-list').hidden, false);
 eq(tid(h3, 'note-title').value, 'keep my title'); eq(tid(h3, 'note-body').value, 'keep my body');
 assert.match(tid(h3, 'notice').textContent, /Notes are full\./);
 eq(DIALOG_RE.test(tid(h3, 'notice').textContent), false);
 rt3.destroy();
});
test('13. P1-5 0 .innerText reads + runtime reflow trap + destroy removes chunk callback', async () => {
 for (const rel of ['vendor/prompt-enhancer/prompt-enhancer-panel.js', 'vendor/prompt-enhancer/prompt-enhancer-client.js']) {
  eq(/\.innerText\b/.test(fs.readFileSync(path.join(ROOT, rel), 'utf8')), false, `${rel} 0 innerText`);
 }
 const dom = createSuiteDom({ initialText: '' }); dom.editor.remove();
 const ed = dom.doc.createElement('div'); delete ed.value;
 ed.setAttribute('data-lexical-editor', 'true'); ed.setAttribute('contenteditable', 'true'); ed.textContent = 'trap draft';
 let getterHits = 0;
 Object.defineProperty(ed, 'innerText', { configurable: true, get() { getterHits += 1; return 'TRAP'; } });
 dom.rootBox.appendChild(ed);
 dom.win.__agPrismSuggester = stubSuggester(sugSnap({ status: 'ready', suggestions: ['sug text'] }));
 const { rt } = createRuntime(dom, {}, (req) => {
  if (req.action === 'enhance') queueMicrotask(() => dom.win.__agPrismPromptEnhancerResolve(req.id, { ok: true, enhanced: 'enhanced trap' }));
 });
 eq(typeof dom.win.__agPrismPromptEnhancerChunk, 'function'); rt.sync();
 eq((await rt.triggerEnhancement()).ok, true); eq(ed.textContent, 'enhanced trap');
 eq(rt.restoreDraft().ok, true); eq(ed.textContent, 'trap draft');
 hotkey(dom); await tick(); act(hostOf(dom), 'tab', 'notes').click(); await tick();
 act(hostOf(dom), 'useSuggestion', 'sug text').click(); eq(ed.textContent, 'sug text');
 eq(rt.restoreDraft().ok, true); eq(ed.textContent, 'trap draft'); eq(getterHits, 0);
 rt.destroy();
 eq(dom.win.__agPrismPromptEnhancerChunk, undefined); eq(globalThis.__agPrismPromptEnhancerChunk, undefined);
});
test('14. P1-6 copy disabled on open-error with no output', async () => {
 const dom = createSuiteDom({ initialText: 'error probe' }), { rt, calls } = createRuntime(dom);
 hotkey(dom); const h = hostOf(dom);
 await runEnhance(dom, h, calls, 'concise', { ok: false, errorCode: 'rate_limited', error: 'x' });
 eq(dbg(rt).psState, 'open-error'); eq(tid(h, 'copy').disabled, true); eq(tid(h, 'replace').disabled, true);
 rt.destroy();
 const dom2 = createSuiteDom({ initialText: 'ok draft' }), { rt: rt2, calls: calls2 } = createRuntime(dom2);
 hotkey(dom2); const h2 = hostOf(dom2);
 await runEnhance(dom2, h2, calls2, 'concise', { ok: true, enhanced: 'a real enhanced result' });
 eq(tid(h2, 'copy').disabled, false);
 rt2.destroy();
});
test('15. Step1 mount firstChild/.surface-composer z:1, frost dismiss avoidance pill + top-dock panel + ResizeObserver', async () => {
 const ROList = [], dom = createSuiteDom({ initialText: '', shadow: true });
 dom.win.ResizeObserver = class {
  constructor(cb) { this.cb = cb; this.els = new Set(); ROList.push(this); }
  observe(el) { this.els.add(el); } unobserve(el) { this.els.delete(el); } disconnect() { this.els.clear(); this.disconnected = true; }
 };
 const surf = dom.makeEl('div'); surf.className = 'surface-composer';
 surf._rect = { left: 386, width: 768, height: 80, top: 890, right: 1154 };
 const snow = dom.makeEl('div'); snow.className = 'holiday-snow-overlay';
 const dismissBtn = dom.makeEl('button');
 dismissBtn.setAttribute('data-testid', 'holiday-frost-dismiss-button');
 dismissBtn.style.opacity = '0';
 dismissBtn._rect = { left: 394, right: 486, width: 92, height: 24 };
 dom.editor.remove(); surf.appendChild(snow); surf.appendChild(dismissBtn); surf.appendChild(dom.editor); dom.rootBox.appendChild(surf);
 eq(/:host,\.ag-ps-root\{[^}]*z-index:1\b/.test(pePanel.SUITE_CSS), true);
 eq(/\.ag-ps-tab\{[^}]*height:24px[^}]*border-radius:999px[^}]*writing-mode:horizontal-tb/.test(pePanel.SUITE_CSS), true);
 eq(pePanel.SUITE_CSS.includes('vertical-rl'), false);
 const { rt } = createRuntime(dom), host = hostOf(dom), sr = host.shadowRoot, tabBtn = tid(sr, 'btn');
 eq(host.parentNode, surf); eq(surf.firstChild, host); eq(surf.style.position, 'relative');
 eq(host.getAttribute('data-ps-dock-mode'), 'top'); eq(host.hasAttribute('data-ps-side'), false);
 eq(tid(sr, 'side'), null); eq(act(sr, 'sideToggle'), undefined);
 eq(ROList[0].els.has(dismissBtn), true);
 eq(tabBtn.style.left, '108px'); eq(tabBtn.style.bottom, 'calc(100% + 6px)');
 hotkey(dom);
 const panel = tid(sr, 'panel');
 eq(panel.style.left, '0px'); eq(panel.style.bottom, 'calc(100% + 14px)');
 ok(parseInt(panel.style.width, 10) <= Math.min(768, 440)); eq(panel.style.width, '440px');
 dismissBtn.hidden = true; dismissBtn.click(); await tick();
 eq(tabBtn.style.left, '10px');
 dismissBtn.hidden = false; rt.sync(); eq(tabBtn.style.left, '108px');
 dismissBtn.remove(); rt.sync(); eq(tabBtn.style.left, '10px');
 dom.win.innerWidth = 500; surf._rect = { width: 360, height: 80, top: 400, left: 20, right: 380 };
 ROList[0].cb(); await tick();
 eq(host.getAttribute('data-ps-dock-mode'), 'top');
 eq(panel.style.left, '0px'); eq(panel.style.bottom, 'calc(100% + 14px)');
 ok(parseInt(panel.style.width, 10) <= Math.min(360, 440)); eq(panel.style.width, '360px');
 rt.destroy(); eq(surf.style.position, ''); eq(ROList[0].disconnected, true); eq(dom.win.listenerBalance, 0);
});
test('16. Step1 allowReturnFocus 5 paths, openDockAiTab, live Start Enhance state, cold-start refresh', async () => {
 const focusCalls = [], shuttleCalls = [], dockCalls = [], dom = createSuiteDom({ initialText: '', shadow: true });
 dom.win.__agPrismStrictInputFocus = { allowReturnFocus: (d, el, ms) => focusCalls.push({ d, el, ms }) };
 dom.win.__agPrismDockShuttle = { open: (opts) => { shuttleCalls.push(opts); return true; } };
 dom.win.__agPrismSuggester = stubSuggester(sugSnap({ status: 'ready', suggestions: ['sug prompt'] }));
 const { rt, calls } = createRuntime(dom, {}, (req) => {
  const reply = (res) => dom.win.__agPrismPromptEnhancerResolve(req.id, res);
  if (req.action === 'get-config') queueMicrotask(() => reply({ ok: true, enabled: true }));
  if (req.action === 'notes-list') queueMicrotask(() => reply({ ok: true, notes: [{ id: 'n1', title: 'N1', content: 'note body', pinned: false, updatedAt: 1 }] }));
 });
 await tick(); await tick();
 eq(calls.some((c) => c.action === 'get-config'), true); eq(calls.some((c) => c.action === 'notes-list'), true); eq(dbg(rt).notesCount, 1);
 hotkey(dom); const sr = hostOf(dom).shadowRoot;
 eq(sr.querySelector('h4')?.textContent, 'Suggestions');
 act(sr, 'tab', 'enhance').click(); eq(tid(sr, 'replace').disabled, true);
 setDraft(dom.editor, 'typed live draft'); eq(tid(sr, 'replace').disabled, false);
 act(sr, 'primary').click(); await tick();
 replyLast(dom, calls, 'enhance', { ok: false, errorCode: 'no_profile' }); await tick();
 act(sr, 'checkAi').click(); deq(shuttleCalls.at(-1), { tab: 'ai', fieldId: 'ai-profiles-section' });
 act(sr, 'tab', 'notes').click(); act(sr, 'noteInsert', 'n1').click();
 eq(dom.editor.value, 'note body'); ok(focusCalls.length >= 2);
 hotkey(dom); act(sr, 'useSuggestion', 'sug prompt').click(); eq(dom.editor.value, 'sug prompt');
 hotkey(dom); act(sr, 'tab', 'enhance').click(); act(sr, 'primary').click(); await tick();
 replyLast(dom, calls, 'enhance', { ok: true, enhanced: 'better prompt' }); await tick();
 act(sr, 'primary').click(); eq(dom.editor.value, 'better prompt');
 hotkey(dom); act(sr, 'restore').click(); eq(dom.editor.value, 'sug prompt');
 ok(focusCalls.length >= 5); ok(focusCalls.every((c) => c.d === dom.doc && c.el === dom.editor && c.ms === 250));
 delete dom.win.__agPrismDockShuttle; dom.win.__agPrismDock = { open: (opts) => { dockCalls.push(opts); return true; } };
 dom.win.__agPrismSuggester = stubSuggester(sugSnap({ errorCode: 'disabled' }));
 hotkey(dom); act(sr, 'tab', 'notes').click(); act(sr, 'openSuggestSettings').click();
 deq(dockCalls.at(-1), { tab: 'ai' });
 rt.destroy();
});