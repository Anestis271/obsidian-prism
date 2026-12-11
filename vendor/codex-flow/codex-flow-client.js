// Obsidian Prism -- Ch27 Codex Flow Client: Quiet Trace & Inline Image Gallery Host (vendor/codex-flow/codex-flow-client.js)
// Legacy tool-step folding retired in favor of Antigravity 2.39.0 native worked-for / tool-group collapsibles. Zero innerHTML.
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const ATTR_FLOW_ON = 'data-ag-cs-codex-flow';
  const NO_TR = [['translate', 'no'], ['data-no-translate', 'true'], ['data-ag-localization-skip', 'true'], ['data-agy-no-translate', 'true'], ['data-antigravity-zh-skip', '1'], ['data-ag-no-i18n', ''], ['data-agi18n-ignore', 'true'], ['data-ag-owned', '1']];
  const NAV_SEL = '[data-testid="conversation-navigator"],[data-testid="conversation-navigator-turn"]';
  const TURN_CONTENT_SEL = '[data-testid="planner-response-text"],[data-testid="agent-response"],[data-testid="user-message"],[data-testid="user-message-bubble"],[data-testid="worked-for-collapsible"]';

  const isFn = (v) => typeof v === 'function';
  const isObj = (v) => Boolean(v && typeof v === 'object');
  const ga = (el, k) => (isFn(el?.getAttribute) ? el.getAttribute(k) : null);
  const sa = (el, k, v) => { if (isFn(el?.setAttribute)) el.setAttribute(k, String(v)); };
  const ra = (el, k) => { if (isFn(el?.removeAttribute)) el.removeAttribute(k); };
  const isEl = (n) => Boolean(n && (n.nodeType === 1 || (n.nodeType === undefined && typeof n.tagName === 'string')));
  const markOwned = (el) => { for (let i = 0; i < NO_TR.length; i++) sa(el, NO_TR[i][0], NO_TR[i][1]); return el; };

  function isNavDotOrJunk(el) {
    if (!isEl(el)) return true;
    const tid = String(ga(el, 'data-testid') || '');
    if (tid === 'conversation-navigator' || tid === 'conversation-navigator-turn') return true;
    if (el.closest?.(NAV_SEL)) return true;
    if (String(el.tagName || '').toUpperCase() === 'BUTTON') return true;
    const cls = String(el.className || '');
    if (/(?:^|\s)sr-only(?:\s|$)/.test(cls)) return true;
    return false;
  }

  function unwrapFlexRowTurn(el) {
    if (!isEl(el) || !el.children || el.children.length !== 1) return el;
    const cls = String(el.className || '');
    const ch = el.children[0];
    if (!isEl(ch)) return el;
    const chCls = String(ch.className || '');
    if (/\bflex-col\b/.test(chCls) && (/\bitems-start\b/.test(cls) || ch.querySelector?.(TURN_CONTENT_SEL))) {
      return ch;
    }
    return el;
  }

  function createCodexFlowClient(opts = {}) {
    const win = opts.win || opts.window || (typeof window !== 'undefined' ? window : G);
    const doc = opts.doc || opts.document || win?.document || (typeof document !== 'undefined' ? document : null);
    let cfg = isObj(opts.config) ? { ...opts.config } : {};

    const i18n = opts.i18n || G.__agPrismCodexFlowI18n || (typeof module === 'object' && typeof require === 'function' ? require('./codex-flow-i18n.js') : null);
    const stylesMod = opts.styles || (G.__agPrismCodexFlowCss ? { STYLE_ID: G.__agPrismCodexFlowStyleId || 'ag-prism-codex-flow-css', CODEX_FLOW_CSS: G.__agPrismCodexFlowCss } : (typeof module === 'object' && typeof require === 'function' ? require('./codex-flow-styles.js') : null));
    const galleryMod = opts.galleryMod || G.__agPrismCodexFlowGallery || (typeof module === 'object' && typeof require === 'function' ? require('./codex-flow-gallery.js') : null);
    const inlineMod = opts.inlineMod || G.__agPrismCodexFlowInline || (typeof module === 'object' && typeof require === 'function' ? require('./codex-flow-inline.js') : null);
    const antiMod = opts.antiFrustrationMod || win?.__agPrismCodexFlowAntiFrustration || G.__agPrismCodexFlowAntiFrustration || (typeof module === 'object' && typeof require === 'function' ? require('./codex-flow-antifrustration.js') : null);
    const custNavMod = opts.custNavMod || win?.__agPrismCodexFlowCustNav || G.__agPrismCodexFlowCustNav || (typeof module === 'object' && typeof require === 'function' ? require('./codex-flow-customizations-nav.js') : null);

    let dead = false, observer = null, syncTimer = 0, syncRaf = 0, styleEl = null;

    const getLang = () => (i18n ? i18n.resolveLang(doc, win, cfg) : 'en');
    const gallery = galleryMod?.createCodexFlowGallery ? galleryMod.createCodexFlowGallery({ win, doc, i18n, config: cfg, getLang }) : null;
    const inlineCtl = inlineMod?.createCodexFlowInline ? inlineMod.createCodexFlowInline({ win, doc, i18n, galleryMod, gallery, config: cfg, getLang }) : null;
    const anti = antiMod?.createAntiFrustrationController ? antiMod.createAntiFrustrationController({ win, doc, getLang, config: cfg }) : null;
    const custNav = custNavMod?.createCustomizationsNavController ? custNavMod.createCustomizationsNavController({ win, doc, getLang, config: cfg }) : null;

    function ensureStyle() {
      if (dead || !doc || !isFn(doc.createElement) || !stylesMod?.CODEX_FLOW_CSS) return null;
      const sid = stylesMod.STYLE_ID || 'ag-prism-codex-flow-css';
      const ex = isFn(doc.getElementById) ? doc.getElementById(sid) : null;
      if (ex) { if (ex.textContent !== stylesMod.CODEX_FLOW_CSS) ex.textContent = stylesMod.CODEX_FLOW_CSS; styleEl = ex; return ex; }
      const target = doc.head || doc.documentElement || doc.body;
      if (!target || !isFn(target.appendChild)) return null;
      const st = markOwned(doc.createElement('style'));
      st.id = sid; st.textContent = stylesMod.CODEX_FLOW_CSS;
      target.appendChild(st);
      styleEl = st;
      return st;
    }

    function findTurnElements() {
      if (!doc || !isFn(doc.querySelectorAll)) return [];
      const conv = doc.querySelector?.('[data-testid="conversation-view"]') || doc.body;
      if (!conv) return [];
      const explicit = Array.from(conv.querySelectorAll('[data-testid="conversation-turn"],[data-ag-cf-turn="1"],[data-turn-index]'))
        .filter((el) => !isNavDotOrJunk(el));
      if (explicit.length) return explicit.map(unwrapFlexRowTurn);

      const vp = conv.querySelector?.('[data-testid="autoscroll-viewport"]') || conv;
      const msgList = vp.querySelector?.('.flex.flex-col.gap-y-3');
      if (msgList) {
        const rows = Array.from(msgList.children || []).filter((c) => !isNavDotOrJunk(c) && (c.children?.length || 0) > 0);
        if (rows.length) return rows.map(unwrapFlexRowTurn);
      }

      let cur = vp;
      for (let d = 0; cur && d < 5; d++) {
        const kids = Array.from(cur.children || []).filter((c) => !isNavDotOrJunk(c) && (c.children?.length || 0) > 0);
        if (kids.length === 1 && !kids[0].querySelector?.(TURN_CONTENT_SEL)) { cur = kids[0]; continue; }
        if (kids.length > 0) {
          const contentRows = kids.filter((c) => c.querySelector?.(TURN_CONTENT_SEL));
          if (contentRows.length) return contentRows.map(unwrapFlexRowTurn);
          return kids.map(unwrapFlexRowTurn);
        }
        break;
      }
      return [conv];
    }

    function syncNow() {
      if (dead || !doc) return;
      ensureStyle();
      sa(doc.documentElement, ATTR_FLOW_ON, 'on');
      const turns = findTurnElements();
      const inlineMap = inlineCtl ? inlineCtl.syncTurns(turns) : null;
      if (gallery) gallery.syncTurns(turns, inlineMap ? { excludeMap: inlineMap, processOnly: true } : undefined);
      if (anti) anti.sync();
      if (custNav) custNav.sync();
    }

    function scheduleSync() {
      if (dead || syncTimer) return;
      syncTimer = setTimeout(() => {
        syncTimer = 0;
        if (dead) return;
        if (isFn(win?.requestAnimationFrame)) syncRaf = win.requestAnimationFrame(() => { syncRaf = 0; syncNow(); });
        else syncNow();
      }, 160);
    }

    function startObserver() {
      const MO = win?.MutationObserver || (typeof MutationObserver === 'function' ? MutationObserver : null);
      if (!MO || !doc?.body || observer) return;
      observer = new MO((records) => {
        if (dead) return;
        for (let i = 0; i < records.length; i++) {
          const r = records[i], t = r?.target;
          if (!t || t.getAttribute?.('data-ag-owned') === '1' || t.closest?.('[data-ag-owned="1"]')) continue;
          if (r.type === 'childList') {
            const nodes = r.addedNodes || [];
            let nonOwned = !nodes.length && (r.removedNodes?.length || 0) > 0;
            for (let j = 0; j < nodes.length; j++) {
              const n = nodes[j];
              if (n && n.nodeType !== 3 && n.getAttribute?.('data-ag-owned') !== '1') { nonOwned = true; break; }
            }
            if (!nonOwned) continue;
          }
          scheduleSync(); return;
        }
      });
      try { observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-expanded', 'data-status', 'data-state', 'data-error'] }); } catch {}
    }

    function destroy() {
      if (dead) return;
      dead = true;
      if (syncTimer) { clearTimeout(syncTimer); syncTimer = 0; }
      if (syncRaf) { try { win?.cancelAnimationFrame?.(syncRaf); } catch {} syncRaf = 0; }
      if (observer) { try { observer.disconnect(); } catch {} observer = null; }
      if (inlineCtl) inlineCtl.destroy();
      if (gallery) gallery.destroy();
      if (anti) anti.destroy();
      if (custNav) custNav.destroy();
      try { ra(doc?.documentElement, ATTR_FLOW_ON); } catch {}
      try { (isFn(doc?.getElementById) ? doc.getElementById(stylesMod?.STYLE_ID || 'ag-prism-codex-flow-css') : styleEl)?.remove?.(); } catch {}
      styleEl = null;
      if (win && win.__agPrismCodexFlow === api) try { delete win.__agPrismCodexFlow; } catch {}
      if (G && G.__agPrismCodexFlow === api) try { delete G.__agPrismCodexFlow; } catch {}
    }

    const api = {
      sync(nextCfg) { if (dead) return; if (isObj(nextCfg)) cfg = { ...cfg, ...nextCfg }; syncNow(); },
      destroy,
      findTurnElements,
      getDebugState: () => ({ destroyed: dead, legacyFoldRetired: true, styleMounted: Boolean(doc?.getElementById?.(stylesMod?.STYLE_ID || 'ag-prism-codex-flow-css')), inline: inlineCtl?.getStats?.() || null, gallery: gallery?.getStats?.() || null, antiFrustration: anti?.getDebugState?.() || null, custNav: custNav?.getDebugState?.() || null }),
    };

    ensureStyle();
    startObserver();
    syncNow();
    return api;
  }

  const W = typeof window !== 'undefined' ? window : G;
  const D = typeof document !== 'undefined' ? document : W?.document || null;
  if (W) try { W.__agPrismCodexFlowFactory = createCodexFlowClient; } catch {}
  if (G && G !== W) try { G.__agPrismCodexFlowFactory = createCodexFlowClient; } catch {}
  if (W && D && isFn(D.createElement)) {
    try { W.__agPrismCodexFlow?.destroy?.(); } catch {}
    try { const inst = createCodexFlowClient({ win: W, doc: D }); W.__agPrismCodexFlow = inst; if (G && G !== W) G.__agPrismCodexFlow = inst; } catch {}
  }

  if (typeof module === 'object' && module.exports) {
    module.exports = { ATTR_FLOW_ON, createCodexFlowClient };
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
