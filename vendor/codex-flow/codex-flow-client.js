// Obsidian Prism -- Ch27 Codex Flow Client: Quiet Trace & Dynamic Step Aggregation (vendor/codex-flow/codex-flow-client.js)
// Hard safety invariant: NEVER collapses error steps or human approval/permission/trust cards. Zero innerHTML.
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const ATTR_FLOW_ON = 'data-ag-cs-codex-flow';
  const ATTR_HIDDEN = 'data-ag-cf-hidden';
  const ATTR_GROUP_ID = 'data-ag-cf-group';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const NO_TR = [['translate', 'no'], ['data-no-translate', 'true'], ['data-ag-localization-skip', 'true'], ['data-agy-no-translate', 'true'], ['data-antigravity-zh-skip', '1'], ['data-ag-no-i18n', ''], ['data-agi18n-ignore', 'true'], ['data-ag-owned', '1']];
  const PROTECTED_TIDS = new Set([
    'inline-permission-card', 'computer-confirmation-card', 'interaction-takeover-card',
    'ask-question-card', 'status-loading-spinner',
  ]);
  const TOOL_STEP_TIDS = new Set([
    'tool-call-row', 'view-file-step', 'run-command-step', 'code-action-step',
    'grep-search-step', 'find-by-name-step', 'list-dir-step', 'tool-step', 'tool-group-collapsible',
  ]);
  const PROSE_SEL = '[data-testid="planner-response-text"],[data-testid="agent-response"]';

  const isFn = (v) => typeof v === 'function';
  const isObj = (v) => Boolean(v && typeof v === 'object');
  const ga = (el, k) => (isFn(el?.getAttribute) ? el.getAttribute(k) : null);
  const sa = (el, k, v) => { if (isFn(el?.setAttribute)) el.setAttribute(k, String(v)); };
  const ra = (el, k) => { if (isFn(el?.removeAttribute)) el.removeAttribute(k); };
  const isEl = (n) => Boolean(n && (n.nodeType === 1 || (n.nodeType === undefined && typeof n.tagName === 'string')));
  const markOwned = (el) => { for (let i = 0; i < NO_TR.length; i++) sa(el, NO_TR[i][0], NO_TR[i][1]); return el; };

  function isNodeProtectedSelf(el) {
    if (!isEl(el)) return false;
    const tid = String(ga(el, 'data-testid') || '').toLowerCase();
    if (PROTECTED_TIDS.has(tid)) return true;
    if (tid && /(?:workspace-trust|error|approve|confirm|reject|permission-card|confirmation-card|takeover)/.test(tid)) return true;
    const st = String(ga(el, 'data-status') || '').toLowerCase();
    const state = String(ga(el, 'data-state') || '').toLowerCase();
    if (st === 'error' || st === 'failed' || st === 'running' || st === 'pending-approval') return true;
    if (state === 'error' || state === 'failed' || state === 'running') return true;
    if (String(ga(el, 'data-severity') || '').toLowerCase() === 'error') return true;
    if (ga(el, 'data-error') === 'true' || ga(el, 'aria-busy') === 'true' || ga(el, 'data-ag-sp-running') === '1') return true;
    if (ga(el, 'data-diff-action') !== null) return true;
    const role = String(ga(el, 'role') || '').toLowerCase();
    if (role === 'alert' || role === 'alertdialog') return true;
    const cls = String(el.className || '');
    if (/(?:^|\s)(?:is-error|text-destructive|border-destructive|error-banner|agy-takeover-frame|proceed-button)(?:\s|$)/.test(cls)) return true;
    return false;
  }

  // Iterative subtree walk (bounded to 200 nodes) so nested approval/trust/error nodes are NEVER missed.
  function isProtectedStep(el) {
    if (!isEl(el)) return true;
    const stack = [el];
    let visited = 0;
    while (stack.length && visited < 200) {
      const cur = stack.pop();
      visited += 1;
      if (isNodeProtectedSelf(cur)) return true;
      const kids = cur.children;
      if (kids && kids.length) {
        for (let i = kids.length - 1; i >= 0; i--) if (isEl(kids[i])) stack.push(kids[i]);
      }
    }
    return false;
  }

  function isToolStepNode(el) {
    if (!isEl(el)) return false;
    if (el.classList?.contains?.('ag-cf-group-bar') || el.classList?.contains?.('ag-cf-gallery')) return false;
    if (ga(el, 'data-ag-owned') === '1') return false;
    if (ga(el, 'data-ag-tool-row') === '1' || ga(el, 'data-ag-cf-step') === '1') return true;
    const tid = String(ga(el, 'data-testid') || '');
    if (TOOL_STEP_TIDS.has(tid)) return true;
    if (/-step$/i.test(tid) && tid !== 'user-input-step') return true;
    if (isFn(el.querySelector)) {
      if (el.querySelector('[data-testid="view-file-step"],[data-testid="run-command-step"],[data-testid="code-action-step"],[data-testid="grep-search-step"],[data-testid="find-by-name-step"],[data-testid="tool-call-row"]')) {
        if (!el.querySelector(PROSE_SEL)) return true;
      }
    }
    return false;
  }

  function isProseNode(el) {
    if (!isEl(el)) return false;
    const tid = String(ga(el, 'data-testid') || '');
    if (tid === 'planner-response-text' || tid === 'agent-response') return String(el.textContent || '').trim().length > 0;
    const inner = isFn(el.querySelector) ? el.querySelector(PROSE_SEL) : null;
    return Boolean(inner && String(inner.textContent || '').trim().length > 0);
  }

  function classifyToolStep(el) {
    const tid = String(ga(el, 'data-testid') || '').toLowerCase();
    const kindAttr = String(ga(el, 'data-ag-tool-kind') || '').toLowerCase();
    if (kindAttr === 'read' || kindAttr === 'cmd' || kindAttr === 'edit' || kindAttr === 'search') return kindAttr;
    if (tid.includes('view-file') || tid.includes('read-file') || tid.includes('list-dir')) return 'read';
    if (tid.includes('command') || tid.includes('terminal')) return 'cmd';
    if (tid.includes('code-action') || tid.includes('edit') || tid.includes('write')) return 'edit';
    if (tid.includes('grep') || tid.includes('search') || tid.includes('find')) return 'search';
    const txt = String(el?.textContent || '').slice(0, 120).toLowerCase();
    if (/\b(?:read|view|viewed|opened|listed)\b|读取|查看|浏览/.test(txt)) return 'read';
    if (/\b(?:ran|run|command|exec|shell|terminal)\b|运行|命令|执行/.test(txt)) return 'cmd';
    if (/\b(?:edited|wrote|created|modified|updated)\b|修改|编辑|写入|创建/.test(txt)) return 'edit';
    if (/\b(?:searched|grep|found|find)\b|搜索|查找|检索/.test(txt)) return 'search';
    return 'other';
  }

  function buildSummaryLabel(steps, tr) {
    const c = { read: 0, cmd: 0, edit: 0, search: 0, other: 0 };
    for (let i = 0; i < steps.length; i++) c[classifyToolStep(steps[i])] += 1;
    const parts = [];
    if (c.read > 0) parts.push(tr('readFiles', { n: c.read }));
    if (c.cmd > 0) parts.push(tr('ranCommands', { n: c.cmd }));
    if (c.edit > 0) parts.push(tr('editedFiles', { n: c.edit }));
    if (c.search > 0) parts.push(tr('searched', { n: c.search }));
    if (!parts.length) return tr('toolSteps', { n: steps.length });
    if (c.other > 0) parts.push(tr('toolSteps', { n: c.other }));
    return parts.join(tr('sepDot'));
  }

  function mkChevSvg(doc) {
    if (!isFn(doc?.createElementNS)) return doc.createElement('span');
    const svg = doc.createElementNS(SVG_NS, 'svg');
    for (const [k, v] of [['class', 'ag-cf-group-chev'], ['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '1.8'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']]) {
      svg.setAttribute(k, v);
    }
    const p = doc.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', 'M6 9l6 6 6-6');
    svg.appendChild(p);
    return svg;
  }

  function createCodexFlowClient(opts = {}) {
    const win = opts.win || opts.window || (typeof window !== 'undefined' ? window : G);
    const doc = opts.doc || opts.document || win?.document || (typeof document !== 'undefined' ? document : null);
    let cfg = isObj(opts.config) ? { ...opts.config } : {};

    const i18n = opts.i18n || G.__agPrismCodexFlowI18n || (typeof module === 'object' && typeof require === 'function' ? require('./codex-flow-i18n.js') : null);
    const stylesMod = opts.styles || (G.__agPrismCodexFlowCss ? { STYLE_ID: G.__agPrismCodexFlowStyleId || 'ag-prism-codex-flow-css', CODEX_FLOW_CSS: G.__agPrismCodexFlowCss } : (typeof module === 'object' && typeof require === 'function' ? require('./codex-flow-styles.js') : null));
    const galleryMod = opts.galleryMod || G.__agPrismCodexFlowGallery || (typeof module === 'object' && typeof require === 'function' ? require('./codex-flow-gallery.js') : null);
    const antiMod = opts.antiFrustrationMod || win?.__agPrismCodexFlowAntiFrustration || G.__agPrismCodexFlowAntiFrustration || (typeof module === 'object' && typeof require === 'function' ? require('./codex-flow-antifrustration.js') : null);
    const custNavMod = opts.custNavMod || win?.__agPrismCodexFlowCustNav || G.__agPrismCodexFlowCustNav || (typeof module === 'object' && typeof require === 'function' ? require('./codex-flow-customizations-nav.js') : null);

    let dead = false, observer = null, syncTimer = 0, syncRaf = 0, styleEl = null, groupSeq = 1;
    const userExpandedAnchors = new WeakSet(), managedBars = new Map();

    const getLang = () => (i18n ? i18n.resolveLang(doc, win, cfg) : 'en');
    const tr = (k, v) => (i18n ? i18n.t(getLang(), k, v) : k);
    const gallery = galleryMod?.createCodexFlowGallery ? galleryMod.createCodexFlowGallery({ win, doc, i18n, config: cfg, getLang }) : null;
    const anti = antiMod?.createAntiFrustrationController ? antiMod.createAntiFrustrationController({ win, doc, getLang, config: cfg }) : null;
    const custNav = custNavMod?.createCustomizationsNavController ? custNavMod.createCustomizationsNavController({ win, doc, getLang, config: cfg }) : null;

    function ensureStyle() {
      if (dead || !doc || !isFn(doc.createElement) || !stylesMod?.CODEX_FLOW_CSS) return null;
      const sid = stylesMod.STYLE_ID || 'ag-prism-codex-flow-css';
      const ex = isFn(doc.getElementById) ? doc.getElementById(sid) : null;
      if (ex) { styleEl = ex; return ex; }
      const target = doc.head || doc.documentElement || doc.body;
      if (!target || !isFn(target.appendChild)) return null;
      const st = markOwned(doc.createElement('style'));
      st.id = sid; st.textContent = stylesMod.CODEX_FLOW_CSS;
      target.appendChild(st);
      styleEl = st;
      return st;
    }

    function isTurnRunning(turnEl) {
      if (ga(turnEl, 'data-running') === 'true' || ga(turnEl, 'data-ag-turn-running') === '1') return true;
      return Boolean(turnEl?.querySelector?.('[data-status="running"],[data-state="running"],[aria-busy="true"],[data-testid="status-loading-spinner"]'));
    }

    function applyRunVisibility(steps, expanded) {
      for (let i = 0; i < steps.length; i++) {
        if (!expanded && !isProtectedStep(steps[i])) sa(steps[i], ATTR_HIDDEN, '1');
        else ra(steps[i], ATTR_HIDDEN);
      }
    }

    function detachBar(anchor) {
      const rec = managedBars.get(anchor);
      if (!rec) return;
      for (let i = 0; i < rec.steps.length; i++) ra(rec.steps[i], ATTR_HIDDEN);
      try { rec.barEl?.remove?.(); } catch {}
      managedBars.delete(anchor);
    }

    function syncRunBar(parentEl, steps) {
      const anchor = steps[0], expanded = userExpandedAnchors.has(anchor), label = buildSummaryLabel(steps, tr);
      let rec = managedBars.get(anchor);
      if (!rec || !rec.barEl || rec.barEl.isConnected === false || rec.barEl.parentElement !== parentEl) {
        if (rec) detachBar(anchor);
        const bar = markOwned(doc.createElement('button'));
        bar.type = 'button'; bar.className = 'ag-cf-group-bar';
        const gid = 'cf-grp-' + (groupSeq++);
        sa(bar, ATTR_GROUP_ID, gid);
        const txtSpan = doc.createElement('span');
        txtSpan.className = 'ag-cf-group-txt'; txtSpan.textContent = label;
        bar.appendChild(txtSpan); bar.appendChild(mkChevSvg(doc));
        bar.addEventListener('click', (ev) => {
          ev?.preventDefault?.(); ev?.stopPropagation?.();
          const curRec = managedBars.get(anchor);
          if (!curRec) return;
          const nextOpen = !userExpandedAnchors.has(anchor);
          if (nextOpen) userExpandedAnchors.add(anchor); else userExpandedAnchors.delete(anchor);
          sa(bar, 'aria-expanded', nextOpen ? 'true' : 'false');
          sa(bar, 'aria-label', tr(nextOpen ? 'collapseSteps' : 'expandSteps'));
          applyRunVisibility(curRec.steps, nextOpen);
        });
        if (isFn(parentEl.insertBefore)) parentEl.insertBefore(bar, anchor);
        else parentEl.appendChild(bar);
        rec = { barEl: bar, steps: [...steps], id: gid };
        managedBars.set(anchor, rec);
      } else {
        rec.steps = [...steps];
        const txtSpan = rec.barEl.querySelector?.('.ag-cf-group-txt');
        if (txtSpan && txtSpan.textContent !== label) txtSpan.textContent = label;
      }
      sa(rec.barEl, 'aria-expanded', expanded ? 'true' : 'false');
      sa(rec.barEl, 'aria-label', tr(expanded ? 'collapseSteps' : 'expandSteps'));
      applyRunVisibility(steps, expanded);
    }

    function aggregateContainer(containerEl, turnRunning) {
      const kids = Array.from(containerEl?.children || []).filter(isEl);
      if (!kids.length) return new Set();
      const activeAnchors = new Set();
      const hasProseAfter = new Array(kids.length).fill(false);
      let seenProse = false;
      for (let i = kids.length - 1; i >= 0; i--) {
        hasProseAfter[i] = seenProse;
        if (isProseNode(kids[i])) seenProse = true;
      }

      let run = [], runEndIdx = -1;
      const flushRun = () => {
        if (!run.length) return;
        const completed = !turnRunning || (runEndIdx >= 0 && hasProseAfter[runEndIdx]);
        let collapsible = run;
        if (!completed) {
          ra(run[run.length - 1], ATTR_HIDDEN);
          collapsible = run.slice(0, run.length - 1);
        }
        if (collapsible.length >= 2) { syncRunBar(containerEl, collapsible); activeAnchors.add(collapsible[0]); }
        else for (let j = 0; j < collapsible.length; j++) ra(collapsible[j], ATTR_HIDDEN);
        run = []; runEndIdx = -1;
      };

      for (let i = 0; i < kids.length; i++) {
        const kid = kids[i];
        if (kid.classList?.contains?.('ag-cf-group-bar') || kid.classList?.contains?.('ag-cf-gallery')) continue;
        if (isToolStepNode(kid)) {
          if (isProtectedStep(kid)) { ra(kid, ATTR_HIDDEN); flushRun(); }
          else { run.push(kid); runEndIdx = i; }
        } else {
          flushRun();
        }
      }
      flushRun();
      return activeAnchors;
    }

    function findTurnElements() {
      if (!doc || !isFn(doc.querySelectorAll)) return [];
      const conv = doc.querySelector?.('[data-testid="conversation-view"]') || doc.body;
      if (!conv) return [];
      const explicit = Array.from(conv.querySelectorAll('[data-testid="conversation-turn"],[data-ag-cf-turn="1"],[data-turn-index]'));
      if (explicit.length) return explicit;
      const vp = conv.querySelector?.('[data-testid="autoscroll-viewport"]') || conv;
      const direct = Array.from(vp.children || []).filter((c) => isEl(c) && (c.children?.length || 0) > 0);
      if (direct.length === 1 && (direct[0].children?.length || 0) > 1) return Array.from(direct[0].children).filter(isEl);
      return direct.length ? direct : [conv];
    }

    function syncNow() {
      if (dead || !doc) return;
      ensureStyle();
      sa(doc.documentElement, ATTR_FLOW_ON, 'on');
      const turns = findTurnElements(), liveAnchors = new Set();
      const globalCancel = Boolean(doc.querySelector?.('[data-testid="input-cancel-button"]'));
      for (let i = 0; i < turns.length; i++) {
        const turnEl = turns[i];
        const running = isTurnRunning(turnEl) || (i === turns.length - 1 && globalCancel && !isProseNode(turnEl));
        for (const a of aggregateContainer(turnEl, running)) liveAnchors.add(a);
        if (isFn(turnEl.querySelectorAll)) {
          const nested = turnEl.querySelectorAll('[data-testid="tool-steps-container"],[data-ag-cf-steps="1"]');
          for (let j = 0; j < nested.length; j++) for (const a of aggregateContainer(nested[j], running)) liveAnchors.add(a);
        }
      }
      for (const anchor of [...managedBars.keys()]) {
        if (!liveAnchors.has(anchor) || anchor.isConnected === false) detachBar(anchor);
      }
      if (gallery) gallery.syncTurns(turns);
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
      }, 80);
    }

    function startObserver() {
      const MO = win?.MutationObserver || (typeof MutationObserver === 'function' ? MutationObserver : null);
      if (!MO || !doc?.body || observer) return;
      observer = new MO((records) => {
        if (dead) return;
        for (let i = 0; i < records.length; i++) {
          const t = records[i]?.target;
          if (t && (t.getAttribute?.('data-ag-owned') === '1' || t.closest?.('[data-ag-owned="1"]'))) continue;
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
      for (const anchor of [...managedBars.keys()]) detachBar(anchor);
      managedBars.clear();
      if (gallery) gallery.destroy();
      if (anti) anti.destroy();
      if (custNav) custNav.destroy();
      try { doc?.querySelectorAll?.('[' + ATTR_HIDDEN + ']')?.forEach?.((n) => ra(n, ATTR_HIDDEN)); } catch {}
      try { doc?.querySelectorAll?.('.ag-cf-group-bar')?.forEach?.((n) => n.remove()); } catch {}
      try { ra(doc?.documentElement, ATTR_FLOW_ON); } catch {}
      try { (isFn(doc?.getElementById) ? doc.getElementById(stylesMod?.STYLE_ID || 'ag-prism-codex-flow-css') : styleEl)?.remove?.(); } catch {}
      styleEl = null;
      if (win && win.__agPrismCodexFlow === api) try { delete win.__agPrismCodexFlow; } catch {}
      if (G && G.__agPrismCodexFlow === api) try { delete G.__agPrismCodexFlow; } catch {}
    }

    const api = {
      sync(nextCfg) { if (dead) return; if (isObj(nextCfg)) cfg = { ...cfg, ...nextCfg }; syncNow(); },
      destroy,
      getDebugState: () => ({ destroyed: dead, groups: managedBars.size, styleMounted: Boolean(doc?.getElementById?.(stylesMod?.STYLE_ID || 'ag-prism-codex-flow-css')), gallery: gallery?.getStats?.() || null, antiFrustration: anti?.getDebugState?.() || null, custNav: custNav?.getDebugState?.() || null }),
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
    module.exports = { ATTR_FLOW_ON, ATTR_HIDDEN, isProtectedStep, isToolStepNode, classifyToolStep, buildSummaryLabel, createCodexFlowClient };
  }
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
