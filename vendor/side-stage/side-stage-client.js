// Obsidian Prism -- Ch28 Side Stage Fullscreen Equal-Tab & Mini Chat Pod Controller (vendor/side-stage/side-stage-client.js)
// Activates ONLY when side panel is maximized; Browser Hole uses 72px/28px flex sibling slot (zero overlay lock).
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const PORTAL_ID = 'ag-prism-overlay-portal';
  const NO_TR = [
    ['translate', 'no'], ['data-no-translate', 'true'], ['data-ag-localization-skip', 'true'],
    ['data-agy-no-translate', 'true'], ['data-antigravity-zh-skip', '1'],
    ['data-ag-no-i18n', '1'], ['data-agi18n-ignore', 'true'], ['data-ag-owned', '1'],
  ];

  const isFn = (v) => typeof v === 'function';
  const isObj = (v) => Boolean(v && typeof v === 'object');
  const stopEv = (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); };
  const markOwned = (el) => { if (isFn(el?.setAttribute)) for (let i = 0; i < NO_TR.length; i++) el.setAttribute(NO_TR[i][0], NO_TR[i][1]); return el; };

  function formatElapsed(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function createSideStageController(opts = {}) {
    const win = opts.win || opts.window || (typeof window !== 'undefined' ? window : G);
    const doc = opts.doc || opts.document || win?.document || (typeof document !== 'undefined' ? document : null);
    const getMod = (k, ek) => opts[ek] || win?.[k] || G[k] || null;

    let enabled = opts.enabled !== false && opts.sideStage !== 'off';
    let miniPodDefaultOn = opts.sideStageMiniPod === 'on' || opts.sideStageMiniPod === true;
    let miniPodOpen = miniPodDefaultOn;
    let slotCollapsed = false;
    let dead = false;
    let cfg = { language: opts.language || 'auto' };
    let styleEl = null;
    let mainTabEl = null;
    let actionsEl = null;
    let podEl = null;
    let holeSlotEl = null;
    let captureCtl = null;
    let basketAcquired = false;
    let observer = null;
    let syncTimer = 0;
    let syncRaf = 0;
    let runTimer = 0;
    let runStartedAt = 0;
    let lastModeKey = '';

    const getLang = () => {
      const m = getMod('__agPrismSideStageI18n', 'i18n');
      return m?.resolveLang ? m.resolveLang(doc, win, cfg) : 'en';
    };
    const tr = (k, v) => {
      const m = getMod('__agPrismSideStageI18n', 'i18n');
      return m?.t ? m.t(getLang(), k, v) : k;
    };
    const mk = (tag, cls, txt) => {
      const el = doc.createElement(tag);
      if (cls) el.className = cls;
      if (txt != null) el.textContent = String(txt);
      return el;
    };
    const mkSvg = (name, sz = 13) => {
      if (!isFn(doc?.createElementNS)) return mk('span');
      const icons = getMod('__agPrismSideStageIcons', 'icons') || {};
      const svg = doc.createElementNS(SVG_NS, 'svg');
      for (const [k, v] of [['width', sz], ['height', sz], ['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '1.7'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']]) {
        svg.setAttribute(k, String(v));
      }
      for (const d of icons[name] || ['M12 5v14', 'M5 12h14']) {
        const p = doc.createElementNS(SVG_NS, 'path');
        p.setAttribute('d', d);
        svg.appendChild(p);
      }
      return svg;
    };

    function ensureStyle() {
      if (dead || !doc?.createElement) return null;
      const css = opts.css || win?.__agPrismSideStageCss || G.__agPrismSideStageCss || '';
      const sid = opts.styleId || win?.__agPrismSideStageStyleId || G.__agPrismSideStageStyleId || 'ag-prism-side-stage-css';
      if (!css) return null;
      let st = isFn(doc.getElementById) ? doc.getElementById(sid) : null;
      if (!st) {
        st = markOwned(doc.createElement('style'));
        st.id = sid;
        st.textContent = css;
        (doc.head || doc.documentElement || doc.body)?.appendChild?.(st);
      } else if (st.textContent !== css) {
        st.textContent = css;
      }
      return (styleEl = st);
    }

    function ensurePortal() {
      if (!doc?.body || !isFn(doc.createElement)) return null;
      let p = (isFn(doc.getElementById) ? doc.getElementById(PORTAL_ID) : null) || doc.body.querySelector?.('#' + PORTAL_ID);
      if (!p) {
        p = markOwned(doc.createElement('div'));
        p.id = PORTAL_ID;
        p.setAttribute('id', PORTAL_ID);
        if (p.style) p.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9990;contain:layout style';
        doc.body.appendChild(p);
      }
      return p;
    }

    function unmountStyle() {
      const sid = opts.styleId || win?.__agPrismSideStageStyleId || G.__agPrismSideStageStyleId || 'ag-prism-side-stage-css';
      try { (isFn(doc?.getElementById) ? doc.getElementById(sid) : styleEl)?.remove?.(); } catch {}
      styleEl = null;
    }

    function releaseBasket() {
      if (!basketAcquired) return;
      basketAcquired = false;
      try { (opts.basket || win?.__agPrismAnnotationBasket || G.__agPrismAnnotationBasket)?.release?.('side-stage'); } catch {}
    }

    function getBasket() {
      const b = opts.basket || win?.__agPrismAnnotationBasket || G.__agPrismAnnotationBasket || null;
      if (b && !basketAcquired && isFn(b.acquire)) {
        try { b.acquire('side-stage'); basketAcquired = true; } catch {}
      }
      return b;
    }

    function isMaximized() {
      if (!doc?.querySelector) return false;
      const maxEl = doc.querySelector('.agy-sheet[data-side-panel-maximized], [data-side-panel-maximized]');
      if (!maxEl) return false;
      const v = maxEl.getAttribute?.('data-side-panel-maximized');
      return v !== 'false' && v !== '0';
    }

    function hasBrowserHole() {
      if (!doc?.body) return false;
      if (doc.body.getAttribute?.('data-has-browser-hole') === 'true') return true;
      if (doc.body.getAttribute?.('data-has-drawer-browser-hole') === 'true') return true;
      return Boolean(doc.querySelector?.('[data-has-browser-hole="true"], [data-has-drawer-browser-hole="true"]'));
    }

    function isAgentRunning() {
      if (doc?.documentElement?.hasAttribute?.('data-ag-cs-stream-active')) return true;
      const stopBtn = doc?.querySelector?.('[data-testid="stop-button"], [data-testid="cancel-button"]');
      return Boolean(stopBtn && !stopBtn.disabled && stopBtn.getAttribute?.('aria-disabled') !== 'true');
    }

    function readMainChatTitle() {
      const sel = doc?.querySelector?.('[data-testid="conversation-row-sidebar"][data-selected="true"]');
      const rawAttr = String(sel?.getAttribute?.('data-title') || '').trim();
      if (rawAttr) return rawAttr.slice(0, 48);
      if (sel) {
        const titleNode = sel.querySelector?.('[data-testid*="title"], .truncate, span:not(:empty)');
        const base = String(titleNode?.textContent || sel.textContent || '')
          .replace(/(?:\s*(?:Ctrl|Cmd|Alt|Shift|Meta|⌘|⌥)\s*\+\s*[\w]+)+\s*$/gi, '')
          .trim();
        if (base) return base.slice(0, 48);
      }
      const dt = String(doc?.title || '').split(' - ')[0].trim();
      return dt ? dt.slice(0, 48) : tr('mainChatFallback');
    }

    function exitFullscreen() {
      const btn = doc?.querySelector?.('[data-testid="toggle-maximize-pane"]');
      if (isFn(btn?.click)) { try { btn.click(); return true; } catch {} }
      return false;
    }

    function triggerStop() {
      const btn = doc?.querySelector?.('[data-testid="stop-button"], [data-testid="cancel-button"]');
      if (isFn(btn?.click)) { try { btn.click(); return true; } catch {} }
      return false;
    }

    async function sendFollowUp(text) {
      const clean = String(text || '').trim();
      if (!clean || !doc) return false;
      const dom = win?.__agPrismComposerDraftsDom || G.__agPrismComposerDraftsDom;
      const found = isFn(dom?.findComposer) ? dom.findComposer(doc) : null;
      const editor = found?.editor || doc.querySelector?.('[data-testid="agent-input-box"] [contenteditable="true"], [data-testid="agent-input-box"] textarea');
      if (!editor) return false;
      try { (win?.__agPrismStrictInputFocus || G.__agPrismStrictInputFocus)?.allowReturnFocus?.(doc, editor, 320); } catch {}
      if (isFn(dom?.writeEditorPlainText)) {
        dom.writeEditorPlainText(win, doc, editor, clean);
      } else if (editor.tagName === 'TEXTAREA' || editor.tagName === 'INPUT') {
        editor.value = clean;
      } else {
        editor.textContent = clean;
      }
      const sendSel = '[data-testid="input-send-button"], [data-testid="send-button"], [data-testid="agent-input-box"] button[type="submit"]';
      const sendBtn = found?.rootEl?.querySelector?.(sendSel) || doc.querySelector?.(sendSel);
      if (sendBtn && !sendBtn.disabled && isFn(sendBtn.click)) {
        await new Promise((r) => setTimeout(r, 16));
        try { sendBtn.click(); return true; } catch {}
      }
      return true;
    }

    function stopRunTimer() {
      if (runTimer) { clearInterval(runTimer); runTimer = 0; }
      runStartedAt = 0;
    }

    function unmountStripControls() {
      try { mainTabEl?.remove?.(); } catch {}
      try { actionsEl?.remove?.(); } catch {}
      mainTabEl = null;
      actionsEl = null;
    }

    function unmountPodAndSlot() {
      stopRunTimer();
      try { podEl?.remove?.(); } catch {}
      try { holeSlotEl?.remove?.(); } catch {}
      podEl = null;
      holeSlotEl = null;
      lastModeKey = '';
    }

    function syncStripControls() {
      const strip = doc?.querySelector?.('[data-side-panel-strip]');
      if (!strip) { unmountStripControls(); return; }

      if (!mainTabEl || mainTabEl.parentNode !== strip) {
        try { mainTabEl?.remove?.(); } catch {}
        mainTabEl = markOwned(mk('button', 'ag-ss-main-tab'));
        mainTabEl.type = 'button';
        mainTabEl.setAttribute('data-ag-ss-act', 'main-tab');
        mainTabEl.appendChild(mkSvg('chat', 13));
        mainTabEl.appendChild(mk('span', 'ag-ss-main-lbl', readMainChatTitle()));
        mainTabEl.addEventListener('click', (e) => { stopEv(e); exitFullscreen(); });
        if (strip.firstChild && isFn(strip.insertBefore)) strip.insertBefore(mainTabEl, strip.firstChild);
        else strip.appendChild(mainTabEl);
      } else {
        const lbl = mainTabEl.querySelector?.('.ag-ss-main-lbl');
        if (lbl) lbl.textContent = readMainChatTitle();
      }
      mainTabEl.setAttribute('title', tr('backToMain'));
      mainTabEl.setAttribute('aria-label', tr('backToMain'));

      if (!actionsEl || actionsEl.parentNode !== strip) {
        try { actionsEl?.remove?.(); } catch {}
        actionsEl = markOwned(mk('div', 'ag-ss-actions'));
        actionsEl.setAttribute('data-ag-ss-actions', '1');

        const btnCap = mk('button', 'ag-ss-btn');
        btnCap.type = 'button';
        btnCap.setAttribute('data-ag-ss-act', 'annotate');
        btnCap.appendChild(mkSvg('target', 13));
        btnCap.appendChild(mk('span', '', tr('annotateBtn')));
        btnCap.addEventListener('click', (e) => {
          stopEv(e);
          const capMod = getMod('__agPrismSideStageCapture', 'capture');
          if (!capMod?.createCaptureOverlay) return;
          if (!captureCtl) {
            captureCtl = capMod.createCaptureOverlay({
              win, doc, getLang, basket: getBasket(),
              getPreviewTitle: () => readMainChatTitle(),
            });
          }
          if (captureCtl.isOpen()) captureCtl.close();
          else captureCtl.open();
        });

        const btnPod = mk('button', 'ag-ss-btn');
        btnPod.type = 'button';
        btnPod.setAttribute('data-ag-ss-act', 'toggle-pod');
        btnPod.setAttribute('aria-pressed', miniPodOpen ? 'true' : 'false');
        btnPod.appendChild(mkSvg('pod', 13));
        btnPod.appendChild(mk('span', '', tr('miniPodToggle')));
        btnPod.addEventListener('click', (e) => {
          stopEv(e);
          miniPodOpen = !miniPodOpen;
          slotCollapsed = false;
          syncStageNow();
        });

        const btnExit = mk('button', 'ag-ss-btn is-exit');
        btnExit.type = 'button';
        btnExit.setAttribute('data-ag-ss-act', 'exit-fullscreen');
        btnExit.appendChild(mkSvg('exit', 13));
        btnExit.appendChild(mk('span', '', tr('exitFullscreen')));
        btnExit.addEventListener('click', (e) => { stopEv(e); exitFullscreen(); });

        actionsEl.appendChild(btnCap);
        actionsEl.appendChild(btnPod);
        actionsEl.appendChild(btnExit);
        strip.appendChild(actionsEl);
      } else {
        const up = (act, key, pressed) => {
          const b = actionsEl.querySelector?.(`[data-ag-ss-act="${act}"]`);
          if (!b) return;
          const sp = b.querySelector?.('span');
          if (sp) sp.textContent = tr(key);
          if (pressed !== undefined) b.setAttribute('aria-pressed', pressed ? 'true' : 'false');
        };
        up('annotate', 'annotateBtn');
        up('toggle-pod', 'miniPodToggle', miniPodOpen);
        up('exit-fullscreen', 'exitFullscreen');
      }
    }

    function buildPodInner(pod, running, inHoleSlot) {
      while (pod.firstChild) pod.removeChild(pod.firstChild);

      const head = mk('div', 'ag-ss-pod-head');
      const dot = mk('span', running ? 'ag-ss-pod-dot is-run' : 'ag-ss-pod-dot');
      const title = mk('span', 'ag-ss-pod-title', running ? tr('podRunning') : readMainChatTitle());
      head.appendChild(dot);
      head.appendChild(title);

      if (running) {
        if (!runStartedAt) runStartedAt = Date.now();
        const timerEl = mk('span', 'ag-ss-pod-timer', formatElapsed((Date.now() - runStartedAt) / 1000));
        timerEl.setAttribute('data-ag-ss-timer', '1');
        head.appendChild(timerEl);
        if (!runTimer) {
          runTimer = setInterval(() => {
            if (dead || !podEl) { stopRunTimer(); return; }
            const tEl = podEl.querySelector?.('[data-ag-ss-timer="1"]');
            if (tEl) tEl.textContent = formatElapsed((Date.now() - runStartedAt) / 1000);
          }, 1000);
        }
      } else {
        stopRunTimer();
      }

      if (inHoleSlot) {
        const colBtn = mk('button', 'ag-ss-pod-x', '▾');
        colBtn.type = 'button';
        colBtn.setAttribute('data-ag-ss-act', 'collapse-slot');
        colBtn.setAttribute('title', tr('podCollapse'));
        colBtn.setAttribute('aria-label', tr('podCollapse'));
        colBtn.addEventListener('click', (e) => { stopEv(e); slotCollapsed = true; syncStageNow(); });
        head.appendChild(colBtn);
      } else {
        const xBtn = mk('button', 'ag-ss-pod-x', '×');
        xBtn.type = 'button';
        xBtn.setAttribute('title', tr('podCollapse'));
        xBtn.addEventListener('click', (e) => { stopEv(e); miniPodOpen = false; syncStageNow(); });
        head.appendChild(xBtn);
      }
      pod.appendChild(head);

      const row = mk('div', 'ag-ss-pod-row');
      if (running) {
        const stopBtn = mk('button', 'ag-ss-pod-act is-stop');
        stopBtn.type = 'button';
        stopBtn.setAttribute('data-ag-ss-act', 'stop-agent');
        stopBtn.appendChild(mkSvg('stop', 12));
        stopBtn.appendChild(mk('span', '', tr('podStop')));
        stopBtn.addEventListener('click', (e) => { stopEv(e); triggerStop(); });
        row.appendChild(stopBtn);
      } else {
        const inp = mk('input', 'ag-ss-pod-input');
        inp.type = 'text';
        inp.setAttribute('data-ag-ss-input', '1');
        inp.setAttribute('placeholder', tr('podPlaceholder'));
        inp.setAttribute('aria-label', tr('podPlaceholder'));
        const submit = async () => {
          const val = String(inp.value || '').trim();
          if (!val) return;
          inp.value = '';
          await sendFollowUp(val);
        };
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.shiftKey) { stopEv(e); void submit(); }
        });
        const sendBtn = mk('button', 'ag-ss-pod-act');
        sendBtn.type = 'button';
        sendBtn.setAttribute('data-ag-ss-act', 'send-followup');
        sendBtn.setAttribute('title', tr('podSend'));
        sendBtn.setAttribute('aria-label', tr('podSend'));
        sendBtn.appendChild(mkSvg('send', 13));
        sendBtn.addEventListener('click', (e) => { stopEv(e); void submit(); });
        row.appendChild(inp);
        row.appendChild(sendBtn);
      }
      pod.appendChild(row);
    }

    function syncPodAndSlot() {
      if (!miniPodOpen) { unmountPodAndSlot(); return; }
      const hole = hasBrowserHole();
      const running = isAgentRunning();
      const modeKey = `${hole ? 'hole' : 'float'}:${running ? 'run' : 'idle'}:${slotCollapsed ? 'col' : 'exp'}:${getLang()}`;

      if (hole) {
        const scope = doc?.querySelector?.('[data-side-panel-focus-scope="true"]');
        if (!scope) { unmountPodAndSlot(); return; }
        // Browser Hole hard invariant: mount flex-sibling slot at end of focus-scope so host ResizeObserver shrinks setBounds cleanly.
        if (podEl && podEl.parentNode !== holeSlotEl) { try { podEl.remove(); } catch {} podEl = null; }
        if (!holeSlotEl || holeSlotEl.parentNode !== scope) {
          try { holeSlotEl?.remove?.(); } catch {}
          holeSlotEl = markOwned(mk('div', 'ag-ss-hole-slot'));
          holeSlotEl.setAttribute('data-ag-ss-hole-slot', '1');
          scope.appendChild(holeSlotEl);
        }
        if (lastModeKey === modeKey && holeSlotEl.isConnected !== false) return;
        lastModeKey = modeKey;
        while (holeSlotEl.firstChild) holeSlotEl.removeChild(holeSlotEl.firstChild);
        if (slotCollapsed) {
          holeSlotEl.className = 'ag-ss-hole-slot is-collapsed';
          const bar = mk('div', 'ag-ss-slot-bar');
          const expBtn = mk('button', 'ag-ss-slot-toggle', `▴ ${tr('podExpand')}`);
          expBtn.type = 'button';
          expBtn.setAttribute('data-ag-ss-act', 'expand-slot');
          expBtn.addEventListener('click', (e) => { stopEv(e); slotCollapsed = false; syncStageNow(); });
          bar.appendChild(expBtn);
          holeSlotEl.appendChild(bar);
          podEl = null;
        } else {
          holeSlotEl.className = 'ag-ss-hole-slot';
          podEl = markOwned(mk('div', 'ag-ss-pod is-docked'));
          podEl.setAttribute('data-ag-ss-pod', '1');
          podEl.setAttribute('data-ag-cs-prism-box', '1');
          podEl.setAttribute('data-ag-cs-prism-reflect', 'bottom');
          buildPodInner(podEl, running, true);
          holeSlotEl.appendChild(podEl);
          try { win?.__agPrismRim?.mountNewBoxes?.(); } catch {}
        }
        return;
      }

      // Pure DOM Fullscreen: floating capsule in overlay portal
      if (holeSlotEl) { try { holeSlotEl.remove(); } catch {} holeSlotEl = null; }
      const portal = ensurePortal();
      if (!portal) return;
      if (lastModeKey === modeKey && podEl && podEl.parentNode === portal) return;
      lastModeKey = modeKey;
      if (!podEl || podEl.parentNode !== portal) {
        try { podEl?.remove?.(); } catch {}
        podEl = markOwned(mk('div', 'ag-ss-pod is-float'));
        podEl.setAttribute('data-ag-ss-pod', '1');
        podEl.setAttribute('data-ag-cs-prism-box', '1');
        podEl.setAttribute('data-ag-cs-prism-reflect', 'bottom');
        portal.appendChild(podEl);
      }
      buildPodInner(podEl, running, false);
      try { win?.__agPrismRim?.mountNewBoxes?.(); } catch {}
    }

    function syncStageNow() {
      if (dead || !doc) return;
      if (!enabled || !isMaximized()) {
        captureCtl?.close?.();
        unmountStripControls();
        unmountPodAndSlot();
        return;
      }
      ensureStyle();
      getBasket();
      syncStripControls();
      syncPodAndSlot();
    }

    function scheduleSync() {
      if (dead || syncTimer) return;
      syncTimer = setTimeout(() => {
        syncTimer = 0;
        if (dead) return;
        if (isFn(win?.requestAnimationFrame)) syncRaf = win.requestAnimationFrame(() => { syncRaf = 0; syncStageNow(); });
        else syncStageNow();
      }, 48);
    }

    function startObserver() {
      const MO = win?.MutationObserver || (typeof MutationObserver === 'function' ? MutationObserver : null);
      if (!MO || !doc?.documentElement || observer) return;
      observer = new MO((records) => {
        if (dead) return;
        for (let i = 0; i < records.length; i++) {
          const t = records[i]?.target;
          if (t && (t.getAttribute?.('data-ag-owned') === '1' || t.closest?.('[data-ag-owned="1"]'))) continue;
          scheduleSync(); return;
        }
      });
      try {
        observer.observe(doc.documentElement, {
          childList: true, subtree: true, attributes: true,
          attributeFilter: ['data-side-panel-maximized', 'data-has-browser-hole', 'data-has-drawer-browser-hole', 'data-ag-cs-lang', 'data-ag-cs-stream-active'],
        });
      } catch {}
    }

    function sync(nextCfg) {
      if (dead) return;
      if (isObj(nextCfg)) {
        cfg = { ...cfg, ...nextCfg };
        if ('sideStage' in nextCfg) enabled = nextCfg.sideStage !== 'off' && nextCfg.sideStage !== false;
        if ('enabled' in nextCfg) enabled = nextCfg.enabled !== false && nextCfg.enabled !== 'off';
        if ('sideStageMiniPod' in nextCfg) {
          const wantOn = nextCfg.sideStageMiniPod === 'on' || nextCfg.sideStageMiniPod === true;
          if (wantOn !== miniPodDefaultOn) {
            miniPodDefaultOn = wantOn;
            miniPodOpen = wantOn;
          }
        }
      }
      if (enabled) { ensureStyle(); startObserver(); syncStageNow(); getBasket()?.refreshUI?.({ lang: getLang() }); }
      else { captureCtl?.close?.(); unmountStripControls(); unmountPodAndSlot(); releaseBasket(); unmountStyle(); }
    }

    function destroy() {
      if (dead) return;
      dead = true; enabled = false;
      if (syncTimer) { clearTimeout(syncTimer); syncTimer = 0; }
      if (syncRaf) { try { win?.cancelAnimationFrame?.(syncRaf); } catch {} syncRaf = 0; }
      if (observer) { try { observer.disconnect(); } catch {} observer = null; }
      captureCtl?.destroy?.(); captureCtl = null;
      unmountStripControls();
      unmountPodAndSlot();
      releaseBasket();
      unmountStyle();
      const pr = isFn(doc?.getElementById) ? doc.getElementById(PORTAL_ID) : null;
      if (pr && !(pr.children && pr.children.length)) try { pr.remove(); } catch {}
    }

    if (doc && enabled) { ensureStyle(); startObserver(); syncStageNow(); }
    return {
      sync, destroy, syncStageNow, isMaximized, hasBrowserHole,
      setMiniPodOpen: (v) => { miniPodOpen = Boolean(v); slotCollapsed = false; syncStageNow(); },
      setSlotCollapsed: (v) => { slotCollapsed = Boolean(v); syncStageNow(); },
      openCapture: () => {
        const capMod = getMod('__agPrismSideStageCapture', 'capture');
        if (!capMod?.createCaptureOverlay) return false;
        if (!captureCtl) captureCtl = capMod.createCaptureOverlay({ win, doc, getLang, basket: getBasket(), getPreviewTitle: () => readMainChatTitle() });
        return captureCtl.open();
      },
      getDebugState: () => ({ enabled, dead, maximized: isMaximized(), browserHole: hasBrowserHole(), miniPodOpen, slotCollapsed, hasSlot: Boolean(holeSlotEl?.isConnected), hasPod: Boolean(podEl?.isConnected) }),
    };
  }

  try { G.__agPrismSideStage?.destroy?.(); } catch {}
  const inst = typeof document !== 'undefined' ? createSideStageController() : null;
  const api = inst ? Object.assign(inst, { createSideStageController }) : { createSideStageController };
  G.__agPrismSideStage = api;
  if (typeof window !== 'undefined' && window && window !== G) window.__agPrismSideStage = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
