// Obsidian Prism — Ch11 Follow-up Cards Suggester Client (按 cascadeId 隔离，关闭态 0 MO/0 监听/0 样式)
(function (root) {
'use strict';
const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
if (!G) return;
const SUGGESTER_STYLE_ID = 'ag-prism-suggester-css';
const MODEL_DD_STYLE_ID = 'ag-prism-model-dd-css';
const SUGGESTER_HTML_ATTR = 'data-ag-prism-suggester';
const LEGACY_CLEANUP_SEL = '[data-testid="prism-suggest-trigger"], .ag-prism-suggest-btn, [data-testid="prism-ghost-overlay"]';
const CARDS_TESTID = 'prism-followup-cards';
const CARD_TESTID = 'prism-followup-card';
const CARDS_SEL = `[data-testid="${CARDS_TESTID}"]`;
const BINDING_NAME = '__agPrismSuggestCall';
const DEFAULT_RPC_TIMEOUT_MS = 18000;
const AUTO_SETTLE_MS = 750;
const MAX_SESSION_ENTRIES = 24;
const SVG_NS = 'http://www.w3.org/2000/svg';
const EXCLUDED_PANE_SEL =
 '[data-side-panel-focus-scope="true"], [data-testid="side-question-panel"], [data-testid="subagent-tab-conversation"]';
const RUNNING_TESTIDS = ['input-cancel-button', 'stop-button', 'cancel-button', 'agent-loading'];
const RUNNING_SEL = [
 ...RUNNING_TESTIDS.map((tid) => `[data-testid="${tid}"]`),
 '[data-testid="thinking-collapsible-trigger"][data-op-thought-state="streaming"]',
].join(', ');
const BASE_BLOCK_SELECTORS = [
 '[data-testid="interaction-takeover-card"]',
 '[data-testid="slash-command-menu"]',
 '#ag-prism-periodic-picker-root',
 '[data-testid="model-selector-panel"]',
 '.ag-omni-menu',
 '.ag-cs-ctx-menu',
 '.ag-prism-sidebar-modal',
 '[role="dialog"]',
 '#ag-cs-settings-sec',
];
const BLOCKING_UI_SEL = [
 ...BASE_BLOCK_SELECTORS,
 '[id^="typeahead-item-"][role="option"]',
 'html[data-ag-pp-open="1"]',
 'html[data-ag-cs-model-menu]',
].join(', ');
const NO_TR_ATTRS = [
 ['translate', 'no'],
 ['data-no-translate', 'true'],
 ['data-ag-localization-skip', 'true'],
 ['data-agy-no-translate', 'true'],
 ['data-antigravity-zh-skip', '1'],
 ['data-ag-no-i18n', ''],
 ['data-agi18n-ignore', '1'],
];
const FOLLOWUP_LABELS = {
 'zh-CN': '你可以接着问：|后续追问建议',
 'zh-TW': '你可以接著問：|後續追問建議',
 en: 'Suggested follow-ups:|Suggested follow-ups',
 ja: '続けて質問できます：|フォローアップ候補',
 ko: '이어서 물어보기:|후속 질문 제안',
 es: 'Puedes seguir preguntando:|Sugerencias de seguimiento',
 fr: 'Vous pouvez demander ensuite :|Suggestions de suivi',
 de: 'Mögliche Rückfragen:|Vorgeschlagene Rückfragen',
 tr: 'Şunlarla devam edebilirsiniz:|Takip önerileri',
};
const FOLLOWUP_CSS = [
 '.ag-prism-sg-wrap{--ag-prism-sg-bg:var(--ag-prism-bg-card,#131824db);--ag-prism-sg-acc:var(--ag-cs-accent,var(--ag-prism-accent,#60a5fa));--ag-prism-sg-bg-hover:color-mix(in srgb,var(--ag-prism-sg-bg) 92%,var(--ag-prism-sg-acc));--ag-prism-sg-border:var(--ag-prism-border-subtle,#ffffff14);--ag-prism-sg-border-hover:color-mix(in srgb,var(--ag-prism-sg-acc) 40%,var(--ag-prism-border-default,#ffffff24));--ag-prism-sg-sheen:var(--ag-prism-glass-sheen,#ffffff0f);--ag-prism-sg-blur:var(--ag-prism-glass-blur,16px);--ag-prism-sg-fg:var(--ag-prism-text-primary,#f1f5f9);--ag-prism-sg-muted:var(--ag-prism-text-muted,#94a3b8);--ag-prism-sg-icon:var(--ag-prism-sg-muted);--ag-prism-sg-shadow:inset 0 1px 0 var(--ag-prism-sg-sheen);--ag-prism-sg-shadow-hover:var(--ag-prism-shadow-surface,0 10px 28px #0000003d);display:flex;flex-direction:column;gap:11px;width:100%;margin:16px 0 10px;padding:0;animation:agPrismSgFadeIn .19s cubic-bezier(.22,1,.36,1) both}',
 ':is(html[data-ag-cs-theme="light"],html>body:is(.theme-light,.light-theme,.light)) .ag-prism-sg-wrap{--ag-prism-sg-bg:var(--ag-prism-bg-card,#ffffffd6);--ag-prism-sg-acc:var(--ag-cs-accent,var(--ag-prism-accent,#2563eb));--ag-prism-sg-border:var(--ag-prism-border-subtle,#0f172a12);--ag-prism-sg-border-hover:color-mix(in srgb,var(--ag-prism-sg-acc) 40%,var(--ag-prism-border-default,#0f172a21));--ag-prism-sg-sheen:var(--ag-prism-glass-sheen,#ffffffad);--ag-prism-sg-fg:var(--ag-prism-text-primary,#0f172a);--ag-prism-sg-muted:var(--ag-prism-text-muted,#64748b);--ag-prism-sg-shadow-hover:var(--ag-prism-shadow-surface,0 8px 24px #0f172a14)}',
 '.ag-prism-sg-label{font-size:13px;font-weight:500;letter-spacing:.01em;line-height:1.4;color:var(--ag-prism-sg-muted);user-select:none;padding:0 2px}',
 '.ag-prism-sg-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;width:100%;align-items:stretch}',
 '.ag-prism-sg-wrap .ag-prism-sg-card{appearance:none;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;gap:12px;min-width:0;min-height:92px;padding:14px 16px 13px;margin:0;border-radius:16px;border:1px solid var(--ag-prism-sg-border);background:var(--ag-prism-sg-bg);backdrop-filter:blur(var(--ag-prism-sg-blur)) saturate(130%);color:var(--ag-prism-sg-fg);box-shadow:var(--ag-prism-sg-shadow);font-family:inherit;text-align:left;cursor:pointer;transition:background-color .14s ease,border-color .14s ease,transform .16s cubic-bezier(.22,1,.36,1),box-shadow .16s ease}',
 '.ag-prism-sg-wrap .ag-prism-sg-card:hover{background:var(--ag-prism-sg-bg-hover);border-color:var(--ag-prism-sg-border-hover);box-shadow:var(--ag-prism-sg-shadow),var(--ag-prism-sg-shadow-hover);transform:translateY(-1px)}',
 '.ag-prism-sg-wrap .ag-prism-sg-card:active{transform:translateY(0) scale(.988)}',
 '.ag-prism-sg-wrap .ag-prism-sg-card:focus-visible{outline:2px solid var(--ag-prism-sg-acc);outline-offset:2px}',
 '.ag-prism-sg-text{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;text-overflow:ellipsis;font-size:13px;font-weight:450;line-height:1.48;color:var(--ag-prism-sg-fg);word-break:break-word}',
 '.ag-prism-sg-icon{display:block;width:14px;height:14px;color:var(--ag-prism-sg-icon);opacity:.78;flex-shrink:0;transition:opacity .14s ease,transform .16s cubic-bezier(.22,1,.36,1),color .14s ease}',
 '.ag-prism-sg-card:hover .ag-prism-sg-icon{opacity:1;color:var(--ag-prism-sg-acc);transform:translateX(2px)}',
 'html[data-ag-cs-perf-mode="performance"] .ag-prism-sg-card{backdrop-filter:none}html[data-ag-cs-motion="off"] :is(.ag-prism-sg-wrap,.ag-prism-sg-card,.ag-prism-sg-icon){animation:none;transition:none}@media (prefers-reduced-motion:reduce){.ag-prism-sg-wrap,.ag-prism-sg-wrap *{animation:none;transition:none}}',
 '@keyframes agPrismSgFadeIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:translateY(0)}}',
].join('\n');
const safeRun = (fn) => { try { return fn(); } catch {} return undefined; };
const clearTimer = (id) => { if (id) clearTimeout(id); };
const attrText = (el, name) => String(el?.getAttribute?.(name) || '');
const nodeText = (node) => { const raw = node ? node.nodeValue : ''; return typeof raw === 'string' ? raw : ''; };
const isExcludedPaneNode = (el) => Boolean(el && typeof el.closest === 'function' && el.closest(EXCLUDED_PANE_SEL));
function markNoTrOwned(el) {
 if (el && typeof el.setAttribute === 'function') {
  for (let i = 0; i < NO_TR_ATTRS.length; i++) el.setAttribute(NO_TR_ATTRS[i][0], NO_TR_ATTRS[i][1]);
  el.setAttribute('data-ag-owned', '1');
  el.setAttribute('data-ag-prism-suggester-owned', '1');
 }
 return el;
}
function normalizeLang(raw) {
 const s = String(raw || '').trim().toLowerCase().replace(/_/g, '-');
 if (!s || s === 'auto') return '';
 if (s === 'yue' || s.startsWith('yue-') || s === 'zh-yue' || s.includes('cantonese')) return 'zh-CN';
 if (/^zh-(tw|hk|mo|hant)/.test(s) || s === 'tw' || s === 'hant') return 'zh-TW';
 if (/^zh(?:\b|-)/.test(s)) return 'zh-CN';
 if (/^(ja|jp)(?:\b|-)/.test(s) || s === 'japanese') return 'ja';
 if (/^(ko|kr)(?:\b|-)/.test(s) || s === 'korean') return 'ko';
 if (/^es(?:\b|-)/.test(s) || s === 'spanish') return 'es';
 if (/^fr(?:\b|-)/.test(s) || s === 'french') return 'fr';
 if (/^de(?:\b|-)/.test(s) || s === 'german') return 'de';
 if (/^tr(?:\b|-)/.test(s) || s === 'turkish' || s === 'türkçe' || s === 'turkce') return 'tr';
 if (/^en(?:\b|-)/.test(s) || s === 'english') return 'en';
 return '';
}
function resolveDocLang(doc) {
 return safeRun(() => {
  const de = doc?.documentElement;
  if (de?.getAttribute) {
   const l1 = normalizeLang(de.getAttribute('data-ag-cs-lang')) || normalizeLang(de.getAttribute('data-ag-prism-lang'));
   if (l1) return l1;
  }
  const navObj = G && 'navigator' in G ? G.navigator : typeof navigator !== 'undefined' ? navigator : null;
  return normalizeLang(navObj?.language || '') || 'en';
 }) || 'en';
}
function createSuggesterBridge(win) {
 let seq = 0, disposed = false;
 const pending = new Map();
 const resolve = (id, res) => {
  const entry = pending.get(Number(id));
  if (!entry) return false;
  pending.delete(Number(id));
  clearTimeout(entry.timer);
  entry.resolve(res);
  return true;
 };
 const call = (action, payload = {}, timeoutMs = DEFAULT_RPC_TIMEOUT_MS) => {
  if (disposed) return Promise.resolve({ ok: false, reason: 'bridge-disposed' });
  const binding = win && typeof win[BINDING_NAME] === 'function' ? win[BINDING_NAME] : G[BINDING_NAME];
  if (typeof binding !== 'function') return Promise.resolve({ ok: false, reason: 'bridge-offline' });
  const id = ++seq;
  return new Promise((resFn) => {
   const timer = setTimeout(() => { pending.delete(id); resFn({ ok: false, reason: 'rpc-timeout' }); }, timeoutMs);
   pending.set(id, { resolve: resFn, timer });
   try { binding(JSON.stringify({ id, action, payload: payload || {} })); }
   catch (err) { clearTimeout(timer); pending.delete(id); resFn({ ok: false, reason: 'rpc-throw', error: String(err?.message || err) }); }
  });
 };
 const dispose = () => {
  disposed = true;
  for (const [, entry] of pending.entries()) { clearTimeout(entry.timer); safeRun(() => entry.resolve({ ok: false, reason: 'bridge-disposed' })); }
  pending.clear();
 };
 return { call, resolve, dispose, isDisposed: () => disposed };
}
function isVisibleNode(el) {
 if (!el || el.hidden === true || el.isConnected === false) return false;
 const st = el.style;
 if (st && (st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0')) return false;
 if (typeof el.closest === 'function' && el.closest('[hidden], .hidden')) return false;
 if (typeof el.checkVisibility === 'function' && !el.checkVisibility()) return false;
 return true;
}
function getActiveMainCascade(doc) {
 const empty = { view: null, composerRoot: null, cascadeId: '', editor: null };
 if (!doc || typeof doc.querySelectorAll !== 'function') return empty;
 const views = doc.querySelectorAll('[data-testid="conversation-view"]');
 let activeView = null;
 for (let i = 0; i < views.length; i++) if (!isExcludedPaneNode(views[i]) && isVisibleNode(views[i])) { activeView = views[i]; break; }
 const findEditorIn = (rootEl) => {
  if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return null;
  const candidates = rootEl.querySelectorAll('.surface-composer [data-lexical-editor="true"], .surface-composer [contenteditable="true"], [data-testid="agent-input-box"] [contenteditable="true"], .surface-composer textarea');
  for (let i = 0; i < candidates.length; i++) if (!isExcludedPaneNode(candidates[i]) && isVisibleNode(candidates[i])) return candidates[i];
  return null;
 };
 const editor = findEditorIn(activeView) || findEditorIn(doc.body || doc.documentElement);
 const composerRoot = editor?.closest?.('.surface-composer, [data-testid="agent-input-box"]') || null;
 const cascadeHost = (activeView && (attrText(activeView, 'data-cascade-id') ? activeView : activeView.closest?.('[data-cascade-id]'))) || editor?.closest?.('[data-cascade-id]') || null;
 const cascadeId = (attrText(cascadeHost, 'data-cascade-id') || (activeView ? 'default-main' : '')).trim();
 return { view: activeView, composerRoot, cascadeId, editor };
}
function extractCleanNodeText(node) {
 if (!node) return '';
 const SKIP_SEL = '[data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"], [data-testid="changed-files-card"], [data-testid="user-message-actions"], [data-testid="step-plan"], .ag-prism-thought-overlay, .ag-prism-thought-raw-toggle, button, script, style, svg, [aria-hidden="true"]';
 const BLOCK_TAGS = /^(?:P|DIV|LI|PRE|H[1-6]|BLOCKQUOTE|SECTION|ARTICLE)$/;
 const walk = (n) => {
  if (!n) return '';
  if (n.nodeType === 3) return nodeText(n);
  if (n.nodeType !== 1 || (typeof n.matches === 'function' && safeRun(() => n.matches(SKIP_SEL)))) return '';
  const tag = String(n.tagName || '').toUpperCase();
  if (tag === 'BR') return '\n';
  let acc = '';
  for (let c = n.firstChild; c; c = c.nextSibling) acc += walk(c);
  return BLOCK_TAGS.test(tag) ? acc + '\n' : acc;
 };
 return walk(node).replace(/^(?:Agent said|You said)\s*\n+/i, '').replace(/^Worked for [^\n]+\n+/i, '').replace(/^(?:Agent working|Running[^\n]*)\s*\n*/gim, '').replace(/\n{3,}/g, '\n\n').trim();
}
function extractTurnsFromView(viewEl) {
 if (!viewEl || typeof viewEl.querySelectorAll !== 'function') return [];
 const rawNodes = Array.from(viewEl.querySelectorAll('[data-testid="user-message-content"], [data-testid="user-message-bubble"], [data-testid="planner-response-text"], [data-testid="agent-response"]')).filter((el) => !isExcludedPaneNode(el));
 if (rawNodes.length === 0) return [];
 // 尾扫剪枝：满 6 轮且角色翻转即停，绝不回溯早期历史节点
 const rawSet = new Set(rawNodes), hasNestedRaw = new Set(), revTurns = [];
 for (let i = rawNodes.length - 1; i >= 0; i--) {
  const el = rawNodes[i];
  let nested = hasNestedRaw.has(el);
  if (!nested) {
   for (let cur = el.parentElement || el.parentNode; cur && cur !== viewEl; cur = cur.parentElement || cur.parentNode) {
    if (rawSet.has(cur)) { hasNestedRaw.add(el); nested = true; break; }
   }
  }
  if (nested) continue;
  const role = attrText(el, 'data-testid').startsWith('user-') ? 'user' : 'assistant';
  const prev = revTurns[revTurns.length - 1];
  if (revTurns.length >= 6 && (!prev || prev.role !== role)) break;
  const text = extractCleanNodeText(el);
  if (!text) continue;
  if (prev && prev.role === role) prev.text = `${text}\n\n${prev.text}`.slice(-2400);
  else revTurns.push({ role, text });
 }
 return revTurns.reverse();
}
function hasScopedIndicator(scopeEl, selector) {
 if (!scopeEl || typeof scopeEl.querySelectorAll !== 'function') return false;
 const nodes = scopeEl.querySelectorAll(selector);
 for (let i = 0; i < nodes.length; i++) {
  if (!isExcludedPaneNode(nodes[i]) && isVisibleNode(nodes[i])) return true;
 }
 return false;
}
function hasBlockingUiOpen(doc) {
 if (!doc) return false;
 const de = doc.documentElement;
 if (de && typeof de.getAttribute === 'function') {
  if (de.getAttribute('data-ag-pp-open') === '1') return true;
  const modelMenuAttr = de.getAttribute('data-ag-cs-model-menu');
  if (modelMenuAttr !== null && modelMenuAttr !== '0' && modelMenuAttr !== 'off' && modelMenuAttr !== 'false') return true;
 }
 return hasScopedIndicator(doc, BLOCKING_UI_SEL);
}
function getComposerText(edEl) {
 if (!edEl) return '';
 if (typeof edEl.value === 'string') return edEl.value;
 if (typeof edEl.__lexicalTextContent === 'string') return edEl.__lexicalTextContent;
 return String(edEl.textContent || '');
}
function insertTextIntoComposer(doc, edEl, text) {
 if (!edEl || !text) return false;
 safeRun(() => edEl.focus?.());
 const win = doc?.defaultView || G;
 if (typeof edEl.value === 'string') {
  edEl.value = text;
  safeRun(() => {
   edEl.selectionStart = edEl.selectionEnd = text.length;
  });
  safeRun(() => {
   const EvCtor = win?.InputEvent || win?.Event || (typeof Event === 'function' ? Event : null);
   if (typeof EvCtor === 'function') edEl.dispatchEvent(new EvCtor('input', { bubbles: true }));
  });
  return true;
 }
 const viaLexical = safeRun(() => {
  const lex = edEl.__lexicalEditor;
  if (!lex || !lex._commands || typeof lex._commands.keys !== 'function' || typeof lex.dispatchCommand !== 'function') return false;
  safeRun(() => lex.focus?.());
  for (const cmdKey of lex._commands.keys()) {
   if (cmdKey && cmdKey.type === 'CONTROLLED_TEXT_INSERTION_COMMAND') {
    lex.dispatchCommand(cmdKey, text);
    return true;
   }
  }
  return false;
 });
 if (viaLexical) return true;
 if (safeRun(() => doc && typeof doc.execCommand === 'function' && doc.execCommand('insertText', false, text))) return true;
 return Boolean(
  safeRun(() => {
   edEl.textContent = text;
   const EvCtor = win?.InputEvent || win?.Event;
   if (typeof EvCtor === 'function') {
    edEl.dispatchEvent(new EvCtor('input', { bubbles: true, data: text, inputType: 'insertText' }));
   }
   return true;
  })
 );
}
function createReturnArrowSvg(doc) {
 const mk = (tag, pairs) => {
  const el = typeof doc.createElementNS === 'function' ? doc.createElementNS(SVG_NS, tag) : doc.createElement(tag);
  for (let i = 0; i < pairs.length; i += 2) el.setAttribute(pairs[i], pairs[i + 1]);
  return el;
 };
 const svg = mk('svg', ['class', 'ag-prism-sg-icon', 'viewBox', '0 0 16 16', 'width', '14', 'height', '14', 'fill', 'none', 'aria-hidden', 'true']);
 const stroke = ['stroke', 'currentColor', 'stroke-width', '1.5', 'stroke-linecap', 'round', 'stroke-linejoin', 'round'];
 svg.appendChild(mk('path', ['d', 'M3.5 3.5V7.5C3.5 9.15685 4.84315 10.5 6.5 10.5H12.5', ...stroke]));
 svg.appendChild(mk('path', ['d', 'M9.75 7.75L12.5 10.5L9.75 13.25', ...stroke]));
 return svg;
}
function resolveFollowupMount(snap) {
 const view = snap?.view;
 if (!view) return null;
 const vps = typeof view.querySelectorAll === 'function' ? view.querySelectorAll('[data-testid="autoscroll-viewport"]') : [];
 let vp = null;
 for (let i = 0; i < vps.length; i++) if (!isExcludedPaneNode(vps[i])) { vp = vps[i]; break; }
 if (vp) {
  const kids = vp.children || vp.childNodes || [];
  let fb = null;
  for (let i = 0; i < kids.length; i++) {
   const ch = kids[i];
   if (!ch || ch.nodeType !== 1 || String(ch.tagName || '').toUpperCase() !== 'DIV') continue;
   const t = String(ch.className || '').split(/\s+/);
   if (t.includes('mx-auto') && t.includes('w-full')) {
    if (!fb) fb = ch;
    if (ch.querySelector?.('[data-testid="planner-response-text"], [data-testid="agent-response"], [data-testid="user-message-content"], [data-testid="user-message-bubble"]')) return { parent: ch, before: null };
   }
  }
  if (fb) return { parent: fb, before: null };
 }
 let before = null;
 const kids = view.children || view.childNodes || [];
 for (let i = 0; i < kids.length; i++) {
  const ch = kids[i];
  if (!ch || ch.nodeType !== 1) continue;
  if (attrText(ch, 'data-testid') === 'agent-input-box' || String(ch.className || '').split(/\s+/).includes('surface-composer')) { before = ch; break; }
 }
 if (!before && snap.composerRoot && snap.composerRoot.parentNode === view) before = snap.composerRoot;
 return { parent: view, before };
}
function normalizeSuggestionList(res) {
 if (Array.isArray(res?.suggestions)) {
  const out = [];
  for (let i = 0; i < res.suggestions.length && out.length < 3; i++) {
   const s = String(res.suggestions[i] || '').trim();
   if (s) out.push(s);
  }
  if (out.length) return out;
 }
 if (typeof res?.suggestion === 'string' && res.suggestion.trim()) return [res.suggestion.trim()];
 return [];
}
function createPromptSuggesterRuntime(env = {}) {
 const win = env.window || G;
 const doc = env.document || (win && win.document) || null;
 if (!doc) return null;
 const bridge = createSuggesterBridge(win);
 safeRun(() => {
  win.__agPrismSuggesterBridge = bridge;
  win.__agPrismSuggesterResolve = bridge.resolve;
 });
 safeRun(() => {
  G.__agPrismSuggesterBridge = bridge;
  G.__agPrismSuggesterResolve = bridge.resolve;
 });
 const nowMs =
  typeof env.now === 'function'
   ? env.now
   : () => (win && win.Date && typeof win.Date.now === 'function' ? win.Date.now() : Date.now());
 const computeTurnSig = (turns) => turns.map((t) => `${t.role}:${t.text.length}:${t.text.slice(-48)}`).join('|');
 let destroyed = false, runtimeActive = false, reqCounter = 0, acceptingNow = false;
 let config = { enabled: false, ttlMinutes: 15 };
 let backendMeta = { aiReady: false, engine: 'unconfigured', profileName: '', model: '' };
 let mutObserver = null, mountRaf = 0, mountRafUsesTimeout = false;
 let currentCascadeId = '', settleTimer = null, settleCascadeId = '', settleCompletedAt = 0;
 let ttlExpiryTimer = null, mutDebounceTimer = 0;
 let lastRenderedHost = null, lastRenderedSig = '', pendingHiddenCheck = false;
 const getCurrentSessionKey = () => {
  const live = getActiveMainCascade(doc)?.cascadeId;
  return (live || currentCascadeId || 'default-main').trim();
 };
 const isolateForSession = (key) => {
  const k = String(key || '');
  if (!k || k === snapshot.sessionKey) return;
  snapshot.sessionKey = k;
  snapshot.status = 'idle';
  snapshot.suggestions = [];
  snapshot.errorCode = '';
  snapshot.error = '';
  if (currentCascadeId && currentCascadeId !== k) {
   const rid = inflightByCascade.get(currentCascadeId);
   if (rid) {
    inflightByCascade.delete(currentCascadeId);
    void bridge.call('cancel', { requestId: rid }, 2000).catch(() => {});
   }
  }
  emitSnapshot();
 };
 const sessionStore = new Map(), runningByCascade = new Map(), sidebarRunningByCascade = new Map();
 const bgCompletedAtByCascade = new Map(), inflightByCascade = new Map();
 const listeners = [];
 const snapshot = { enabled: false, status: 'idle', suggestions: [], errorCode: '', error: '', updatedAt: 0, sessionKey: '' };
 const subscribers = new Set();
 const readSnapshot = () => ({ ...snapshot, suggestions: [...snapshot.suggestions] });
 const emitSnapshot = () => {
  if (destroyed) return;
  const copy = readSnapshot();
  for (const listener of [...subscribers]) safeRun(() => listener(copy));
 };
 const patchSnapshot = (patch) => {
  Object.assign(snapshot, patch, { enabled: Boolean(config.enabled), updatedAt: Date.now(), sessionKey: getCurrentSessionKey() });
  emitSnapshot();
 };
 const inferErrorCode = (res, err) => {
  if (res?.errorCode) return String(res.errorCode);
  const reason = String(res?.reason || err?.reason || '');
  const msg = String(res?.error || err?.message || '').toLowerCase();
  if (reason === 'ai-not-configured' || /profile|not configured/.test(msg)) return 'no_profile';
  if (/auth|unauthorized|forbidden|\b401\b|\b403\b|api key/.test(msg)) return 'auth_failed';
  if (/rate limit|\b429\b|quota/.test(msg)) return 'rate_limited';
  if (reason === 'rpc-timeout' || /timeout|timed out/.test(msg)) return 'timeout';
  if (reason === 'upstream-error') return 'provider_error';
  return 'network_error';
 };
 const settleSnapshot = (res, err, fallbackMsg, hasList) => {
  const code = inferErrorCode(res, err);
  const msg = String(res?.error || err?.message || res?.reason || fallbackMsg || 'request_failed');
  if (code === 'disabled' || code === 'cancelled') return patchSnapshot({ status: 'idle', suggestions: [], errorCode: code, error: '' });
  if (/^(empty[-_]conversation|no[-_]clear[-_]step|no[-_]suggestions)$/.test(code) || (!res && !err) || (res?.ok && !hasList)) return patchSnapshot({ status: 'ready', suggestions: [], errorCode: '', error: '' });
  return patchSnapshot({ status: 'error', suggestions: [], errorCode: code, error: msg });
 };
 const getTtlMs = () => {
  const m = Number(config.ttlMinutes);
  return Math.max(60000, (Number.isFinite(m) && m > 0 ? m : 15) * 60 * 1000);
 };
 const on = (target, type, fn, opts) => {
  if (!target || typeof target.addEventListener !== 'function') return;
  target.addEventListener(type, fn, opts);
  listeners.push(() => safeRun(() => target.removeEventListener(type, fn, opts)));
 };
 const getLabels = () => {
  const raw = FOLLOWUP_LABELS[resolveDocLang(doc)] || FOLLOWUP_LABELS.en;
  const [header, group] = raw.split('|');
  return { header, group: group || header };
 };
 const removeLegacyDom = () => {
  safeRun(() => doc.querySelectorAll?.(LEGACY_CLEANUP_SEL)?.forEach?.((n) => n.remove()));
  safeRun(() =>
   doc.querySelectorAll?.('[data-ag-prism-ghost-active]')?.forEach?.((el) => {
    el.removeAttribute('data-ag-prism-ghost-active');
    el.style?.removeProperty?.('--ag-prism-ghost-min-h');
   })
  );
 };
 const ensureStyle = () => {
  if (destroyed || !config.enabled) return;
  let st = doc.getElementById(SUGGESTER_STYLE_ID);
  if (!st) {
   st = doc.createElement('style');
   st.id = SUGGESTER_STYLE_ID;
   markNoTrOwned(st);
   st.textContent = FOLLOWUP_CSS;
   (doc.head || doc.documentElement)?.appendChild(st);
  }
 };
 const cancelMountRaf = () => {
  if (!mountRaf) return;
  const id = mountRaf, isTimeout = mountRafUsesTimeout;
  mountRaf = 0; mountRafUsesTimeout = false;
  if (!isTimeout && typeof win?.cancelAnimationFrame === 'function') safeRun(() => win.cancelAnimationFrame(id));
  clearTimer(id);
 };
 const clearTtlTimer = () => { clearTimer(ttlExpiryTimer); ttlExpiryTimer = null; };
 const clearMutDebounce = () => { clearTimer(mutDebounceTimer); mutDebounceTimer = 0; };
 const clearSettleTimer = () => { clearTimer(settleTimer); settleTimer = null; settleCascadeId = ''; settleCompletedAt = 0; };
 const drainMutObserver = () => { if (mutObserver && typeof mutObserver.takeRecords === 'function') safeRun(() => mutObserver.takeRecords()); };
 const removeFollowupCardsDom = () => {
  lastRenderedHost = null; lastRenderedSig = '';
  if (!doc.querySelectorAll) return;
  const nodes = doc.querySelectorAll(CARDS_SEL);
  if (!nodes.length) return;
  nodes.forEach((n) => n.remove());
  drainMutObserver();
 };
 const cancelInflight = (cid, timeoutMs) => {
  const rid = inflightByCascade.get(cid);
  if (!rid) return;
  inflightByCascade.delete(cid);
  void bridge.call('cancel', { requestId: rid }, timeoutMs).catch(() => {});
 };
 const SPINNER_SEL = '[data-testid="status-loading-spinner"], .lucide-square, .lucide-circle-stop';
 const COMPOSER_NOISE_RE = /取消置顶|取消固定|unpin|\b(?:pin|menu|more|options|delete|archive|rename|close|dismiss|voice|context)\b/i;
 const scanStopButtons = (rootEl, strict) => {
  if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return false;
  if (rootEl.querySelector?.(strict ? '.lucide-square, .lucide-circle-stop' : SPINNER_SEL)) return true;
  const btns = rootEl.querySelectorAll('button, [role="button"]');
  for (let i = 0; i < btns.length; i++) {
   const b = btns[i];
   if (strict && !isVisibleNode(b)) continue;
   const tid = attrText(b, 'data-testid').trim();
   const lbl = (attrText(b, 'aria-label') || attrText(b, 'title')).trim();
   if (strict && COMPOSER_NOISE_RE.test(`${tid} ${lbl}`)) continue;
   const hit = strict
    ? /(?:^|[^a-z])(?:stop|cancel|abort)(?:[^a-z]|$)/i.test(tid) || /(?:^|\b)(?:stop|cancel|abort)(?:\b|$)|停止|取消|中止/i.test(lbl)
    : /(?:stop|cancel)/i.test(tid) || /(?:stop|cancel|停止|取消)/i.test(lbl);
   if (hit) return true;
  }
  return false;
 };
 const isSidebarRowRunning = (row) =>
  Boolean(row) && (attrText(row, 'data-ag-cs-row-running') === '1' || scanStopButtons(row, false));
 const scanSidebarBackgroundCompletions = (activeCid) => {
  if (!doc || typeof doc.querySelectorAll !== 'function') return;
  const rows = doc.querySelectorAll('[data-testid="conversation-row-sidebar"]');
  const now = nowMs(), ttlMs = getTtlMs();
  for (let i = 0; i < rows.length; i++) {
   const rawCid = attrText(rows[i], 'data-cascade-id').trim();
   if (!rawCid) continue;
   const rowRunning = isSidebarRowRunning(rows[i]);
   const wasRowRunning = Boolean(sidebarRunningByCascade.get(rawCid));
   sidebarRunningByCascade.set(rawCid, rowRunning);
   if (rowRunning) bgCompletedAtByCascade.delete(rawCid);
   else if (wasRowRunning && rawCid !== activeCid) bgCompletedAtByCascade.set(rawCid, now);
  }
  for (const [k, ts] of bgCompletedAtByCascade.entries()) {
   if (now - ts > ttlMs) bgCompletedAtByCascade.delete(k);
  }
 };
 const findSidebarRowForCascade = (cid) => {
  if (!cid || !doc || typeof doc.querySelectorAll !== 'function') return null;
  const rows = doc.querySelectorAll('[data-testid="conversation-row-sidebar"]');
  for (let i = 0; i < rows.length; i++) {
   if (attrText(rows[i], 'data-cascade-id').trim() === cid) return rows[i];
  }
  return null;
 };
 const isSnapRunning = (snap) => {
  if (!snap) return false;
  if (hasScopedIndicator(snap.view, RUNNING_SEL) || hasScopedIndicator(snap.composerRoot, RUNNING_SEL)) return true;
  if (scanStopButtons(snap.composerRoot, true)) return true;
  if (!snap.cascadeId) return false;
  const sbRow = findSidebarRowForCascade(snap.cascadeId);
  return Boolean(sbRow && isSidebarRowRunning(sbRow));
 };
 const touchSessionEntry = (cascadeId, patch) => {
  if (!cascadeId) return null;
  const prev = sessionStore.get(cascadeId) || { turnSig: '', suggestions: [], dismissed: false, sampledSig: '', createdAt: 0 };
  const next = { ...prev, ...patch };
  sessionStore.delete(cascadeId);
  sessionStore.set(cascadeId, next);
  while (sessionStore.size > MAX_SESSION_ENTRIES) sessionStore.delete(sessionStore.keys().next().value);
  return next;
 };
 const getOfferedSuggestionsForActiveCascade = () => {
  if (destroyed || !config.enabled) return null;
  const snap = getActiveMainCascade(doc);
  if (!snap.cascadeId || !snap.editor || !snap.view) return null;
  if (isSnapRunning(snap) || hasBlockingUiOpen(doc)) return null;
  const entry = sessionStore.get(snap.cascadeId);
  if (!entry || entry.dismissed || !Array.isArray(entry.suggestions) || entry.suggestions.length === 0 || !entry.turnSig) return null;
  const ttlMs = getTtlMs(), now = nowMs();
  if (entry.createdAt > 0 && now - entry.createdAt > ttlMs) {
   touchSessionEntry(snap.cascadeId, { suggestions: [], turnSig: '', createdAt: 0 });
   return null;
  }
  const curTurns = extractTurnsFromView(snap.view);
  if (curTurns.length === 0 || curTurns[curTurns.length - 1].role !== 'assistant') return null;
  const curSig = computeTurnSig(curTurns);
  if (curSig !== entry.turnSig) return null;
  const remainMs = entry.createdAt > 0 ? Math.max(0, ttlMs - (now - entry.createdAt)) : ttlMs;
  return { ...snap, suggestions: [...entry.suggestions], turnSig: entry.turnSig, remainMs };
 };
 const dismissFollowupCards = (opts = {}) => {
  const snap = getActiveMainCascade(doc);
  const cid = opts.cascadeId || snap.cascadeId || currentCascadeId;
  if (cid) {
   if (!opts.fromCancel) cancelInflight(cid, 2500);
   const existing = sessionStore.get(cid);
   if (existing) {
    if (opts.markDismissed) touchSessionEntry(cid, { dismissed: true });
    else if (!opts.keepSuggestion) touchSessionEntry(cid, { suggestions: [], turnSig: '', dismissed: false });
   }
  }
  removeFollowupCardsDom();
 };
 const applyFollowupCard = (text, ownerCascadeId = '') => {
  if (destroyed || !config.enabled || acceptingNow || !text) return false;
  if (hasBlockingUiOpen(doc)) return false;
  const snap = getActiveMainCascade(doc);
  if (!snap.editor || !snap.cascadeId || (ownerCascadeId && snap.cascadeId !== ownerCascadeId)) return false;
  acceptingNow = true;
  try {
   const strictFocus = (win && win.__agPrismStrictInputFocus) || G.__agPrismStrictInputFocus || null;
   safeRun(() => strictFocus?.allowReturnFocus?.(doc, snap.editor, 250));
   const ok = insertTextIntoComposer(doc, snap.editor, text);
   if (!ok) return false;
   safeRun(() => snap.editor.focus?.());
   touchSessionEntry(snap.cascadeId, { dismissed: true });
   removeFollowupCardsDom();
   return true;
  } finally {
   acceptingNow = false;
  }
 };
 const selectFollowupCard = (idx = 0) => {
  const offered = getOfferedSuggestionsForActiveCascade();
  if (!offered || !offered.suggestions.length) {
   removeFollowupCardsDom();
   return false;
  }
  const text = offered.suggestions[idx] || offered.suggestions[0];
  return applyFollowupCard(text, offered.cascadeId);
 };
 const syncFollowupCardsForActiveCascade = () => {
  clearTtlTimer();
  const offered = getOfferedSuggestionsForActiveCascade();
  const mount = offered ? resolveFollowupMount(offered) : null;
  const host = mount?.parent || null;
  if (!offered || !host) {
   removeFollowupCardsDom();
   return false;
  }
  ttlExpiryTimer = setTimeout(() => {
   ttlExpiryTimer = null;
   if (!destroyed && config.enabled) syncFollowupCardsForActiveCascade();
  }, Math.min(2147483600, offered.remainMs + 60));
  ttlExpiryTimer?.unref?.();
  const labels = getLabels();
  const nextSig = `${offered.cascadeId}\x1f${offered.turnSig}\x1f${labels.header}\x1f${offered.suggestions.join('\x1e')}`;
  const existingNodes = doc.querySelectorAll ? doc.querySelectorAll(CARDS_SEL) : [];
  let reused = null;
  let removedAny = false;
  for (let i = 0; i < existingNodes.length; i++) {
   const n = existingNodes[i];
   if (
    !reused &&
    n.parentNode === host &&
    n.isConnected !== false &&
    lastRenderedHost === host &&
    lastRenderedSig === nextSig &&
    (!mount.before || n.nextSibling === mount.before)
   ) {
    reused = n;
   } else {
    n.remove();
    removedAny = true;
   }
  }
  if (reused) {
   if (removedAny) drainMutObserver();
   return true;
  }
  ensureStyle();
  const cardsEl = doc.createElement('div');
  cardsEl.className = 'ag-prism-sg-wrap';
  cardsEl.setAttribute('data-testid', CARDS_TESTID);
  cardsEl.setAttribute('data-cascade-owner', offered.cascadeId);
  cardsEl.setAttribute('role', 'region');
  cardsEl.setAttribute('aria-label', labels.group);
  markNoTrOwned(cardsEl);
  cardsEl.setAttribute('data-agi18n-ignore', '1');

  const labelEl = doc.createElement('div');
  labelEl.className = 'ag-prism-sg-label';
  labelEl.textContent = labels.header;
  cardsEl.appendChild(labelEl);

  const rowEl = doc.createElement('div');
  rowEl.className = 'ag-prism-sg-row';
  for (let i = 0; i < offered.suggestions.length; i++) {
   const itemText = offered.suggestions[i];
   const btn = doc.createElement('button');
   btn.type = 'button';
   btn.className = 'ag-prism-sg-card';
   btn.setAttribute('data-testid', CARD_TESTID);
   btn.setAttribute('data-sg-idx', String(i));
   btn.addEventListener('click', (ev) => {
    ev.preventDefault?.();
    ev.stopPropagation?.();
    applyFollowupCard(itemText, offered.cascadeId);
   });
   const textSpan = doc.createElement('span');
   textSpan.className = 'ag-prism-sg-text';
   textSpan.textContent = itemText;
   btn.appendChild(textSpan);
   btn.appendChild(createReturnArrowSvg(doc));
   rowEl.appendChild(btn);
  }
  cardsEl.appendChild(rowEl);
  if (mount.before && typeof host.insertBefore === 'function') host.insertBefore(cardsEl, mount.before);
  else host.appendChild(cardsEl);
  lastRenderedHost = host;
  lastRenderedSig = nextSig;
  drainMutObserver();
  return true;
 };
 const triggerSuggest = async (opts = {}) => {
  if (destroyed || !config.enabled) return { ok: false, reason: 'disabled' };
  const snap = getActiveMainCascade(doc), targetCascadeId = snap.cascadeId;
  if (!targetCascadeId || !snap.view || !snap.editor) return { ok: false, reason: 'no-active-cascade' };
  if (isSnapRunning(snap) || hasBlockingUiOpen(doc)) return { ok: false, reason: 'agent-running' };
  if (inflightByCascade.has(targetCascadeId)) return { ok: false, reason: 'already-loading' };
  const turns = extractTurnsFromView(snap.view);
  if (!turns.length || turns[turns.length - 1].role !== 'assistant') return { ok: false, reason: 'no-completed-assistant-turn' };
  const sigNow = computeTurnSig(turns), forceRefresh = Boolean(opts.forceRefresh), existing = sessionStore.get(targetCascadeId);
  if (!forceRefresh && existing && existing.turnSig === sigNow && existing.suggestions?.length && !existing.dismissed) {
   patchSnapshot({ status: 'ready', suggestions: [...existing.suggestions], errorCode: '', error: '' });
   syncFollowupCardsForActiveCascade();
   return { ok: true, cached: true, suggestions: [...existing.suggestions], suggestion: existing.suggestions[0] };
  }
  touchSessionEntry(targetCascadeId, { sampledSig: sigNow });
  const requestId = `sg_${++reqCounter}_${Date.now().toString(36)}`;
  inflightByCascade.set(targetCascadeId, requestId);
  if (snap.cascadeId === targetCascadeId) removeFollowupCardsDom();
  patchSnapshot({ status: 'loading', errorCode: '', error: '' });
  let res = null, callErr = null;
  try { res = await bridge.call('suggest', { cascadeId: targetCascadeId, turns, lang: resolveDocLang(doc), forceRefresh, requestId }, DEFAULT_RPC_TIMEOUT_MS); }
  catch (err) { callErr = err; }
  if (destroyed || !config.enabled || inflightByCascade.get(targetCascadeId) !== requestId) {
   patchSnapshot({ status: 'idle' });
   return { ok: false, cancelled: true };
  }
  inflightByCascade.delete(targetCascadeId);
  if (getCurrentSessionKey() !== targetCascadeId) return { ok: false, cancelled: true, reason: 'session-changed' };
  const list = normalizeSuggestionList(res);
  if (!res || !res.ok || !list.length) {
   touchSessionEntry(targetCascadeId, { suggestions: [], turnSig: '', dismissed: false });
   settleSnapshot(res, callErr, 'suggest-failed', list.length > 0);
   syncFollowupCardsForActiveCascade();
   return { ok: false, errorCode: snapshot.errorCode, error: snapshot.error };
  }
  const originTs = Number(opts.completedAt) > 0 ? Number(opts.completedAt) : nowMs();
  touchSessionEntry(targetCascadeId, { turnSig: sigNow, suggestions: list, dismissed: false, sampledSig: sigNow, createdAt: originTs });
  patchSnapshot({ status: 'ready', suggestions: list, errorCode: '', error: '' });
  syncFollowupCardsForActiveCascade();
  return { ok: true, cascadeId: targetCascadeId, suggestions: [...list], suggestion: list[0], engine: res.engine, cached: Boolean(res.cached) };
 };
 const BRIDGE_OFFLINE_MSG = 'Suggester bridge unavailable';
 const requestSuggestions = async (opts = {}) => {
  const force = Boolean(opts?.force);
  if (destroyed || !config.enabled) {
   patchSnapshot({ status: 'idle', suggestions: [], errorCode: 'disabled', error: '' });
   return { ok: false, suggestions: [], errorCode: 'disabled', error: '' };
  }
  const reqSessionKey = getCurrentSessionKey();
  if (!force && snapshot.sessionKey === reqSessionKey && snapshot.status === 'ready' && snapshot.suggestions.length > 0 && Date.now() - snapshot.updatedAt <= getTtlMs()) {
   return { ok: true, suggestions: [...snapshot.suggestions], source: 'cache' };
  }
  const snap = getActiveMainCascade(doc), cascadeId = snap.cascadeId || currentCascadeId || 'default-main';
  const turns = snap.view ? extractTurnsFromView(snap.view) : [];
  const draft = typeof opts.draft === 'string' ? opts.draft : getComposerText(snap.editor);
  const contextText = typeof opts.contextText === 'string' ? opts.contextText : turns.map((t) => t.text).join('\n\n');
  const requestId = `sg_${++reqCounter}_${Date.now().toString(36)}`;
  inflightByCascade.set(cascadeId, requestId);
  patchSnapshot({ status: 'loading', errorCode: '', error: '' });
  let res = null, callErr = null;
  try { res = await bridge.call('suggest', { cascadeId, turns, draft, contextText, lang: resolveDocLang(doc), forceRefresh: force, requestId }, DEFAULT_RPC_TIMEOUT_MS); }
  catch (err) { callErr = err; }
  if (destroyed || inflightByCascade.get(cascadeId) !== requestId) return { ok: false, suggestions: [], errorCode: snapshot.errorCode, error: snapshot.error };
  inflightByCascade.delete(cascadeId);
  if (getCurrentSessionKey() !== reqSessionKey) return { ok: false, suggestions: [], errorCode: 'cancelled', error: '', reason: 'session-changed' };
  const list = normalizeSuggestionList(res), bridgeOffline = res?.reason === 'bridge-offline' || res?.reason === 'bridge-disposed';
  if (bridgeOffline || !res || !res.ok || !list.length) {
   settleSnapshot(bridgeOffline ? { reason: res.reason, error: BRIDGE_OFFLINE_MSG } : res, callErr, 'suggest-failed', list.length > 0);
   return { ok: false, suggestions: [], errorCode: snapshot.errorCode, error: snapshot.error };
  }
  patchSnapshot({ status: 'ready', suggestions: list, errorCode: '', error: '' });
  return { ok: true, suggestions: [...list], source: 'live' };
 };
 const subscribe = (listener) => {
  if (typeof listener !== 'function') return () => {};
  subscribers.add(listener);
  return () => {
   subscribers.delete(listener);
  };
 };
 const scheduleSettleForCascade = (cid, delayMs, completedAtTs = 0, retriesLeft = 4) => {
  clearSettleTimer();
  settleCascadeId = cid;
  settleCompletedAt = completedAtTs > 0 ? completedAtTs : nowMs();
  settleTimer = setTimeout(() => {
   settleTimer = null;
   const targetCid = settleCascadeId, targetCompletedAt = settleCompletedAt;
   settleCascadeId = '';
   settleCompletedAt = 0;
   if (destroyed || !config.enabled || !targetCid) return;
   if (nowMs() - targetCompletedAt > getTtlMs()) {
    bgCompletedAtByCascade.delete(targetCid);
    return;
   }
   const latestSnap = getActiveMainCascade(doc);
   if (latestSnap.cascadeId !== targetCid || !latestSnap.view || !latestSnap.editor) return;
   if (isSnapRunning(latestSnap) || hasBlockingUiOpen(doc)) return;
   const turns = extractTurnsFromView(latestSnap.view);
   const hasAssistantTail = turns.length > 0 && turns[turns.length - 1].role === 'assistant';
   const sig = hasAssistantTail ? computeTurnSig(turns) : '';
   const prevEntry = sessionStore.get(targetCid);
   if (!hasAssistantTail || !sig || (prevEntry && prevEntry.sampledSig === sig)) {
    if (retriesLeft > 0) scheduleSettleForCascade(targetCid, 360, targetCompletedAt, retriesLeft - 1);
    else bgCompletedAtByCascade.delete(targetCid);
    return;
   }
   bgCompletedAtByCascade.delete(targetCid);
   void triggerSuggest({ fromAuto: true, completedAt: targetCompletedAt });
  }, delayMs);
 };
 const registerIdleSessionSig = (cid, view) => {
  if (!view || sessionStore.has(cid)) return;
  const existingSig = computeTurnSig(extractTurnsFromView(view));
  if (existingSig) touchSessionEntry(cid, { turnSig: '', suggestions: [], dismissed: false, sampledSig: existingSig, createdAt: 0 });
 };
 const checkAgentStateTransition = () => {
  if (destroyed || !config.enabled) return;
  const snap = getActiveMainCascade(doc);
  const cid = snap.cascadeId;
  scanSidebarBackgroundCompletions(cid);
  if (!cid || !snap.view) {
   currentCascadeId = '';
   clearSettleTimer();
   clearTtlTimer();
   removeFollowupCardsDom();
   return;
  }
  const runningNow = isSnapRunning(snap);
  if (cid !== currentCascadeId) {
   isolateForSession(cid);
   currentCascadeId = cid;
   clearSettleTimer();
   runningByCascade.set(cid, runningNow);
   syncFollowupCardsForActiveCascade();
   const bgDoneAt = bgCompletedAtByCascade.get(cid) || 0;
   if (bgDoneAt > 0) {
    const ageMs = nowMs() - bgDoneAt;
    if (ageMs < 0 || ageMs > getTtlMs()) bgCompletedAtByCascade.delete(cid);
    else if (!runningNow && config.enabled) scheduleSettleForCascade(cid, 320, bgDoneAt, 5);
    return;
   }
   registerIdleSessionSig(cid, runningNow ? null : snap.view);
   return;
  }
  const wasRunning = Boolean(runningByCascade.get(cid));
  runningByCascade.set(cid, runningNow);
  if (runningNow) {
   bgCompletedAtByCascade.delete(cid);
   if (sessionStore.has(cid)) touchSessionEntry(cid, { suggestions: [], turnSig: '', dismissed: false });
   if (settleCascadeId === cid) clearSettleTimer();
   cancelInflight(cid, 2500);
   removeFollowupCardsDom();
   return;
  }
  if (wasRunning && !runningNow && config.enabled) {
   bgCompletedAtByCascade.delete(cid);
   scheduleSettleForCascade(cid, AUTO_SETTLE_MS, nowMs(), 4);
   return;
  }
  const pendingBgDoneAt = bgCompletedAtByCascade.get(cid) || 0;
  if (pendingBgDoneAt > 0 && config.enabled && !settleTimer && !inflightByCascade.has(cid)) {
   const ageMs = nowMs() - pendingBgDoneAt;
   if (ageMs >= 0 && ageMs <= getTtlMs()) {
    scheduleSettleForCascade(cid, 280, pendingBgDoneAt, 4);
    return;
   }
   bgCompletedAtByCascade.delete(cid);
  }
  if (!settleTimer && !inflightByCascade.has(cid)) registerIdleSessionSig(cid, snap.view);
  syncFollowupCardsForActiveCascade();
 };
 const scheduleMountCheck = () => {
  if (destroyed || !config.enabled || mountRaf) return;
  const onMountTick = () => {
   mountRaf = 0;
   mountRafUsesTimeout = false;
   checkAgentStateTransition();
  };
  mountRafUsesTimeout = typeof win?.requestAnimationFrame !== 'function';
  mountRaf = mountRafUsesTimeout ? setTimeout(onMountTick, 32) : win.requestAnimationFrame(onMountTick);
 };
 const scheduleMutCheck = () => {
  if (destroyed || !config.enabled) return;
  clearMutDebounce();
  mutDebounceTimer = setTimeout(() => {
   mutDebounceTimer = 0;
   scheduleMountCheck();
  }, 120);
 };
 const activateRuntime = () => {
  if (destroyed || runtimeActive) return;
  runtimeActive = true;
  ensureStyle();
  const initSnap = getActiveMainCascade(doc);
  currentCascadeId = initSnap.cascadeId;
  snapshot.sessionKey = getCurrentSessionKey();
  if (currentCascadeId) {
   const initRunning = isSnapRunning(initSnap);
   runningByCascade.set(currentCascadeId, initRunning);
   if (!initRunning) registerIdleSessionSig(currentCascadeId, initSnap.view);
  }
  scanSidebarBackgroundCompletions(currentCascadeId);
  on(
   doc,
   'visibilitychange',
   () => {
    if (!destroyed && config.enabled && !doc.hidden && pendingHiddenCheck) {
     pendingHiddenCheck = false;
     scheduleMutCheck();
    }
   },
   true
  );
  const domBus = (win && (win.__agDomBus || win.__agPrismDomBus)) || null;
  if (!(domBus?.subscribe || typeof win?.MutationObserver === 'function') || !doc.documentElement) return;
  const isHcPortal = (n) => {
   if (!n || n.nodeType !== 1 || n === doc.body || n === doc.documentElement) return false;
   const f = n.firstElementChild;
   return Boolean(
    n.hasAttribute?.('data-hover-card-popup') ||
     f?.hasAttribute?.('data-hover-card-popup') ||
     f?.firstElementChild?.hasAttribute?.('data-hover-card-popup') ||
     (n.hasAttribute?.('data-base-ui-portal') && n.querySelector?.('[data-hover-card-popup]'))
   );
  };
  const isOwn = (n) =>
   Boolean(
    n &&
     n.nodeType === 1 &&
     (n.id === 'ag-prism-prompt-suggester-root' ||
      n.id === SUGGESTER_STYLE_ID ||
      n.hasAttribute?.('data-ag-prism-suggester-owned') ||
      n.getAttribute?.('data-testid') === CARDS_TESTID)
   );
  const someMutNode = (m, fn) => {
   for (const list of [m.addedNodes, m.removedNodes]) {
    if (!list) continue;
    for (let i = 0; i < list.length; i++) if (fn(list[i])) return true;
   }
   return false;
  };
  const hasMutNode = (m) => Boolean((m.addedNodes && m.addedNodes.length) || (m.removedNodes && m.removedNodes.length));
  const Q_TAGS = new Set('DIV|SECTION|ARTICLE|MAIN|ASIDE|FOOTER|HEADER|NAV'.split('|'));
  const matchTidOrQ = (n, tids, sel, budget) => {
   if (!n || n.nodeType !== 1) return false;
   if (tids.has(attrText(n, 'data-testid')) || (n.hasAttribute?.('data-ag-cs-row-running') && sel.includes('row-running'))) return true;
   if (!budget || budget.n <= 0 || !(n.firstElementChild || n.children?.length) || !Q_TAGS.has(String(n.tagName || '').toUpperCase())) return false;
   budget.n--;
   return Boolean(n.querySelector?.(sel));
  };
  const SB_TIDS = new Set(['conversation-row-sidebar', 'status-loading-spinner']);
  const VP_TIDS = new Set([...RUNNING_TESTIDS, 'thinking-collapsible-trigger', 'user-message-content', 'user-message-bubble', 'planner-response-text', 'agent-response']);
  const OWNED_SEL = `[data-ag-prism-suggester-owned],${CARDS_SEL},[data-hover-card-popup],.toast-viewport`;
  const SB_SCOPE_SEL = 'aside,[data-testid="sidebar-split"]>div:first-child,[data-testid="conversation-list-sidebar"],[data-testid="project-header"]';
  const SB_QUERY_SEL = '[data-testid="conversation-row-sidebar"],[data-testid="status-loading-spinner"],[data-ag-cs-row-running]';
  const VP_QUERY_SEL = [...VP_TIDS].map((tid) => `[data-testid="${tid}"]`).join(',');
  const isSuggesterNoise = (m, budget) => {
   const t = m?.target, el = t && (t.nodeType === 1 ? t : t.parentElement);
   if (!el || isOwn(el) || isHcPortal(el)) return true;
   if (m.type === 'childList' && hasMutNode(m)) {
    if (!someMutNode(m, (n) => !isOwn(n))) return true;
    if (el === doc.body && !someMutNode(m, (n) => !isHcPortal(n))) return true;
   }
   if (typeof el.closest !== 'function') return false;
   if (el.closest(OWNED_SEL)) return true;
   if (m.type === 'attributes' && m.attributeName === 'class') {
    const tid = attrText(el, 'data-testid');
    if (tid !== 'conversation-view' && tid !== 'agent-input-box' && tid !== 'conversation-row-sidebar' && !el.hasAttribute?.('data-cascade-id') && !el.classList?.contains?.('agy-home')) return true;
   }
   if (m.type !== 'childList') return false;
   const inSidebar = Boolean(el.closest(SB_SCOPE_SEL));
   const scopeSel = inSidebar ? SB_QUERY_SEL : el.closest('[data-testid="autoscroll-viewport"]') ? VP_QUERY_SEL : '';
   if (!scopeSel) return false;
   return !someMutNode(m, (n) => matchTidOrQ(n, inSidebar ? SB_TIDS : VP_TIDS, scopeSel, budget));
  };
  const onMut = (muts) => {
   if (destroyed || !config.enabled) return;
   if (doc.hidden) {
    pendingHiddenCheck = true;
    return;
   }
   const budget = { n: 8 };
   let sawRootAttr = false;
   for (let i = 0; i < muts.length; i++) {
    const m = muts[i];
    if (m.type === 'attributes' && m.target === doc.documentElement) {
     sawRootAttr = true;
     continue;
    }
    if ((m.type === 'childList' || m.type === 'attributes') && !isSuggesterNoise(m, budget)) {
     scheduleMutCheck();
     return;
    }
   }
   if (sawRootAttr) syncFollowupCardsForActiveCascade();
  };
  const obsOpts = {
   childList: true,
   subtree: true,
   attributes: true,
   attributeFilter: 'data-cascade-id|data-ag-cs-row-running|data-ag-cs-lang|data-ag-prism-lang|data-ag-pp-open|data-ag-cs-model-menu|hidden|class|data-op-thought-state'.split('|'),
  };
  if (domBus?.subscribe) {
   mutObserver = { disconnect: domBus.subscribe('suggester-dom', onMut, { doc, win, priority: 'low', observeOptions: obsOpts }) };
  } else {
   mutObserver = new win.MutationObserver(onMut);
   mutObserver.observe(doc.documentElement, obsOpts);
  }
 };
 const deactivateRuntime = () => {
  runtimeActive = false;
  clearSettleTimer();
  clearTtlTimer();
  clearMutDebounce();
  cancelMountRaf();
  lastRenderedHost = null;
  lastRenderedSig = '';
  pendingHiddenCheck = false;
  if (mutObserver) {
   safeRun(() => mutObserver.disconnect());
   mutObserver = null;
  }
  while (listeners.length) safeRun(listeners.pop());
  for (const [, rid] of inflightByCascade.entries()) {
   void bridge.call('cancel', { requestId: rid }, 2000).catch(() => {});
  }
  inflightByCascade.clear();
  for (const store of [sessionStore, runningByCascade, sidebarRunningByCascade, bgCompletedAtByCascade]) store.clear();
  currentCascadeId = '';
  snapshot.sessionKey = '';
  removeFollowupCardsDom();
  doc.getElementById?.(SUGGESTER_STYLE_ID)?.remove?.();
  doc.documentElement?.removeAttribute?.(SUGGESTER_HTML_ATTR);
 };
 const applyConfig = (nextCfg = {}, nextBackend = null) => {
  if (destroyed) return;
  if (nextCfg && typeof nextCfg === 'object') {
   const nextTtl = Number(nextCfg.ttlMinutes);
   config = {
    enabled: nextCfg.enabled === undefined ? config.enabled : Boolean(nextCfg.enabled),
    ttlMinutes: Number.isFinite(nextTtl) && nextTtl > 0 ? Math.max(1, Math.min(120, Math.round(nextTtl))) : config.ttlMinutes,
   };
  }
  if (nextBackend && typeof nextBackend === 'object') backendMeta = { ...backendMeta, ...nextBackend };
  removeLegacyDom();
  const de = doc.documentElement;
  if (config.enabled) {
   activateRuntime();
   ensureStyle();
   if (de) de.setAttribute(SUGGESTER_HTML_ATTR, 'on');
   syncFollowupCardsForActiveCascade();
   patchSnapshot({});
  } else {
   deactivateRuntime();
   patchSnapshot({ status: 'idle', suggestions: [], errorCode: '', error: '' });
  }
 };
 const refresh = async () => {
  const res = await bridge.call('get-config', {}, 6000);
  if (!destroyed && res && res.ok) applyConfig(res.config, res.backend);
  return res;
 };
 const sync = () => {
  removeLegacyDom();
  if (config.enabled) checkAgentStateTransition();
  void refresh();
 };
 const destroy = () => {
  if (destroyed) return;
  destroyed = true;
  deactivateRuntime();
  subscribers.clear();
  removeLegacyDom();
  doc.getElementById?.(SUGGESTER_STYLE_ID)?.remove?.();
  doc.getElementById?.(MODEL_DD_STYLE_ID)?.remove?.();
  doc.documentElement?.removeAttribute?.(SUGGESTER_HTML_ATTR);
  bridge.dispose();
 };
 const getDebugState = () => {
  const offered = getOfferedSuggestionsForActiveCascade();
  return {
   destroyed,
   active: runtimeActive,
   observerActive: Boolean(mutObserver),
   listenerCount: listeners.length,
   config: { ...config },
   backend: { ...backendMeta },
   currentCascadeId,
   cardsActive: Boolean(offered),
   loading: Boolean(currentCascadeId && inflightByCascade.has(currentCascadeId)),
   suggestions: offered ? [...offered.suggestions] : [],
   suggestion: offered ? offered.suggestions[0] || '' : '',
   trackedSessions: sessionStore.size,
  };
 };
 removeLegacyDom();
 void refresh();
 return {
  sync,
  refresh,
  applyConfig,
  triggerSuggest,
  requestSuggestions,
  getSnapshot: readSnapshot,
  subscribe,
  checkAgentStateTransition,
  selectFollowupCard,
  dismissFollowupCards,
  extractConversationTurns: () => {
   const snap = getActiveMainCascade(doc);
   return snap.view ? extractTurnsFromView(snap.view) : [];
  },
  getDebugState,
  destroy,
 };
}
G.__agPrismSuggesterFactory = createPromptSuggesterRuntime;
if (typeof window !== 'undefined' && window) window.__agPrismSuggesterFactory = createPromptSuggesterRuntime;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
