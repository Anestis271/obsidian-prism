// Obsidian Prism -- Ch2 M5 Native Artifact Non-Invasive Editorial Polish (vendor/omni-viewer/omni-artifact-polish.js)
// Adds 74ch reading measure, YAML Frontmatter collapse pill, and collapsible right TOC to [data-testid="artifact-view"].
// 100% preserves native selection comments & Proceed approval actions. Pure DOM APIs only, 0 :has(), pure ASCII CSS.
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const STYLE_ID = 'ag-prism-artifact-polish-css';
  const ARTIFACT_SEL = '[data-testid="artifact-view"]';
  const NO_TR = [
    ['translate', 'no'], ['data-no-translate', 'true'], ['data-ag-localization-skip', 'true'],
    ['data-agy-no-translate', 'true'], ['data-antigravity-zh-skip', '1'],
    ['data-ag-no-i18n', '1'], ['data-agi18n-ignore', 'true'], ['data-ag-owned', '1'],
  ];

  const LABELS = Object.freeze({
    'zh-CN': { fm: '文档元信息', toc: '目录', fields: '{n} 项', hide: '收起目录', show: '展开目录' },
    'zh-TW': { fm: '文件元資訊', toc: '目錄', fields: '{n} 項', hide: '收合目錄', show: '展開目錄' },
    en: { fm: 'Frontmatter', toc: 'Contents', fields: '{n} fields', hide: 'Collapse TOC', show: 'Expand TOC' },
    ja: { fm: 'フロントマター', toc: '目次', fields: '{n} 項目', hide: '目次を閉じる', show: '目次を開く' },
    ko: { fm: '프론트매터', toc: '목차', fields: '{n}개 항목', hide: '목차 접기', show: '목차 펼치기' },
    es: { fm: 'Metadatos', toc: 'Indice', fields: '{n} campos', hide: 'Ocultar indice', show: 'Mostrar indice' },
    fr: { fm: 'Metadonnees', toc: 'Sommaire', fields: '{n} champs', hide: 'Masquer', show: 'Afficher' },
    de: { fm: 'Frontmatter', toc: 'Inhalt', fields: '{n} Felder', hide: 'Einklappen', show: 'Ausklappen' },
    tr: { fm: 'Ustveri', toc: 'Icindekiler', fields: '{n} alan', hide: 'Gizle', show: 'Goster' },
    vi: { fm: 'Thong tin dau trang', toc: 'Muc luc', fields: '{n} truong', hide: 'Thu gon', show: 'Mo rong' },
    'pt-BR': { fm: 'Metadados', toc: 'Sumario', fields: '{n} campos', hide: 'Recolher', show: 'Expandir' },
  });

  const ARTIFACT_POLISH_CSS = [
    'html[data-ag-cs-style]{',
    '& [data-testid="artifact-view"][data-ag-artifact-polished="1"]{position:relative;}',
    '& [data-testid="artifact-view"][data-ag-artifact-polished="1"] :is(.prose,.markdown-body,[data-testid="artifact-content"]){',
    'max-width:74ch !important;margin-left:auto;margin-right:auto;line-height:1.72;}',
    '& .ag-art-fm-pill{',
    'appearance:none;display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 10px;margin:0 0 10px;',
    'border-radius:999px;border:1px solid var(--ag-prism-border-subtle);background:var(--ag-prism-bg-pill);',
    'color:var(--ag-prism-text-secondary);font:500 11.5px/1 var(--font-sans,system-ui,sans-serif);cursor:pointer;',
    'transition:background-color .14s ease,color .14s ease,border-color .14s ease;',
    '&:hover{background:var(--ag-prism-bg-hover);color:var(--ag-prism-text-primary);border-color:var(--ag-prism-border-default);}}',
    '& .ag-art-fm-meta{font:400 11px/1 var(--ag-cs-mono-stack,ui-monospace,monospace);color:var(--ag-prism-text-muted);}',
    '& .ag-art-toc{',
    'position:sticky;top:16px;float:right;z-index:20;width:196px;max-height:62vh;margin:0 0 12px 16px;',
    'padding:8px;border-radius:12px;background:var(--ag-prism-bg-popover);',
    'backdrop-filter:blur(var(--ag-prism-glass-blur));border:1px solid var(--ag-prism-border-subtle);',
    'box-shadow:inset 0 1px 0 var(--ag-prism-glass-sheen),var(--ag-prism-shadow-surface);',
    'color:var(--ag-prism-text-secondary);font:450 11.5px/1.4 var(--font-sans,system-ui,sans-serif);',
    'display:flex;flex-direction:column;gap:4px;',
    '&.is-collapsed{width:auto;padding:4px 8px;}}',
    '& .ag-art-toc-head{',
    'appearance:none;display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;padding:2px 4px;',
    'border:0;border-radius:7px;background:transparent;color:var(--ag-prism-text-primary);font:600 11.5px/1.2 inherit;cursor:pointer;',
    '&:hover{background:var(--ag-prism-bg-hover);}}',
    '& .ag-art-toc-list{display:flex;flex-direction:column;gap:2px;overflow-y:auto;max-height:52vh;padding-top:2px;}',
    '& .ag-art-toc-item{',
    'appearance:none;width:100%;text-align:left;padding:4px 6px;border:0;border-radius:7px;background:transparent;',
    'color:var(--ag-prism-text-secondary);font:450 11.5px/1.3 inherit;cursor:pointer;',
    'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;transition:background-color .12s ease,color .12s ease;',
    '&:hover{background:var(--ag-prism-bg-hover);color:var(--ag-prism-text-primary);}',
    '&[data-level="2"]{padding-left:14px;color:var(--ag-prism-text-muted);}',
    '&[data-level="3"]{padding-left:22px;color:var(--ag-prism-text-muted);font-size:11px;}}',
    '}',
  ].join('\n');

  const isFn = (v) => typeof v === 'function';
  const stopEv = (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); };
  const markOwned = (el) => {
    if (isFn(el?.setAttribute)) {
      for (let i = 0; i < NO_TR.length; i++) el.setAttribute(NO_TR[i][0], NO_TR[i][1]);
      el.setAttribute('data-ag-artifact-owned', '1');
    }
    return el;
  };

  function normLang(raw, win) {
    let s = String(raw || '').trim().toLowerCase().replace(/_/g, '-');
    if (!s || s === 'auto') s = String(win?.navigator?.language || 'en').toLowerCase().replace(/_/g, '-');
    if (s === 'yue' || s.startsWith('yue-')) return 'zh-CN';
    if (s.startsWith('zh')) return /tw|hk|mo|hant/.test(s) ? 'zh-TW' : 'zh-CN';
    if (s.startsWith('ja')) return 'ja';
    if (s.startsWith('ko')) return 'ko';
    if (s.startsWith('es')) return 'es';
    if (s.startsWith('fr')) return 'fr';
    if (s.startsWith('de')) return 'de';
    if (s.startsWith('tr')) return 'tr';
    if (s.startsWith('vi')) return 'vi';
    if (s.startsWith('pt')) return 'pt-BR';
    return 'en';
  }

  function parseFrontmatterFieldCount(text) {
    const raw = String(text || '').trim();
    if (!raw) return 0;
    let body = raw;
    if (/^---\r?\n[\s\S]+\r?\n---$/.test(raw)) {
      body = raw.replace(/^---\r?\n/, '').replace(/\r?\n---$/, '');
    } else if (!/^[a-zA-Z0-9_-]{2,28}:\s+.+/m.test(raw)) {
      return 0;
    }
    const lines = body.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    if (lines.length < 2 || lines.length > 40) return 0;
    const kv = lines.filter((l) => /^[a-zA-Z0-9_-]{1,32}:\s*/.test(l));
    return kv.length >= 2 && kv.length / lines.length >= 0.6 ? kv.length : 0;
  }

  function createArtifactPolishController(opts = {}) {
    const win = opts.win || opts.window || (typeof window !== 'undefined' ? window : G);
    const doc = opts.doc || opts.document || win?.document || (typeof document !== 'undefined' ? document : null);
    let dead = false;
    let styleEl = null;
    const collapsedBlocks = new Set();
    const tocState = new WeakMap();

    const getLang = () => {
      const attr = String(doc?.documentElement?.getAttribute?.('data-ag-cs-lang') || '').trim();
      return normLang((attr && attr !== 'auto' ? attr : '') || doc?.documentElement?.lang || '', win);
    };
    const tr = (k, vars) => {
      const tbl = LABELS[getLang()] || LABELS.en;
      let s = tbl[k] || LABELS.en[k] || k;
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
      if (!st) {
        st = markOwned(doc.createElement('style'));
        st.id = STYLE_ID;
        st.textContent = ARTIFACT_POLISH_CSS;
        (doc.head || doc.documentElement || doc.body)?.appendChild?.(st);
      } else if (st.textContent !== ARTIFACT_POLISH_CSS) {
        st.textContent = ARTIFACT_POLISH_CSS;
      }
      return (styleEl = st);
    }

    function polishFrontmatter(viewEl) {
      if (!viewEl?.querySelector) return;
      if (viewEl.querySelector('.ag-art-fm-pill')) return;
      const scope = viewEl.querySelector('.prose, .markdown-body, [data-testid="artifact-content"]') || viewEl;
      const first = scope.querySelector?.('pre, blockquote, p, [data-testid="frontmatter-block"]');
      if (!first || first.getAttribute?.('data-ag-artifact-owned') === '1') return;
      const count = parseFrontmatterFieldCount(first.textContent);
      if (!count || !first.parentNode) return;

      const pill = markOwned(mk('button', 'ag-art-fm-pill'));
      pill.type = 'button';
      pill.setAttribute('data-ag-artifact-fm', '1');
      pill.setAttribute('aria-expanded', 'false');
      pill.appendChild(mk('span', '', tr('fm')));
      pill.appendChild(mk('span', 'ag-art-fm-meta', tr('fields', { n: count })));
      const chev = mk('span', 'ag-art-fm-meta', '▾');
      pill.appendChild(chev);

      first.hidden = true;
      first.setAttribute?.('data-ag-artifact-fm-target', '1');
      collapsedBlocks.add(first);

      pill.addEventListener('click', (ev) => {
        stopEv(ev);
        const nowHidden = !first.hidden;
        first.hidden = nowHidden;
        pill.setAttribute('aria-expanded', nowHidden ? 'false' : 'true');
        chev.textContent = nowHidden ? '▾' : '▴';
      });

      if (isFn(first.parentNode.insertBefore)) first.parentNode.insertBefore(pill, first);
    }

    function polishToc(viewEl) {
      if (!viewEl?.querySelectorAll) return;
      const headings = [...viewEl.querySelectorAll('h1, h2, h3')].filter((h) => {
        if (h.getAttribute?.('data-ag-artifact-owned') === '1') return false;
        return String(h.textContent || '').trim().length > 0;
      });
      const existing = viewEl.querySelector?.('[data-ag-artifact-toc="1"]');
      if (headings.length < 2) {
        if (existing) try { existing.remove(); } catch {}
        return;
      }
      const lang = getLang();
      const sig = lang + '::' + headings.map((h) => `${h.tagName}:${String(h.textContent || '').trim().slice(0, 40)}`).join('|');
      const prev = tocState.get(viewEl);
      if (prev && prev.sig === sig && existing && existing.isConnected !== false) return;

      const collapsed = prev ? Boolean(prev.collapsed) : false;
      tocState.set(viewEl, { sig, collapsed });

      const toc = existing || markOwned(mk('nav', 'ag-art-toc'));
      toc.setAttribute('data-ag-artifact-toc', '1');
      toc.setAttribute('aria-label', tr('toc'));
      toc.setAttribute('data-ag-cs-prism-box', '1');
      toc.setAttribute('data-ag-cs-prism-reflect', 'bottom');
      toc.className = collapsed ? 'ag-art-toc is-collapsed' : 'ag-art-toc';
      while (toc.firstChild) toc.removeChild(toc.firstChild);

      const head = mk('button', 'ag-art-toc-head');
      head.type = 'button';
      head.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      head.setAttribute('title', tr(collapsed ? 'show' : 'hide'));
      head.appendChild(mk('span', '', tr('toc')));
      head.appendChild(mk('span', '', collapsed ? '▸' : '▾'));
      head.addEventListener('click', (ev) => {
        stopEv(ev);
        const st = tocState.get(viewEl) || { sig: '', collapsed: false };
        st.collapsed = !st.collapsed;
        st.sig = '';
        tocState.set(viewEl, st);
        polishToc(viewEl);
      });
      toc.appendChild(head);

      if (!collapsed) {
        const list = mk('div', 'ag-art-toc-list');
        for (let i = 0; i < Math.min(headings.length, 40); i++) {
          const h = headings[i];
          const lvl = h.tagName === 'H1' ? '1' : h.tagName === 'H2' ? '2' : '3';
          const item = mk('button', 'ag-art-toc-item', String(h.textContent || '').trim());
          item.type = 'button';
          item.setAttribute('data-level', lvl);
          item.addEventListener('click', (ev) => {
            stopEv(ev);
            try { h.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); } catch {}
          });
          list.appendChild(item);
        }
        toc.appendChild(list);
      }

      if (!existing) {
        if (viewEl.firstChild && isFn(viewEl.insertBefore)) viewEl.insertBefore(toc, viewEl.firstChild);
        else viewEl.appendChild(toc);
        try { win?.__agPrismRim?.mountNewBoxes?.(); } catch {}
      }
    }

    function polishArtifactView(viewEl) {
      if (dead || !viewEl || viewEl.isConnected === false) return false;
      ensureStyle();
      viewEl.setAttribute?.('data-ag-artifact-polished', '1');
      polishFrontmatter(viewEl);
      polishToc(viewEl);
      return true;
    }

    function sync(scopeEl) {
      if (dead || !doc) return 0;
      const root = scopeEl && isFn(scopeEl.querySelectorAll) ? scopeEl : doc;
      const views = [];
      if (root !== doc && isFn(root.matches) && root.matches(ARTIFACT_SEL)) views.push(root);
      const found = root.querySelectorAll?.(ARTIFACT_SEL) || [];
      for (let i = 0; i < found.length; i++) if (!views.includes(found[i])) views.push(found[i]);
      if (!views.length) return 0;
      for (let i = 0; i < views.length; i++) polishArtifactView(views[i]);
      return views.length;
    }

    function destroy() {
      if (dead) return;
      dead = true;
      for (const blk of collapsedBlocks) {
        try { blk.hidden = false; blk.removeAttribute?.('data-ag-artifact-fm-target'); } catch {}
      }
      collapsedBlocks.clear();
      try { doc?.querySelectorAll?.('[data-ag-artifact-owned="1"]')?.forEach?.((n) => n.remove()); } catch {}
      try { doc?.querySelectorAll?.('[data-ag-artifact-polished="1"]')?.forEach?.((n) => n.removeAttribute('data-ag-artifact-polished')); } catch {}
      try { (isFn(doc?.getElementById) ? doc.getElementById(STYLE_ID) : styleEl)?.remove?.(); } catch {}
      styleEl = null;
    }

    return { sync, polishArtifactView, destroy };
  }

  const api = { STYLE_ID, ARTIFACT_POLISH_CSS, parseFrontmatterFieldCount, createArtifactPolishController };
  G.__agPrismOmniArtifactPolish = api;
  if (typeof window !== 'undefined' && window && window !== G) window.__agPrismOmniArtifactPolish = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
