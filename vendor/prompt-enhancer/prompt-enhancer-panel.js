// Obsidian Prism — Ch23 Prompt Suite 顶缘便签：光学令牌、Shadow DOM 宿主、宿主发现、词级 Diff、三页签渲染（纯 DOM API / ASCII CSS）
(function (root) {
 'use strict';
 const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
 if (!G) return;
 const SVG_NS = 'http://www.w3.org/2000/svg';
 const STYLE_ID = 'ag-prism-prompt-enhancer-css';
 const NO_TR_KEYS = ['translate:no', 'data-no-translate:true', 'data-ag-localization-skip:true', 'data-agy-no-translate:true', 'data-antigravity-zh-skip:1', 'data-ag-no-i18n:', 'data-agi18n-ignore:true', 'data-ag-owned:1', 'data-ag-prism-pe-owned:1'];
 const ICONS = {
  sparkle: 'M8 2l1.4 3.6L13 7l-3.6 1.4L8 12l-1.4-3.6L3 7l3.6-1.4L8 2z',
  close: 'M4 4l8 8M12 4l-8 8',
  restore: 'M3.5 6.5H10a3.5 3.5 0 1 1 0 7H6.5M3.5 6.5L6 4M3.5 6.5L6 9',
  pin: 'M9.6 2.4l4 4-1.7 1.7-1.1.3-1.2 2.5-3.5-3.5 2.5-1.2.3-1.1zM6.4 9.6L3 13',
  trash: 'M3.5 4.5h9M6.5 4.5V3h3v1.5M5 4.5l.5 8h5l.5-8',
  insert: 'M8 3v7M5.5 7.5L8 10l2.5-2.5M3.5 12.5h9',
 };
 const TABS = ['suggest', 'notes', 'enhance'];
 const PRESETS = ['architecture', 'debug', 'concise', 'elaborate'];
 const LABEL_KEYS = { suggest: 'tabSuggest', notes: 'tabNotes', enhance: 'button', architecture: 'pArchitecture', debug: 'pDebug', concise: 'pConcise', elaborate: 'pElaborate' };
 const STATIC_TEXT = {
  sugTitle: 'tabSuggest', sugRefresh: 'sRefresh', pinTitle: 'nPinned', pinAll: 'nAll', noteNewBtn: 'nNew', noteDraftBtn: 'nFromDraft',
  noteHint: 'nEmptyHint', noteSave: 'nSave', noteCancel: 'cancel', noteEmptyText: 'nNoMatch', noteClearBtn: 'nClear', toastBtn: 'nUndo',
  copyBtn: 'copy', regenBtn: 'regen',
 };
 const PLACEHOLDER = { noteSearch: 'nSearch', noteTitle: 'nTitle', noteBody: 'nBody' };
 // 样式注入 Shadow Root：宿主仅 :host 命中（.ag-ps-root 兜底无 shadow 降级态）
 const SUITE_CSS = ':host{position:fixed;inset:0;width:100vw;height:100vh;z-index:2147483000;pointer-events:none;font-size:12.5px;line-height:1.5;color:var(--ag-prism-ps-txt);--ag-prism-ps-bg:#14161beb;--ag-prism-ps-sfc:#1e2129f0;--ag-prism-ps-sbt:#ffffff0b;--ag-prism-ps-bdr:#ffffff17;--ag-prism-ps-bds:#ffffff29;--ag-prism-ps-ins:#ffffff14;--ag-prism-ps-shd:0 14px 38px #00000075,0 2px 8px #00000052;--ag-prism-ps-txt:#F2F4F8;--ag-prism-ps-mut:#A3ACBE;--ag-prism-ps-fnt:#747D90;--ag-prism-ps-acc:#5E6AD2;--ag-prism-ps-acs:#5e6ad229;--ag-prism-ps-aci:#FFFFFF;--ag-prism-ps-dbg:#ef626229;--ag-prism-ps-din:#F7A8A8;--ag-prism-ps-abg:#34c78629;--ag-prism-ps-ain:#8DE9C1;--ag-prism-ps-ebg:#ef626221;--ag-prism-ps-ebd:#ef626257;--ag-prism-ps-ein:#F09A9A;--ag-prism-ps-trl:#7E89F5;--ag-prism-ps-trh:#C4CBFF}:host([data-ps-theme="light"]){--ag-prism-ps-bg:#FAF8F4;--ag-prism-ps-sfc:#FFFFFF;--ag-prism-ps-sbt:#F2EFE8;--ag-prism-ps-bdr:#1c19151c;--ag-prism-ps-bds:#1c191538;--ag-prism-ps-ins:#ffffffe6;--ag-prism-ps-shd:0 14px 34px #3c302033,0 2px 7px #3c302021;--ag-prism-ps-txt:#181715;--ag-prism-ps-mut:#57534C;--ag-prism-ps-fnt:#7A746A;--ag-prism-ps-acc:#C65F3E;--ag-prism-ps-acs:#c65f3e1f;--ag-prism-ps-aci:#FFFFFF;--ag-prism-ps-dbg:#cd3a321c;--ag-prism-ps-din:#A32620;--ag-prism-ps-abg:#1a8a561f;--ag-prism-ps-ain:#146640;--ag-prism-ps-ebg:#cd3a321c;--ag-prism-ps-ebd:#cd3a324d;--ag-prism-ps-ein:#A32620;--ag-prism-ps-trl:#C65F3E;--ag-prism-ps-trh:#C65F3E}*{box-sizing:border-box}[hidden]{display:none!important}button{font:inherit;color:inherit;cursor:pointer;margin:0}:focus-visible{outline:2px solid var(--ag-prism-ps-acc);outline-offset:1px}svg{flex:0 0 auto;width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}.ag-ps-tab,.ag-ps-panel{position:absolute;pointer-events:auto;border:1px solid var(--ag-prism-ps-bdr);background:var(--ag-prism-ps-bg);box-shadow:inset 0 1px 0 var(--ag-prism-ps-ins)}.ag-ps-tab{height:26px;padding:0 10px;display:inline-flex;align-items:center;gap:6px;border-bottom:0;border-radius:9px 9px 0 0;color:var(--ag-prism-ps-mut);font-weight:500;white-space:nowrap;transition:color 140ms,background-color 140ms,border-color 140ms}.ag-ps-tab:hover{color:var(--ag-prism-ps-txt);border-color:var(--ag-prism-ps-bds)}.ag-ps-tab[aria-expanded="true"]{color:var(--ag-prism-ps-txt);background:var(--ag-prism-ps-sfc)}.ag-ps-panel{display:flex;flex-direction:column;overflow:hidden;border-radius:12px;box-shadow:inset 0 1px 0 var(--ag-prism-ps-ins),var(--ag-prism-ps-shd);backdrop-filter:blur(14px);opacity:0;transform:translateY(6px);transition:opacity 180ms cubic-bezier(.22,1,.36,1),transform 180ms cubic-bezier(.22,1,.36,1)}.ag-ps-panel[data-ps-open="1"]{opacity:1;transform:none}.ag-ps-hd,.ag-ps-ft,.ag-ps-hr,.ag-ps-fr,.ag-ps-fl,.ag-ps-bar,.ag-ps-sec,.ag-ps-step,.ag-ps-ct,.ag-ps-badge,.ag-ps-tabs,.ag-ps-chip,.ag-ps-btn,.ag-ps-pill,.ag-ps-ca,.ag-ps-toast{display:flex;align-items:center;gap:6px}.ag-ps-hd,.ag-ps-ft{justify-content:space-between;padding:0 10px}.ag-ps-hd{flex:0 0 44px;border-bottom:1px solid var(--ag-prism-ps-bdr)}.ag-ps-ft{flex:0 0 46px;border-top:1px solid var(--ag-prism-ps-bdr);background:var(--ag-prism-ps-sbt)}.ag-ps-hr,.ag-ps-fr,.ag-ps-ic,.ag-ps-ntc{flex:0 0 auto}.ag-ps-fl{flex:1 1 auto;min-width:0;color:var(--ag-prism-ps-mut);font-size:11.5px;white-space:nowrap;overflow:hidden}.ag-ps-sec{justify-content:space-between;min-height:20px}.ag-ps-tabs{gap:2px;padding:3px;border-radius:9px;background:var(--ag-prism-ps-sbt)}.ag-ps-sec h4{margin:0;font-size:11px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:var(--ag-prism-ps-fnt)}.ag-ps-tb{height:26px;padding:0 11px;border:0;border-radius:7px;background:none;color:var(--ag-prism-ps-mut);font-weight:500;white-space:nowrap}.ag-ps-tb:is(:hover,[aria-selected="true"]){color:var(--ag-prism-ps-txt)}.ag-ps-tb[aria-selected="true"]{background:var(--ag-prism-ps-sfc);box-shadow:inset 0 1px 0 var(--ag-prism-ps-ins)}.ag-ps-badge{height:22px;padding:0 8px;border-radius:999px;background:var(--ag-prism-ps-sbt);color:var(--ag-prism-ps-mut);font-size:11px;white-space:nowrap}.ag-ps-badge::before,.ag-ps-ctx[data-on="1"]::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--ag-prism-ps-acc)}.ag-ps-ic{width:26px;height:26px;justify-content:center;border:0;border-radius:7px;background:none;color:var(--ag-prism-ps-mut)}.ag-ps-ic:hover{background:var(--ag-prism-ps-sbt);color:var(--ag-prism-ps-txt)}:is(.ag-ps-ic,.ag-ps-pri,.ag-ps-btn)[disabled]{opacity:.4;cursor:default}.ag-ps-step button[disabled]{opacity:.35}.ag-ps-ntc{margin:8px 10px 0;padding:8px 10px;border:1px solid transparent;border-radius:9px;background:var(--ag-prism-ps-acs);font-size:12px;line-height:1.45}.ag-ps-ntc[data-tone="error"]{background:var(--ag-prism-ps-ebg);border-color:var(--ag-prism-ps-ebd);color:var(--ag-prism-ps-ein)}.ag-ps-ntc .ag-ps-ntc{border:0;background:none;padding:0}.ag-ps-ntc b,.ag-ps-hint b{display:block;font-weight:600}.ag-ps-ntc span{display:block;margin-top:2px;color:var(--ag-prism-ps-mut)}.ag-ps-bd{flex:1 1 auto;min-height:0;overflow:auto;padding:10px;display:flex;flex-direction:column;gap:8px}.ag-ps-list,.ag-ps-pills{display:flex;flex-direction:column;gap:6px}.ag-ps-pills{flex-direction:row;flex-wrap:wrap}.ag-ps-skel{height:30px;border-radius:9px;background:var(--ag-prism-ps-sbt)}.ag-ps-chip,.ag-ps-btn,.ag-ps-pill,.ag-ps-card,.ag-ps-out,.ag-ps-in,.ag-ps-ta{border:1px solid var(--ag-prism-ps-bdr);background:var(--ag-prism-ps-sfc);color:var(--ag-prism-ps-txt)}:is(.ag-ps-chip,.ag-ps-btn,.ag-ps-pill){white-space:nowrap;transition:border-color 140ms,color 140ms}:is(.ag-ps-chip,.ag-ps-btn,.ag-ps-pill):is(:hover,[data-on="1"]){border-color:var(--ag-prism-ps-acc)}.ag-ps-chip{min-height:30px;padding:6px 10px;border-radius:9px;text-align:left;font-size:12.5px;line-height:1.4}.ag-ps-btn{height:28px;padding:0 11px;border-radius:8px;background:var(--ag-prism-ps-sbt);font-weight:500}.ag-ps-pill{height:26px;padding:0 10px;border-radius:999px;background:var(--ag-prism-ps-sbt);color:var(--ag-prism-ps-mut);font-size:12px}.ag-ps-pill:is(:hover,[data-on="1"]){color:var(--ag-prism-ps-acc)}.ag-ps-ctx[data-on="1"]{background:var(--ag-prism-ps-acs)}.ag-ps-pri{height:30px;padding:0 13px;border:0;border-radius:8px;background:var(--ag-prism-ps-acc);color:var(--ag-prism-ps-aci);font-weight:600;white-space:nowrap}.ag-ps-pri:hover{opacity:.9}.ag-ps-card{position:relative;display:flex;flex-direction:column;gap:2px;padding:8px 10px;border-radius:10px}.ag-ps-card:hover{border-color:var(--ag-prism-ps-bds)}.ag-ps-card[data-pinned="1"] .ag-ps-ct svg{color:var(--ag-prism-ps-acc)}.ag-ps-ct{font-weight:600}.ag-ps-ct span,.ag-ps-toast span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ag-ps-cb{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;color:var(--ag-prism-ps-mut);font-size:12px;line-height:1.45;white-space:pre-wrap;word-break:break-word}.ag-ps-ca{position:absolute;right:6px;top:6px;gap:2px;padding:2px;border-radius:8px;background:var(--ag-prism-ps-sfc);box-shadow:0 1px 4px #00000047;opacity:0;transition:opacity 140ms}.ag-ps-card:is(:hover,:focus-within) .ag-ps-ca{opacity:1}.ag-ps-step button{width:22px;height:22px;color:var(--ag-prism-ps-txt);background:var(--ag-prism-ps-sbt);border:1px solid var(--ag-prism-ps-bds)}.ag-ps-ca .ag-ps-ic{width:22px;height:22px}.ag-ps-in,.ag-ps-ta{flex:1 1 auto;min-width:0;padding:6px 9px;border-radius:8px;font:inherit;font-size:12.5px;line-height:1.45}.ag-ps-ta{resize:none;min-height:46px;max-height:96px}:is(.ag-ps-in,.ag-ps-ta)::placeholder{color:var(--ag-prism-ps-fnt)}.ag-ps-hint{padding:8px 10px;border-radius:9px;background:var(--ag-prism-ps-sbt);color:var(--ag-prism-ps-mut);font-size:12px;line-height:1.5}.ag-ps-hint b{margin-bottom:2px;color:var(--ag-prism-ps-txt)}.ag-ps-out{position:relative;flex:1 1 auto;min-height:92px;padding:10px;border-radius:10px;font-size:12.5px;line-height:1.6;white-space:pre-wrap;word-break:break-word;overflow:auto}:host([data-ps-state="open-streaming"]) .ag-ps-out{overflow:hidden}:host([data-ps-state="open-streaming"]) .ag-ps-out::after{content:"";position:absolute;inset:0;border-radius:10px;padding:1.5px;background:linear-gradient(110deg,transparent 32%,var(--ag-prism-ps-trl) 46%,var(--ag-prism-ps-trh) 50%,var(--ag-prism-ps-trl) 54%,transparent 68%) 120% 0/240% 100% no-repeat;-webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);mask-composite:exclude;animation:ag-ps-trail 1.4s linear infinite;pointer-events:none}@keyframes ag-ps-trail{to{background-position:-120% 0}}.ag-ps-out :is(del,ins){padding:1px 0;margin:0 2px;border-radius:3px;text-decoration:none}.ag-ps-out del{background:var(--ag-prism-ps-dbg);color:var(--ag-prism-ps-din);text-decoration:line-through}.ag-ps-out ins{background:var(--ag-prism-ps-abg);color:var(--ag-prism-ps-ain)}.ag-ps-toast{justify-content:space-between;margin:0 10px 8px;padding:7px 10px;border:1px solid var(--ag-prism-ps-bdr);border-radius:9px;background:var(--ag-prism-ps-sfc);box-shadow:0 4px 14px #00000042;color:var(--ag-prism-ps-mut);font-size:12px}.ag-ps-step b{font-weight:600;min-width:44px;text-align:center}.ag-ps-empty{display:flex;flex-direction:column;align-items:flex-start;gap:6px;padding:12px;border:1px dashed var(--ag-prism-ps-bdr);border-radius:10px;color:var(--ag-prism-ps-mut);font-size:12px;line-height:1.5}:host-context(html[data-ag-cs-perf-mode="performance"]) .ag-ps-panel{backdrop-filter:none}:host-context(html[data-ag-cs-motion="off"]) *{transition:none!important}@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important}.ag-ps-panel{transform:none!important}}';
 const ACT = 'data-ps-act', ARG = 'data-ps-arg', TID_ATTR = 'data-testid';
 const isFn = (v) => typeof v === 'function';
 const isStr = (v) => typeof v === 'string';
 const safe = (fn) => { try { return fn(); } catch {} };
 const setA = (el, k, v) => el.setAttribute(k, v);
 const add = (parent, child) => parent.appendChild(child);
 const clearEl = (el) => { while (el?.firstChild) el.removeChild(el.firstChild); };
 function sanitizeEnhancedText(raw) {
  if (!isStr(raw)) return '';
  const text = raw.replace(/^﻿/, '').replace(/\r\n?/g, '\n').trim();
  if (!text) return '';
  const m = /^```[a-zA-Z0-9_-]*[ \t]*\n([\s\S]*?)\n```$/.exec(text);
  return m && !m[1].includes('\n```') ? m[1].trim() : text;
 }
 function setHidden(el, hide) {
  if (!el) return;
  el.hidden = Boolean(hide);
  if (hide) setA(el,  'hidden', ''); else el.removeAttribute?.('hidden');
 }
 function markOwned(el) {
  if (isFn(el?.setAttribute)) {
   for (const k of NO_TR_KEYS) { const i = k.indexOf(':'); setA(el, k.slice(0, i), k.slice(i + 1)); }
  }
  return el;
 }
 function mkEl(doc, tag, cls, attrs, text) {
  const n = doc.createElement(tag);
  if (cls) n.className = cls;
  if (attrs) for (const k in attrs) setA(n,  k, attrs[k]);
  if (isStr(text)) n.textContent = text;
  return n;
 }
 function createSvgIcon(doc, kind) {
  if (!isFn(doc?.createElementNS)) return null;
  try {
   const svg = doc.createElementNS(SVG_NS, 'svg'), p = doc.createElementNS(SVG_NS, 'path');
   setA(svg,  'viewBox', '0 0 16 16');
   setA(svg,  'aria-hidden', 'true');
   setA(p,  'd', ICONS[kind] || ICONS.sparkle);
   add(svg,  p);
   return svg;
  } catch { return null; }
 }
   const CJK_RE = /[㐀-鿿豈-﫿぀-ヿ가-힯]/;
 const WORD_RE = /[A-Za-z0-9_./:\\@#$%&*+=~^-]+/y;
 function tokenizeForDiff(text) {
  const out = [], s = String(text || '');
  for (let i = 0; i < s.length;) {
   WORD_RE.lastIndex = i;
   const w = CJK_RE.test(s[i]) ? null : WORD_RE.exec(s);
   const tok = w ? w[0] : s[i];
   out.push(tok); i += tok.length;
  }
  return out;
 }
 function lcsOps(a, b, sep) {
  const n = a.length, m = b.length, dp = [];
  for (let j = 0; j <= m; j++) dp.push(new Uint32Array(n + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[j][i] = a[i] === b[j] ? dp[j + 1][i + 1] + 1 : Math.max(dp[j][i + 1], dp[j + 1][i]);
  const ops = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
   if (a[i] === b[j]) { ops.push([0, a[i] + sep]); i++; j++; }
   else if (dp[j][i + 1] >= dp[j + 1][i]) { ops.push([-1, a[i] + sep]); i++; }
   else { ops.push([1, b[j] + sep]); j++; }
  }
  while (i < n) { ops.push([-1, a[i] + sep]); i++; }
  while (j < m) { ops.push([1, b[j] + sep]); j++; }
  const merged = [];
  for (const [kind, text] of ops) {
   const last = merged[merged.length - 1];
   if (last && last[0] === kind) last[1] += text; else merged.push([kind, text]);
  }
  return merged;
 }
 function wordDiff(original, enhanced) {
  const a = tokenizeForDiff(original), b = tokenizeForDiff(enhanced);
  if (a.length * b.length <= 40000) return lcsOps(a, b, '');
  return lcsOps(String(original || '').split('\n'), String(enhanced || '').split('\n'), '\n');
 }
 function renderDiff(doc, host, ops) {
  if (!host) return;
  clearEl(host);
  const frag = isFn(doc.createDocumentFragment) && isFn(doc.createTextNode) ? doc.createDocumentFragment() : null;
  for (const [kind, text] of ops) {
   const node = kind === 0 ? (frag ? doc.createTextNode(text) : mkEl(doc, 'span', '', null, text)) : mkEl(doc, kind < 0 ? 'del' : 'ins', '', null, text);
   add(frag || host, node);
  }
  if (frag) add(host, frag);
 }
   function buildErrorBlock(doc, l, code, text) {
  const [what, cause] = String(text || l.failed || '').split('|');
  const box = mkEl(doc, 'div', 'ag-ps-ntc', { 'data-tone': 'error', 'data-ps-error': String(code || '') });
  add(box, mkEl(doc, 'b', '', null, what || l.failed || ''));
  add(box, mkEl(doc, 'span', '', null, cause || ''));
  const acts = mkEl(doc, 'div', 'ag-ps-bar');
  for (const [act, label, cls] of [['retry', l.retry, 'ag-ps-pri'], ['checkAi', l.eCheckAi, 'ag-ps-btn'], ['close', l.cancel, 'ag-ps-btn']]) {
   add(acts, mkEl(doc, 'button', cls, { [ACT]: act }, label));
  }
  add(box, acts);
  return box;
 }
 function detectTheme(doc) {
  for (const el of [doc.documentElement, doc.body]) {
   if (!el) continue;
   const attr = String(el.getAttribute?.('data-ag-cs-theme') || el.getAttribute?.('data-theme') || '');
   if (attr === 'light' || attr === 'dark') return attr;
   if (LIGHT_CLASS_RE.test(String(el.className || ''))) return 'light';
  }
  return 'dark';
 }
 function positionSuite(els, anchorEl, win, doc, open) {
  const rect = isFn(anchorEl?.getBoundingClientRect) ? safe(() => anchorEl.getBoundingClientRect()) : null;
  if (!rect || !(Number(rect.width) > 0)) { els.host.style.display = 'none'; return; }
  const vpW = Number(win?.innerWidth) || Number(doc?.documentElement?.clientWidth) || 1280;
  const vpH = Number(win?.innerHeight) || Number(doc?.documentElement?.clientHeight) || 800;
  const top = Number(rect.top) || 0, right = Number(rect.right) || 0;
  const px = (n) => `${Math.round(n)}px`;
  els.host.style.display = '';
  if (els.tabBtn) {
   // 宿主铺满视口（pointer-events:none），耳标右缘内收 12px 贴输入框顶缘右侧，窄侧栏也绝不出视口
   els.tabBtn.style.right = px(Math.max(8, vpW - right + 12));
   els.tabBtn.style.top = px(Math.max(0, top - 26));
  }
  if (!open) return;
  const w = Math.max(280, Math.min(Number(rect.width), 460, vpW - 24)), pst = els.panel.style;
  pst.width = px(w);
  // 面板底边贴耳标顶缘（输入框顶缘上方 26px）向上生长：四边外框闭合且 0 遮挡耳标 / 输入框
  pst.maxHeight = px(Math.max(140, Math.min(460, top - 38)));
  pst.left = px(Math.max(12, Math.min(right - w, vpW - 12 - w)));
  pst.bottom = px(Math.max(0, vpH - top + 26));
 }
 const TID = 'prism-prompt-enhancer-';
 // @host-compat composerEditor / composerFooter / conversationView (src/compat/host-selectors.cjs)
 const ROOT_SEL = '[data-testid="agent-input-box"],[data-testid="composer-editor"],.surface-composer';
 const ED_SEL = '[data-lexical-editor="true"],[contenteditable="true"],textarea,div[role="textbox"][contenteditable="true"]';
 const FOOT_SEL = '.agy-composer-footer,[data-testid="composer-footer"],[data-testid="agent-input-footer"],[data-testid="input-box-bottom-toolbar"]';
 const VIEW_SEL = '[data-testid="conversation-view"],[data-cascade-id],.agy-conversation,[data-testid="chat-panel"]';
 const TURN_SEL = '[data-testid="user-message-content"],[data-testid="user-message-bubble"],[data-testid="planner-response-text"],[data-testid="agent-response"]';
 const EXCL_SEL = `[data-testid="${TID}panel"],[data-testid="${TID}suite"],[data-side-panel-focus-scope="true"],[data-testid="side-question-panel"],[data-testid="subagent-tab-conversation"]`;
 const CTX_EXCL_SEL = '[data-message-type="reasoning"],[data-testid*="reasoning"],[data-testid*="tool"],[hidden],[inert]';
 const CTX_STREAM_SEL = '[aria-busy="true"],[data-is-streaming="true"],[data-streaming="true"],[data-message-status="in_progress"],[data-status="streaming"]';
 const LIGHT_CLASS_RE = /(^|\s)(theme-light|light-theme|light|vscode-light)(\s|$)/;
 function isOwnNode(n) {
  if (!n || n.nodeType !== 1) return false;
  return n.id === STYLE_ID || Boolean(n.hasAttribute?.('data-ag-prism-pe-owned')) || String(n.getAttribute?.(TID_ATTR) || '').startsWith(TID) || Boolean(n.closest?.('[data-ag-prism-pe-owned="1"]'));
 }
 function isVisibleNode(el) {
  if (!el || el.hidden === true || el.isConnected === false) return false;
  const st = el.style;
  if (st && /^(none|hidden|0)$/.test(st.display + st.visibility + st.opacity)) return false;
  return !el.closest?.('[hidden],.hidden') && (!isFn(el.checkVisibility) || el.checkVisibility());
 }
 const isExcluded = (el) => Boolean(el?.closest?.(EXCL_SEL));
 // 零回流读取：__lexicalTextContent 与自有数据属性优先，绝不触发原型或探针 getter
 function readEditor(ed) {
  if (!ed) return '';
  if (isStr(ed.value)) return ed.value;
  if (isStr(ed.__lexicalTextContent)) return ed.__lexicalTextContent;
  const ownTextDesc = Object.getOwnPropertyDescriptor(ed, 'innerText');
  if (ownTextDesc && isStr(ownTextDesc.value)) return ownTextDesc.value;
  return String(ed.textContent || '').replace(/\u00a0/g, '');
 }
 function resolveCascadeId(doc, rootEl, edEl) {
  const pick = (el) => String(el?.getAttribute?.('data-cascade-id') || '').trim();
  const near = (el) => (el ? pick(el) || pick(el.closest?.('[data-cascade-id]')) : '');
  return near(edEl) || near(rootEl) || pick(doc?.querySelector?.('[data-cascade-id]')) || 'default-main';
 }
 const compactCtx = (s, max = 1200) => (s.length <= max ? s : `${s.slice(0, 480).trimEnd()}\n...\n${s.slice(-(max - 485)).trimStart()}`);
 function extractContext(doc, rootEl, limit) {
  if (!doc || !limit || limit <= 0) return [];
  const view = rootEl?.closest?.(VIEW_SEL) || doc.querySelector?.(VIEW_SEL);
  if (!isFn(view?.querySelectorAll)) return [];
  const nodes = Array.from(view.querySelectorAll(TURN_SEL)).filter(
   (n) => !isExcluded(n) && !n.closest?.(CTX_EXCL_SEL) && !n.matches?.(CTX_STREAM_SEL) && !n.querySelector?.(CTX_STREAM_SEL)
  );
  const items = [];
  for (const el of nodes.slice(-24)) {
   const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
   if (!txt) continue;
   const tid = String(el.getAttribute?.('data-testid') || '');
   const isUser = tid.startsWith('user-') || Boolean(el.closest?.('[data-testid="user-message"],[data-message-role="user"],[data-role="user"]'));
   items.push({ role: isUser ? 'user' : 'assistant', text: compactCtx(txt) });
  }
  const rounds = [];
  let uBuf = [], aLast = '';
  const flush = () => { if (uBuf.length && aLast) rounds.push({ u: uBuf.join('\n'), a: aLast }); uBuf = []; aLast = ''; };
  for (const it of items) {
   if (it.role === 'user') { if (aLast) flush(); uBuf.push(it.text); } else if (uBuf.length) aLast = it.text;
  }
  flush();
  return rounds.length
   ? rounds.slice(-limit).flatMap((r) => [{ role: 'user', text: compactCtx(r.u) }, { role: 'assistant', text: compactCtx(r.a) }])
   : items.slice(-limit);
 }
 function findEditorForRoot(r) {
  if (!r) return null;
  if (isFn(r.matches) && safe(() => r.matches(ED_SEL))) return isOwnNode(r) ? null : r;
  const list = r.querySelectorAll?.(ED_SEL) || [];
  for (let i = 0; i < list.length; i++) if (!isExcluded(list[i]) && !isOwnNode(list[i]) && isVisibleNode(list[i])) return list[i];
  return null;
 }
 function discoverPairs(doc) {
  const pairs = [], seen = new Set(), seenEditors = new Set();
  if (!isFn(doc?.querySelectorAll)) return pairs;
  for (const r of doc.querySelectorAll(ROOT_SEL)) {
   if (!r || seen.has(r) || isExcluded(r) || isOwnNode(r) || !isVisibleNode(r)) continue;
   const ed = findEditorForRoot(r);
   if (ed && !seenEditors.has(ed)) { seen.add(r); seenEditors.add(ed); pairs.push({ root: r, editor: ed }); }
  }
  if (!pairs.length) {
   for (const ed of doc.querySelectorAll(ED_SEL)) {
    if (!ed || seenEditors.has(ed) || isExcluded(ed) || isOwnNode(ed) || !isVisibleNode(ed)) continue;
    const r = ed.parentElement || ed;
    if (!seen.has(r)) { seen.add(r); seenEditors.add(ed); pairs.push({ root: r, editor: ed }); }
   }
  }
  return pairs;
 }
 const isEditorTarget = (t, bus) => {
  if (!t) return false;
  if (isFn(bus?.isEditorChildListTarget)) return bus.isEditorChildListTarget(t);
  const el = t.nodeType === 1 ? t : t.nodeType === 3 ? (t.parentElement || t.parentNode) : null;
  if (!el || el.nodeType !== 1) return false;
  const tg = el.tagName;
  return tg === 'TEXTAREA' || tg === 'INPUT' || el.isContentEditable === true || el.getAttribute?.('contenteditable') === 'true' || el.getAttribute?.('data-lexical-editor') === 'true' || Boolean(el.closest?.('[contenteditable="true"],[data-lexical-editor="true"]'));
 };
 function isForeignChildList(m, bus) {
  if (!m || (m.type && m.type !== 'childList')) return false;
  const tg = m.target;
  if (!tg || isOwnNode(tg) || isEditorTarget(tg, bus)) return false;
  const added = m.addedNodes || [], removed = m.removedNodes || [];
  if (!added.length && !removed.length) return true;
  for (const n of [...added, ...removed]) if (!isOwnNode(n)) return true;
  return false;
 }
 function mountEntryAnchor(doc, win, rootEl) {
  const footer = rootEl.querySelector?.(FOOT_SEL) || null;
  let didSetPosition = false, prevInlinePosition = '';
  if (!footer && rootEl?.style) {
   prevInlinePosition = String(rootEl.style.position || '');
   const compPos = isFn(win?.getComputedStyle) ? win.getComputedStyle(rootEl)?.position : '';
   if (!prevInlinePosition && (!compPos || compPos === 'static')) { rootEl.style.position = 'relative'; didSetPosition = true; }
  }
  const controlsEl = markOwned(mkEl(doc, 'div', '', { [TID_ATTR]: `${TID}controls` }));
  const enhanceBtn = markOwned(mkEl(doc, 'button', '', { type: 'button', [TID_ATTR]: `${TID}btn` }));
  const restoreBtn = markOwned(mkEl(doc, 'button', '', { [TID_ATTR]: `${TID}restore` }));
  add(controlsEl, enhanceBtn); add(controlsEl, restoreBtn);
  setHidden(restoreBtn, true);
  add(footer || rootEl, controlsEl);
  return { controlsEl, enhanceBtn, restoreBtn, didSetPosition, prevInlinePosition };
 }
 function createSuite(ctx) {
  const { doc } = ctx;
  const win = ctx.win || doc?.defaultView || null;
  const mk = (tag, cls, attrs, text) => mkEl(doc, tag, cls, attrs, text);
  const tree = (tag, cls, attrs, kids) => { const n = mk(tag, cls, attrs); for (const k of kids) if (k) add(n, k); return n; };
  const icon = (kind, label, act, arg) => {
   const b = mk('button', 'ag-ps-ic', { 'aria-label': label, title: label, [ACT]: act, [ARG]: arg });
   const ic = createSvgIcon(doc, kind);
   if (ic) add(b, ic); else b.textContent = 'x';
   return b;
  };
  const host = markOwned(mk('div', 'ag-ps-root', { [TID_ATTR]: `${TID}suite` }));
  const useShadow = isFn(host.attachShadow);
  let mount = host;
  if (useShadow) try { mount = host.attachShadow({ mode: 'open' }); } catch {}
  const styleEl = markOwned(mk('style', '', { id: STYLE_ID }, SUITE_CSS));
  add(mount, styleEl);
  let tabBtn = null, tabLabel = null;
  if (useShadow) {
   tabLabel = mk('span', '', null, '');
   tabBtn = tree('button', 'ag-ps-tab', { [TID_ATTR]: `${TID}btn`, 'aria-expanded': 'false', [ACT]: 'toggle' }, [createSvgIcon(doc, 'sparkle'), tabLabel]);
   add(mount, tabBtn);
  }
  const els = { host, mount, styleEl, tabBtn, tabLabel, tabEls: {}, presetEls: {}, bodies: {} };
  // 节点表：key|tag|class|attrs|text；A:/R:/T: 前缀分别映射 data-ps-act / data-ps-arg / 带 TID 前缀的 data-testid
  for (const row of 'sugTitle|h4|||;;sugRefresh|button|ag-ps-btn|A~refresh|;;sugList|div|ag-ps-list||;;pinTitle|h4|||;;pinAll|button|ag-ps-btn|A~tab,R~notes|;;pinList|div|ag-ps-list||;;noteSearch|input|ag-ps-in|type~text,data-ps-in~search,T~note-search|;;noteNewBtn|button|ag-ps-btn|A~noteNew|;;noteDraftBtn|button|ag-ps-btn|A~noteDraft|;;noteTitle|input|ag-ps-in|type~text,maxlength~48,data-ps-in~title,T~note-title|;;noteBody|textarea|ag-ps-ta|maxlength~4000,rows~2,data-ps-in~body,T~note-body|;;noteHint|div|ag-ps-hint||;;noteSave|button|ag-ps-pri|A~noteSave|;;noteCancel|button|ag-ps-btn|A~noteCancel|;;noteList|div|ag-ps-list||;;noteEmptyText|span|||;;noteClearBtn|button|ag-ps-btn|A~clearSearch|;;ctxBtn|button|ag-ps-pill ag-ps-ctx|A~ctxToggle|;;diffBtn|button|ag-ps-pill|A~diffToggle|;;output|div|ag-ps-out|T~content|;;toastText|span|||;;toastBtn|button|ag-ps-btn|A~undo|;;stepLabel|b|||;;stepPrev|button|ag-ps-ic|A~step,R~-1|‹;;stepNext|button|ag-ps-ic|A~step,R~1|›;;footMeta|span|||;;footLeft|div|ag-ps-fl||;;copyBtn|button|ag-ps-btn|T~copy,A~copy|;;regenBtn|button|ag-ps-btn|T~retry,A~regen|;;primaryBtn|button|ag-ps-pri|T~replace,A~primary|;;badge|span|ag-ps-badge|role~status|;;notice|div|ag-ps-ntc|T~notice|'.split(';;')) {
   const [k, tag, cls, as, txt] = row.split('|');
   const attrs = {};
   for (const a of as.split(',').filter(Boolean)) {
    const i = a.indexOf('~'), key = a.slice(0, i), val = a.slice(i + 1);
    attrs[key === 'A' ? ACT : key === 'R' ? ARG : key === 'T' ? TID_ATTR : key] = key === 'T' ? TID + val : val;
   }
   els[k] = mk(tag, cls, as ? attrs : null, txt || undefined);
  }
  const tabs = mk('div', 'ag-ps-tabs', { role: 'tablist' });
  for (const id of TABS) {
   els.tabEls[id] = mk('button', 'ag-ps-tb', { role: 'tab', [ACT]: 'tab', [ARG]: id, 'aria-selected': 'false' });
   add(tabs, els.tabEls[id]);
  }
  els.restoreBtn = icon('restore', '', 'restore');
  setA(els.restoreBtn, TID_ATTR, `${TID}restore`);
  els.closeBtn = icon('close', '', 'close');
  setA(els.closeBtn, TID_ATTR, `${TID}close`);
  for (const k of ['restoreBtn', 'notice']) setHidden(els[k], true);
  els.bodies.suggest = tree('div', 'ag-ps-bd', { 'data-ps-body': 'suggest' }, [
   tree('div', 'ag-ps-sec', null, [els.sugTitle, els.sugRefresh]), els.sugList,
   tree('div', 'ag-ps-sec', null, [els.pinTitle, els.pinAll]), els.pinList,
  ]);
  els.editor = tree('div', 'ag-ps-list', null, [els.noteTitle, els.noteBody, els.noteHint, tree('div', 'ag-ps-bar', null, [els.noteCancel, els.noteSave])]);
  els.noteEmpty = tree('div', 'ag-ps-empty', null, [els.noteEmptyText, els.noteClearBtn]);
  setHidden(els.editor, true); setHidden(els.noteEmpty, true);
  els.bodies.notes = tree('div', 'ag-ps-bd', { 'data-ps-body': 'notes' }, [
   tree('div', 'ag-ps-bar', null, [els.noteSearch, els.noteNewBtn, els.noteDraftBtn]), els.editor, els.noteList, els.noteEmpty,
  ]);
  const pills = mk('div', 'ag-ps-pills');
  for (const id of PRESETS) {
   els.presetEls[id] = mk('button', 'ag-ps-pill', { [ACT]: 'preset', [ARG]: id });
   add(pills, els.presetEls[id]);
  }
  els.bodies.enhance = tree('div', 'ag-ps-bd', { 'data-ps-body': 'enhance' }, [pills, tree('div', 'ag-ps-sec', null, [els.ctxBtn, els.diffBtn]), els.output]);
  els.toast = tree('div', 'ag-ps-toast', null, [els.toastText, els.toastBtn]);
  els.stepper = tree('span', 'ag-ps-step', null, [els.stepPrev, els.stepLabel, els.stepNext]);
  setHidden(els.toast, true);
  els.panel = markOwned(tree('div', 'ag-ps-panel', { role: 'dialog', 'aria-modal': 'false', [TID_ATTR]: `${TID}panel`, 'data-ps-open': '0' }, [
   tree('div', 'ag-ps-hd', null, [tabs, tree('div', 'ag-ps-hr', null, [els.restoreBtn, els.badge, els.closeBtn])]),
   els.notice, els.bodies.suggest, els.bodies.notes, els.bodies.enhance, els.toast,
   tree('div', 'ag-ps-ft', null, [els.footLeft, tree('div', 'ag-ps-fr', null, [els.copyBtn, els.regenBtn, els.primaryBtn])]),
  ]));
  for (const b of [...els.panel.querySelectorAll('button'), tabBtn]) if (b) b.type = 'button';
  if (isFn(ctx.trackListener)) {
   ctx.trackListener(mount, 'click', (ev) => {
    const t = ev?.target?.closest?.(`[${ACT}]`);
    if (!t) return;
    ev.preventDefault?.();
    ctx.onAction(t.getAttribute(ACT), t.getAttribute(ARG) || '');
   });
   ctx.trackListener(mount, 'input', (ev) => {
    const kind = ev?.target?.getAttribute?.('data-ps-in');
    if (kind) ctx.onAction('input:' + kind, ev.target.value || '');
   });
  }
  function noteCard(l, n, compact) {
   const headEl = mk('div', 'ag-ps-ct');
   if (n.pinned) { const pin = createSvgIcon(doc, 'pin'); if (pin) add(headEl, pin); }
   add(headEl, mk('span', '', null, String(n.title || '')));
   const card = tree('div', 'ag-ps-card', { 'data-pinned': n.pinned ? '1' : '0' }, [headEl, mk('div', 'ag-ps-cb', null, String(n.content || ''))]);
   if (!compact) add(card, tree('div', 'ag-ps-ca', null, [icon('pin', l.nPin, 'notePin', n.id), icon('insert', l.insert, 'noteInsert', n.id), icon('trash', l.nDelete, 'noteDelete', n.id)]));
   return card;
  }
  function render(st) {
   const l = st.labels, streaming = st.state === 'open-streaming';
   const { badge, ctxBtn, diffBtn, footLeft, footMeta, noteList, noteSearch, notice, output, pinList, presetEls, primaryBtn, restoreBtn, sugList, tabEls } = els;
   if (tabBtn) {
    tabLabel.textContent = l.button;
    setA(tabBtn, 'aria-label', l.buttonTitle);
    setA(tabBtn, 'title', l.buttonTitle);
    setA(tabBtn, 'aria-expanded', String(st.state !== 'collapsed'));
   }
   for (const id of TABS) {
    tabEls[id].textContent = l[LABEL_KEYS[id]];
    setA(tabEls[id], 'aria-selected', String(st.tab === id));
    setHidden(els.bodies[id], st.tab !== id);
   }
   for (const k in STATIC_TEXT) els[k].textContent = l[STATIC_TEXT[k]];
   for (const k in PLACEHOLDER) setA(els[k], 'placeholder', l[PLACEHOLDER[k]]);
   setA(noteSearch, 'aria-label', l.nSearch);
   badge.textContent = l.stStreaming;
   setHidden(badge, !streaming);
   for (const [b, key] of [[els.closeBtn, 'close'], [restoreBtn, 'restoreTitle']]) {
    setA(b, 'aria-label', l[key]); setA(b, 'title', l[key]);
   }
   setHidden(restoreBtn, !st.canRestore);
   clearEl(notice);
   if (st.errorCode) {
    setA(notice, 'data-tone', 'error');
    add(notice, buildErrorBlock(doc, l, st.errorCode, st.errorText));
   } else if (st.notice) {
    setA(notice, 'data-tone', st.noticeTone || 'warn');
    notice.textContent = st.notice;
   } else notice.removeAttribute?.('data-tone');
   setHidden(notice, !st.errorCode && !st.notice);
   clearEl(sugList);
   const sg = st.suggest;
   if (!sg.enabled) add(sugList, tree('div', 'ag-ps-hint', null, [mk('b', '', null, l.sDisabled), mk('span', '', null, l.sDisabledHint)]));
   else if (sg.status === 'loading') for (let i = 0; i < 3; i++) add(sugList, mk('div', 'ag-ps-skel'));
   else if (sg.status === 'error') add(sugList, buildErrorBlock(doc, l, sg.errorCode, sg.errorText));
   else if (!sg.suggestions.length) add(sugList, mk('div', 'ag-ps-hint', null, l.sEmpty));
   else for (const text of sg.suggestions.slice(0, 4)) { const t = String(text); add(sugList, mk('button', 'ag-ps-chip', { [ACT]: 'useSuggestion', [ARG]: t }, t)); }
   clearEl(pinList);
   const pinned = st.notes.filter((n) => n && n.pinned).slice(0, 3);
   if (pinned.length) for (const n of pinned) add(pinList, noteCard(l, n, true));
   else add(pinList, mk('div', 'ag-ps-hint', null, l.nNoMatch));
   if (noteSearch.value !== st.noteQuery) noteSearch.value = st.noteQuery;
   setHidden(els.editor, !st.noteEditorOpen);
   setHidden(els.noteHint, !st.noteHint);
   clearEl(noteList);
   const q = st.noteQuery.trim().toLowerCase();
   const sorted = [...st.notes].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
   const filtered = q ? sorted.filter((n) => `${n.title || ''}\n${n.content || ''}`.toLowerCase().includes(q)) : sorted;
   for (const n of filtered) add(noteList, noteCard(l, n, false));
   setHidden(els.noteEmpty, filtered.length > 0);
   setHidden(els.noteClearBtn, !q);
   for (const id of PRESETS) {
    presetEls[id].textContent = l[LABEL_KEYS[id]];
    setA(presetEls[id], 'data-on', st.preset === id ? '1' : '0');
   }
   ctxBtn.textContent = l.ctxRecent;
   setA(ctxBtn, 'data-on', st.includeRecentContext ? '1' : '0');
   diffBtn.textContent = st.view === 'diff' ? l.viewClean : l.viewDiff;
   const cur = st.history[st.historyIdx];
   setHidden(diffBtn, !cur || streaming);
   if (streaming || !cur) output.textContent = streaming ? st.streamText : '';
   else if (st.view === 'clean') output.textContent = cur.enhanced;
   else renderDiff(doc, output, wordDiff(cur.original, cur.enhanced));
   // 报错态且无有效流式/增强文本：隐藏空输出框，三段式错误卡独占视觉焦点
   setHidden(output, st.state === 'open-error' && !streaming && !cur);
   els.toastText.textContent = st.toast || '';
   setHidden(els.toast, !st.toast);
   const onEnhance = st.tab === 'enhance';
   setHidden(els.copyBtn, !onEnhance);
   setHidden(els.regenBtn, !onEnhance || streaming);
   primaryBtn.textContent = streaming ? l.stop : onEnhance ? l.replace : l.insert;
   primaryBtn.disabled = onEnhance && !streaming && !cur;
   // P1-6：报错 / 无有效生成文本时同步禁用「复制」，避免误导用户复制空结果
   els.copyBtn.disabled = onEnhance && !streaming && !String(cur?.enhanced || st.streamText || '').trim();
   clearEl(footLeft);
   if (onEnhance && st.history.length >= 2) {
    els.stepLabel.textContent = `v${st.historyIdx + 1} / ${st.history.length}`;
    els.stepPrev.disabled = st.historyIdx <= 0;
    els.stepNext.disabled = st.historyIdx >= st.history.length - 1;
    add(footLeft, els.stepper);
   } else {
    footMeta.textContent = onEnhance
     ? (cur ? `${cur.enhanced.length} ${l.charCount}` : '')
     : st.tab === 'notes' ? `${st.notes.length} ${l.nCount}` : sg.status === 'loading' ? l.sLoading : `${sg.suggestions.length} · ${l.tabSuggest}`;
    add(footLeft, footMeta);
   }
  }
  let theme = detectTheme(doc), themeObs = null, positionRaf = 0, panelOpen = false;
  const applyTheme = () => { theme = detectTheme(doc); setA(host, 'data-ps-theme', theme); };
  const layout = (anchorEl) => { if (positionRaf) { positionRaf = 0; positionSuite(els, anchorEl, win, doc, panelOpen); } };
  const bindTheme = () => {
   const MO = win?.MutationObserver || G.MutationObserver || null, target = doc.documentElement || doc.body;
   if (!isFn(MO) || !target || themeObs) return;
   themeObs = new MO(applyTheme);
   themeObs.observe(target, { attributes: true, attributeFilter: ['class', 'data-ag-cs-theme', 'data-theme'] });
  };
  const mountSuite = (tabId) => {
   setA(host, 'data-ps-theme', theme); setA(host, 'data-ps-state', 'collapsed'); setA(host, 'data-ps-tab', tabId);
   add(doc.body || doc.documentElement, host);
   bindTheme();
  };
  const unmountSuite = () => {
   if (positionRaf) { safe(() => (isFn(win?.cancelAnimationFrame) ? win.cancelAnimationFrame(positionRaf) : clearTimeout(positionRaf))); positionRaf = 0; }
   if (themeObs) { const o = themeObs; themeObs = null; safe(() => o.disconnect()); }
   safe(() => host.remove());
   clearEl(mount);
  };
  // 折叠态把 panel 移出 DOM（打开时再挂载），旧单测开/关态断言一致
  const setPanelOpen = (on) => {
   panelOpen = Boolean(on);
   if (on) { if (els.panel.parentNode !== mount) add(mount, els.panel); setA(els.panel, 'data-ps-open', '1'); }
   else if (els.panel.parentNode) mount.removeChild(els.panel);
  };
  const schedulePosition = (anchorEl) => {
   if (positionRaf) return;
   const raf = isFn(win?.requestAnimationFrame) ? win.requestAnimationFrame : null;
   positionRaf = raf ? raf(() => layout(anchorEl)) : setTimeout(() => layout(anchorEl), 16);
   if (!raf) positionRaf?.unref?.();
  };
  return { els, useShadow, render, mount: mountSuite, unmount: unmountSuite, setPanelOpen, positionTo: (anchorEl) => positionSuite(els, anchorEl, win, doc, panelOpen), schedulePosition, get theme() { return theme; } };
 }
 const api = Object.freeze({
  SUITE_CSS, createSuite, buildErrorBlock, sanitizeEnhancedText, setHidden, markOwned, mkEl, createSvgIcon,
  tokenizeForDiff, wordDiff, renderDiff, ICONS, PRESETS,
  isOwnNode, isForeignChildList, readEditor, resolveCascadeId, extractContext, discoverPairs, mountEntryAnchor,
 });
 G.__agPrismPromptEnhancerPanelFactory = api;
 if (typeof window !== 'undefined' && window && window !== G) window.__agPrismPromptEnhancerPanelFactory = api;
 if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
