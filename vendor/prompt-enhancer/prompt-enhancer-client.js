// Obsidian Prism — Ch23 Prompt Enhancer Client（二态合一状态机 / RPC 桥 / 便签 CRUD / 流式防竞态 / 合法回焦）
// 单一来源：样式 / DOM / 主题 / 定位 / 宿主发现归 panel.js，文案与错误码归 i18n.js
(function (root) {
 'use strict';
 const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
 if (!G) return;
 const MAX_REQUEST_CHARS = 10000, UNDO_STORAGE_KEY = 'agPrism.promptEnhancer.undo.v1', SIDE_STORAGE_KEY = 'agPrism.promptSuite.side.v1';
 const MAX_UNDO_ENTRIES = 24, HTML_ATTR = 'data-ag-prism-prompt-enhancer';
 // @host-compat composerEditor / composerFooter / conversationView (src/compat/host-selectors.cjs)
 const T = (fn) => { try { return fn(); } catch {} }, isFn = (v) => typeof v === 'function', isStr = (v) => typeof v === 'string';
 const panelApi = () => G.__agPrismPromptEnhancerPanelFactory || (typeof require === 'function' ? T(() => require('./prompt-enhancer-panel.js')) : null) || {};
 const sanitizeEnhancedText = (raw) => T(() => panelApi().sanitizeEnhancedText(raw)) || '';
 const normCmp = (v) => (isStr(v) ? v.replace(/\u00a0/g, ' ').replace(/\r\n?/g, '\n') : ''), sameEditorText = (a, b) => normCmp(a) === normCmp(b);
 const stop = (ev) => { ev?.preventDefault?.(); ev?.stopPropagation?.(); }, trimStr = (v) => String(v || '').trim();
 const allowFocusReturn = (doc, win, ed) => T(() => (win?.__agPrismStrictInputFocus || G.__agPrismStrictInputFocus)?.allowReturnFocus?.(doc, ed, 250));
 const armTimer = (fn, ms) => { const t = setTimeout(fn, ms); t?.unref?.(); return t; };
 const fail = (reason, extra) => (extra ? { ok: false, reason, ...extra } : { ok: false, reason });
 function createBridge(win) {
  let seq = 0, disposed = false;
  const pending = new Map();
  const resolve = (id, res) => { const k = Number(id), e = pending.get(k); if (!e) return false; pending.delete(k); clearTimeout(e.timer); e.resolve(res); return true; };
  const call = (action, payload, timeoutMs) => {
   if (disposed) return Promise.resolve(fail('bridge-disposed'));
   const fn = win && isFn(win.__agPrismPromptEnhancerCall) ? win.__agPrismPromptEnhancerCall : G.__agPrismPromptEnhancerCall;
   if (!isFn(fn)) return Promise.resolve(fail('bridge-offline'));
   const id = ++seq, ms = typeof timeoutMs === 'number' && timeoutMs > 0 ? timeoutMs : 65000;
   return new Promise((resFn) => {
    const timer = armTimer(() => { pending.delete(id); resFn(fail('rpc-timeout')); }, ms);
    pending.set(id, { resolve: resFn, timer });
    try { fn(JSON.stringify({ id, action, payload: payload || {} })); }
    catch (err) { clearTimeout(timer); pending.delete(id); resFn(fail('rpc-throw', { error: String(err?.message || err) })); }
   });
  };
  const clearPending = (reason = 'cancelled') => { for (const e of pending.values()) { clearTimeout(e.timer); T(() => e.resolve(fail(reason))); } pending.clear(); };
  return { call, resolve, clearPending, dispose: () => { disposed = true; clearPending('bridge-disposed'); } };
 }
 function dispatchInput(win, ed, data) {
  T(() => {
   const Ev = (data ? win?.InputEvent : null) || win?.Event || (data && typeof InputEvent !== 'undefined' ? InputEvent : typeof Event !== 'undefined' ? Event : null);
   if (isFn(Ev)) ed.dispatchEvent?.(new Ev('input', data ? { bubbles: true, data, inputType: 'insertReplacementText' } : { bubbles: true }));
  });
 }
 // 三级写回：Lexical -> execCommand -> textContent（成功绝不回落）
 function writeEditor(doc, win, ed, text) {
  if (!ed || !isStr(text)) return false;
  const allow = () => allowFocusReturn(doc, win, ed);
  allow(); T(() => ed.focus?.());
  if (isStr(ed.value)) { ed.value = text; T(() => { ed.selectionStart = ed.selectionEnd = text.length; }); dispatchInput(win, ed); return true; }
  const selAll = () => T(() => {
   const sel = doc?.getSelection?.() || win?.getSelection?.();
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
   allow(); T(() => lex.focus?.()); selAll();
   let handled;
   const run = () => { if (sCmd) lex.dispatchCommand(sCmd, undefined); if (rCmd) lex.dispatchCommand(rCmd, undefined); handled = lex.dispatchCommand(iCmd, text); };
   if (isFn(lex.update)) lex.update(run, { discrete: true }); else run();
   return handled !== false && sameEditorText(panelApi().readEditor(ed), text);
  })) return true;
  if (T(() => isFn(doc?.execCommand) && selAll() && (T(() => doc.execCommand('selectAll', false)), doc.execCommand('insertText', false, text)))) return true;
  return Boolean(T(() => { ed.textContent = text; if ('__lexicalTextContent' in ed) T(() => { ed.__lexicalTextContent = text; }); dispatchInput(win, ed, text); return true; }));
 }
 function createRuntime(env = {}) {
  const win = env.window || env.win || G, doc = env.document || env.doc || win?.document || null, panel = panelApi();
  if (!doc || !isFn(panel.mkEl)) return null;
  const globalOf = (k) => win?.[k] || G[k];
  const readEditor = (ed) => panel.readEditor(ed), hasDraft = (e) => Boolean(e?.editor && readEditor(e.editor).trim());
  const allowFocus = (ed) => allowFocusReturn(doc, win, ed);
  const defer = (fn) => { const q = globalOf('queueMicrotask'); if (isFn(q)) q(fn); else Promise.resolve().then(fn); };
  const nowMs = isFn(env.now) ? env.now : () => (isFn(win?.Date?.now) ? win.Date.now() : Date.now());
  const ownedBridge = !env.bridge && !isFn(env.call) ? createBridge(win) : null;
  if (ownedBridge) for (const tg of [win, G]) T(() => { tg.__agPrismPromptEnhancerBridge = ownedBridge; tg.__agPrismPromptEnhancerResolve = ownedBridge.resolve; });
  const callBridge = (a, p, ms) => (isFn(env.bridge?.call) ? Promise.resolve(env.bridge.call(a, p, ms)) : isFn(env.call) ? Promise.resolve(env.call(a, p, ms)) : ownedBridge.call(a, p, ms));
  const getI18n = () => env.i18n || globalOf('__agPrismPromptEnhancerI18n') || null;
  const getLabels = () => T(() => getI18n().getClientText(cfgLang, doc)) || {};
  const errorText = (code) => T(() => getI18n().errorText(cfgLang, code, doc)) || '';
  const storeOf = (k) => env[k] || T(() => win?.[k]) || null;
  const isFresh = (at, now) => Number.isFinite(at) && now - at <= 9e5 && at - now <= 60000;
  let destroyed = false, active = false, initialized = false, reqSeq = 0;
  let activeReq = null, domBusUnsub = null, activeListeners = 0, suite = null, undoTimer = 0, copyTimer = 0, coldNotesTimer = 0;
  let uiState = 'collapsed', uiTab = 'notes', uiView = 'diff', uiPreset = 'concise';
  let uiSide = T(() => storeOf('localStorage')?.getItem?.(SIDE_STORAGE_KEY)) === 'left' ? 'left' : 'right';
  let uiHistory = [], uiHistoryIdx = 0, uiStream = '', uiNotes = [], uiQuery = '', uiEditorOpen = false, uiHint = false;
  let uiNotice = '', uiTone = '', uiErrorCode = '', uiToast = '', uiUndo = null, uiUnsub = null, uiSuggestFault = false;
  let uiSessionKey = '', notesVersion = 0, initialRefreshDone = false, notesLoaded = false, lastHasDraft = false, resizeObs = null;
  const obsEls = [null, null], uiScroll = { notes: 0, enhance: 0 };
  let sugOn = false, sugStatus = 'idle', sugItems = [], sugErr = '';
  let cfgEnabled = false, cfgLang = 'auto', cfgUseCtx = false, cfgCtxCount = 1, cfgProfile = '', cfgModel = '';
  const applyNormalizedCfg = (next) => {
   if (!next || typeof next !== 'object') return;
   if (typeof next.enabled === 'boolean') cfgEnabled = next.enabled;
   else if (next.promptEnhancer !== undefined) cfgEnabled = next.promptEnhancer === 'on' || next.promptEnhancer === true;
   if (isStr(next.lang)) cfgLang = next.lang; else if (isStr(next.language)) cfgLang = next.language;
   if (typeof next.includeRecentContext === 'boolean') cfgUseCtx = next.includeRecentContext;
   const cnt = Number(next.recentContextCount);
   if (Number.isFinite(cnt)) cfgCtxCount = Math.max(0, Math.min(12, Math.round(cnt)));
   if (isStr(next.profileId)) cfgProfile = next.profileId;
   if (isStr(next.model)) cfgModel = next.model; else if (isStr(next.modelOverride)) cfgModel = next.modelOverride;
  };
  applyNormalizedCfg(env.config);
  const entries = new Map(), undoMap = new Map(), cleanups = [];
  const getSuggester = () => globalOf('__agPrismSuggester') || null;
  const cidOf = (e) => { const c = e?.editor ? panel.resolveCascadeId(doc, e.root, e.editor) : ''; if (e) e.cascadeId = c; return c; };
  const SOFT_RE = /^(empty-conversation|no-clear-step|no-suggestions|disabled|cancelled)$/;
  const setSug = (en, st, items, err) => {
   const c = String(err || '').replace(/_/g, '-');
   if (SOFT_RE.test(c)) { sugOn = c !== 'disabled' && Boolean(en); sugStatus = c === 'disabled' || c === 'cancelled' ? 'idle' : 'ready'; sugItems = []; sugErr = c === 'disabled' ? c : ''; }
   else { sugOn = Boolean(en); sugStatus = st || 'idle'; sugItems = Array.isArray(items) ? items : []; sugErr = err || ''; }
  };
  const resetSuggest = () => setSug(sugOn, '', null, 'cancelled');
  const readSuggestSnap = (sg = getSuggester()) => (isFn(sg?.getSnapshot) ? T(() => sg.getSnapshot()) : null);
  const suggestSessionOk = (cid = cidOf(activeEntry())) => { const sk = readSuggestSnap()?.sessionKey; return !isStr(sk) || sk === cid; };
  const trackListener = (target, event, handler, options, bucket = cleanups) => {
   if (!isFn(target?.addEventListener) || !isFn(handler)) return () => {};
   target.addEventListener(event, handler, options); activeListeners += 1;
   let removed = false;
   const off = () => { if (removed) return; removed = true; activeListeners = Math.max(0, activeListeners - 1); T(() => target.removeEventListener?.(event, handler, options)); };
   bucket.push(off);
   return off;
  };
  const flushListeners = () => { while (cleanups.length) T(cleanups.pop()); };
  const readUndoStore = () => {
   const st = storeOf('sessionStorage');
   if (!isFn(st?.getItem)) return {};
   return T(() => {
    const parsed = JSON.parse(st.getItem(UNDO_STORAGE_KEY) || 'null');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const now = nowMs(), out = {};
    for (const cid of Object.keys(parsed)) { const r = parsed[cid]; if (isStr(r?.original) && isStr(r?.enhanced) && isFresh(Number(r?.at), now)) out[cid] = { original: r.original, enhanced: r.enhanced, at: Number(r.at) }; }
    return out;
   }) || {};
  };
  const writeUndo = (cid, original, enhanced) => {
   if (!cid) return;
   const st = storeOf('sessionStorage'), hasWrite = isFn(st?.setItem), store = hasWrite ? readUndoStore() : {};
   if (isStr(enhanced)) {
    const rec = { original, enhanced, at: nowMs(), sessionKey: cid };
    undoMap.set(cid, rec); while (undoMap.size > MAX_UNDO_ENTRIES) undoMap.delete(undoMap.keys().next().value);
    store[cid] = rec;
   } else {
    undoMap.delete(cid);
    if (!hasWrite || !(cid in store)) return;
    delete store[cid];
   }
   if (!hasWrite) return;
   const pairs = Object.entries(store).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, MAX_UNDO_ENTRIES);
   T(() => { pairs.length ? st.setItem(UNDO_STORAGE_KEY, JSON.stringify(Object.fromEntries(pairs))) : st.removeItem?.(UNDO_STORAGE_KEY); });
  };
  const getUndo = (cid) => {
   if (!cid) return null;
   const now = nowMs(), mem = undoMap.get(cid);
   if (mem) { if (isFresh(mem.at, now)) return mem; undoMap.delete(cid); }
   const p = readUndoStore()[cid];
   if (p) { undoMap.set(cid, p); return p; }
   return null;
  };
  const setRestoreVis = (e, vis) => { if (e?.restoreBtn) { panel.setHidden(e.restoreBtn, !vis); if (vis) e.restoreBtn.disabled = false; } };
  const syncEntryBtn = (e) => {
   const eb = e?.enhanceBtn, rb = e?.restoreBtn;
   if (!eb) return;
   const l = getLabels(), ld = Boolean(activeReq && activeReq.root === e.root);
   const tipFn = (el, txt, tip) => { el.textContent = txt; el.setAttribute('title', tip); el.setAttribute('aria-label', tip); };
   tipFn(eb, ld ? l.loading : l.button, ld ? l.cancel : l.buttonTitle); tipFn(rb, l.restore, l.restoreTitle);
   eb.setAttribute('data-loading', ld ? '1' : '0'); eb.setAttribute('aria-busy', String(ld));
  };
  const hydrateUndo = (e) => {
   const ed = e?.editor;
   if (!ed) return;
   const cid = cidOf(e), hasMem = undoMap.has(cid), rec = getUndo(cid);
   if (!rec || (!hasMem && !sameEditorText(readEditor(ed), rec.enhanced))) { if (rec && !hasMem) undoMap.delete(cid); setRestoreVis(e, false); return; }
   setRestoreVis(e, true);
  };
  const openDockAiTab = (fieldId) => {
   const shuttle = globalOf('__agPrismDockShuttle'), dock = globalOf('__agPrismDock');
   if (isFn(shuttle?.open) && T(() => shuttle.open(fieldId ? { tab: 'ai', fieldId } : { tab: 'ai' }) !== false)) return true;
   if (isFn(dock?.open) && T(() => dock.open({ tab: 'ai' }) !== false)) return true;
   const Ev = globalOf('CustomEvent'), btn = doc.querySelector?.('[data-testid="ag-prism-dock-trigger"]');
   if (isFn(Ev) && isFn(win?.dispatchEvent)) { win.dispatchEvent(new Ev('ag-prism-open-dock', { detail: { tab: 'ai' } })); return true; }
   return isFn(btn?.click) ? (btn.click(), true) : false;
  };
  const isOpen = () => uiState !== 'collapsed', activeEntry = () => entries.values().next().value || null, anchorEl = () => activeEntry()?.root || null;
  function renderSuite() {
   if (destroyed || !suite) return;
   const e = activeEntry(), cid = cidOf(e);
   if (cid !== uiSessionKey) {
    const hadSession = Boolean(uiSessionKey);
    uiSessionKey = cid; uiHistory = []; uiHistoryIdx = 0; uiStream = '';
    if (hadSession && (uiState === 'open-review' || uiState === 'open-error')) { uiState = 'open-idle'; uiErrorCode = ''; uiNotice = ''; }
   }
   const sg = getSuggester(), snap = readSuggestSnap(sg);
   if (snap && !uiSuggestFault) {
    if (isStr(snap.sessionKey) && snap.sessionKey !== cid) resetSuggest();
    else setSug(snap.enabled !== undefined ? snap.enabled : sugOn, snap.status || sugStatus, snap.suggestions || sugItems, snap.errorCode !== undefined ? snap.errorCode : sugErr);
   }
   lastHasDraft = hasDraft(e);
   suite.render({
    labels: getLabels(), state: uiState, tab: uiTab, view: uiView, preset: uiPreset, side: uiSide, hasDraft: lastHasDraft,
    ctxOn: cfgUseCtx, canRest: Boolean(e && getUndo(cid)),
    notice: uiNotice, tone: uiTone, errCode: uiErrorCode, errText: uiErrorCode ? errorText(uiErrorCode) : '',
    notes: uiNotes, query: uiQuery, edOpen: uiEditorOpen, hint: uiHint, toast: uiToast,
    history: uiHistory, histIdx: uiHistoryIdx, stream: uiStream,
    suggest: { enabled: Boolean(sg && sugOn), status: sugStatus, items: sugItems, errCode: sugErr, errText: sugStatus === 'error' ? errorText(sugErr) : '' },
   });
  }
  const setUiState = (next) => { if (!destroyed) { uiState = next; renderSuite(); } };
  const scheduleLayout = () => suite?.schedulePosition(anchorEl(), uiSide);
  function syncResizeObserver() {
   const RO = globalOf('ResizeObserver'), e = activeEntry();
   if (!isFn(RO)) return;
   const next = [e?.root || null, e?.editor && e.editor !== e.root ? e.editor : null];
   if (!resizeObs && (next[0] || next[1])) resizeObs = T(() => new RO(scheduleLayout)) || null;
   if (resizeObs) for (let i = 0; i < 2; i++) if (obsEls[i] !== next[i]) { if (obsEls[i]) T(() => resizeObs.unobserve?.(obsEls[i])); if (next[i]) T(() => resizeObs.observe?.(next[i])); obsEls[i] = next[i]; }
  }
  function mountSuite() {
   if (destroyed || suite || !cfgEnabled || !isFn(panel.createSuite)) return;
   suite = panel.createSuite({ doc, win, trackListener, cleanups, onAction: (act, arg) => { if (!destroyed && suite) actions[act]?.(arg); } });
   if (!suite) return;
   suite.mount(anchorEl(), uiTab, uiSide); renderSuite();
   for (const e of entries.values()) syncEntryBtn(e);
  }
  const unmountSuite = () => {
   clearTimeout(undoTimer); undoTimer = 0; clearTimeout(copyTimer); copyTimer = 0; clearTimeout(coldNotesTimer); coldNotesTimer = 0;
   if (resizeObs) { T(() => resizeObs.disconnect?.()); resizeObs = null; }
   obsEls[0] = obsEls[1] = null;
   if (uiUnsub) { const u = uiUnsub; uiUnsub = null; T(u); }
   T(() => suite?.unmount()); suite = null; uiUndo = null; uiToast = ''; uiState = 'collapsed';
  };
  const saveScroll = () => { uiScroll[uiTab] = suite.els.panel.scrollTop || 0; };
  const collapseSuite = (refocus) => {
   if (destroyed || !suite) return;
   saveScroll(); suite.setPanelOpen(false); setUiState('collapsed'); suite.positionTo(anchorEl(), uiSide);
   if (refocus) { const ed = activeEntry()?.editor; allowFocus(ed); T(() => ed?.focus?.()); }
  };
  const syncTabEffects = () => {
   T(() => { if (suite) suite.els.panel.scrollTop = uiScroll[uiTab] || 0; });
   if (uiTab === 'notes') void refreshSuggestions(false);
   if (!notesLoaded) void loadNotes();
  };
  const openSuite = (tabId, nextState) => {
   if (destroyed || !suite || !cfgEnabled) return;
   uiTab = tabId ? (tabId === 'enhance' ? 'enhance' : 'notes') : (hasDraft(activeEntry()) ? 'enhance' : 'notes');
   suite.setPanelOpen(true); setUiState(nextState || (uiHistory.length ? 'open-review' : 'open-idle')); suite.positionTo(anchorEl(), uiSide);
   syncTabEffects();
  };
  const setTab = (id) => {
   if (destroyed || !suite || !isOpen()) return;
   saveScroll(); uiTab = id === 'enhance' ? 'enhance' : 'notes'; uiErrorCode = ''; renderSuite(); syncTabEffects();
  };
  const showNotice = (text, tone) => { uiNotice = text || ''; uiTone = tone || 'warn'; uiErrorCode = ''; if (suite) renderSuite(); };
  const reveal = (state) => { if (suite) { if (isOpen()) setUiState(state); else openSuite('enhance', state); } };
  const reTrigger = () => { uiErrorCode = ''; void triggerEnhancement({ preset: uiPreset, preview: true }); };
  const closeNoteEd = () => { uiEditorOpen = false; uiHint = false; }, clearHint = () => { if (uiHint) { uiHint = false; renderSuite(); } };
  const applyNotes = (next, version) => {
   const v = Number(version);
   if (!Array.isArray(next) || (Number.isFinite(v) && v < notesVersion)) return false;
   if (Number.isFinite(v)) notesVersion = v;
   notesLoaded = true; uiNotes = next; renderSuite();
   return true;
  };
  const notesCall = async (action, payload) => {
   const res = await callBridge(action, payload, 8000);
   if (destroyed) return res;
   if (res?.ok && Array.isArray(res.notes)) applyNotes(res.notes, res.version);
   else if (res?.ok && action === 'notes-list') notesLoaded = true;
   else if (res?.errorCode === 'notes_full') { uiEditorOpen = true; uiHint = true; showNotice(String(res?.error || getLabels().tooLong || '').split('|')[0], 'warn'); }
   return res;
  };
  const loadNotes = () => (destroyed || !cfgEnabled ? Promise.resolve() : notesCall('notes-list', {}));
  const openNoteEditor = (fromDraft) => {
   const els = suite?.els, e = activeEntry();
   if (!els) return;
   uiEditorOpen = true; uiHint = false; uiNotice = ''; els.noteTitle.value = '';
   els.noteBody.value = fromDraft && e?.editor ? readEditor(e.editor) : '';
   renderSuite(); T(() => els.noteBody.focus?.());
  };
  const saveNote = async () => {
   const els = suite?.els;
   if (!els || destroyed) return;
   const title = trimStr(els.noteTitle.value), content = trimStr(els.noteBody.value);
   if (!title && !content) { uiHint = true; renderSuite(); return; }
   const res = await notesCall('notes-upsert', { title: title || content.slice(0, 48), content: content || title, pinned: false });
   if (destroyed || !res?.ok) return;
   if (!Array.isArray(res.notes) && res.note) applyNotes([res.note, ...uiNotes], res.version);
   closeNoteEd(); uiNotice = ''; renderSuite();
  };
  const togglePin = async (id) => {
   const n = uiNotes.find((x) => x.id === id);
   if (!n) return;
   const res = await notesCall('notes-upsert', { id: n.id, title: trimStr(n.title), content: trimStr(n.content), pinned: !n.pinned, updateOnly: true });
   if (!destroyed && !res?.ok && res?.errorCode === 'note_not_found') { uiNotes = uiNotes.filter((x) => x.id !== id); void loadNotes(); renderSuite(); }
  };
  const deleteNote = async (id) => {
   const index = uiNotes.findIndex((x) => x.id === id);
   if (index < 0) return;
   const note = uiNotes[index];
   uiNotes = uiNotes.filter((x) => x.id !== id); uiUndo = { note, index }; uiToast = `${getLabels().nDeleted}: ${note.title || ''}`;
   clearTimeout(undoTimer);
   undoTimer = armTimer(() => { undoTimer = 0; uiUndo = null; uiToast = ''; if (!destroyed) renderSuite(); }, 5000);
   renderSuite();
   await notesCall('notes-delete', { id });
  };
  const undoDelete = async () => {
   const pending = uiUndo;
   uiUndo = null; uiToast = ''; clearTimeout(undoTimer); undoTimer = 0;
   if (!pending) { renderSuite(); return; }
   const res = await notesCall('notes-restore', { note: pending.note, index: pending.index });
   if (!destroyed && !res?.ok) { const copy = uiNotes.slice(); copy.splice(pending.index, 0, pending.note); applyNotes(copy); }
  };
  const commitComposerWrite = (e, text) => {
   const ed = e.editor;
   allowFocus(ed);
   if (writeEditor(doc, win, ed, text)) return true;
   showNotice(getLabels().failed, 'error');
   return false;
  };
  const commitDraftWrite = (e, cid, orig, nextText, isApply, msgOk) => {
   if (!commitComposerWrite(e, nextText)) return false;
   writeUndo(cid, isApply ? orig : null, isApply ? nextText : null); setRestoreVis(e, isApply);
   if (msgOk) showNotice(msgOk, 'ok');
   return true;
  };
  const applyEnhanced = (e, origSnap, enhanced, sessionKey) => {
   const ed = e?.editor;
   if (!ed) return fail('no-editor');
   const l = getLabels(), cid = cidOf(e);
   if ((isStr(sessionKey) && sessionKey !== cid) || !sameEditorText(readEditor(ed), origSnap)) { showNotice(l.replaceConflict, 'warn'); return fail('draft-conflict', { conflict: true }); }
   return commitDraftWrite(e, cid, origSnap, enhanced, true, l.replaced) ? { ok: true, cascadeId: cid, original: origSnap, enhanced } : fail('write-failed');
  };
  const insertIntoComposer = (text) => {
   const e = activeEntry(), ed = e?.editor, body = String(text || '');
   if (!ed || !body) return false;
   commitDraftWrite(e, cidOf(e), readEditor(ed), body, true);
   collapseSuite(true);
   return true;
  };
  async function refreshSuggestions(force) {
   const sg = getSuggester();
   if (!sg || !isFn(sg.requestSuggestions)) { renderSuite(); return; }
   if (isFn(sg.subscribe) && !uiUnsub) uiUnsub = sg.subscribe(() => { if (!destroyed) { uiSuggestFault = false; renderSuite(); } });
   uiSuggestFault = false; const e = activeEntry(), cid = cidOf(e), ctx = panel.extractContext(doc, e?.root, 2);
   try {
    const r = await sg.requestSuggestions({ force: Boolean(force), draft: e?.editor ? readEditor(e.editor) : '', contextText: ctx.map((c) => c.text).join('\n') });
    if (r?.ok === false && SOFT_RE.test(String(r.errorCode || '').replace(/_/g, '-'))) setSug(true, sugStatus, sugItems, r.errorCode);
   } catch { uiSuggestFault = true; setSug(sugOn, 'error', sugItems, 'network_error'); }
   if (destroyed) return;
   if (!suggestSessionOk(cid)) { resetSuggest(); void refreshSuggestions(false); return; }
   renderSuite();
  }
  const stepHistory = (delta) => {
   if (!uiHistory.length) return;
   const next = Math.max(0, Math.min(uiHistory.length - 1, uiHistoryIdx + delta));
   if (next !== uiHistoryIdx) { uiHistoryIdx = next; setUiState('open-review'); }
  };
  const copyActive = () => {
   const cur = uiHistory[uiHistoryIdx], els = suite?.els;
   if (!els || !cur) return;
   const nav = win?.navigator || (typeof navigator !== 'undefined' ? navigator : null);
   if (isFn(nav?.clipboard?.writeText)) void Promise.resolve(nav.clipboard.writeText(cur.enhanced)).catch(() => {});
   els.copyBtn.textContent = getLabels().copied;
   clearTimeout(copyTimer); copyTimer = armTimer(() => { copyTimer = 0; if (!destroyed) renderSuite(); }, 1600);
  };
  const onPrimaryAction = () => {
   if (uiState === 'open-streaming') { cancelActiveRequest('user-cancel'); return; }
   const e = activeEntry();
   if (uiTab !== 'enhance') {
    if (!suggestSessionOk()) { resetSuggest(); void refreshSuggestions(false); renderSuite(); return; }
    const txt = (uiNotes.find((x) => x.pinned) || uiNotes[0])?.content || sugItems[0];
    if (txt) insertIntoComposer(txt);
    return;
   }
   const cur = uiHistory[uiHistoryIdx];
   if (!cur) { if (hasDraft(e)) void triggerEnhancement({ preset: uiPreset, preview: true }); return; }
   if (e?.editor && applyEnhanced(e, cur.original, panel.sanitizeEnhancedText(cur.enhanced) || cur.enhanced, cur.sessionKey).ok) collapseSuite(true);
  };
  const actions = {
   toggle: () => (isOpen() ? collapseSuite(true) : openSuite()),
   close: () => collapseSuite(true),
   sideToggle: () => { uiSide = uiSide === 'left' ? 'right' : 'left'; T(() => storeOf('localStorage')?.setItem?.(SIDE_STORAGE_KEY, uiSide)); renderSuite(); suite?.positionTo(anchorEl(), uiSide); },
   tab: setTab,
   restore: () => { restoreDraft(); collapseSuite(true); },
   refresh: () => void refreshSuggestions(true),
   preset: (arg) => { if (arg !== uiPreset) { uiPreset = arg; renderSuite(); } else if (hasDraft(activeEntry())) void triggerEnhancement({ preset: arg, preview: true }); },
   ctxToggle: () => { cfgUseCtx = !cfgUseCtx; cfgCtxCount = 3; renderSuite(); void callBridge('save-config', { includeRecentContext: cfgUseCtx, recentContextCount: 3 }, 6000).catch(() => {}); },
   diffToggle: () => { uiView = uiView === 'diff' ? 'clean' : 'diff'; renderSuite(); },
   copy: copyActive, regen: reTrigger, retry: () => (uiTab === 'notes' ? void refreshSuggestions(true) : reTrigger()), primary: onPrimaryAction,
   step: (arg) => stepHistory(Number(arg) || 0), undo: undoDelete, useSuggestion: insertIntoComposer,
   noteNew: () => openNoteEditor(false), noteDraft: () => openNoteEditor(true), noteSave: saveNote,
   noteCancel: () => { closeNoteEd(); renderSuite(); }, clearSearch: () => { uiQuery = ''; renderSuite(); },
   notePin: togglePin, noteInsert: (arg) => { const n = uiNotes.find((x) => x.id === arg); if (n) insertIntoComposer(n.content); }, noteDelete: deleteNote,
   checkAi: () => openDockAiTab('ai-profiles-section'), openSuggestSettings: () => openDockAiTab('ai-bindings-section'),
   'input:search': (arg) => { uiQuery = String(arg || ''); renderSuite(); }, 'input:title': clearHint, 'input:body': clearHint,
  };
  const cancelActiveRequest = (reason) => {
   if (!activeReq) return false;
   const req = activeReq; activeReq = null;
   const e = entries.get(req.root);
   if (e) { syncEntryBtn(e); if (reason === 'user-cancel') showNotice(getLabels().cancelled, 'warn'); }
   if (req.id) void callBridge('cancel', { requestId: req.id, reason: reason || 'cancelled' }, 2500).catch(() => {});
   if (uiState === 'open-streaming') { uiStream = ''; setUiState(uiHistory.length ? 'open-review' : 'open-idle'); }
   return true;
  };
  const removeMountedEntry = (rootEl) => {
   const e = entries.get(rootEl);
   if (!e) return false;
   if (activeReq?.root === rootEl) cancelActiveRequest('unmounted');
   entries.delete(rootEl);
   for (const off of e.cleanups.splice(0)) T(off);
   T(() => e.controlsEl?.remove()); e.restorePos?.();
   return true;
  };
  const mountEntry = (rootEl, edEl) => {
   const useShadow = Boolean(suite?.useShadow), prev = entries.get(rootEl);
   if (prev) {
    if (prev.editor === edEl && (useShadow ? !prev.controlsEl : prev.controlsEl?.isConnected !== false)) { syncEntryBtn(prev); hydrateUndo(prev); return prev; }
    removeMountedEntry(rootEl);
   }
   const e = Object.assign({ root: rootEl, editor: edEl, cleanups: [] }, useShadow ? null : panel.mountEntryAnchor(doc, win, rootEl));
   cidOf(e);
   if (!useShadow) {
    const bindBtn = (el, fn) => { trackListener(el, 'pointerdown', (ev) => ev?.preventDefault?.(), undefined, e.cleanups); trackListener(el, 'click', fn, undefined, e.cleanups); };
    bindBtn(e.enhanceBtn, (ev) => { stop(ev); if (activeReq?.root === e.root) cancelActiveRequest('user-cancel'); else if (suite && isOpen()) void triggerEnhancement({ entry: e, preset: uiPreset, preview: true }); else if (suite) openSuite('enhance'); else void triggerEnhancement({ entry: e }); });
    bindBtn(e.restoreBtn, (ev) => { stop(ev); restoreDraft({ entry: e }); });
   }
   trackListener(edEl, 'input', () => {
    if (destroyed || !isOpen() || e !== activeEntry()) return;
    scheduleLayout();
    if (uiTab === 'enhance' && uiState === 'open-idle' && hasDraft(e) !== lastHasDraft) renderSuite();
   }, undefined, e.cleanups);
   entries.set(rootEl, e); syncEntryBtn(e); hydrateUndo(e);
   return e;
  };
  const reconcile = () => {
   if (destroyed || !cfgEnabled) return;
   const pairs = panel.discoverPairs(doc), live = new Set(pairs.map((p) => p.root));
   if (pairs.length && !suite) mountSuite();
   for (const r of [...entries.keys()]) if (!live.has(r) || r.isConnected === false) removeMountedEntry(r);
   for (const p of pairs) mountEntry(p.root, p.editor);
   syncResizeObserver();
   if (suite) {
    if (cidOf(activeEntry()) !== uiSessionKey) renderSuite();
    suite.positionTo(anchorEl(), uiSide);
   }
  };
  const getDomBus = () => globalOf('__agPrismDomBus') || win?.__agDomBus || null;
  const isRelevantMutation = (m, bus) => !destroyed && cfgEnabled && panel.isForeignChildList(m, bus);
  const onDomMutations = (muts) => { if (!destroyed && cfgEnabled && (!Array.isArray(muts) || !muts.length || muts.some((m) => isRelevantMutation(m, getDomBus())))) reconcile(); };
  const subscribeDom = () => {
   if (domBusUnsub || destroyed) return;
   const domBus = getDomBus(), obsOpts = { childList: true, subtree: true };
   if (isFn(domBus?.subscribe)) { domBusUnsub = domBus.subscribe('prompt-enhancer-dom', onDomMutations, { doc, win, priority: 'low', throttleMs: 120, ignoreEditor: true, observeOptions: obsOpts, filter: (m) => isRelevantMutation(m, domBus) }); return; }
   const MO = globalOf('MutationObserver'), target = doc.documentElement || doc.body;
   if (isFn(MO) && target) { const fb = new MO(onDomMutations); fb.observe(target, obsOpts); domBusUnsub = () => T(() => fb.disconnect()); }
  };
  const unsubscribeDom = () => { if (domBusUnsub) { const u = domBusUnsub; domBusUnsub = null; T(u); } };
  const onGlobalKeyDown = (ev) => {
   if (destroyed || !cfgEnabled || !ev) return;
   if (ev.key === 'Escape') { if (isOpen()) { ev.preventDefault?.(); collapseSuite(true); } else if (activeReq) cancelActiveRequest('user-cancel'); }
   else if (ev.altKey && ev.shiftKey && String(ev.key || '').toLowerCase() === 'e') { ev.preventDefault?.(); actions.toggle(); }
  };
  const onGlobalPointerDown = (ev) => {
   if (destroyed || !cfgEnabled || !isOpen() || !suite) return;
   const host = suite.els.host, path = isFn(ev?.composedPath) ? ev.composedPath() : null;
   if (!(path?.length ? path.some((n) => n === host || n === suite.els.mount) : Boolean(ev?.target && host.contains?.(ev.target)))) collapseSuite(false);
  };
  function activate() {
   if (destroyed || active) return;
   active = true; doc.documentElement?.setAttribute?.(HTML_ATTR, 'on');
   trackListener(doc, 'keydown', onGlobalKeyDown, true); trackListener(doc, 'pointerdown', onGlobalPointerDown, true);
   trackListener(win, 'resize', scheduleLayout, true); trackListener(win, 'scroll', scheduleLayout, { capture: true, passive: true });
   subscribeDom(); reconcile(); mountSuite();
   if (!initialRefreshDone) defer(() => { if (!destroyed && active && !initialRefreshDone) { initialRefreshDone = true; void refresh(); } });
  }
  const deactivate = (opts = {}) => {
   active = false; cancelActiveRequest('deactivated'); ownedBridge?.clearPending?.('deactivated');
   unmountSuite();
   for (const r of [...entries.keys()]) removeMountedEntry(r);
   flushListeners(); unsubscribeDom(); undoMap.clear();
   uiHistory = []; uiHistoryIdx = 0; uiStream = ''; uiNotes = []; uiQuery = ''; uiNotice = ''; uiErrorCode = ''; uiSuggestFault = false;
   uiSessionKey = ''; notesVersion = 0; notesLoaded = false; lastHasDraft = false; initialRefreshDone = false;
   for (const tg of [win, G]) T(() => { if (tg.__agPrismPromptEnhancerChunk === onChunk) delete tg.__agPrismPromptEnhancerChunk; });
   if (opts.preserveUndo !== true) T(() => storeOf('sessionStorage')?.removeItem?.(UNDO_STORAGE_KEY));
   T(() => doc.getElementById?.('ag-prism-prompt-enhancer-css')?.remove());
   T(() => doc.querySelectorAll?.('[data-testid^="prism-prompt-enhancer-"]').forEach((n) => n.remove()));
   T(() => doc.documentElement?.removeAttribute(HTML_ATTR));
  };
  const resolveTarget = (t) => {
   if (t && entries.has(t)) return entries.get(t);
   if (t?.entry && entries.has(t.entry.root)) return t.entry;
   if (t?.root && entries.has(t.root)) return entries.get(t.root);
   for (const e of entries.values()) if (e.editor === t?.editor || (isStr(t?.cascadeId) && e.cascadeId === t.cascadeId)) return e;
   reconcile();
   return activeEntry();
  };
  const onChunk = (reqId, chunk) => {
   if (destroyed || !activeReq || !chunk || String(chunk.requestId || reqId || '') !== activeReq.id) return false;
   if (isStr(chunk.text)) uiStream = chunk.text; else if (isStr(chunk.delta)) uiStream += chunk.delta;
   if (suite && uiState === 'open-streaming') renderSuite();
   return true;
  };
  async function triggerEnhancement(opts = {}) {
   if (destroyed || !cfgEnabled) return fail('disabled');
   initialRefreshDone = true;
   const e = resolveTarget(opts), ed = e?.editor;
   if (!ed) return fail('no-editor');
   const l = getLabels(), rawText = readEditor(ed), has = Boolean(rawText.trim()), over = rawText.length > MAX_REQUEST_CHARS;
   if (!has || over) { showNotice(has ? l.tooLong : l.emptyInput, 'warn'); return fail(has ? 'too-long' : 'empty-input'); }
   if (activeReq) cancelActiveRequest('superseded');
   const cascadeId = cidOf(e), reqId = `pe-${nowMs()}-${++reqSeq}`, preset = isStr(opts.preset) ? opts.preset : 'concise';
   const reqState = { id: reqId, root: e.root };
   activeReq = reqState; syncEntryBtn(e);
   if (suite && isOpen()) { uiStream = ''; uiNotice = ''; uiErrorCode = ''; setUiState('open-streaming'); }
   const recentContext = cfgUseCtx && cfgCtxCount > 0 ? panel.extractContext(doc, e.root, cfgCtxCount) : [];
   const res = await callBridge('enhance', {
    requestId: reqId, cascadeId, prompt: rawText, lang: cfgLang, profileId: cfgProfile,
    model: cfgModel, includeRecentContext: cfgUseCtx, recentContextCount: cfgCtxCount, recentContext,
    stream: opts.stream !== false, preset, uiLanguage: cfgLang,
   });
   const liveEntry = entries.get(reqState.root);
   const sameIdentity = liveEntry === e && e.editor === ed && reqState.root?.isConnected !== false && ed?.isConnected !== false && cidOf(e) === cascadeId;
   if (destroyed || !cfgEnabled || activeReq !== reqState || !sameIdentity) {
    if (activeReq === reqState) activeReq = null;
    if (liveEntry) syncEntryBtn(liveEntry);
    return fail(sameIdentity ? 'cancelled' : 'session-changed', { cancelled: true });
   }
   activeReq = null; syncEntryBtn(e); uiStream = '';
   if (!res?.ok) {
    const msg = res?.reason === 'bridge-offline' ? l.bridgeOffline : res?.error || l.failed;
    const code = isStr(res?.errorCode) && getI18n()?.ERROR_CODES?.includes?.(res.errorCode) ? res.errorCode : (res?.reason === 'rpc-timeout' ? 'timeout' : 'provider_error');
    if (suite) { uiErrorCode = code; uiNotice = ''; reveal('open-error'); } else showNotice(msg, 'error');
    return fail(res?.reason || 'enhance-failed', { error: msg, errorCode: code });
   }
   const enhanced = panel.sanitizeEnhancedText(res.enhanced || res.text || res.result || '');
   if (!enhanced) { showNotice(l.failed, 'error'); return fail('empty-result'); }
   uiHistory = uiHistory.concat({ sessionKey: cascadeId, original: rawText, enhanced }).slice(-5);
   uiHistoryIdx = uiHistory.length - 1; uiPreset = preset;
   const warnNotice = res.warning === 'language-mismatch' ? l.langWarning : (res.tokensPreserved === false || res.warning === 'missing-tokens') ? l.tokenWarning : '';
   const draftChanged = !sameEditorText(readEditor(ed), rawText);
   if (draftChanged || warnNotice || opts.preview === true || (suite && isOpen())) {
    const text = draftChanged ? l.replaceConflict : warnNotice;
    if (suite) { uiNotice = text; uiTone = 'warn'; uiErrorCode = ''; reveal('open-review'); } else if (text) showNotice(text, 'warn');
    const preview = { ok: true, preview: true, original: rawText, enhanced };
    if (draftChanged) { preview.ok = false; preview.conflict = true; preview.reason = 'draft-conflict'; }
    else if (warnNotice) preview.warning = res.warning || 'missing-tokens';
    return preview;
   }
   return applyEnhanced(e, rawText, enhanced);
  }
  const restoreDraft = (opts = {}) => {
   if (destroyed || !cfgEnabled) return fail('disabled');
   const e = resolveTarget(opts), ed = e?.editor;
   if (!ed) return fail('no-editor');
   const l = getLabels(), cid = cidOf(e), rec = getUndo(cid);
   if (!rec || (isStr(rec.sessionKey) && rec.sessionKey !== cid)) { setRestoreVis(e, false); return fail('no-undo-record'); }
   const cur = readEditor(ed);
   if (!sameEditorText(cur, rec.enhanced)) { showNotice(l.restoreConflict, 'warn'); return fail('draft-modified', { currentText: cur, expectedEnhanced: rec.enhanced }); }
   return commitDraftWrite(e, cid, null, rec.original, false, l.restored) ? { ok: true, cascadeId: cid, restored: rec.original } : fail('write-failed');
  };
  const reconcileActive = () => { if (!active) return activate(); subscribeDom(); reconcile(); renderSuite(); };
  const syncState = (nextCfg, forceInit) => {
   if (destroyed) return getDebugState();
   const wasOn = cfgEnabled;
   if (forceInit || (nextCfg && typeof nextCfg === 'object')) { applyNormalizedCfg(nextCfg); initialized = true; }
   if (cfgEnabled) reconcileActive(); else if (wasOn || active) deactivate();
   return getDebugState();
  };
  const applyConfig = (c) => syncState(c, true), sync = (c) => syncState(c, false);
  async function refresh() {
   if (destroyed) return fail('destroyed');
   initialRefreshDone = true;
   const res = await callBridge('get-config', {}, 6000);
   if (destroyed) return fail('destroyed');
   if (res?.ok) {
    if (res.config && typeof res.config === 'object') { applyNormalizedCfg(res.config); if (typeof res.enabled === 'boolean') cfgEnabled = res.enabled; applyConfig(); }
    else applyConfig(res);
    if (cfgEnabled && !notesLoaded && !coldNotesTimer) coldNotesTimer = armTimer(() => { coldNotesTimer = 0; if (!destroyed && active && cfgEnabled && !notesLoaded) void loadNotes(); }, 0);
   } else if (cfgEnabled) sync();
   return res;
  }
  const getDebugState = () => ({
   destroyed, active, loading: Boolean(activeReq), enabled: Boolean(cfgEnabled),
   initialized, domBusSubscribed: Boolean(domBusUnsub), entryCount: entries.size, activeListeners,
   psState: uiState, psTab: uiTab, psSide: uiSide, psTheme: suite?.theme || 'dark', suiteMounted: Boolean(suite),
   historyCount: uiHistory.length, notesCount: uiNotes.length, includeRecentContext: Boolean(cfgUseCtx),
  });
  const destroy = (opts) => { if (!destroyed) { destroyed = true; deactivate(opts); ownedBridge?.dispose(); } };
  for (const tg of [win, G]) T(() => { tg.__agPrismPromptEnhancerChunk = onChunk; });
  if (cfgEnabled) { initialized = true; activate(); }
  return { applyConfig, sync, refresh, triggerEnhancement, restoreDraft, getDebugState, destroy, openSuite, collapseSuite, applyNotes, loadNotes, onChunk };
 }
 G.__agPrismPromptEnhancerFactory = createRuntime;
 if (typeof window !== 'undefined' && window && window !== G) window.__agPrismPromptEnhancerFactory = createRuntime;
 if (typeof module === 'object' && module.exports) module.exports = { createRuntime, sanitizeEnhancedText, MAX_REQUEST_CHARS };
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
