// Obsidian Prism — Ch23 Prompt Suite 侧边随手便签底座：光学令牌、Shadow DOM 宿主、宿主发现、词级 Diff、二态合一渲染（纯 DOM API / ASCII CSS）
(function (root) {
 'use strict';
 const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
 if (!G) return;
 const SVG_NS = 'http://www.w3.org/2000/svg', STYLE_ID = 'ag-prism-prompt-enhancer-css';
 const NO_TR_KEYS = 'translate:no,data-no-translate:true,data-ag-localization-skip:true,data-agy-no-translate:true,data-antigravity-zh-skip:1,data-ag-no-i18n:,data-agi18n-ignore:true,data-ag-owned:1,data-ag-prism-pe-owned:1'.split(',');
 const ICONS = {
  sparkle: 'M8 2l1.4 3.6L13 7l-3.6 1.4L8 12l-1.4-3.6L3 7l3.6-1.4L8 2z',
  close: 'M4 4l8 8M12 4l-8 8',
  restore: 'M3.5 6.5H10a3.5 3.5 0 1 1 0 7H6.5M3.5 6.5L6 4M3.5 6.5L6 9',
  pin: 'M9.6 2.4l4 4-1.7 1.7-1.1.3-1.2 2.5-3.5-3.5 2.5-1.2.3-1.1zM6.4 9.6L3 13',
  trash: 'M3.5 4.5h9M6.5 4.5V3h3v1.5M5 4.5l.5 8h5l.5-8',
  insert: 'M8 3v7M5.5 7.5L8 10l2.5-2.5M3.5 12.5h9',
  side: 'M4 5.5h8M9.5 3L12 5.5 9.5 8M12 10.5H4M6.5 8L4 10.5 6.5 13',
 };
 const PRESETS = ['architecture', 'debug', 'concise', 'elaborate'];
 // 样式注入 Shadow Root：宿主仅 :host 命中（.ag-ps-root 兜底无 shadow 降级态），z-index:1 退在积雪/蟹猫/Dock 后面
 const SUITE_CSS = ':host,.ag-ps-root{position:absolute;inset:0;z-index:1;overflow:visible;pointer-events:none;font-size:12.5px;line-height:1.5;color:var(--ag-prism-ps-txt);--ag-prism-ps-bg:#151820ee;--ag-prism-ps-sfc:#1d212cf5;--ag-prism-ps-sbt:#ffffff0a;--ag-prism-ps-bdr:#ffffff14;--ag-prism-ps-bds:#ffffff2c;--ag-prism-ps-ins:#ffffff1f;--ag-prism-ps-spn:#6b78e58c;--ag-prism-ps-shd:0 18px 44px -8px #07090ec2,0 4px 12px -2px #07090e7a;--ag-prism-ps-csh:#07090e59;--ag-prism-ps-txt:#f1f3f8;--ag-prism-ps-mut:#9da7ba;--ag-prism-ps-fnt:#6f7a90;--ag-prism-ps-acc:#6b78e5;--ag-prism-ps-acs:#6b78e526;--ag-prism-ps-acb:#6b78e566;--ag-prism-ps-aci:#fff;--ag-prism-ps-dbg:#e85c5c26;--ag-prism-ps-din:#f9b4b4;--ag-prism-ps-abg:#2ec28226;--ag-prism-ps-ain:#96ecc6;--ag-prism-ps-ebd:#e85c5c52;--ag-prism-ps-trl:#7d8af5;--ag-prism-ps-trh:#cbd2ff}:host([data-ps-theme=light]),.ag-ps-root[data-ps-theme=light]{--ag-prism-ps-bg:#faf7f0f5;--ag-prism-ps-sfc:#fffdf9;--ag-prism-ps-sbt:#f1ece2;--ag-prism-ps-bdr:#2c241918;--ag-prism-ps-bds:#2c241936;--ag-prism-ps-ins:#fffffffa;--ag-prism-ps-spn:#c85d3b75;--ag-prism-ps-shd:0 16px 38px -8px #3a2d1d2e,0 3px 10px -2px #3a2d1d1c;--ag-prism-ps-csh:#3a2d1d1f;--ag-prism-ps-txt:#1d1a16;--ag-prism-ps-mut:#5a5349;--ag-prism-ps-fnt:#837a6e;--ag-prism-ps-acc:#c85d3b;--ag-prism-ps-acs:#c85d3b1a;--ag-prism-ps-acb:#c85d3b5c;--ag-prism-ps-dbg:#c93b331a;--ag-prism-ps-din:#9b231d;--ag-prism-ps-abg:#1987541c;--ag-prism-ps-ain:#125e3a;--ag-prism-ps-ebd:#c93b334a;--ag-prism-ps-trl:#c85d3b;--ag-prism-ps-trh:#e8967a}*{box-sizing:border-box}[hidden]{display:none!important}button,input,textarea,.ag-ps-srow,.ag-ps-hint,.ag-ps-ntc,.ag-ps-skel{font:inherit;color:inherit;border-radius:8px}button{display:inline-flex;align-items:center;justify-content:center;gap:6px;margin:0;white-space:nowrap;font-weight:500}button,.ag-ps-card{cursor:pointer}button,.ag-ps-card,.ag-ps-ca{transition:.14s}:focus-visible{outline:2px solid var(--ag-prism-ps-acc)}svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}svg,.ag-ps-bar,.ag-ps-ic,.ag-ps-ntc{flex:none}button,input,textarea,.ag-ps-panel,.ag-ps-hd,.ag-ps-ft,.ag-ps-tabs,.ag-ps-card,.ag-ps-ca,.ag-ps-out,.ag-ps-toast,.ag-ps-empty,.ag-ps-ntc{border:1px solid var(--ag-prism-ps-bdr)}.ag-ps-tb,.ag-ps-ic{border:0;background:none}.ag-ps-tab,.ag-ps-panel{position:absolute;pointer-events:auto;background:var(--ag-prism-ps-bg)}.ag-ps-card,.ag-ps-out{position:relative}.ag-ps-hd,.ag-ps-ft,.ag-ps-bar,.ag-ps-sec,.ag-ps-step,.ag-ps-ct,.ag-ps-badge,.ag-ps-tabs,.ag-ps-ca,.ag-ps-toast,.ag-ps-srow{display:flex;align-items:center;gap:6px}.ag-ps-hd,.ag-ps-ft,.ag-ps-sec,.ag-ps-srow,.ag-ps-guide,.ag-ps-toast{justify-content:space-between}.ag-ps-panel,.ag-ps-bd,.ag-ps-list,.ag-ps-card,.ag-ps-empty,.ag-ps-ntc,[data-ps-empty]{display:flex;flex-direction:column}.ag-ps-tab,.ag-ps-fl,.ag-ps-tb,.ag-ps-ic,.ag-ps-pill,.ag-ps-srow,.ag-ps-cb,.ag-ps-hint,[data-ps-empty],.ag-ps-toast,.ag-ps-empty{color:var(--ag-prism-ps-mut)}h4,.ag-ps-guide,::placeholder{color:var(--ag-prism-ps-fnt)}input,textarea,.ag-ps-card,.ag-ps-ca,.ag-ps-out,.ag-ps-toast,[aria-selected=true],.ag-ps-step button{background:var(--ag-prism-ps-sfc)}button,.ag-ps-ft,.ag-ps-tabs,.ag-ps-badge,.ag-ps-skel,.ag-ps-hint,.ag-ps-srow,.ag-ps-ic:hover,[data-ps-empty],.ag-ps-out:empty{background:var(--ag-prism-ps-sbt)}button:hover,.ag-ps-card:hover,[aria-selected=true],.ag-ps-step button{opacity:1;color:var(--ag-prism-ps-txt);border-color:var(--ag-prism-ps-bds)}.ag-ps-ntc,.ag-ps-chip:hover,.ag-ps-guide:hover,.ag-ps-pill[data-on="1"]{background:var(--ag-prism-ps-acs);border-color:var(--ag-prism-ps-acb)}.ag-ps-tab svg,.ag-ps-ct svg,.ag-ps-pill[data-on="1"]{color:var(--ag-prism-ps-acc)}.ag-ps-card,.ag-ps-out,.ag-ps-empty{border-radius:10px}.ag-ps-tabs,.ag-ps-chip,.ag-ps-toast{border-radius:9px}.ag-ps-ic,.ag-ps-ca{border-radius:7px}.ag-ps-badge,.ag-ps-pill{border-radius:999px}.ag-ps-tabs,.ag-ps-ca{gap:2px}.ag-ps-ntc,.ag-ps-pill,.ag-ps-cb,.ag-ps-hint,.ag-ps-toast,.ag-ps-empty,.ag-ps-srow{font-size:12px}.ag-ps-tab,.ag-ps-fl,.ag-ps-guide{font-size:11.5px}b,h4,.ag-ps-pri,.ag-ps-ct,[data-on="1"]{font-weight:600}.ag-ps-fl,.ag-ps-badge,.ag-ps-ct span,.ag-ps-toast span{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.ag-ps-panel,.ag-ps-cb,:host([data-ps-state=open-streaming]) .ag-ps-out{overflow:hidden}.ag-ps-cb,.ag-ps-out{white-space:pre-wrap;word-break:break-word}.ag-ps-bd,.ag-ps-out{flex:1;overflow:auto;scrollbar-width:thin;padding:11px 12px}.ag-ps-ntc,.ag-ps-srow,.ag-ps-hint,.ag-ps-toast,.ag-ps-chip,textarea{padding:7px 10px}.ag-ps-guide,.ag-ps-empty,[data-ps-empty],.ag-ps-out:empty{border-style:dashed}.ag-ps-ca button,.ag-ps-step button{width:22px;height:22px}input,.ag-ps-btn{height:28px;padding:0 10px}.ag-ps-skel,.ag-ps-pri{height:30px}del,ins{padding:1px 3px;margin:0 1px;border-radius:4px}del{background:var(--ag-prism-ps-dbg);color:var(--ag-prism-ps-din)}ins{background:var(--ag-prism-ps-abg);color:var(--ag-prism-ps-ain);text-decoration:none}:host([data-ps-state=open-streaming]) .ag-ps-out::after{content:"";position:absolute;inset:0;border-radius:10px;padding:1.5px;background:linear-gradient(110deg,#fff0 32%,var(--ag-prism-ps-trl) 46%,var(--ag-prism-ps-trh),var(--ag-prism-ps-trl) 54%,#fff0 68%) 120% 0/240%;mask:linear-gradient(#fff 0 0) content-box exclude,linear-gradient(#fff 0 0);animation:t 1.4s linear infinite;pointer-events:none}@keyframes t{to{background-position:-120%}}.ag-ps-ntc{gap:5px;&[data-tone=error]{background:var(--ag-prism-ps-dbg);border-color:var(--ag-prism-ps-ebd);color:var(--ag-prism-ps-din)}.ag-ps-ntc{border:0;background:none;padding:0}}.ag-ps-tab{opacity:.94;gap:5px;padding:9px 6px;writing-mode:vertical-rl;letter-spacing:.05em;backdrop-filter:blur(16px);border-width:1px 1px 1px 0;border-radius:0 10px 10px 0;box-shadow:inset var(--ag-prism-ps-a,3px 0) 6px -3px var(--ag-prism-ps-csh),inset 0 1px 0 var(--ag-prism-ps-ins),var(--ag-prism-ps-b,2px 4px) 12px var(--ag-prism-ps-csh);&:hover{translate:2px}&[aria-expanded=true]{opacity:0;pointer-events:none}&[data-ps-tab-side=left]{--ag-prism-ps-a:-3px 0;--ag-prism-ps-b:-2px 4px;border-width:1px 0 1px 1px;border-radius:10px 0 0 10px;&:hover{translate:-2px}}&[data-ps-tab-side=top]{height:26px;padding:0 10px;border-width:1px 1px 0;border-radius:10px 10px 0 0;writing-mode:unset;letter-spacing:0;box-shadow:inset 0 1px 0 var(--ag-prism-ps-ins);&:hover{translate:0 -1px}}}.ag-ps-panel{border-radius:13px;backdrop-filter:blur(16px) saturate(135%);box-shadow:inset var(--ag-prism-ps-a,2px 0) 0 var(--ag-prism-ps-spn),inset 0 1px 0 var(--ag-prism-ps-ins),var(--ag-prism-ps-shd);animation:i .2s cubic-bezier(.22,1,.36,1) both;>.ag-ps-ntc{margin:8px 12px 0}}:host([data-ps-side=left]) .ag-ps-panel{--ag-prism-ps-a:-2px 0;--ag-prism-ps-b:8px}:host([data-ps-dock-mode=top]) .ag-ps-panel{--ag-prism-ps-a:0 -2px;--ag-prism-ps-b:0 8px}@keyframes i{from{opacity:0;translate:var(--ag-prism-ps-b,-8px);scale:.985}}.ag-ps-hd{flex:0 0 44px;padding:0 12px;border-width:0 0 1px}.ag-ps-ft{flex:0 0 48px;padding:0 12px 4px;border-width:1px 0 0}:host([data-ps-dock-mode=top]) .ag-ps-ft{flex:0 0 50px;padding-bottom:8px}.ag-ps-bar input,.ag-ps-fl{flex:1;min-width:0}h4{margin:0;font-size:11px;letter-spacing:.05em;text-transform:uppercase}.ag-ps-tabs{padding:3px}.ag-ps-tb{height:26px;padding:0 12px;border-radius:6.5px;&[aria-selected=true]{box-shadow:inset 0 1px 0 var(--ag-prism-ps-ins),0 1px 3px var(--ag-prism-ps-csh)}}.ag-ps-badge{height:22px;padding:0 8px;font-size:11px}.ag-ps-badge::before,.ag-ps-ctx[data-on="1"]::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--ag-prism-ps-acc)}.ag-ps-ic{width:26px;height:26px}.ag-ps-bd{min-height:0;gap:9px}.ag-ps-list{gap:6px}.ag-ps-pills{display:flex;flex-flow:wrap;gap:6px}.ag-ps-chip{min-height:30px;border-color:#fff0;justify-content:start;font-weight:400;line-height:1.42;white-space:normal;text-align:left}.ag-ps-guide{padding:6px 10px;background:none}.ag-ps-pill{height:27px;padding:0 11px}.ag-ps-pri{padding:0 14px;border:0;background:var(--ag-prism-ps-acc);color:var(--ag-prism-ps-aci);box-shadow:inset 0 1px 0 var(--ag-prism-ps-ins),0 4px 12px var(--ag-prism-ps-acs);&:hover{color:var(--ag-prism-ps-aci);filter:brightness(1.07);translate:0 -.5px}&[disabled]{box-shadow:none}}.ag-ps-card{--ag-prism-ps-a:0 0;--ag-prism-ps-b:0 0;gap:3px;padding:9px 11px;box-shadow:inset var(--ag-prism-ps-a) 0 var(--ag-prism-ps-acc),0 var(--ag-prism-ps-b) var(--ag-prism-ps-csh);&[data-pinned="1"]{--ag-prism-ps-a:2.5px 0}&:hover{translate:0 -1px;--ag-prism-ps-b:4px 12px}&:is(:hover,:focus-within) .ag-ps-ca{opacity:1}}.ag-ps-ct{padding-right:76px;min-width:0}.ag-ps-cb{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.ag-ps-ca{position:absolute;right:6px;top:6px;padding:2px;box-shadow:0 1px 3px var(--ag-prism-ps-csh);opacity:.55}textarea{resize:none;min-height:48px;max-height:96px}.ag-ps-out{min-height:104px;line-height:1.65;&[data-ps-empty]{align-items:center;justify-content:center;text-align:center}&:empty{min-height:72px}}.ag-ps-toast{margin:0 10px 8px;box-shadow:inset 2px 0 0 var(--ag-prism-ps-acc),0 4px 12px var(--ag-prism-ps-csh)}.ag-ps-step{gap:4px;b{min-width:44px;text-align:center;font-variant-numeric:tabular-nums}}.ag-ps-empty{align-items:start;gap:8px;padding:12px}button[disabled]{opacity:.38;pointer-events:none}:host-context(html[data-ag-cs-perf-mode="performance"]) .ag-ps-panel{backdrop-filter:none}:host-context(html[data-ag-cs-motion="off"]) *{transition:none!important;animation:none!important}@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important}.ag-ps-panel{transform:none!important}}';
 const ACT = 'data-ps-act', ARG = 'data-ps-arg', TID_ATTR = 'data-testid';
 const isFn = (v) => typeof v === 'function', isStr = (v) => typeof v === 'string', safe = (fn) => { try { return fn(); } catch {} };
 const setA = (el, k, v) => el.setAttribute(k, v), remA = (el, k) => el?.removeAttribute?.(k), getA = (el, k) => el?.getAttribute?.(k) || '';
 const qOne = (el, sel) => el?.querySelector?.(sel) || null, qAll = (el, sel) => el?.querySelectorAll?.(sel) || [], up = (el, sel) => el?.closest?.(sel);
 const setText = (el, txt) => { el.textContent = txt; }, setTip = (el, tip) => { setA(el, 'aria-label', tip); setA(el, 'title', tip); };
 const add = (p, c) => p.appendChild(c), clearEl = (el) => { while (el?.firstChild) el.removeChild(el.firstChild); };
 function sanitizeEnhancedText(raw) {
  if (!isStr(raw)) return '';
  const text = raw.replace(/^﻿/, '').replace(/\r\n?/g, '\n').trim();
  if (!text) return '';
  const m = /^```[a-zA-Z0-9_-]*[ \t]*\n([\s\S]*?)\n```$/.exec(text);
  return m && !m[1].includes('\n```') ? m[1].trim() : text;
 }
 function setHidden(el, hide) { if (!el) return; el.hidden = Boolean(hide); if (hide) setA(el, 'hidden', ''); else remA(el, 'hidden'); }
 function markOwned(el) { if (isFn(el?.setAttribute)) for (const k of NO_TR_KEYS) { const i = k.indexOf(':'); setA(el, k.slice(0, i), k.slice(i + 1)); } return el; }
 function mkEl(doc, tag, cls, attrs, text) {
  const n = doc.createElement(tag);
  if (tag === 'button') n.type = 'button';
  if (cls) n.className = cls;
  if (attrs) for (const k in attrs) setA(n, k, attrs[k]);
  if (isStr(text)) setText(n, text);
  return n;
 }
 function createSvgIcon(doc, kind) {
  if (!isFn(doc?.createElementNS)) return null;
  return safe(() => {
   const svg = doc.createElementNS(SVG_NS, 'svg'), path = doc.createElementNS(SVG_NS, 'path');
   setA(svg, 'viewBox', '0 0 16 16'); setA(svg, 'aria-hidden', 'true'); setA(path, 'd', ICONS[kind] || ICONS.sparkle); add(svg, path);
   return svg;
  }) || null;
 }
 const CJK_RE = /[㐀-鿿豈-﫿぀-ヿ가-힯]/, WORD_RE = /[A-Za-z0-9_./:\\@#$%&*+=~^-]+/y;
 function tokenizeForDiff(text) {
  const out = [], s = String(text || '');
  for (let i = 0; i < s.length;) {
   WORD_RE.lastIndex = i;
   const w = CJK_RE.test(s[i]) ? null : WORD_RE.exec(s), tok = w ? w[0] : s[i];
   out.push(tok); i += tok.length;
  }
  return out;
 }
 function lcsOps(a, b, sep) {
  const n = a.length, m = b.length, dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[j][i] = a[i] === b[j] ? dp[j + 1][i + 1] + 1 : Math.max(dp[j][i + 1], dp[j + 1][i]);
  const ops = [], push = (type, str) => { const last = ops[ops.length - 1]; if (last && last[0] === type) last[1] += str; else ops.push([type, str]); };
  let i = 0, j = 0;
  while (i < n && j < m) {
   if (a[i] === b[j]) push(0, a[i++] + sep), j++;
   else if (dp[j][i + 1] >= dp[j + 1][i]) push(-1, a[i++] + sep);
   else push(1, b[j++] + sep);
  }
  while (i < n) push(-1, a[i++] + sep);
  while (j < m) push(1, b[j++] + sep);
  return ops;
 }
 function wordDiff(original, enhanced) {
  const a = tokenizeForDiff(original), b = tokenizeForDiff(enhanced);
  return a.length * b.length <= 40000 ? lcsOps(a, b, '') : lcsOps(String(original || '').split('\n'), String(enhanced || '').split('\n'), '\n');
 }
 function renderDiff(doc, host, ops) {
  if (!host) return;
  clearEl(host);
  const frag = isFn(doc.createDocumentFragment) && isFn(doc.createTextNode) ? doc.createDocumentFragment() : null;
  for (const op of ops) add(frag || host, op[0] === 0 ? (frag ? doc.createTextNode(op[1]) : mkEl(doc, 'span', '', null, op[1])) : mkEl(doc, op[0] < 0 ? 'del' : 'ins', '', null, op[1]));
  if (frag) add(host, frag);
 }
 function buildErrorBlock(doc, l, code, text) {
  const parts = String(text || l.failed || '').split('|');
  const box = mkEl(doc, 'div', 'ag-ps-ntc', { 'data-tone': 'error', 'data-ps-error': String(code || '') });
  add(box, mkEl(doc, 'b', '', null, parts[0] || l.failed || ''));
  add(box, mkEl(doc, 'span', '', null, parts[1] || ''));
  const acts = mkEl(doc, 'div', 'ag-ps-bar');
  for (const row of [['retry', l.retry, 'ag-ps-pri'], ['checkAi', l.eCheckAi, 'ag-ps-btn'], ['close', l.cancel, 'ag-ps-btn']]) add(acts, mkEl(doc, 'button', row[2], { [ACT]: row[0] }, row[1]));
  add(box, acts);
  return box;
 }
 function detectTheme(doc) {
  for (const el of [doc.documentElement, doc.body]) {
   if (!el) continue;
   const attr = getA(el, 'data-ag-cs-theme') || getA(el, 'data-theme');
   if (attr === 'light' || attr === 'dark') return attr;
   if (LIGHT_CLASS_RE.test(String(el.className || ''))) return 'light';
  }
  return 'dark';
 }
 function claimRelPos(win, el) {
  if (!el?.style) return null;
  const prev = String(el.style.position || ''), comp = isFn(win?.getComputedStyle) ? safe(() => win.getComputedStyle(el)?.position) : '';
  if (prev || (comp && comp !== 'static')) return null;
  el.style.position = 'relative';
  return () => { if (el.style) safe(() => { el.style.position = ''; }); };
 }
 const fin = (v, fb = 0) => (Number.isFinite(Number(v)) ? Number(v) : fb), px = (n) => `${Math.round(n)}px`, flip = (s) => (s === 'right' ? 'left' : 'right');
 const setEdge = (st, side, val, btm) => { st.left = side === 'left' ? val : 'auto'; st.right = side === 'right' ? val : 'auto'; st.bottom = btm; st.top = 'auto'; };
 function positionSuite(els, anchorEl, win, doc, open, preferredSide) {
  const rect = isFn(anchorEl?.getBoundingClientRect) ? safe(() => anchorEl.getBoundingClientRect()) : null, hst = els.host.style, rw = Number(rect?.width);
  if (!rect || !(rw > 0)) { hst.display = 'none'; return; }
  hst.display = '';
  const de = doc?.documentElement, vpW = Number(win?.innerWidth) || Number(de?.clientWidth) || 1280, vpH = Number(win?.innerHeight) || Number(de?.clientHeight) || 800;
  const left = fin(rect.left), top = fin(rect.top), right = fin(rect.right, left + rw), bottom = fin(rect.bottom, top + fin(rect.height));
  const pref = preferredSide === 'left' ? 'left' : 'right', opp = flip(pref), rSp = vpW - right, pSp = pref === 'right' ? rSp : left, oSp = pref === 'right' ? left : rSp;
  if (els.tabBtn) {
   const tabTop = pSp < 36 && oSp < 36, tabSide = pSp < 36 && oSp >= 36 ? opp : pref;
   setA(els.tabBtn, 'data-ps-tab-side', tabTop ? 'top' : tabSide);
   setEdge(els.tabBtn.style, tabTop ? pref : flip(tabSide), tabTop ? '12px' : '100%', tabTop ? 'calc(100% + 4px)' : '14px');
  }
  const isSide = pSp >= 360 || oSp >= 360, effSide = isSide ? (pSp >= 360 ? pref : opp) : pref;
  setA(els.host, 'data-ps-side', effSide); setA(els.host, 'data-ps-dock-mode', isSide ? 'side' : 'top');
  if (!open) return;
  const pst = els.panel.style, w = isSide ? 344 : Math.max(260, Math.min(344, rw || 344, vpW - 24));
  pst.width = px(w);
  pst.maxHeight = px(isSide ? Math.max(180, Math.min(460, Math.round(vpH * 0.68), Math.max(180, bottom - 12))) : Math.max(140, Math.min(460, (top || 300) - 24)));
  setEdge(pst, isSide ? flip(effSide) : effSide, isSide ? 'calc(100% + 10px)' : px(Math.min(0, (effSide === 'right' ? right : vpW - left) - w - 12)), isSide ? '0' : 'calc(100% + 8px)');
 }
 const TID = 'prism-prompt-enhancer-';
 // @host-compat composerEditor / composerFooter / conversationView (src/compat/host-selectors.cjs)
 const ROOT_SEL = '.surface-composer,[data-testid="agent-input-box"],[data-testid="composer-editor"]';
 const ED_SEL = '[data-lexical-editor="true"],[contenteditable="true"],textarea,div[role="textbox"][contenteditable="true"]';
 const FOOT_SEL = '.agy-composer-footer,[data-testid="composer-footer"],[data-testid="agent-input-footer"],[data-testid="input-box-bottom-toolbar"]';
 const VIEW_SEL = '[data-testid="conversation-view"],[data-cascade-id],.agy-conversation,[data-testid="chat-panel"]';
 const TURN_SEL = '[data-testid="user-message-content"],[data-testid="user-message-bubble"],[data-testid="planner-response-text"],[data-testid="agent-response"]';
 const EXCL_SEL = `[data-testid="${TID}panel"],[data-testid="${TID}suite"],[data-side-panel-focus-scope="true"],[data-testid="side-question-panel"],[data-testid="subagent-tab-conversation"]`;
 const CTX_EXCL_SEL = '[data-message-type="reasoning"],[data-testid*="reasoning"],[data-testid*="tool"],[hidden],[inert]';
 const CTX_STREAM_SEL = '[aria-busy="true"],[data-is-streaming="true"],[data-streaming="true"],[data-message-status="in_progress"],[data-status="streaming"]';
 const LIGHT_CLASS_RE = /(^|\s)(theme-light|light-theme|light|vscode-light)(\s|$)/;
 const isOwnNode = (n) => Boolean(n && n.nodeType === 1 && (n.id === STYLE_ID || getA(n, 'data-ag-prism-pe-owned') || getA(n, TID_ATTR).startsWith(TID) || up(n, '[data-ag-prism-pe-owned="1"]')));
 function isVisibleNode(el) {
  if (!el || el.hidden === true || el.isConnected === false) return false;
  const st = el.style;
  return !(st && /^(none|hidden|0)$/.test(st.display + st.visibility + st.opacity)) && !up(el, '[hidden],.hidden') && (!isFn(el.checkVisibility) || el.checkVisibility());
 }
 const isExcluded = (el) => Boolean(up(el, EXCL_SEL));
 // 零回流读取：__lexicalTextContent 与自有数据属性优先，绝不触发原型或探针 getter
 function readEditor(ed) {
  if (!ed) return '';
  if (isStr(ed.value)) return ed.value;
  if (isStr(ed.__lexicalTextContent)) return ed.__lexicalTextContent;
  const ownTextDesc = Object.getOwnPropertyDescriptor(ed, 'innerText');
  return ownTextDesc && isStr(ownTextDesc.value) ? ownTextDesc.value : String(ed.textContent || '').replace(/\u00a0/g, '');
 }
 function resolveCascadeId(doc, rootEl, edEl) {
  const near = (el) => (el ? getA(el, 'data-cascade-id').trim() || getA(up(el, '[data-cascade-id]'), 'data-cascade-id').trim() : '');
  return near(edEl) || near(rootEl) || getA(qOne(doc, '[data-cascade-id]'), 'data-cascade-id').trim() || 'default-main';
 }
 const compactCtx = (s, max = 1200) => (s.length <= max ? s : `${s.slice(0, 480).trimEnd()}\n...\n${s.slice(-(max - 485)).trimStart()}`);
 function extractContext(doc, rootEl, limit) {
  if (!doc || !limit || limit <= 0) return [];
  const view = up(rootEl, VIEW_SEL) || qOne(doc, VIEW_SEL);
  if (!isFn(view?.querySelectorAll)) return [];
  const items = [];
  for (const el of [...qAll(view, TURN_SEL)].filter((n) => !isExcluded(n) && !up(n, CTX_EXCL_SEL) && !n.matches?.(CTX_STREAM_SEL) && !qOne(n, CTX_STREAM_SEL)).slice(-24)) {
   const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
   if (!txt) continue;
   const isUser = getA(el, 'data-testid').startsWith('user-') || Boolean(up(el, '[data-testid="user-message"],[data-message-role="user"],[data-role="user"]'));
   items.push({ role: isUser ? 'user' : 'assistant', text: compactCtx(txt) });
  }
  const rounds = []; let uBuf = [], aLast = '';
  const flush = () => { if (uBuf.length && aLast) rounds.push({ u: uBuf.join('\n'), a: aLast }); uBuf = []; aLast = ''; };
  for (const it of items) { if (it.role === 'user') { if (aLast) flush(); uBuf.push(it.text); } else if (uBuf.length) aLast = it.text; }
  flush();
  return rounds.length ? rounds.slice(-limit).flatMap((r) => [{ role: 'user', text: compactCtx(r.u) }, { role: 'assistant', text: compactCtx(r.a) }]) : items.slice(-limit);
 }
 const isValidTarget = (el) => Boolean(el && !isExcluded(el) && !isOwnNode(el) && isVisibleNode(el));
 function findEditorForRoot(r) {
  if (!r) return null;
  if (isFn(r.matches) && safe(() => r.matches(ED_SEL))) return r;
  for (const ed of qAll(r, ED_SEL)) if (isValidTarget(ed)) return ed;
  return null;
 }
 const rootRank = (r) => (safe(() => r.matches?.('.surface-composer')) ? 0 : getA(r, 'data-testid') === 'agent-input-box' ? 1 : 2);
 function discoverPairs(doc) {
  const pairs = [], seen = new Set(), seenEditors = new Set();
  if (!isFn(doc?.querySelectorAll)) return pairs;
  const pushPair = (r, ed) => { if (!seen.has(r) && !seenEditors.has(ed)) { seen.add(r); seenEditors.add(ed); pairs.push({ root: r, editor: ed }); } };
  for (const r of [...qAll(doc, ROOT_SEL)].sort((a, b) => rootRank(a) - rootRank(b))) {
   if (isValidTarget(r)) { const ed = findEditorForRoot(r); if (ed) pushPair(r, ed); }
  }
  if (!pairs.length) for (const ed of qAll(doc, ED_SEL)) if (isValidTarget(ed)) pushPair(ed.parentElement || ed, ed);
  return pairs;
 }
 const isEditorTarget = (t, bus) => {
  if (!t) return false;
  if (isFn(bus?.isEditorChildListTarget)) return bus.isEditorChildListTarget(t);
  const el = t.nodeType === 1 ? t : t.nodeType === 3 ? (t.parentElement || t.parentNode) : null;
  if (!el || el.nodeType !== 1) return false;
  return el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || el.isContentEditable === true || getA(el, 'contenteditable') === 'true' || getA(el, 'data-lexical-editor') === 'true' || Boolean(up(el, '[contenteditable="true"],[data-lexical-editor="true"]'));
 };
 function isForeignChildList(m, bus) {
  if (!m || (m.type && m.type !== 'childList') || !m.target || isOwnNode(m.target) || isEditorTarget(m.target, bus)) return false;
  const added = m.addedNodes || [], removed = m.removedNodes || [];
  return (!added.length && !removed.length) || [...added, ...removed].some((n) => !isOwnNode(n));
 }
 function mountEntryAnchor(doc, win, rootEl) {
  const footer = qOne(rootEl, FOOT_SEL), restorePos = !footer ? claimRelPos(win, rootEl) : null;
  const controlsEl = markOwned(mkEl(doc, 'div', '', { [TID_ATTR]: `${TID}controls` }));
  const enhanceBtn = markOwned(mkEl(doc, 'button', '', { [TID_ATTR]: `${TID}btn` }));
  const restoreBtn = markOwned(mkEl(doc, 'button', '', { [TID_ATTR]: `${TID}restore` }));
  add(controlsEl, enhanceBtn); add(controlsEl, restoreBtn); setHidden(restoreBtn, true); add(footer || rootEl, controlsEl);
  return { controlsEl, enhanceBtn, restoreBtn, restorePos };
 }
 function createSuite(ctx) {
  const { doc } = ctx, win = ctx.win || doc?.defaultView || null;
  const mk = (tag, cls, attrs, text) => mkEl(doc, tag, cls, attrs, text);
  const tree = (tag, cls, attrs, kids) => { const n = mk(tag, cls, attrs); for (const k of kids) if (k) add(n, k); return n; };
  const icon = (kind, label, act, arg, tid) => {
   const b = mk('button', 'ag-ps-ic', { [ACT]: act });
   setTip(b, label);
   if (arg !== undefined) setA(b, ARG, arg);
   if (tid) setA(b, TID_ATTR, TID + tid);
   const ic = createSvgIcon(doc, kind);
   if (ic) add(b, ic); else setText(b, 'x');
   return b;
  };
  const host = markOwned(mk('div', 'ag-ps-root', { [TID_ATTR]: `${TID}suite` })), useShadow = isFn(host.attachShadow);
  let mount = host;
  if (useShadow) try { mount = host.attachShadow({ mode: 'open' }); } catch {}
  const styleEl = markOwned(mk('style', '', { id: STYLE_ID }, SUITE_CSS));
  add(mount, styleEl);
  const textBinds = [], phBinds = [];
  let tabBtn = null, tabLabel = null;
  if (useShadow) {
   tabLabel = mk('span'); textBinds.push([tabLabel, 'button']);
   tabBtn = tree('button', 'ag-ps-tab', { [TID_ATTR]: `${TID}btn`, 'aria-expanded': 'false', [ACT]: 'toggle', 'data-ps-tab-side': 'right' }, [createSvgIcon(doc, 'sparkle'), tabLabel]);
   add(mount, tabBtn);
  }
  const nodes = 'h4||||sTitle;;button|ag-ps-btn|A~refresh||sRefresh;;div|ag-ps-list||;;input|ag-ps-in|type~text,data-ps-in~search,T~note-search||=nSearch;;button|ag-ps-btn|A~noteNew||nNew;;button|ag-ps-btn|A~noteDraft||nFromDraft;;input|ag-ps-in|type~text,maxlength~48,data-ps-in~title,T~note-title||=nTitle;;textarea|ag-ps-ta|maxlength~4000,rows~2,data-ps-in~body,T~note-body||=nBody;;div|ag-ps-hint|||nEmptyHint;;button|ag-ps-pri|A~noteSave||nSave;;button|ag-ps-btn|A~noteCancel||cancel;;div|ag-ps-list||;;span||||nNoMatch;;button|ag-ps-btn|A~clearSearch||nClear;;button|ag-ps-pill ag-ps-ctx|A~ctxToggle||ctxRecent;;button|ag-ps-pill|A~diffToggle|;;div|ag-ps-out|T~content|;;span|||;;button|ag-ps-btn|A~undo||nUndo;;b|||;;button|ag-ps-ic|A~step,R~-1|\u2039;;button|ag-ps-ic|A~step,R~1|\u203a;;span|||;;div|ag-ps-fl||;;button|ag-ps-btn|T~copy,A~copy||copy;;button|ag-ps-btn|T~retry,A~regen||regen;;button|ag-ps-pri|T~replace,A~primary|;;span|ag-ps-badge|role~status||stStreaming;;div|ag-ps-ntc|T~notice|'.split(';;').map((row) => {
   const parts = row.split('|'), tag = parts[0], cls = parts[1], as = parts[2], txt = parts[3], bind = parts[4], attrs = {};
   if (as) for (const a of as.split(',')) { const i = a.indexOf('~'), key = a.slice(0, i), val = a.slice(i + 1); attrs[key === 'A' ? ACT : key === 'R' ? ARG : key === 'T' ? TID_ATTR : key] = key === 'T' ? TID + val : val; }
   const el = mk(tag, cls, as ? attrs : null, txt || undefined);
   if (bind) (bind[0] === '=' ? phBinds : textBinds).push([el, bind[0] === '=' ? bind.slice(1) : bind]);
   return el;
  });
  let sugTitle, sugRefresh, sugList, noteSearch, noteNewBtn, noteDraftBtn, noteTitleEl, noteBodyEl, noteHint, noteSave, noteCancel, noteList, noteEmptyText, noteClearBtn, ctxBtn, diffBtn, output, toastText, toastBtn, stepLabel, stepPrev, stepNext, footMeta, footLeft, copyBtn, regenBtn, primaryBtn, badge, notice;
  [sugTitle, sugRefresh, sugList, noteSearch, noteNewBtn, noteDraftBtn, noteTitleEl, noteBodyEl, noteHint, noteSave, noteCancel, noteList, noteEmptyText, noteClearBtn, ctxBtn, diffBtn, output, toastText, toastBtn, stepLabel, stepPrev, stepNext, footMeta, footLeft, copyBtn, regenBtn, primaryBtn, badge, notice] = nodes;
  const restoreBtn = icon('restore', '', 'restore', undefined, 'restore'), sideBtn = icon('side', '', 'sideToggle', undefined, 'side'), closeBtn = icon('close', '', 'close', undefined, 'close');
  const tabs = mk('div', 'ag-ps-tabs', { role: 'tablist' }), tabEls = [['notes', 'tabNotes'], ['enhance', 'button']].map((row) => { const el = mk('button', 'ag-ps-tb', { role: 'tab', [ACT]: 'tab', [ARG]: row[0], 'aria-selected': 'false' }); add(tabs, el); textBinds.push([el, row[1]]); return [row[0], el]; });
  const pills = mk('div', 'ag-ps-pills'), presetEls = PRESETS.map((p) => { const el = mk('button', 'ag-ps-pill', { [ACT]: 'preset', [ARG]: p }); add(pills, el); textBinds.push([el, 'p' + p[0].toUpperCase() + p.slice(1)]); return [p, el]; });
  const sugHeader = tree('div', 'ag-ps-sec', null, [sugTitle, sugRefresh]);
  const noteEditor = tree('div', 'ag-ps-list', null, [noteTitleEl, noteBodyEl, noteHint, tree('div', 'ag-ps-bar', null, [noteCancel, noteSave])]);
  const noteEmpty = tree('div', 'ag-ps-empty', null, [noteEmptyText, noteClearBtn]);
  const bodies = {
   notes: tree('div', 'ag-ps-bd', { 'data-ps-body': 'notes' }, [sugHeader, sugList, tree('div', 'ag-ps-bar', null, [noteSearch, noteNewBtn, noteDraftBtn]), noteEditor, noteList, noteEmpty]),
   enhance: tree('div', 'ag-ps-bd', { 'data-ps-body': 'enhance' }, [pills, tree('div', 'ag-ps-sec', null, [ctxBtn, diffBtn]), output]),
  };
  const toast = tree('div', 'ag-ps-toast', null, [toastText, toastBtn]), stepper = tree('span', 'ag-ps-step', null, [stepPrev, stepLabel, stepNext]);
  for (const el of [restoreBtn, notice, noteEditor, noteEmpty, toast]) setHidden(el, true);
  add(footLeft, footMeta); add(footLeft, stepper);
  const panel = markOwned(tree('div', 'ag-ps-panel', { role: 'dialog', 'aria-modal': 'false', [TID_ATTR]: `${TID}panel`, 'data-ps-open': '0' }, [
   tree('div', 'ag-ps-hd', null, [tabs, tree('div', 'ag-ps-bar', null, [restoreBtn, badge, sideBtn, closeBtn])]),
   notice, bodies.notes, bodies.enhance, toast,
   tree('div', 'ag-ps-ft', null, [footLeft, tree('div', 'ag-ps-bar', null, [copyBtn, regenBtn, primaryBtn])]),
  ]));
  const els = { host, mount, styleEl, tabBtn, panel, copyBtn, noteTitle: noteTitleEl, noteBody: noteBodyEl };
  if (isFn(ctx.trackListener)) {
   ctx.trackListener(mount, 'click', (ev) => {
    const t = up(ev?.target, `[${ACT}]`);
    if (!t || (ev.target !== t && up(ev.target, '.ag-ps-ca') && !up(t, '.ag-ps-ca'))) return;
    ev.preventDefault?.();
    ctx.onAction(getA(t, ACT), getA(t, ARG));
   });
   ctx.trackListener(mount, 'input', (ev) => { const k = getA(ev?.target, 'data-ps-in'); if (k) ctx.onAction('input:' + k, ev.target.value || ''); });
   ctx.trackListener(mount, 'keydown', (ev) => {
    if (!ev || ev.isComposing || ev.keyCode === 229 || ev.key !== 'Enter') return;
    const k = getA(ev.target, 'data-ps-in');
    if (k === 'title' || (k === 'body' && (ev.ctrlKey || ev.metaKey))) { ev.preventDefault?.(); ctx.onAction('noteSave', ''); }
   });
  }
  const noteCard = (l, n) => tree('div', 'ag-ps-card', { 'data-pinned': n.pinned ? '1' : '0', [ACT]: 'noteInsert', [ARG]: n.id }, [
   tree('div', 'ag-ps-ct', null, [n.pinned && createSvgIcon(doc, 'pin'), mk('span', '', null, String(n.title || ''))]),
   mk('div', 'ag-ps-cb', null, String(n.content || '')),
   tree('div', 'ag-ps-ca', null, [icon('pin', l.nPin, 'notePin', n.id), icon('insert', l.insert, 'noteInsert', n.id), icon('trash', l.nDelete, 'noteDelete', n.id)]),
  ]);
  const renderPanel = (st) => {
   const l = st.labels, sg = st.suggest, history = st.history, histIdx = st.histIdx, query = st.query, notes = st.notes, state = st.state, streaming = state === 'open-streaming';
   setA(host, 'data-ps-state', state); setA(host, 'data-ps-tab', st.tab);
   if (tabBtn) { setTip(tabBtn, l.buttonTitle); setA(tabBtn, 'aria-expanded', String(state !== 'collapsed')); }
   for (const item of tabEls) { setA(item[1], 'aria-selected', String(st.tab === item[0])); setHidden(bodies[item[0]], st.tab !== item[0]); }
   for (const item of textBinds) setText(item[0], l[item[1]]);
   for (const item of phBinds) { setA(item[0], 'placeholder', l[item[1]]); setA(item[0], 'aria-label', l[item[1]]); }
   setHidden(badge, !streaming);
   setTip(closeBtn, l.close); setTip(restoreBtn, l.restoreTitle); setTip(sideBtn, st.side === 'left' ? l.sideRight : l.sideLeft);
   setHidden(restoreBtn, !st.canRest);
   clearEl(notice);
   if (st.errCode) { setA(notice, 'data-tone', 'error'); add(notice, buildErrorBlock(doc, l, st.errCode, st.errText)); }
   else if (st.notice) { setA(notice, 'data-tone', st.tone || 'warn'); setText(notice, st.notice); }
   else remA(notice, 'data-tone');
   setHidden(notice, !st.errCode && !st.notice);
   clearEl(sugList);
   setHidden(sugHeader, !sg.enabled || (sg.status !== 'loading' && sg.status !== 'error' && !sg.items.length));
   if (!sg.enabled) add(sugList, mk('button', 'ag-ps-guide', { [ACT]: 'openSuggestSettings' }, l.sGuide));
   else if (sg.status === 'loading') for (let i = 0; i < 3; i++) add(sugList, mk('div', 'ag-ps-skel'));
   else if (sg.status === 'error') add(sugList, buildErrorBlock(doc, l, sg.errCode, sg.errText));
   else if (!sg.items.length) add(sugList, tree('div', 'ag-ps-srow', null, [mk('span', '', null, l.sEmpty), mk('button', 'ag-ps-btn', { [ACT]: 'refresh' }, l.sRefresh)]));
   else for (const item of sg.items.slice(0, 4)) { const t = String(item); add(sugList, mk('button', 'ag-ps-chip', { [ACT]: 'useSuggestion', [ARG]: t }, t)); }
   if (noteSearch.value !== query) noteSearch.value = query;
   setHidden(noteEditor, !st.edOpen); setHidden(noteHint, !st.hint);
   clearEl(noteList);
   const q = query.trim().toLowerCase(), filtered = (q ? notes.filter((n) => `${n.title || ''}\n${n.content || ''}`.toLowerCase().includes(q)) : [...notes]).sort((a, b) => Boolean(b.pinned) - Boolean(a.pinned) || Number(b.updatedAt || 0) - Number(a.updatedAt || 0));
   for (const n of filtered) add(noteList, noteCard(l, n));
   setHidden(noteEmpty, filtered.length > 0); setHidden(noteClearBtn, !q);
   for (const item of presetEls) setA(item[1], 'data-on', st.preset === item[0] ? '1' : '0');
   setA(ctxBtn, 'data-on', st.ctxOn ? '1' : '0');
   setText(diffBtn, st.view === 'diff' ? l.viewClean : l.viewDiff);
   const cur = history[histIdx], onEnhance = st.tab === 'enhance', showStep = onEnhance && history.length >= 2;
   setHidden(diffBtn, !cur || streaming);
   if (!streaming && !cur && state === 'open-idle' && !st.hasDraft) { setA(output, 'data-ps-empty', '1'); setText(output, l.eEmptyGuide); }
   else {
    remA(output, 'data-ps-empty');
    if (streaming || !cur) setText(output, streaming ? st.stream : '');
    else if (st.view === 'clean') setText(output, cur.enhanced);
    else renderDiff(doc, output, wordDiff(cur.original, cur.enhanced));
   }
   setHidden(output, state === 'open-error' && !streaming && !cur);
   setText(toastText, st.toast || ''); setHidden(toast, !st.toast);
   setHidden(copyBtn, !onEnhance); setHidden(regenBtn, !onEnhance || streaming || !cur);
   if (onEnhance) {
    setText(primaryBtn, streaming ? l.stop : cur ? l.replace : l.startEnhance);
    primaryBtn.disabled = !streaming && !cur && (state === 'open-error' || !st.hasDraft);
   } else {
    setText(primaryBtn, l.insert);
    primaryBtn.disabled = !notes.length && !(sg.enabled && sg.items.length);
   }
   copyBtn.disabled = !streaming && !String(cur?.enhanced || st.stream || '').trim();
   setHidden(stepper, !showStep); setHidden(footMeta, showStep);
   if (showStep) { setText(stepLabel, `v${histIdx + 1} / ${history.length}`); stepPrev.disabled = histIdx <= 0; stepNext.disabled = histIdx >= history.length - 1; }
   else setText(footMeta, onEnhance ? (cur ? `${cur.enhanced.length} ${l.charCount}` : '') : `${notes.length} ${l.nCount}`);
  };
  let curTheme = detectTheme(doc), themeObs = null, positionRaf = 0, panelOpen = false, pendingAnchor = null, pendingSide = 'right', claimedAnchor = null, restoreAnchorPos = null;
  const applyTheme = () => { curTheme = detectTheme(doc); setA(host, 'data-ps-theme', curTheme); };
  function syncAnchorHost(anchorEl) {
   if (anchorEl !== claimedAnchor) {
    if (restoreAnchorPos) { restoreAnchorPos(); restoreAnchorPos = null; }
    claimedAnchor = anchorEl || null;
    if (claimedAnchor && isFn(claimedAnchor.insertBefore)) restoreAnchorPos = claimRelPos(win, claimedAnchor);
   }
   const intoAnchor = isFn(anchorEl?.insertBefore), target = intoAnchor ? anchorEl : doc.body || doc.documentElement;
   if (target && (host.parentNode !== target || (intoAnchor && target.firstChild !== host))) {
    if (host.parentNode && host.parentNode !== target) safe(() => host.remove?.());
    if (intoAnchor) target.insertBefore(host, target.firstChild || null); else add(target, host);
    if ('isConnected' in host && target.isConnected !== false) safe(() => { host.isConnected = true; });
   }
  }
  const positionTo = (anchorEl, preferredSide) => { syncAnchorHost(anchorEl); positionSuite(els, anchorEl, win, doc, panelOpen, preferredSide); };
  const layout = () => { if (!positionRaf) return; positionRaf = 0; positionTo(pendingAnchor, pendingSide); };
  const bindTheme = () => {
   const MO = win?.MutationObserver || G.MutationObserver || null, target = doc.documentElement || doc.body;
   if (isFn(MO) && target && !themeObs) { themeObs = new MO(applyTheme); themeObs.observe(target, { attributes: true, attributeFilter: ['class', 'data-ag-cs-theme', 'data-theme'] }); }
  };
  const mountSuite = (anchorEl, tabId, preferredSide) => {
   applyTheme(); setA(host, 'data-ps-state', 'collapsed'); setA(host, 'data-ps-tab', tabId || 'notes');
   positionTo(anchorEl, preferredSide); bindTheme();
  };
  const unmountSuite = () => {
   if (positionRaf) { safe(() => (isFn(win?.cancelAnimationFrame) ? win.cancelAnimationFrame(positionRaf) : clearTimeout(positionRaf))); positionRaf = 0; }
   safe(() => themeObs?.disconnect()); themeObs = null;
   restoreAnchorPos?.(); restoreAnchorPos = null; claimedAnchor = null;
   safe(() => host.remove()); clearEl(mount);
  };
  const setPanelOpen = (on) => { panelOpen = Boolean(on); if (on) { if (panel.parentNode !== mount) add(mount, panel); setA(panel, 'data-ps-open', '1'); } else if (panel.parentNode) mount.removeChild(panel); };
  const schedulePosition = (anchorEl, preferredSide) => {
   pendingAnchor = anchorEl; pendingSide = preferredSide === 'left' ? 'left' : 'right';
   if (positionRaf) return;
   const raf = isFn(win?.requestAnimationFrame) ? win.requestAnimationFrame : null;
   positionRaf = raf ? raf(layout) : setTimeout(layout, 16);
   if (!raf) positionRaf?.unref?.();
  };
  return {
   els, useShadow, render: renderPanel, mount: mountSuite, unmount: unmountSuite, setPanelOpen, schedulePosition, positionTo,
   get theme() { return curTheme; },
  };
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
