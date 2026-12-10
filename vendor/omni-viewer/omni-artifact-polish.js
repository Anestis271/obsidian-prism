// Obsidian Prism -- Ch2 M5 Native Artifact Editorial Polish (vendor/omni-viewer/omni-artifact-polish.js)
// A1 adaptive width + 1-click toggle | A2 header TOC + fullscreen outer-edge minimap |
// High-contrast dual-theme task checkboxes | Strict first-node YAML frontmatter | DOM->Markdown contract.
// Pure DOM APIs only, SVG setAttribute('class', ...), pure ASCII CSS, 0 :has(), 100% --ag-prism-*, 11 locales.
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const STYLE_ID = 'ag-prism-artifact-polish-css';
  const WIDTH_STORE_KEY = 'ag_prism_md_width_mode';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const ARTIFACT_SEL = '[data-testid="artifact-view"]';
  const HEADER_SEL = '[data-testid="artifact-editor-header"]';
  const SCROLLER_SEL = '.jetski-scrollable-element';
  const CONTENT_SEL = '[data-testid="commentable-content"]';
  const MD_ROOT_SEL = '[data-markdown-root]';
  const LEGACY_CONTENT_SEL = '.prose, .markdown-body, [data-testid="artifact-content"]';
  const MIN_TOGGLE_WIDTH_PX = 960;
  const MIN_MINIMAP_WIDTH_PX = 1280;
  const MIN_RIGHT_GUTTER_PX = 260;
  const SUPPORTED_LOCALES = Object.freeze(['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'tr', 'vi', 'pt-BR']);
  const NO_TR = 'translate:no,data-no-translate:true,data-ag-localization-skip:true,data-agy-no-translate:true,data-antigravity-zh-skip:1,data-ag-no-i18n:1,data-agi18n-ignore:true,data-ag-owned:1,data-ag-artifact-owned:1'.split(',').map((s) => s.split(':'));

  const LABELS = Object.freeze({
    'zh-CN': { fm: '文档元信息', toc: '目录', fields: '{n} 项', wide: '铺满宽屏', center: '舒适居中' },
    'zh-TW': { fm: '文件元資訊', toc: '目錄', fields: '{n} 項', wide: '鋪滿寬螢幕', center: '舒適置中' },
    en: { fm: 'Frontmatter', toc: 'Contents', fields: '{n} fields', wide: 'Full width', center: 'Readable' },
    ja: { fm: 'フロントマター', toc: '目次', fields: '{n} 項目', wide: 'ワイド表示', center: '中央寄せ' },
    ko: { fm: '프론트매터', toc: '목차', fields: '{n}개 항목', wide: '전체 너비', center: '읽기 너비' },
    es: { fm: 'Metadatos', toc: 'Indice', fields: '{n} campos', wide: 'Ancho total', center: 'Centrado' },
    fr: { fm: 'Metadonnees', toc: 'Sommaire', fields: '{n} champs', wide: 'Pleine largeur', center: 'Centre' },
    de: { fm: 'Frontmatter', toc: 'Inhalt', fields: '{n} Felder', wide: 'Volle Breite', center: 'Zentriert' },
    tr: { fm: 'Ustveri', toc: 'Icindekiler', fields: '{n} alan', wide: 'Tam genislik', center: 'Okuma genisligi' },
    vi: { fm: 'Thong tin dau trang', toc: 'Muc luc', fields: '{n} truong', wide: 'Toan chieu rong', center: 'Can giua' },
    'pt-BR': { fm: 'Metadados', toc: 'Sumario', fields: '{n} campos', wide: 'Largura total', center: 'Centralizado' },
  });

  const ARTIFACT_POLISH_CSS = [
    'html[data-ag-cs-style]{',
    '& [data-testid="artifact-view"][data-ag-artifact-polished="1"]{',
    'position:relative;--max-artifact-width:56rem;',
    '&[data-ag-art-width="full"]{--max-artifact-width:100%;& [data-testid="commentable-content"]{max-width:100% !important;}}',
    '& :is([data-markdown-root],.prose,.markdown-body,[data-testid="artifact-content"]){line-height:1.72;}',
    '& :is(h1,h2,h3,h4){scroll-margin-top:56px;}',
    '& [data-markdown-root] :is(pre,table){max-width:100%;overflow-x:auto;}',
    '& :is(.task-list-item,[data-markdown-root]) input[type="checkbox"]{appearance:none;width:15px;height:15px;margin:0 7px 0 0;vertical-align:-2px;border-radius:4px;border:1.5px solid var(--ag-prism-border-strong) !important;background:var(--ag-prism-bg-pill) !important;box-shadow:inset 0 1px 0 var(--ag-prism-glass-sheen);cursor:default;display:inline-grid;place-content:center;&:checked{border-color:var(--ag-prism-status-success) !important;background:var(--ag-prism-status-success) !important;&::after{content:"";width:7px;height:4px;border-left:1.8px solid var(--ag-prism-bg-canvas);border-bottom:1.8px solid var(--ag-prism-bg-canvas);transform:rotate(-45deg) translate(.5px,-.5px);}}}',
    '& [data-markdown-root] :is(li [role="checkbox"],li .rounded-full.border,.contains-task-list li>div:first-child){border-width:1.5px !important;border-color:var(--ag-prism-border-strong) !important;background-color:var(--ag-prism-bg-pill);}',
    '& [data-markdown-root] li :is([role="checkbox"][aria-checked="true"],[data-state="checked"],.rounded-full.bg-primary,.border-primary.bg-primary,[data-ag-task-checked="1"]){border-color:var(--ag-prism-status-success) !important;background-color:var(--ag-prism-status-success) !important;color:var(--ag-prism-bg-canvas) !important;}}',
    '& .ag-art-fm-pill,& .ag-art-ctl-btn{appearance:none;display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border-radius:8px;border:1px solid var(--ag-prism-border-subtle);background:var(--ag-prism-bg-pill);color:var(--ag-prism-text-secondary);font:500 11.5px/1 var(--font-sans,system-ui,sans-serif);cursor:pointer;white-space:nowrap;transition:background-color .14s ease,color .14s ease,border-color .14s ease;&:hover{background:var(--ag-prism-bg-hover);color:var(--ag-prism-text-primary);border-color:var(--ag-prism-border-default);}&[data-hidden="1"]{display:none !important;}}',
    '& .ag-art-fm-pill{border-radius:999px;padding:0 10px;margin:0 0 10px;}',
    '& .ag-art-fm-meta{font:400 11px/1 var(--ag-cs-mono-stack,ui-monospace,monospace);color:var(--ag-prism-text-muted);}',
    '& .ag-art-controls{position:relative;display:inline-flex;align-items:center;gap:6px;margin-left:auto;margin-right:8px;flex:0 0 auto;z-index:29;&.is-floating{position:absolute;top:8px;right:112px;margin:0;}}',
    '& .ag-art-toc-cur{max-width:128px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--ag-prism-text-muted);font-weight:450;}',
    '& .ag-art-toc-pop,& .ag-art-mm-flyout{position:absolute;z-index:40;max-height:min(62vh,460px);padding:6px;border-radius:12px;background:var(--ag-prism-bg-popover);backdrop-filter:blur(var(--ag-prism-glass-blur));border:1px solid var(--ag-prism-border-default);box-shadow:inset 0 1px 0 var(--ag-prism-glass-sheen),var(--ag-prism-shadow-popover);color:var(--ag-prism-text-secondary);font:450 11.5px/1.35 var(--font-sans,system-ui,sans-serif);display:flex;flex-direction:column;gap:2px;overflow-y:auto;&[data-open="0"]{display:none !important;}}',
    '& .ag-art-toc-pop{top:calc(100% + 6px);right:0;width:256px;}',
    '& .ag-art-mm-flyout{right:calc(100% + 8px);top:50%;transform:translateY(-50%);width:214px;}',
    '& .ag-art-toc-item{appearance:none;width:100%;text-align:left;padding:5px 8px;border:0;border-left:2px solid transparent;border-radius:7px;background:transparent;color:var(--ag-prism-text-secondary);font:450 11.5px/1.35 inherit;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block;transition:background-color .12s ease,color .12s ease,border-color .12s ease;&:hover{background:var(--ag-prism-bg-hover);color:var(--ag-prism-text-primary);}&[data-active="1"]{background:var(--ag-prism-accent-soft);color:var(--ag-prism-text-primary);border-left-color:var(--ag-prism-accent);font-weight:560;}&[data-level="2"]{padding-left:14px;}&[data-level="3"]{padding-left:22px;color:var(--ag-prism-text-muted);font-size:11px;}&[data-level="4"]{padding-left:30px;color:var(--ag-prism-text-muted);font-size:10.5px;}}',
    '& .ag-art-minimap{position:absolute;right:14px;top:50%;transform:translateY(-50%);z-index:26;display:flex;flex-direction:column;align-items:flex-end;gap:7px;padding:10px 6px;border-radius:10px;cursor:pointer;&[data-visible="0"]{display:none !important;}}',
    '& .ag-art-mm-tick{height:2px;border-radius:999px;background:var(--ag-prism-border-strong);opacity:.55;transition:width .16s ease,opacity .16s ease,background-color .16s ease,box-shadow .16s ease;&[data-level="1"]{width:18px;}&[data-level="2"]{width:13px;}&[data-level="3"]{width:9px;}&[data-level="4"]{width:7px;}&[data-active="1"]{background:var(--ag-prism-accent);opacity:1;box-shadow:0 0 8px var(--ag-prism-accent-border);}}',
    '}',
  ].join('\n');

  const isFn = (v) => typeof v === 'function';
  const ga = (n, k) => (isFn(n?.getAttribute) ? n.getAttribute(k) : null);
  const sa = (n, k, v) => { if (isFn(n?.setAttribute)) n.setAttribute(k, String(v)); };
  const ra = (n, k) => { if (isFn(n?.removeAttribute)) n.removeAttribute(k); };
  const qs = (n, s) => (isFn(n?.querySelector) ? n.querySelector(s) : null);
  const qsa = (n, s) => (isFn(n?.querySelectorAll) ? [...n.querySelectorAll(s)] : []);
  const tagOf = (n) => String(n?.tagName || '').toUpperCase();
  const stopEv = (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); };
  const markOwned = (el) => { for (let i = 0; i < NO_TR.length; i++) sa(el, NO_TR[i][0], NO_TR[i][1]); return el; };

  function normLang(raw, win) {
    let s = String(raw || '').trim().toLowerCase().replace(/_/g, '-');
    if (!s || s === 'auto') s = String(win?.navigator?.language || 'en').toLowerCase().replace(/_/g, '-');
    if (s === 'yue' || s.startsWith('yue-')) return 'zh-CN';
    if (s.startsWith('zh')) return /tw|hk|mo|hant/.test(s) ? 'zh-TW' : 'zh-CN';
    for (const loc of ['ja', 'ko', 'es', 'fr', 'de', 'tr', 'vi']) if (s.startsWith(loc)) return loc;
    return s.startsWith('pt') ? 'pt-BR' : 'en';
  }

  function mkSvg(doc, paths, cls, sz = 13) {
    if (!isFn(doc?.createElementNS)) return doc.createElement('span');
    const svg = doc.createElementNS(SVG_NS, 'svg');
    if (cls) sa(svg, 'class', cls);
    for (const [k, v] of [['width', sz], ['height', sz], ['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '1.8'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']]) sa(svg, k, v);
    for (const d of paths) { const p = doc.createElementNS(SVG_NS, 'path'); sa(p, 'd', d); svg.appendChild(p); }
    return svg;
  }

  function parseFrontmatterFieldCount(text, allowUnfenced = false) {
    const raw = String(text || '').trim();
    if (!raw) return 0;
    let body = '';
    if (/^---\r?\n[\s\S]+\r?\n---$/.test(raw)) body = raw.replace(/^---\r?\n/, '').replace(/\r?\n---$/, '');
    else if (allowUnfenced) body = raw;
    else return 0;
    const lines = body.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    if (lines.length < 2 || lines.length > 40) return 0;
    const kv = lines.filter((l) => /^[a-zA-Z_][a-zA-Z0-9_.-]{0,31}:(?:\s+.*)?$/.test(l));
    return kv.length >= 2 && kv.length / lines.length >= 0.75 ? kv.length : 0;
  }

  function isSkippedMdNode(n) {
    if (!n || n.nodeType !== 1) return false;
    const tag = tagOf(n);
    if (tag === 'STYLE' || tag === 'SCRIPT' || tag === 'NOSCRIPT' || tag === 'SVG') return true;
    if (ga(n, 'data-ag-artifact-owned') === '1' || ga(n, 'data-ag-owned') === '1') return true;
    const tid = String(ga(n, 'data-testid') || '');
    return tid === 'gutter-comment-button' || tid === 'artifact-proceed-button' || (tag === 'BUTTON' && !ga(n, 'data-ag-artifact-fm-target'));
  }

  function serializeInline(node) {
    if (!node) return '';
    if (node.nodeType === 3) return String(node.nodeValue || '');
    if (node.nodeType !== 1 || isSkippedMdNode(node)) return '';
    const tag = tagOf(node);
    if (tag === 'BR') return '\n';
    if (tag === 'IMG') { const src = String(ga(node, 'src') || '').trim(); return src ? `![${String(ga(node, 'alt') || '').trim()}](${src})` : ''; }
    if (tag === 'CODE') { const txt = String(node.textContent || ''); return txt.includes('`') ? `\`\` ${txt} \`\`` : `\`${txt}\``; }
    const kids = node.childNodes?.length ? node.childNodes : node.children?.length ? node.children : null;
    const inner = kids ? Array.from(kids).map(serializeInline).join('') : String(node.textContent || '');
    if (tag === 'STRONG' || tag === 'B') return inner.trim() ? `**${inner}**` : inner;
    if (tag === 'EM' || tag === 'I') return inner.trim() ? `*${inner}*` : inner;
    if (tag === 'DEL' || tag === 'S' || tag === 'STRIKE') return inner.trim() ? `~~${inner}~~` : inner;
    if (tag === 'A') { const href = String(ga(node, 'href') || '').trim(); return href ? `[${inner.trim() || href}](${href})` : inner; }
    return inner;
  }

  function serializeTable(tbl) {
    const valid = qsa(tbl, 'tr')
      .map((tr) => Array.from(tr.children || []).filter((c) => /^(TH|TD)$/.test(tagOf(c))).map((c) => serializeInline(c).replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim()))
      .filter((r) => r.length > 0);
    if (!valid.length) return '';
    const cols = Math.max(...valid.map((r) => r.length));
    const pad = (r) => '| ' + Array.from({ length: cols }, (_, i) => r[i] || '').join(' | ') + ' |';
    return [pad(valid[0]), '| ' + Array.from({ length: cols }, () => '---').join(' | ') + ' |', ...valid.slice(1).map(pad)].join('\n');
  }

  function serializeList(listEl, depth = 0) {
    const ordered = tagOf(listEl) === 'OL', indent = '  '.repeat(depth), lines = [];
    const items = Array.from(listEl.children || []).filter((c) => tagOf(c) === 'LI');
    for (let i = 0; i < items.length; i++) {
      const li = items[i], cbIn = qs(li, 'input[type="checkbox"]');
      const cbRole = !cbIn ? qs(li, '[role="checkbox"],[data-state="checked"],[data-state="unchecked"],.rounded-full.border') : null;
      let prefix = ordered ? `${i + 1}. ` : '- ';
      if (cbIn) prefix = cbIn.checked || cbIn.hasAttribute?.('checked') ? '- [x] ' : '- [ ] ';
      else if (cbRole) prefix = ga(cbRole, 'aria-checked') === 'true' || ga(cbRole, 'data-state') === 'checked' || ga(cbRole, 'data-ag-task-checked') === '1' || cbRole.classList?.contains?.('bg-primary') || Boolean(qs(cbRole, 'svg')) ? '- [x] ' : '- [ ] ';
      const textParts = [], nested = [];
      const kids = li.childNodes?.length ? Array.from(li.childNodes) : Array.from(li.children || []);
      if (!kids.length) textParts.push(String(li.textContent || '').trim());
      else for (const ch of kids) {
        if (ch === cbIn || ch === cbRole) continue;
        const tg = tagOf(ch);
        if (tg === 'UL' || tg === 'OL') nested.push(serializeList(ch, depth + 1));
        else if (ch.nodeType === 1 && ch.contains?.(cbIn || cbRole) && tg === 'DIV' && !String(ch.textContent || '').trim()) continue;
        else textParts.push(serializeInline(ch));
      }
      lines.push(indent + prefix + textParts.join('').replace(/\s+/g, ' ').trim());
      for (const n of nested) if (n) lines.push(n);
    }
    return lines.join('\n');
  }

  function serializeBlocks(container, out) {
    const kids = container?.children ? Array.from(container.children) : [];
    if (!kids.length) { const raw = String(container?.textContent || '').trim(); if (raw) out.push(raw); return; }
    for (const el of kids) {
      if (!el || isSkippedMdNode(el)) continue;
      if (ga(el, 'data-ag-artifact-fm-target') === '1' || ga(el, 'data-testid') === 'frontmatter-block') {
        const fm = String(el.textContent || '').trim(); if (fm) out.push(fm); continue;
      }
      const tag = tagOf(el);
      if (/^H[1-6]$/.test(tag)) { const t = serializeInline(el).replace(/\s+/g, ' ').trim(); if (t) out.push('#'.repeat(Number(tag[1])) + ' ' + t); }
      else if (tag === 'P') { const t = serializeInline(el).trim(); if (t) out.push(t); }
      else if (tag === 'PRE') {
        const codeEl = qs(el, 'code') || el, lm = String(codeEl.className || '').match(/(?:language|lang)-([a-zA-Z0-9_+-]+)/i);
        const body = String(codeEl.textContent || '').replace(/\r?\n$/, ''), fence = body.includes('```') ? '~~~~' : '```';
        out.push(`${fence}${lm ? lm[1] : ''}\n${body}\n${fence}`);
      } else if (tag === 'BLOCKQUOTE') {
        const sub = []; serializeBlocks(el, sub);
        if (sub.length) out.push(sub.join('\n\n').split('\n').map((l) => '> ' + l).join('\n'));
      } else if (tag === 'UL' || tag === 'OL') { const l = serializeList(el, 0); if (l) out.push(l); }
      else if (tag === 'TABLE') { const tb = serializeTable(el); if (tb) out.push(tb); }
      else if (tag === 'HR') out.push('---');
      else serializeBlocks(el, out);
    }
  }

  function extractMarkdownFromDom(rootEl, doc) {
    const view = rootEl || qs(doc, ARTIFACT_SEL);
    if (!view) return '';
    const scope = view.matches?.(MD_ROOT_SEL) ? view : (qs(view, MD_ROOT_SEL) || qs(view, CONTENT_SEL) || qs(view, LEGACY_CONTENT_SEL) || view);
    const blocks = [];
    serializeBlocks(scope, blocks);
    return blocks.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  const sanitizeTitle = (raw) => String(raw || '').trim().replace(/[<>:"/\\|?*\x00-\x1F]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'artifact';

  function createArtifactPolishController(opts = {}) {
    const win = opts.win || opts.window || (typeof window !== 'undefined' ? window : G);
    const doc = opts.doc || opts.document || win?.document || (typeof document !== 'undefined' ? document : null);
    const ls = opts.storage || (() => { try { return win?.localStorage || G.localStorage || null; } catch { return null; } })();
    let dead = false, styleEl = null;
    let widthMode = (() => { try { return ls?.getItem?.(WIDTH_STORE_KEY) === 'full' ? 'full' : 'centered'; } catch { return 'centered'; } })();
    const collapsedBlocks = new Set(), viewStates = new Map(), docUnsubs = [];

    const getLang = () => {
      const attr = String(ga(doc?.documentElement, 'data-ag-cs-lang') || '').trim();
      return normLang((attr && attr !== 'auto' ? attr : '') || doc?.documentElement?.lang || '', win);
    };
    const tr = (k, vars) => {
      let s = (LABELS[getLang()] || LABELS.en)[k] || LABELS.en[k] || k;
      if (vars) for (const vk of Object.keys(vars)) s = s.split('{' + vk + '}').join(String(vars[vk]));
      return s;
    };
    const mk = (tag, cls, txt) => {
      const el = doc.createElement(tag);
      if (cls) el.className = cls;
      if (txt != null) el.textContent = String(txt);
      return el;
    };

    function ensureStyle() {
      if (dead || !doc?.createElement) return null;
      let st = isFn(doc.getElementById) ? doc.getElementById(STYLE_ID) : null;
      if (!st) { st = markOwned(doc.createElement('style')); st.id = STYLE_ID; st.textContent = ARTIFACT_POLISH_CSS; (doc.head || doc.documentElement || doc.body)?.appendChild?.(st); }
      else if (st.textContent !== ARTIFACT_POLISH_CSS) st.textContent = ARTIFACT_POLISH_CSS;
      return (styleEl = st);
    }

    const getActiveView = () => { for (const v of viewStates.keys()) if (v.isConnected !== false) return v; return qs(doc, ARTIFACT_SEL); };
    const findMdScope = (v) => qs(v, MD_ROOT_SEL) || qs(v, CONTENT_SEL) || qs(v, LEGACY_CONTENT_SEL) || v;
    const findScroller = (v) => qs(v, SCROLLER_SEL) || qs(v, '[data-testid="autoscroll-viewport"]') || v;
    const measureViewWidth = (v) => { const rw = Number(v?.getBoundingClientRect?.().width) || 0; return rw > 0 ? rw : (Number(v?.clientWidth) || 0); };
    function measureRightGutter(viewEl) {
      const vw = measureViewWidth(viewEl);
      if (!vw) return 0;
      const vr = viewEl.getBoundingClientRect?.(), cr = (qs(viewEl, CONTENT_SEL) || qs(viewEl, MD_ROOT_SEL))?.getBoundingClientRect?.();
      return vr && cr && cr.width > 0 && vr.right >= cr.right ? Math.round(vr.right - cr.right) : Math.round(Math.max(0, (vw - Math.min(vw, 896)) / 2));
    }

    function polishFrontmatter(viewEl) {
      if (!viewEl || qs(viewEl, '.ag-art-fm-pill')) return;
      let first = null;
      for (const ch of Array.from(findMdScope(viewEl)?.children || [])) {
        if (!ch || ga(ch, 'data-ag-artifact-owned') === '1' || ga(ch, 'data-ag-owned') === '1') continue;
        if (!String(ch.textContent || '').trim() && !ch.children?.length) continue;
        first = ch; break;
      }
      if (!first?.parentNode) return;
      const isExp = ga(first, 'data-testid') === 'frontmatter-block', tag = tagOf(first);
      if (!isExp && tag !== 'PRE' && tag !== 'CODE' && tag !== 'P') return;
      const count = parseFrontmatterFieldCount(first.textContent, isExp);
      if (!count) return;
      const pill = markOwned(mk('button', 'ag-art-fm-pill'));
      pill.type = 'button'; sa(pill, 'data-ag-artifact-fm', '1'); sa(pill, 'aria-expanded', 'false');
      const chev = mk('span', 'ag-art-fm-meta', 'v');
      pill.appendChild(mk('span', '', tr('fm'))); pill.appendChild(mk('span', 'ag-art-fm-meta', tr('fields', { n: count }))); pill.appendChild(chev);
      first.hidden = true; sa(first, 'data-ag-artifact-fm-target', '1'); collapsedBlocks.add(first);
      pill.addEventListener('click', (ev) => {
        stopEv(ev); const h = !first.hidden; first.hidden = h;
        sa(pill, 'aria-expanded', h ? 'false' : 'true'); chev.textContent = h ? 'v' : '^';
      });
      if (isFn(first.parentNode.insertBefore)) first.parentNode.insertBefore(pill, first);
    }

    function setActiveHeadingIndex(st, idx) {
      if (!st?.headings.length) return;
      const c = Math.max(0, Math.min(st.headings.length - 1, idx));
      if (st.activeIdx === c) return;
      st.activeIdx = c;
      for (let i = 0; i < st.tocItems.length; i++) { const a = i === c ? '1' : '0'; sa(st.tocItems[i], 'data-active', a); sa(st.mmTicks[i], 'data-active', a); sa(st.mmItems[i], 'data-active', a); }
      if (st.tocCurSpan) st.tocCurSpan.textContent = String(st.headings[c]?.textContent || '').trim().slice(0, 32);
    }

    function computeScrollSpyIndex(st) {
      const baseTop = st?.scroller?.getBoundingClientRect?.()?.top || 0;
      let active = 0;
      for (let i = 0; i < (st?.headings.length || 0); i++) {
        const hr = st.headings[i].getBoundingClientRect?.();
        if (hr && hr.top - baseTop <= 88) active = i;
      }
      return active;
    }

    function setTocOpen(st, open) {
      if (!st?.tocPop) return false;
      st.tocOpen = Boolean(open);
      sa(st.tocPop, 'data-open', st.tocOpen ? '1' : '0');
      sa(st.tocBtn, 'aria-expanded', st.tocOpen ? 'true' : 'false');
      if (st.tocOpen) try { win?.__agPrismRim?.mountNewBoxes?.(); } catch {}
      return st.tocOpen;
    }

    function syncResponsiveControls(viewEl, st) {
      if (!viewEl || !st) return;
      sa(viewEl, 'data-ag-art-width', widthMode);
      const vw = measureViewWidth(viewEl), canWide = vw > MIN_TOGGLE_WIDTH_PX;
      if (st.widthBtn) {
        sa(st.widthBtn, 'data-hidden', canWide ? '0' : '1');
        const isFull = widthMode === 'full', lbl = tr(isFull ? 'center' : 'wide');
        sa(st.widthBtn, 'title', lbl); sa(st.widthBtn, 'aria-label', lbl);
        while (st.widthBtn.firstChild) st.widthBtn.removeChild(st.widthBtn.firstChild);
        st.widthBtn.appendChild(mkSvg(doc, isFull ? ['M4 12h6', 'M7 9l3 3-3 3', 'M20 12h-6', 'M17 9l-3 3 3 3'] : ['M9 12H3', 'M6 9l-3 3 3 3', 'M15 12h6', 'M18 9l3 3-3 3'], 'ag-art-ico', 12));
        st.widthBtn.appendChild(mk('span', '', lbl));
      }
      if (st.minimapEl) {
        const showMm = st.headings.length >= 2 && widthMode === 'centered' && vw >= MIN_MINIMAP_WIDTH_PX && measureRightGutter(viewEl) >= MIN_RIGHT_GUTTER_PX;
        sa(st.minimapEl, 'data-visible', showMm ? '1' : '0');
        if (!showMm && st.mmFlyout) sa(st.mmFlyout, 'data-open', '0');
      }
    }

    function jumpToHeading(st, idx) {
      const h = st?.headings[idx];
      if (!h) return;
      setActiveHeadingIndex(st, idx);
      try { h.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); } catch {}
      setTocOpen(st, false);
      if (st.mmFlyout) sa(st.mmFlyout, 'data-open', '0');
    }

    function cleanupViewState(viewEl) {
      const st = viewStates.get(viewEl);
      if (!st) return;
      if (st.scrollRaf) { try { win?.cancelAnimationFrame?.(st.scrollRaf); } catch {} st.scrollRaf = 0; }
      if (st.mmLeaveTm) { clearTimeout(st.mmLeaveTm); st.mmLeaveTm = 0; }
      if (st.ro) { try { st.ro.disconnect(); } catch {} st.ro = null; }
      if (st.scrollUnsub) { try { st.scrollUnsub(); } catch {} st.scrollUnsub = null; }
      try { st.controlsEl?.remove?.(); } catch {}
      try { st.minimapEl?.remove?.(); } catch {}
      viewStates.delete(viewEl);
    }

    function resolveHeaderSlot(viewEl) {
      let hdr = qs(viewEl, HEADER_SEL);
      if (!hdr) {
        const scroller = findScroller(viewEl);
        for (const ch of Array.from(viewEl.children || [])) {
          if (!ch || ch === scroller || ga(ch, 'data-ag-artifact-owned') === '1' || ga(ch, 'data-ag-owned') === '1') continue;
          if (ch.contains?.(scroller) || qs(ch, MD_ROOT_SEL) || qs(ch, CONTENT_SEL)) continue;
          const h = Number(ch.getBoundingClientRect?.().height) || 0;
          if (qs(ch, 'button') && (h === 0 || h <= 72)) { hdr = ch; break; }
        }
      }
      if (!hdr) return { parent: null, before: null };
      const kids = Array.from(hdr.children || []).filter((c) => ga(c, 'data-ag-artifact-owned') !== '1' && ga(c, 'data-ag-owned') !== '1');
      for (let i = kids.length - 1; i >= 0; i--) {
        const k = kids[i];
        if (tagOf(k) === 'BUTTON' || qs(k, 'button')) return { parent: hdr, before: k };
      }
      return { parent: hdr, before: null };
    }

    function polishTaskCheckboxes(viewEl) {
      const boxes = qsa(findMdScope(viewEl), 'li .rounded-full.border, li [role="checkbox"]');
      for (const b of boxes) {
        const isChk = ga(b, 'aria-checked') === 'true' || ga(b, 'data-state') === 'checked' || b.classList?.contains?.('bg-primary') || Boolean(qs(b, 'svg'));
        if (isChk) sa(b, 'data-ag-task-checked', '1'); else ra(b, 'data-ag-task-checked');
      }
    }

    function buildTocAndControls(viewEl) {
      const headings = qsa(findMdScope(viewEl), 'h1, h2, h3, h4')
        .filter((h) => ga(h, 'data-ag-artifact-owned') !== '1' && ga(h, 'data-ag-owned') !== '1' && String(h.textContent || '').trim().length > 0)
        .slice(0, 160);
      const sig = getLang() + '::' + headings.map((h) => `${h.tagName}:${String(h.textContent || '').trim().slice(0, 32)}`).join('|');
      let st = viewStates.get(viewEl);
      if (st && st.sig === sig && st.controlsEl?.isConnected !== false) { syncResponsiveControls(viewEl, st); return; }
      const prevOpen = st ? Boolean(st.tocOpen) : false, prevActive = st ? st.activeIdx : 0;
      if (st) cleanupViewState(viewEl);

      const slot = resolveHeaderSlot(viewEl);
      const controlsEl = markOwned(mk('div', slot.parent ? 'ag-art-controls' : 'ag-art-controls is-floating'));
      sa(controlsEl, 'data-ag-artifact-controls', '1');
      const widthBtn = markOwned(mk('button', 'ag-art-ctl-btn ag-art-width-btn'));
      widthBtn.type = 'button'; widthBtn.addEventListener('click', (ev) => { stopEv(ev); toggleWidth(); });
      controlsEl.appendChild(widthBtn);

      let tocBtn = null, tocCurSpan = null, tocPop = null, minimapEl = null, mmFlyout = null;
      const tocItems = [], mmTicks = [], mmItems = [];

      if (headings.length >= 2) {
        const tocLbl = tr('toc');
        tocBtn = markOwned(mk('button', 'ag-art-ctl-btn ag-art-toc-btn'));
        tocBtn.type = 'button'; sa(tocBtn, 'aria-expanded', prevOpen ? 'true' : 'false'); sa(tocBtn, 'title', tocLbl); sa(tocBtn, 'aria-label', tocLbl);
        tocBtn.appendChild(mkSvg(doc, ['M4 6h16', 'M4 12h12', 'M4 18h8'], 'ag-art-ico', 12));
        tocBtn.appendChild(mk('span', '', tocLbl));
        tocCurSpan = mk('span', 'ag-art-toc-cur', String(headings[Math.min(prevActive, headings.length - 1)]?.textContent || '').trim().slice(0, 32));
        tocBtn.appendChild(tocCurSpan); tocBtn.appendChild(mkSvg(doc, ['M6 9l6 6 6-6'], 'ag-art-ico', 11));
        controlsEl.appendChild(tocBtn);

        tocPop = markOwned(mk('nav', 'ag-art-toc-pop'));
        for (const [k, v] of [['data-ag-artifact-toc', '1'], ['aria-label', tocLbl], ['data-ag-cs-prism-box', '1'], ['data-ag-cs-prism-reflect', 'bottom'], ['data-open', prevOpen ? '1' : '0']]) sa(tocPop, k, v);

        minimapEl = markOwned(mk('div', 'ag-art-minimap'));
        sa(minimapEl, 'data-ag-artifact-minimap', '1'); sa(minimapEl, 'data-visible', '0');
        mmFlyout = markOwned(mk('div', 'ag-art-mm-flyout'));
        for (const [k, v] of [['data-ag-cs-prism-box', '1'], ['data-ag-cs-prism-reflect', 'bottom'], ['data-open', '0']]) sa(mmFlyout, k, v);
        minimapEl.appendChild(mmFlyout);

        const mkTocItem = (txt, lvl, act, idx) => {
          const b = mk('button', 'ag-art-toc-item', txt);
          b.type = 'button'; sa(b, 'data-level', lvl); sa(b, 'data-active', act); sa(b, 'title', txt);
          b.addEventListener('click', (ev) => { stopEv(ev); const cur = viewStates.get(viewEl); if (cur) jumpToHeading(cur, idx); });
          return b;
        };
        for (let i = 0; i < headings.length; i++) {
          const lvl = String(headings[i].tagName || 'H2').replace(/^H/i, '') || '2', txt = String(headings[i].textContent || '').trim();
          const act = i === Math.min(prevActive, headings.length - 1) ? '1' : '0';
          const item = mkTocItem(txt, lvl, act, i); tocPop.appendChild(item); tocItems.push(item);
          const tick = mk('span', 'ag-art-mm-tick'); sa(tick, 'data-level', lvl); sa(tick, 'data-active', act); minimapEl.appendChild(tick); mmTicks.push(tick);
          const mItem = mkTocItem(txt, lvl, act, i); mmFlyout.appendChild(mItem); mmItems.push(mItem);
        }
        controlsEl.appendChild(tocPop);
        viewEl.appendChild(minimapEl);
      }

      if (slot.parent) {
        if (slot.before && slot.before.parentNode === slot.parent && isFn(slot.parent.insertBefore)) slot.parent.insertBefore(controlsEl, slot.before);
        else slot.parent.appendChild(controlsEl);
      } else viewEl.appendChild(controlsEl);
      const scroller = findScroller(viewEl);
      st = { sig, headings, scroller, controlsEl, widthBtn, tocBtn, tocCurSpan, tocPop, minimapEl, mmFlyout, tocItems, mmTicks, mmItems, tocOpen: prevOpen, activeIdx: -1, scrollRaf: 0, mmLeaveTm: 0, ro: null, scrollUnsub: null };
      viewStates.set(viewEl, st);
      if (headings.length >= 2) setActiveHeadingIndex(st, Math.min(prevActive, headings.length - 1));

      if (tocBtn) tocBtn.addEventListener('click', (ev) => { stopEv(ev); setTocOpen(st, !st.tocOpen); });
      if (minimapEl && mmFlyout) {
        minimapEl.addEventListener('pointerenter', () => { if (st.mmLeaveTm) { clearTimeout(st.mmLeaveTm); st.mmLeaveTm = 0; } sa(mmFlyout, 'data-open', '1'); try { win?.__agPrismRim?.mountNewBoxes?.(); } catch {} });
        minimapEl.addEventListener('pointerleave', () => { if (st.mmLeaveTm) clearTimeout(st.mmLeaveTm); st.mmLeaveTm = setTimeout(() => { st.mmLeaveTm = 0; sa(mmFlyout, 'data-open', '0'); }, 160); });
      }
      if (scroller && isFn(scroller.addEventListener) && headings.length >= 2) {
        const onScroll = () => {
          if (dead || st.scrollRaf) return;
          const run = () => { st.scrollRaf = 0; if (!dead) setActiveHeadingIndex(st, computeScrollSpyIndex(st)); };
          if (isFn(win?.requestAnimationFrame)) st.scrollRaf = win.requestAnimationFrame(run); else run();
        };
        scroller.addEventListener('scroll', onScroll, { passive: true });
        st.scrollUnsub = () => scroller.removeEventListener('scroll', onScroll);
      }
      const RO = win?.ResizeObserver || G.ResizeObserver;
      if (isFn(RO)) { st.ro = new RO(() => { if (!dead && viewEl.isConnected !== false) syncResponsiveControls(viewEl, st); }); try { st.ro.observe(viewEl); } catch {} }
      syncResponsiveControls(viewEl, st);
      if (prevOpen) try { win?.__agPrismRim?.mountNewBoxes?.(); } catch {}
    }

    function polishArtifactView(viewEl) {
      if (dead || !viewEl || viewEl.isConnected === false) return false;
      ensureStyle(); sa(viewEl, 'data-ag-artifact-polished', '1'); sa(viewEl, 'data-ag-art-width', widthMode);
      polishFrontmatter(viewEl); polishTaskCheckboxes(viewEl); buildTocAndControls(viewEl);
      return true;
    }

    function sync(scopeEl) {
      if (dead || !doc) return 0;
      for (const v of [...viewStates.keys()]) if (v.isConnected === false) cleanupViewState(v);
      const rootNode = scopeEl && isFn(scopeEl.querySelectorAll) ? scopeEl : doc, views = [];
      if (rootNode !== doc && rootNode.matches?.(ARTIFACT_SEL)) views.push(rootNode);
      for (const f of qsa(rootNode, ARTIFACT_SEL)) if (!views.includes(f)) views.push(f);
      for (const v of views) polishArtifactView(v);
      return views.length;
    }

    const getWidthMode = () => widthMode;
    const canToggleWidth = () => { const v = getActiveView(); return Boolean(v && measureViewWidth(v) > MIN_TOGGLE_WIDTH_PX); };
    function toggleWidth() {
      widthMode = widthMode === 'full' ? 'centered' : 'full';
      try { ls?.setItem?.(WIDTH_STORE_KEY, widthMode); } catch {}
      for (const [v, st] of viewStates.entries()) if (v.isConnected !== false) syncResponsiveControls(v, st);
      return widthMode;
    }
    function toggleToc() { const v = getActiveView(), st = v ? viewStates.get(v) : null; return st ? setTocOpen(st, !st.tocOpen) : false; }
    function getTitle() {
      const v = getActiveView(); if (!v) return 'artifact';
      const hdr = qs(v, HEADER_SEL);
      if (hdr) {
        const txt = Array.from(hdr.children || []).filter((c) => ga(c, 'data-ag-artifact-owned') !== '1' && tagOf(c) !== 'BUTTON').map((p) => String(p.textContent || '').trim()).find(Boolean);
        if (txt) return sanitizeTitle(txt);
      }
      return sanitizeTitle(qs(findMdScope(v), 'h1, h2')?.textContent || 'artifact');
    }
    const extractMarkdown = (rootEl) => extractMarkdownFromDom(rootEl || getActiveView(), doc);

    if (doc && isFn(doc.addEventListener)) {
      const onOut = (ev) => { for (const st of viewStates.values()) if (st.tocOpen && st.controlsEl && !st.controlsEl.contains?.(ev?.target)) setTocOpen(st, false); };
      const onEsc = (ev) => { if (ev?.key === 'Escape') for (const st of viewStates.values()) { if (st.tocOpen) setTocOpen(st, false); if (st.mmFlyout) sa(st.mmFlyout, 'data-open', '0'); } };
      doc.addEventListener('pointerdown', onOut, true); doc.addEventListener('keydown', onEsc, true);
      docUnsubs.push(() => doc.removeEventListener('pointerdown', onOut, true), () => doc.removeEventListener('keydown', onEsc, true));
    }

    function destroy() {
      if (dead) return;
      dead = true;
      while (docUnsubs.length) try { docUnsubs.pop()(); } catch {}
      for (const v of [...viewStates.keys()]) cleanupViewState(v);
      for (const blk of collapsedBlocks) { try { blk.hidden = false; ra(blk, 'data-ag-artifact-fm-target'); } catch {} }
      collapsedBlocks.clear();
      qsa(doc, '[data-ag-task-checked]').forEach((n) => ra(n, 'data-ag-task-checked'));
      qsa(doc, '[data-ag-artifact-owned="1"]').forEach((n) => { try { n.remove(); } catch {} });
      qsa(doc, '[data-ag-artifact-polished="1"]').forEach((n) => { ra(n, 'data-ag-artifact-polished'); ra(n, 'data-ag-art-width'); });
      try { (isFn(doc?.getElementById) ? doc.getElementById(STYLE_ID) : styleEl)?.remove?.(); } catch {}
      styleEl = null;
      if (win && win.__agPrismArtifactPolish === liveApi) try { delete win.__agPrismArtifactPolish; } catch {}
      if (G && G.__agPrismArtifactPolish === liveApi) try { delete G.__agPrismArtifactPolish; } catch {}
    }

    const liveApi = { sync, polishArtifactView, destroy, getWidthMode, canToggleWidth, toggleWidth, toggleToc, getTitle, extractMarkdown };
    if (win) try { win.__agPrismArtifactPolish = liveApi; } catch {}
    if (G && G !== win) try { G.__agPrismArtifactPolish = liveApi; } catch {}
    return liveApi;
  }

  const api = { STYLE_ID, WIDTH_STORE_KEY, ARTIFACT_POLISH_CSS, SUPPORTED_LOCALES, LABELS, parseFrontmatterFieldCount, extractMarkdown: extractMarkdownFromDom, createArtifactPolishController };
  G.__agPrismOmniArtifactPolish = api;
  if (typeof window !== 'undefined' && window && window !== G) window.__agPrismOmniArtifactPolish = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
