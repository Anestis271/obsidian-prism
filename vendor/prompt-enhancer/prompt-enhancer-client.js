// Obsidian Prism — Ch23 Prompt Enhancer Client（三页签状态机 / RPC 桥 / 便签 CRUD / 流式防竞态 / 草稿还原）
// 单一来源：样式 / DOM / 主题 / 定位 / 宿主发现归 panel.js，文案与错误码归 i18n.js
(function (root) {
 'use strict';
 const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
 if (!G) return;
 const MAX_REQUEST_CHARS = 10000, UNDO_STORAGE_KEY = 'agPrism.promptEnhancer.undo.v1', UNDO_TTL_MS = 15 * 60 * 1000;
 const MAX_UNDO_ENTRIES = 24, DEFAULT_RPC_TIMEOUT_MS = 65000, UNDO_TOAST_MS = 5000, MAX_HISTORY = 5, RECENT_TURNS = 3;
 const STYLE_ID = 'ag-prism-prompt-enhancer-css', HTML_ATTR = 'data-ag-prism-prompt-enhancer';
 const BINDING_NAME = '__agPrismPromptEnhancerCall', TID = 'prism-prompt-enhancer-';
 // @host-compat composerEditor / composerFooter / conversationView (src/compat/host-selectors.cjs)
 const T = (fn) => { try { return fn(); } catch {} }, isFn = (v) => typeof v === 'function', isStr = (v) => typeof v === 'string';
 const panelApi = () => G.__agPrismPromptEnhancerPanelFactory || (typeof require === 'function' ? T(() => require('./prompt-enhancer-panel.js')) : null) || {};
 const resolveCascadeId = (doc, rootEl, edEl) => panelApi().resolveCascadeId(doc, rootEl, edEl);
 const extractContext = (doc, rootEl, limit) => panelApi().extractContext(doc, rootEl, limit);
 const sanitizeEnhancedText = (raw) => T(() => panelApi().sanitizeEnhancedText(raw)) || '';
 const normCmp = (v) => (isStr(v) ? v.replace(/\u00a0/g, ' ').replace(/\r\n?/g, '\n') : ''), sameEditorText = (a, b) => normCmp(a) === normCmp(b);
 const stop = (ev) => { ev?.preventDefault?.(); ev?.stopPropagation?.(); };
 function createBridge(win) {
  let seq = 0, disposed = false;
  const pending = new Map();
  const resolve = (id, res) => {
   const e = pending.get(Number(id));
   if (!e) return false;
   pending.delete(Number(id)); clearTimeout(e.timer); e.resolve(res);
   return true;
  };
  const call = (action, payload, timeoutMs) => {
   if (disposed) return Promise.resolve({ ok: false, reason: 'bridge-disposed' });
   const fn = (win && isFn(win[BINDING_NAME])) ? win[BINDING_NAME] : G[BINDING_NAME];
   if (!isFn(fn)) return Promise.resolve({ ok: false, reason: 'bridge-offline' });
   const id = ++seq, ms = typeof timeoutMs === 'number' && timeoutMs > 0 ? timeoutMs : DEFAULT_RPC_TIMEOUT_MS;
   return new Promise((resFn) => {
    const timer = setTimeout(() => { pending.delete(id); resFn({ ok: false, reason: 'rpc-timeout' }); }, ms);
    timer?.unref?.(); pending.set(id, { resolve: resFn, timer });
    try { fn(JSON.stringify({ id, action, payload: payload || {} })); }
    catch (err) { clearTimeout(timer); pending.delete(id); resFn({ ok: false, reason: 'rpc-throw', error: String(err?.message || err) }); }
   });
  };
  const clearPending = (reason = 'cancelled') => {
   for (const [, e] of pending) { clearTimeout(e.timer); T(() => e.resolve({ ok: false, reason })); }
   pending.clear();
  };
  return { call, resolve, clearPending, dispose: () => { disposed = true; clearPending('bridge-disposed'); } };
 }
 const readEditor = (ed) => panelApi().readEditor(ed);
 // 三级写回：Lexical -> execCommand -> textContent（成功绝不回落）
 function writeEditor(doc, win, ed, text) {
  if (!ed || !isStr(text)) return false;
  T(() => ed.focus?.());
  if (isStr(ed.value)) {
   ed.value = text;
   T(() => { ed.selectionStart = ed.selectionEnd = text.length; });
   T(() => { const Ev = win?.Event || (typeof Event !== 'undefined' ? Event : null); isFn(Ev) && ed.dispatchEvent?.(new Ev('input', { bubbles: true })); });
   return true;
  }
  const selAll = () => T(() => {
   const sel = isFn(doc?.getSelection) ? doc.getSelection() : isFn(win?.getSelection) ? win.getSelection() : null;
   if (!isFn(doc?.createRange) || !isFn(sel?.removeAllRanges) || !isFn(sel?.addRange)) return false;
   const r = doc.createRange(); r.selectNodeContents(ed); sel.removeAllRanges(); sel.addRange(r);
   return true;
  });
  if (T(() => {
   const lex = ed.__lexicalEditor;
   if (!lex?._commands || !isFn(lex.dispatchCommand)) return false;
   const cmds = {};
   for (const c of lex._commands.keys()) cmds[c?.type] = c;
   const sCmd = cmds.SELECT_ALL_COMMAND, rCmd = cmds.REMOVE_TEXT_COMMAND, iCmd = cmds.CONTROLLED_TEXT_INSERTION_COMMAND;
   if (!iCmd) return false;
   T(() => lex.focus?.());
   selAll();
   let handled;
   const run = () => {
    if (sCmd) lex.dispatchCommand(sCmd, undefined);
    if (rCmd) lex.dispatchCommand(rCmd, undefined);
    handled = lex.dispatchCommand(iCmd, text);
   };
   if (isFn(lex.update)) lex.update(run, { discrete: true }); else run();
   return handled !== false && sameEditorText(readEditor(ed), text);
  })) return true;
  if (T(() => isFn(doc?.execCommand) && selAll() && (T(() => doc.execCommand('selectAll', false)), doc.execCommand('insertText', false, text)))) return true;
  return Boolean(T(() => {
   ed.textContent = text;
   if ('__lexicalTextContent' in ed) T(() => { ed.__lexicalTextContent = text; });
   const Ev = win?.InputEvent || win?.Event || (typeof InputEvent !== 'undefined' ? InputEvent : typeof Event !== 'undefined' ? Event : null);
   isFn(Ev) && ed.dispatchEvent?.(new Ev('input', { bubbles: true, data: text, inputType: 'insertReplacementText' }));
   return true;
  }));
 }
 function normalizeConfig(next, prev) {
  const base = prev || { enabled: false, lang: 'auto', includeRecentContext: false, recentContextCount: 1, profileId: '', model: '' };
  if (!next || typeof next !== 'object') return { ...base };
  const pick = (key, ...cands) => cands.find(isStr) ?? base[key];
  const cnt = Number(next.recentContextCount);
  return {
   enabled: typeof next.enabled === 'boolean' ? next.enabled : next.promptEnhancer !== undefined ? next.promptEnhancer === 'on' || next.promptEnhancer === true : base.enabled,
   lang: pick('lang', next.lang, next.language),
   includeRecentContext: typeof next.includeRecentContext === 'boolean' ? next.includeRecentContext : base.includeRecentContext,
   recentContextCount: Number.isFinite(cnt) ? Math.max(0, Math.min(12, Math.round(cnt))) : base.recentContextCount,
   profileId: pick('profileId', next.profileId),
   model: pick('model', next.model, next.modelOverride),
  };
 }
 function createRuntime(env = {}) {
  const win = env.window || env.win || G, doc = env.document || env.doc || win?.document || null;
  const panel = panelApi();
  if (!doc || !isFn(panel.mkEl)) return null;
  const nowMs = isFn(env.now) ? env.now : () => (isFn(win?.Date?.now) ? win.Date.now() : Date.now());
  const ownedBridge = !env.bridge && !isFn(env.call) ? createBridge(win) : null;
  if (ownedBridge) for (const tg of [win, G]) T(() => { tg.__agPrismPromptEnhancerBridge = ownedBridge; tg.__agPrismPromptEnhancerResolve = ownedBridge.resolve; });
  const callBridge = (a, p, ms) => isFn(env.bridge?.call) ? Promise.resolve(env.bridge.call(a, p, ms)) : isFn(env.call) ? Promise.resolve(env.call(a, p, ms)) : ownedBridge.call(a, p, ms);
  const getI18n = () => env.i18n || win?.__agPrismPromptEnhancerI18n || G.__agPrismPromptEnhancerI18n || null;
  const getLabels = () => T(() => getI18n().getClientText(cfg.lang, doc)) || {};
  const errorText = (code) => T(() => getI18n().errorText(cfg.lang, code, doc)) || '';
  const isKnownErrorCode = (code) => Boolean(getI18n()?.ERROR_CODES?.includes?.(String(code || '')));
  const getStorage = () => env.sessionStorage || T(() => win?.sessionStorage) || null;
  const isFresh = (at, now) => Number.isFinite(at) && now - at <= UNDO_TTL_MS && at - now <= 60000;
  let destroyed = false, active = false, initialized = false, reqSeq = 0;
  let activeReq = null, domBusUnsub = null, activeListeners = 0, suite = null, undoTimer = 0, copyTimer = 0;
   let uiState = 'collapsed', uiTab = 'suggest', uiView = 'diff', uiPreset = 'concise';
  let uiHistory = [], uiHistoryIdx = 0, uiStream = '', uiNotes = [], uiQuery = '', uiEditorOpen = false, uiHint = false;
  let uiNotice = '', uiTone = '', uiErrorCode = '', uiToast = '', uiUndo = null, uiUnsub = null, uiSuggestFault = false;
  let uiSessionKey = '', notesVersion = 0;
  const uiScroll = { suggest: 0, notes: 0, enhance: 0 };
  let uiSuggest = { enabled: false, status: 'idle', suggestions: [], errorCode: '', error: '', updatedAt: 0 };
  let cfg = normalizeConfig(env.config || null, null);
  const entries = new Map(), undoMap = new Map(), cleanups = [];
  // P1-5：流式回调精确引用
  const chunkHandler = onChunk;
  const getSuggester = () => win?.__agPrismSuggester || G.__agPrismSuggester || null;
  const cidOf = (e) => { const c = e?.editor ? resolveCascadeId(doc, e.root, e.editor) : ''; if (e) e.cascadeId = c; return c; };
  // P1-3：空态 / 关闭 / 取消非故障
  const SOFT_SUGGEST = new Set(['empty-conversation', 'no-clear-step', 'no-suggestions', 'disabled', 'cancelled']);
  const normSuggestCode = (code) => String(code || '').replace(/_/g, '-');
  const resetSuggest = () => { uiSuggest = normSuggest({ ...uiSuggest, errorCode: 'cancelled' }); };
  const normSuggest = (s) => { const c = normSuggestCode(s.errorCode); return SOFT_SUGGEST.has(c) ? { ...s, enabled: c !== 'disabled' && s.enabled, status: c === 'disabled' || c === 'cancelled' ? 'idle' : 'ready', suggestions: [], errorCode: c === 'disabled' ? c : '', error: '' } : s; };
  const readSuggestSnap = () => { const sg = getSuggester(); return sg && isFn(sg.getSnapshot) ? T(() => sg.getSnapshot()) : null; };
  // P1-3：快照 sessionKey（存在时）必须等于当前编辑器会话
  const suggestSessionOk = (cid = cidOf(activeEntry())) => { const sk = readSuggestSnap()?.sessionKey; return !isStr(sk) || sk === cid; };
   function trackListener(target, event, handler, options, bucket = cleanups) {
   if (!isFn(target?.addEventListener) || !isFn(handler)) return () => {};
   target.addEventListener(event, handler, options);
   activeListeners += 1;
   let removed = false;
   const off = () => {
    if (removed) return;
    removed = true; activeListeners = Math.max(0, activeListeners - 1);
    T(() => target.removeEventListener?.(event, handler, options));
   };
   bucket.push(off);
   return off;
  }
  const flushListeners = () => { while (cleanups.length) T(cleanups.pop()); };
  // ---------- sessionStorage undo 仓 ----------
  function readUndoStore() {
   const st = getStorage();
   if (!isFn(st?.getItem)) return {};
   return T(() => {
    const parsed = JSON.parse(st.getItem(UNDO_STORAGE_KEY) || 'null');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const now = nowMs(), out = {};
    for (const [cid, r] of Object.entries(parsed)) {
     const at = Number(r?.at);
     if (isStr(r?.original) && isStr(r?.enhanced) && isFresh(at, now)) out[cid] = { original: r.original, enhanced: r.enhanced, at };
    }
    return out;
   }) || {};
  }
  function writeUndoStore(store) {
   const st = getStorage();
   if (!isFn(st?.setItem)) return;
   const pairs = Object.entries(store || {}).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, MAX_UNDO_ENTRIES);
   T(() => { pairs.length ? st.setItem(UNDO_STORAGE_KEY, JSON.stringify(Object.fromEntries(pairs))) : st.removeItem?.(UNDO_STORAGE_KEY); });
  }
  function saveUndo(cid, original, enhanced) {
   if (!cid) return;
   const rec = { original, enhanced, at: nowMs(), sessionKey: cid };
   undoMap.set(cid, rec);
   while (undoMap.size > MAX_UNDO_ENTRIES) undoMap.delete(undoMap.keys().next().value);
   const store = readUndoStore(); store[cid] = rec; writeUndoStore(store);
  }
  function deleteUndo(cid) {
   if (!cid) return;
   undoMap.delete(cid);
   const store = readUndoStore();
   if (cid in store) { delete store[cid]; writeUndoStore(store); }
  }
  function getUndo(cid) {
   if (!cid) return null;
   const now = nowMs(), mem = undoMap.get(cid);
   if (mem) { if (isFresh(mem.at, now)) return mem; undoMap.delete(cid); }
   const p = readUndoStore()[cid];
   if (p) { undoMap.set(cid, p); return p; }
   return null;
  }
  const setRestoreVis = (e, vis) => { if (e?.restoreBtn) { panel.setHidden(e.restoreBtn, !vis); if (vis) e.restoreBtn.disabled = false; } };
  function syncEntryBtn(e) {
   if (!e?.enhanceBtn) return;
   const l = getLabels(), ld = Boolean(activeReq && activeReq.root === e.root);
     panel.setHidden(e.controlsEl, Boolean(suite?.useShadow));
   const tip = ld ? l.cancel : l.buttonTitle;
   for (const [k, v] of [['data-loading', ld ? '1' : '0'], ['aria-busy', String(ld)], ['title', tip], ['aria-label', tip]]) e.enhanceBtn.setAttribute(k, v);
   e.enhanceBtn.textContent = ld ? l.loading : l.button;
   for (const k of ['title', 'aria-label']) e.restoreBtn.setAttribute(k, l.restoreTitle);
   e.restoreBtn.textContent = l.restore;
  }
  function hydrateUndo(e) {
   if (!e?.editor) return;
   const cid = cidOf(e);
   const hasMem = undoMap.has(cid), rec = getUndo(cid);
   if (!rec || (!hasMem && !sameEditorText(readEditor(e.editor), rec.enhanced))) { if (rec && !hasMem) undoMap.delete(cid); setRestoreVis(e, false); return; }
   setRestoreVis(e, true);
  }
  // ---------- 状态机 ----------
  const isOpen = () => uiState !== 'collapsed';
  const activeEntry = () => entries.values().next().value || null;
  const anchorEl = () => activeEntry()?.root || null;
  function renderSuite() {
   if (destroyed || !suite) return;
   const e = activeEntry(), cid = cidOf(e);
   // P1-2：切会话隔离预览历史
   if (cid !== uiSessionKey) { uiSessionKey = cid; uiHistory = []; uiHistoryIdx = 0; uiStream = ''; }
   const snap = readSuggestSnap(), sg = getSuggester();
   if (snap && !uiSuggestFault) {
    if (isStr(snap.sessionKey) && snap.sessionKey !== cid) resetSuggest(); else uiSuggest = normSuggest({ ...uiSuggest, ...snap });
   }
   suite.render({
    labels: getLabels(), state: uiState, tab: uiTab, view: uiView, preset: uiPreset,
    includeRecentContext: Boolean(cfg.includeRecentContext),
    canRestore: Boolean(e && getUndo(cid)),
    notice: uiNotice, noticeTone: uiTone, errorCode: uiErrorCode, errorText: uiErrorCode ? errorText(uiErrorCode) : '',
    notes: uiNotes, noteQuery: uiQuery, noteEditorOpen: uiEditorOpen, noteHint: uiHint, toast: uiToast,
    history: uiHistory, historyIdx: uiHistoryIdx, streamText: uiStream,
    suggest: {
     enabled: Boolean(sg && uiSuggest.enabled), status: uiSuggest.status, suggestions: uiSuggest.suggestions || [],
     errorCode: uiSuggest.errorCode, errorText: uiSuggest.status === 'error' ? errorText(uiSuggest.errorCode) : '',
    },
   });
  }
  function setUiState(next) {
   if (destroyed) return;
   uiState = next;
   const h = suite?.els?.host;
   h?.setAttribute?.('data-ps-state', next);
   h?.setAttribute?.('data-ps-tab', uiTab);
   renderSuite();
  }
  function mountSuite() {
   if (destroyed || suite || !cfg.enabled || !isFn(panel.createSuite)) return;
   suite = panel.createSuite({ doc, win, trackListener, cleanups, onAction: handleAction });
   if (!suite) return;
   suite.mount(doc, uiTab); suite.positionTo(anchorEl(), win);
   renderSuite();
   for (const e of entries.values()) syncEntryBtn(e);
  }
  function unmountSuite() {
   clearTimeout(undoTimer); undoTimer = 0;
   clearTimeout(copyTimer); copyTimer = 0;
   if (uiUnsub) { const u = uiUnsub; uiUnsub = null; T(u); }
   T(() => suite?.unmount());
   suite = null; uiUndo = null; uiToast = ''; uiState = 'collapsed';
  }
  function collapseSuite(refocus) {
   if (destroyed || !suite) return;
   uiScroll[uiTab] = suite.els.panel.scrollTop || uiScroll[uiTab] || 0;
   suite.setPanelOpen(false);
   setUiState('collapsed');
   suite.positionTo(anchorEl(), win);
   if (refocus) T(() => activeEntry()?.editor?.focus?.());
  }
  function openSuite(tabId) {
   if (destroyed || !suite || !cfg.enabled) return;
   const e = activeEntry();
   // 语境落地：空草稿进「建议」，非空进「增强」
   uiTab = tabId || (e?.editor && readEditor(e.editor).trim() ? 'enhance' : 'suggest');
   suite.setPanelOpen(true);
   setUiState(uiHistory.length ? 'open-review' : 'open-idle');
   suite.positionTo(anchorEl(), win);
   T(() => { if (suite) suite.els.panel.scrollTop = uiScroll[uiTab] || 0; });
   if (uiTab === 'suggest') { void refreshSuggestions(false); if (!uiNotes.length) void loadNotes(); }
   if (uiTab === 'notes') void loadNotes();
  }
  function setTab(id) {
   if (destroyed || !suite || !isOpen()) return;
   uiScroll[uiTab] = suite.els.panel.scrollTop || 0;
   uiTab = id; uiErrorCode = '';
   setUiState(uiState);
   T(() => { if (suite) suite.els.panel.scrollTop = uiScroll[id] || 0; });
   if (id === 'suggest') void refreshSuggestions(false);
   if (id === 'notes') void loadNotes();
  }
  const scheduleLayout = () => suite?.schedulePosition(anchorEl(), win);
   const showNotice = (text, tone) => { uiNotice = text || ''; uiTone = tone || 'warn'; uiErrorCode = ''; if (suite) renderSuite(); };
   const reveal = (state) => { if (suite) { if (isOpen()) setUiState(state); else openSuite('enhance'); } };
  // ---------- 动作表 ----------
  function handleAction(act, arg) {
   if (destroyed || !suite) return;
     if (act === 'input:search') { uiQuery = String(arg || ''); renderSuite(); return; }
   if (act === 'input:title' || act === 'input:body') { if (uiHint) { uiHint = false; renderSuite(); } return; }
   const rerun = () => { uiErrorCode = ''; void triggerEnhancement({ preset: uiPreset, preview: true }); };
   const actions = {
    toggle: () => (isOpen() ? collapseSuite(true) : openSuite()),
    close: () => collapseSuite(true),
    tab: () => setTab(arg),
    restore: () => { restoreDraft(); collapseSuite(true); },
    refresh: () => { void refreshSuggestions(true); },
    preset: () => { uiPreset = arg; void triggerEnhancement({ preset: arg, preview: true }); },
    ctxToggle: () => toggleRecentContext(),
    diffToggle: () => { uiView = uiView === 'diff' ? 'clean' : 'diff'; renderSuite(); },
    copy: () => copyActive(),
    regen: rerun, retry: rerun,
    primary: () => onPrimaryAction(),
    step: () => stepHistory(Number(arg) || 0),
    undo: () => { void undoDelete(); },
    useSuggestion: () => insertIntoComposer(arg),
    noteNew: () => openNoteEditor(false),
    noteDraft: () => openNoteEditor(true),
    noteSave: () => { void saveNote(); },
    noteCancel: () => { uiEditorOpen = false; uiHint = false; renderSuite(); },
    clearSearch: () => { uiQuery = ''; renderSuite(); },
    notePin: () => { void togglePin(arg); },
    noteInsert: () => { const n = uiNotes.find((x) => x.id === arg); if (n) insertIntoComposer(String(n.content || '')); },
    noteDelete: () => { void deleteNote(arg); },
    checkAi: () => { void callBridge('get-config', {}, 6000).catch(() => {}); },
   };
   actions[act]?.();
  }
  // ---------- 便签 CRUD ----------
  // P1-4：单调版本门控
  function applyNotes(next, version) {
   const v = Number(version);
   if (!Array.isArray(next) || (Number.isFinite(v) && v < notesVersion)) return false;
   if (Number.isFinite(v)) notesVersion = v;
   uiNotes = next;
   renderSuite();
   return true;
  }
  // P1-4：满载保留编辑器与输入
  function notesFault(res) {
   uiEditorOpen = true; uiHint = true; uiTone = 'warn'; uiErrorCode = '';
   uiNotice = String(res?.error || getLabels().tooLong || '').split('|')[0];
   if (suite) renderSuite();
  }
  async function notesCall(action, payload) {
   const res = await callBridge(action, payload, 8000);
   if (destroyed) return res;
   if (res?.ok && Array.isArray(res.notes)) applyNotes(res.notes, res.version);
   else if (res?.errorCode === 'notes_full') notesFault(res);
   return res;
  }
  const loadNotes = () => (destroyed || !cfg.enabled ? Promise.resolve() : notesCall('notes-list', {}));
  function openNoteEditor(fromDraft) {
   const els = suite?.els, e = activeEntry();
   if (!els) return;
   uiEditorOpen = true; uiHint = false; uiNotice = '';
   els.noteTitle.value = '';
   els.noteBody.value = fromDraft && e?.editor ? readEditor(e.editor) : '';
   renderSuite();
   T(() => els.noteBody.focus?.());
  }
  async function saveNote() {
   const els = suite?.els;
   if (!els || destroyed) return;
   const title = String(els.noteTitle.value || '').trim(), content = String(els.noteBody.value || '').trim();
   if (!title && !content) { uiHint = true; renderSuite(); return; }
   const res = await notesCall('notes-upsert', { title: title || content.slice(0, 48), content: content || title, pinned: false });
   if (destroyed || !res?.ok) return;
   if (!Array.isArray(res.notes) && res.note) applyNotes([res.note, ...uiNotes], res.version);
   uiEditorOpen = false; uiHint = false; uiNotice = '';
   renderSuite();
  }
  async function togglePin(id) {
   const n = uiNotes.find((x) => x.id === id);
   if (!n) return;
   // P1-4：updateOnly 不重建
   const res = await notesCall('notes-upsert', { id: n.id, title: String(n.title || '').trim(), content: String(n.content || '').trim(), pinned: !n.pinned, updateOnly: true });
   if (!destroyed && !res?.ok && res?.errorCode === 'note_not_found') { uiNotes = uiNotes.filter((x) => x.id !== id); void loadNotes(); renderSuite(); }
  }
  async function deleteNote(id) {
   const index = uiNotes.findIndex((x) => x.id === id);
   if (index < 0) return;
   const note = uiNotes[index];
   uiNotes = uiNotes.filter((x) => x.id !== id);
   uiUndo = { note, index };
   uiToast = `${getLabels().nDeleted}: ${note.title || ''}`;
   clearTimeout(undoTimer);
   undoTimer = setTimeout(() => { undoTimer = 0; uiUndo = null; uiToast = ''; if (!destroyed) renderSuite(); }, UNDO_TOAST_MS);
   undoTimer?.unref?.();
   renderSuite();
   await notesCall('notes-delete', { id });
  }
  async function undoDelete() {
   const pending = uiUndo;
   uiUndo = null; uiToast = '';
   clearTimeout(undoTimer); undoTimer = 0;
   if (!pending) { renderSuite(); return; }
   const res = await notesCall('notes-restore', { note: pending.note, index: pending.index });
   if (!destroyed && !res?.ok) applyNotes([...uiNotes.slice(0, pending.index), pending.note, ...uiNotes.slice(pending.index)]);
  }
  // ---------- 输入框写回 ----------
  // P1-1：先捕获旧草稿再写回
  function insertIntoComposer(text) {
   const e = activeEntry(), body = String(text || '');
   if (!e?.editor || !body) return false;
   const prevDraft = readEditor(e.editor), cid = cidOf(e);
   const ok = writeEditor(doc, win, e.editor, body);
   if (ok) { saveUndo(cid, prevDraft, body); setRestoreVis(e, true); }
   collapseSuite(true);
   return ok;
  }
  // ---------- Ch11 建议桥接 ----------
  async function refreshSuggestions(force) {
   const sg = getSuggester();
   if (!sg || !isFn(sg.requestSuggestions)) { renderSuite(); return; }
   if (isFn(sg.subscribe) && !uiUnsub) uiUnsub = sg.subscribe(() => { if (!destroyed) { uiSuggestFault = false; renderSuite(); } });
   uiSuggestFault = false; const e = activeEntry(), cid = cidOf(e), ctx = extractContext(doc, e?.root, 2);
   try {
    const r = await sg.requestSuggestions({ force: Boolean(force), draft: e?.editor ? readEditor(e.editor) : '', contextText: ctx.map((c) => c.text).join('\n') });
    if (r?.ok === false && SOFT_SUGGEST.has(normSuggestCode(r.errorCode))) uiSuggest = normSuggest({ ...uiSuggest, enabled: Boolean(sg), errorCode: r.errorCode });
   }
   catch { uiSuggestFault = true; uiSuggest = { ...uiSuggest, status: 'error', errorCode: 'network_error', error: 'request-failed' }; }
   // P1-3：迟到他会话响应丢弃并重拉
   if (destroyed) return;
   if (!suggestSessionOk(cid)) { resetSuggest(); void refreshSuggestions(false); return; }
   renderSuite();
  }
  // ---------- 历史 / 复制 / 主按钮 ----------
  function stepHistory(delta) {
   if (!uiHistory.length) return;
   const next = Math.max(0, Math.min(uiHistory.length - 1, uiHistoryIdx + delta));
   if (next === uiHistoryIdx) return;
   uiHistoryIdx = next;
   setUiState('open-review');
  }
  function copyActive() {
   const cur = uiHistory[uiHistoryIdx], els = suite?.els;
   if (!els || !cur) return;
   const nav = win?.navigator || (typeof navigator !== 'undefined' ? navigator : null);
   if (isFn(nav?.clipboard?.writeText)) void Promise.resolve(nav.clipboard.writeText(cur.enhanced)).catch(() => {});
   els.copyBtn.textContent = getLabels().copied;
   clearTimeout(copyTimer);
   copyTimer = setTimeout(() => { copyTimer = 0; if (!destroyed) renderSuite(); }, 1600);
   copyTimer?.unref?.();
  }
  function onPrimaryAction() {
   if (uiState === 'open-streaming') { cancelActiveRequest('user-cancel'); return; }
   const e = activeEntry();
   if (uiTab !== 'enhance') {
    if (!suggestSessionOk()) { resetSuggest(); void refreshSuggestions(false); renderSuite(); return; }
    const n = uiNotes.find((x) => x.pinned) || uiNotes[0];
    if (n) insertIntoComposer(String(n.content || ''));
    return;
   }
   const cur = uiHistory[uiHistoryIdx];
   // P1-2：绝不盲目 force
   if (cur && e?.editor && applyEnhanced(e, cur.original, sanitizeEnhancedText(cur.enhanced) || cur.enhanced, cur.sessionKey).ok) collapseSuite(true);
  }
  function toggleRecentContext() {
   cfg = { ...cfg, includeRecentContext: !cfg.includeRecentContext, recentContextCount: RECENT_TURNS };
   renderSuite();
   void callBridge('save-config', { includeRecentContext: cfg.includeRecentContext, recentContextCount: RECENT_TURNS }, 6000).catch(() => {});
  }
  function applyEnhanced(e, origSnap, enhanced, sessionKey) {
   if (!e?.editor) return { ok: false, reason: 'no-editor' };
   const l = getLabels(), cid = cidOf(e);
   if ((isStr(sessionKey) && sessionKey !== cid) || !sameEditorText(readEditor(e.editor), origSnap)) { showNotice(l.replaceConflict, 'warn'); return { ok: false, conflict: true, reason: 'draft-conflict' }; }
   if (!writeEditor(doc, win, e.editor, enhanced)) { showNotice(l.failed, 'error'); return { ok: false, reason: 'write-failed' }; }
   saveUndo(cid, origSnap, enhanced);
   setRestoreVis(e, true); showNotice(l.replaced, 'ok');
   return { ok: true, cascadeId: cid, original: origSnap, enhanced };
  }
  function cancelActiveRequest(reason) {
   if (!activeReq) return false;
   const req = activeReq; activeReq = null; req.cancelled = true;
   const e = entries.get(req.root);
   if (e) { syncEntryBtn(e); if (reason === 'user-cancel') showNotice(getLabels().cancelled, 'warn'); }
   if (req.id) void callBridge('cancel', { requestId: req.id, reason: reason || 'cancelled' }, 2500).catch(() => {});
   if (uiState === 'open-streaming') { uiStream = ''; setUiState(uiHistory.length ? 'open-review' : 'open-idle'); }
   return true;
  }
  function removeMountedEntry(rootEl) {
   const e = entries.get(rootEl);
   if (!e) return false;
   if (activeReq?.root === rootEl) cancelActiveRequest('unmounted');
   entries.delete(rootEl);
   for (const off of e.cleanups.splice(0)) T(off);
   T(() => e.controlsEl?.remove());
   if (e.didSetPosition && e.root?.style) T(() => { e.root.style.position = e.prevInlinePosition; });
   return true;
  }
   function mountEntry(rootEl, edEl) {
   const prev = entries.get(rootEl);
   if (prev) {
    prev.editor = edEl;
    if (prev.controlsEl && prev.controlsEl.isConnected !== false) { syncEntryBtn(prev); hydrateUndo(prev); return prev; }
    removeMountedEntry(rootEl);
   }
   const e = { root: rootEl, editor: edEl, ...panel.mountEntryAnchor(doc, win, rootEl), cleanups: [] };
   cidOf(e);
   const onPreventFocusLoss = (ev) => { ev?.preventDefault?.(); };
   const onEnhanceClick = (ev) => {
    stop(ev);
    if (activeReq && activeReq.root === e.root) { cancelActiveRequest('user-cancel'); return; }
    if (suite && isOpen()) { void triggerEnhancement({ entry: e, preset: uiPreset, preview: true }); return; }
    if (suite) { openSuite('enhance'); return; }
    void triggerEnhancement({ entry: e });
   };
   const onRestoreClick = (ev) => { stop(ev); restoreDraft({ entry: e }); };
   for (const [el, onClick] of [[e.enhanceBtn, onEnhanceClick], [e.restoreBtn, onRestoreClick]]) {
    trackListener(el, 'pointerdown', onPreventFocusLoss, undefined, e.cleanups);
    trackListener(el, 'click', onClick, undefined, e.cleanups);
   }
   entries.set(rootEl, e); syncEntryBtn(e); hydrateUndo(e);
   return e;
  }
  function reconcile() {
   if (destroyed || !cfg.enabled) return;
   const pairs = panel.discoverPairs(doc), live = new Set(pairs.map((p) => p.root));
   for (const r of [...entries.keys()]) if (!live.has(r) || r.isConnected === false) removeMountedEntry(r);
   for (const p of pairs) mountEntry(p.root, p.editor);
   if (pairs.length && !suite) mountSuite();
   scheduleLayout();
  }
  const getDomBus = () => win?.__agPrismDomBus || win?.__agDomBus || G.__agPrismDomBus || null;
  const isRelevantMutation = (m, bus) => !destroyed && cfg.enabled && panel.isForeignChildList(m, bus);
  function onDomMutations(muts) {
   if (destroyed || !cfg.enabled) return;
   const domBus = getDomBus();
   if (Array.isArray(muts) && muts.length && !muts.some((m) => isRelevantMutation(m, domBus))) return;
   reconcile();
  }
  function subscribeDom() {
   if (domBusUnsub || destroyed) return;
   const domBus = getDomBus(), obsOpts = { childList: true, subtree: true };
   if (isFn(domBus?.subscribe)) {
    domBusUnsub = domBus.subscribe('prompt-enhancer-dom', onDomMutations, {
     doc, win, priority: 'low', throttleMs: 120, ignoreEditor: true,
     observeOptions: obsOpts, filter: (m) => isRelevantMutation(m, domBus),
    });
    return;
   }
   const MO = win?.MutationObserver || G.MutationObserver || null, target = doc.documentElement || doc.body;
   if (isFn(MO) && target) {
    const fb = new MO(onDomMutations); fb.observe(target, obsOpts);
    domBusUnsub = () => T(() => fb.disconnect());
   }
  }
  const unsubscribeDom = () => { if (domBusUnsub) { const u = domBusUnsub; domBusUnsub = null; T(u); } };
  function onGlobalKeyDown(ev) {
   if (destroyed || !cfg.enabled || !ev) return;
   if (ev.key === 'Escape') { if (isOpen()) { ev.preventDefault?.(); collapseSuite(true); } else if (activeReq) cancelActiveRequest('user-cancel'); return; }
   if (ev.altKey && ev.shiftKey && String(ev.key || '').toLowerCase() === 'e') {
    ev.preventDefault?.();
    if (isOpen()) collapseSuite(true); else openSuite();
   }
  }
  function onGlobalPointerDown(ev) {
   if (destroyed || !cfg.enabled || !isOpen() || !suite) return;
   const host = suite.els.host, path = isFn(ev?.composedPath) ? ev.composedPath() : null;
   const inside = path && path.length ? path.some((n) => n === host || n === suite.els.mount) : Boolean(ev?.target && host.contains?.(ev.target));
   if (!inside) collapseSuite(false);
  }
  function activate() {
   if (destroyed || active) return;
   active = true;
   doc.documentElement?.setAttribute?.(HTML_ATTR, 'on');
   trackListener(doc, 'keydown', onGlobalKeyDown, true);
   trackListener(doc, 'pointerdown', onGlobalPointerDown, true);
   trackListener(win, 'resize', scheduleLayout, true);
   subscribeDom(); reconcile(); mountSuite();
  }
  function deactivate(opts = {}) {
   active = false;
   cancelActiveRequest('deactivated'); ownedBridge?.clearPending?.('deactivated');
   unmountSuite();
   for (const r of [...entries.keys()]) removeMountedEntry(r);
   flushListeners(); unsubscribeDom();
   undoMap.clear();
   uiHistory = []; uiHistoryIdx = 0; uiStream = ''; uiNotes = []; uiQuery = ''; uiNotice = ''; uiErrorCode = ''; uiSuggestFault = false;
   uiSessionKey = ''; notesVersion = 0;
   for (const tg of [win, G]) T(() => { if (tg.__agPrismPromptEnhancerChunk === chunkHandler) delete tg.__agPrismPromptEnhancerChunk; });
   if (opts.preserveUndo !== true) T(() => getStorage()?.removeItem?.(UNDO_STORAGE_KEY));
   T(() => doc.getElementById?.(STYLE_ID)?.remove());
   T(() => doc.querySelectorAll?.(`[data-testid^="${TID}"]`).forEach((n) => n.remove()));
   T(() => doc.documentElement?.removeAttribute(HTML_ATTR));
  }
  function resolveTarget(t) {
   if (t && entries.has(t)) return entries.get(t);
   if (t?.entry && entries.has(t.entry.root)) return t.entry;
   if (t?.root && entries.has(t.root)) return entries.get(t.root);
   for (const e of entries.values()) if (e.editor === t?.editor || (isStr(t?.cascadeId) && e.cascadeId === t.cascadeId)) return e;
   reconcile();
   return activeEntry();
  }
   function onChunk(reqId, chunk) {
   if (destroyed || !activeReq || !chunk) return false;
   if (String(chunk.requestId || reqId || '') !== activeReq.id) return false;
   if (isStr(chunk.text)) uiStream = chunk.text; else if (isStr(chunk.delta)) uiStream += chunk.delta;
   if (suite && uiState === 'open-streaming') renderSuite();
   return true;
  }
  async function triggerEnhancement(opts = {}) {
   if (destroyed || !cfg.enabled) return { ok: false, reason: 'disabled' };
   const e = resolveTarget(opts);
   if (!e?.editor) return { ok: false, reason: 'no-editor' };
   const l = getLabels(), rawText = readEditor(e.editor), has = Boolean(rawText.trim()), over = rawText.length > MAX_REQUEST_CHARS;
   if (!has || over) { showNotice(has ? l.tooLong : l.emptyInput, 'warn'); return { ok: false, reason: has ? 'too-long' : 'empty-input' }; }
   if (activeReq) cancelActiveRequest('superseded');
   const cascadeId = cidOf(e);
   const reqId = `pe-${nowMs()}-${++reqSeq}`, preset = isStr(opts.preset) ? opts.preset : 'concise';
   const reqState = { id: reqId, root: e.root, editor: e.editor, cascadeId, original: rawText, editorSnapshot: rawText, cancelled: false, preset };
   activeReq = reqState; syncEntryBtn(e);
   if (suite && isOpen()) { uiStream = ''; uiNotice = ''; uiErrorCode = ''; setUiState('open-streaming'); }
   const useCtx = Boolean(cfg.includeRecentContext);
   const recentContext = useCtx && cfg.recentContextCount > 0 ? extractContext(doc, e.root, cfg.recentContextCount) : [];
   const res = await callBridge('enhance', {
    requestId: reqId, cascadeId, prompt: rawText, lang: cfg.lang, profileId: cfg.profileId,
    model: cfg.model, includeRecentContext: useCtx, recentContextCount: cfg.recentContextCount, recentContext,
    stream: opts.stream !== false, preset, uiLanguage: cfg.lang,
   }, DEFAULT_RPC_TIMEOUT_MS);
   const liveEntry = entries.get(reqState.root);
   const sameIdentity = liveEntry === e && e.editor === reqState.editor && reqState.root?.isConnected !== false && reqState.editor?.isConnected !== false && cidOf(e) === reqState.cascadeId;
   if (destroyed || !cfg.enabled || reqState.cancelled || activeReq !== reqState || !sameIdentity) {
    if (activeReq === reqState) activeReq = null;
    if (liveEntry) syncEntryBtn(liveEntry);
    return { ok: false, cancelled: true, reason: sameIdentity ? 'cancelled' : 'session-changed' };
   }
   activeReq = null; syncEntryBtn(e);
   uiStream = '';
   if (!res?.ok) {
    const msg = res?.reason === 'bridge-offline' ? l.bridgeOffline : res?.error || l.failed;
    const code = isStr(res?.errorCode) && isKnownErrorCode(res.errorCode) ? res.errorCode : (res?.reason === 'rpc-timeout' ? 'timeout' : 'provider_error');
    if (suite) { uiErrorCode = code; uiNotice = ''; reveal('open-error'); } else showNotice(msg, 'error');
    return { ok: false, reason: res?.reason || 'enhance-failed', error: msg, errorCode: code };
   }
   const enhanced = sanitizeEnhancedText(res.enhanced || res.text || res.result || '');
   if (!enhanced) { showNotice(l.failed, 'error'); return { ok: false, reason: 'empty-result' }; }
   uiHistory = [...uiHistory, { sessionKey: reqState.cascadeId, original: reqState.editorSnapshot, enhanced, preset, warning: res.warning || '', at: nowMs() }].slice(-MAX_HISTORY);
   uiHistoryIdx = uiHistory.length - 1;
   uiPreset = preset;
   const warnNotice = res.warning === 'language-mismatch' ? l.langWarning : (res.tokensPreserved === false || res.warning === 'missing-tokens') ? l.tokenWarning : '';
   const draftChanged = !sameEditorText(readEditor(e.editor), reqState.editorSnapshot);
     if (draftChanged || warnNotice || opts.preview === true || (suite && isOpen())) {
    const text = draftChanged ? l.replaceConflict : warnNotice;
    if (suite) { uiNotice = text; uiTone = 'warn'; uiErrorCode = ''; reveal('open-review'); } else if (text) showNotice(text, 'warn');
    const preview = { ok: true, preview: true, original: reqState.editorSnapshot, enhanced };
    if (draftChanged) return { ...preview, ok: false, conflict: true, reason: 'draft-conflict' };
    if (warnNotice) return { ...preview, warning: res.warning || 'missing-tokens' };
    return preview;
   }
   return applyEnhanced(e, reqState.editorSnapshot, enhanced);
  }
  // P1-2：还原前复核会话与草稿
  function restoreDraft(opts = {}) {
   if (destroyed || !cfg.enabled) return { ok: false, reason: 'disabled' };
   const e = resolveTarget(opts);
   if (!e?.editor) return { ok: false, reason: 'no-editor' };
   const l = getLabels(), cid = cidOf(e);
   const rec = getUndo(cid);
   if (!rec || (isStr(rec.sessionKey) && rec.sessionKey !== cid)) { setRestoreVis(e, false); return { ok: false, reason: 'no-undo-record' }; }
   const cur = readEditor(e.editor);
   if (!sameEditorText(cur, rec.enhanced)) { showNotice(l.restoreConflict, 'warn'); return { ok: false, reason: 'draft-modified', currentText: cur, expectedEnhanced: rec.enhanced }; }
   if (!writeEditor(doc, win, e.editor, rec.original)) { showNotice(l.failed, 'error'); return { ok: false, reason: 'write-failed' }; }
   deleteUndo(cid); setRestoreVis(e, false); showNotice(l.restored, 'ok');
   return { ok: true, cascadeId: cid, restored: rec.original };
  }
  const reconcileActive = () => { if (!active) activate(); else { subscribeDom(); reconcile(); } for (const e of entries.values()) syncEntryBtn(e); renderSuite(); };
  function applyConfig(nextCfg) {
   if (destroyed) return getDebugState();
   const wasOn = cfg.enabled; cfg = normalizeConfig(nextCfg, cfg); initialized = true;
   if (cfg.enabled) reconcileActive(); else if (wasOn || active) deactivate();
   return getDebugState();
  }
  function sync(nextCfg) {
   if (destroyed) return getDebugState();
   if (nextCfg && typeof nextCfg === 'object') return applyConfig(nextCfg);
   if (cfg.enabled) reconcileActive(); else if (active) deactivate();
   return getDebugState();
  }
  async function refresh() {
   if (destroyed) return { ok: false, reason: 'destroyed' };
   const res = await callBridge('get-config', {}, 6000);
   if (destroyed) return { ok: false, reason: 'destroyed' };
   if (res?.ok) applyConfig(res.config && typeof res.config === 'object' ? { ...res.config, ...(typeof res.enabled === 'boolean' ? { enabled: res.enabled } : null) } : res);
   else if (cfg.enabled) sync();
   return res;
  }
  const getDebugState = () => ({
   destroyed, active, loading: Boolean(activeReq), enabled: Boolean(cfg.enabled),
   initialized, domBusSubscribed: Boolean(domBusUnsub), entryCount: entries.size, activeListeners,
   psState: uiState, psTab: uiTab, psTheme: suite?.theme || 'dark', suiteMounted: Boolean(suite),
   historyCount: uiHistory.length, notesCount: uiNotes.length, includeRecentContext: Boolean(cfg.includeRecentContext),
  });
  function destroy(opts) { if (!destroyed) { destroyed = true; deactivate(opts); ownedBridge?.dispose(); } }
  for (const tg of [win, G]) T(() => { tg.__agPrismPromptEnhancerChunk = chunkHandler; });
  if (cfg.enabled) { initialized = true; activate(); }
  return {
   applyConfig, sync, refresh, triggerEnhancement, restoreDraft, getDebugState, destroy,
   openSuite, collapseSuite, applyNotes, loadNotes, onChunk,
  };
 }
 G.__agPrismPromptEnhancerFactory = createRuntime;
 if (typeof window !== 'undefined' && window && window !== G) window.__agPrismPromptEnhancerFactory = createRuntime;
 if (typeof module === 'object' && module.exports) module.exports = { createRuntime, sanitizeEnhancedText, MAX_REQUEST_CHARS };
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);