// Obsidian Prism -- Ch28 Visual Box Annotation Capture Overlay (vendor/side-stage/side-stage-capture.js)
// CleanShot X cutout spotlight (0 role="dialog" so 2.39.0 Browser Hole never blacks out), multi-box numbered annotations -> shared basket.
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const PORTAL_ID = 'ag-prism-overlay-portal';
  const NO_TR = [
    ['translate', 'no'], ['data-no-translate', 'true'], ['data-ag-localization-skip', 'true'],
    ['data-agy-no-translate', 'true'], ['data-antigravity-zh-skip', '1'],
    ['data-ag-no-i18n', '1'], ['data-agi18n-ignore', 'true'], ['data-ag-owned', '1'],
  ];
  const CIRCLES = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩', '⑪', '⑫', '⑬', '⑭', '⑮', '⑯', '⑰', '⑱', '⑲', '⑳'];

  const isFn = (v) => typeof v === 'function';
  const stopEv = (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); };
  const markOwned = (el) => { if (isFn(el?.setAttribute)) for (let i = 0; i < NO_TR.length; i++) el.setAttribute(NO_TR[i][0], NO_TR[i][1]); return el; };
  const circle = (n) => (n >= 1 && n <= CIRCLES.length ? CIRCLES[n - 1] : `(${n})`);

  function createCaptureOverlay(opts = {}) {
    const win = opts.win || opts.window || (typeof window !== 'undefined' ? window : G);
    const doc = opts.doc || opts.document || win?.document || (typeof document !== 'undefined' ? document : null);
    const getLang = isFn(opts.getLang) ? opts.getLang : () => 'en';
    const tr = (k, v) => {
      const m = opts.i18n || win?.__agPrismSideStageI18n || G.__agPrismSideStageI18n;
      return m?.t ? m.t(getLang(), k, v) : k;
    };
    const getBasket = () => opts.basket || win?.__agPrismAnnotationBasket || G.__agPrismAnnotationBasket || null;
    const getPreviewTitle = isFn(opts.getPreviewTitle) ? opts.getPreviewTitle : () => String(doc?.title || 'Preview');

    let active = false;
    let layerEl = null;
    let hudEl = null;
    let countEl = null;
    let draftBoxEl = null;
    let spotlightBoxEl = null;
    let editorEl = null;
    let dragStart = null;
    let unsubs = [];
    let shotSeq = 1;
    let baseShot = null;
    const boxes = [];

    function requestVisualCapture(clip) {
      const rpc = win?.__agPrismVisualCaptureRpc || G.__agPrismVisualCaptureRpc;
      if (!isFn(rpc)) return Promise.resolve(null);
      const id = shotSeq++;
      const map = win.__agPrismVisualCapturePending || (win.__agPrismVisualCapturePending = new Map());
      if (!isFn(win.__agPrismVisualCaptureResolve)) {
        win.__agPrismVisualCaptureResolve = (rid, res) => {
          const fn = map.get(rid);
          if (fn) { map.delete(rid); fn(res || null); }
        };
      }
      return new Promise((resolve) => {
        const setT = win?.setTimeout || setTimeout;
        const tid = setT(() => { if (map.has(id)) { map.delete(id); resolve(null); } }, 4500);
        map.set(id, (res) => { try { (win?.clearTimeout || clearTimeout)(tid); } catch {} resolve(res); });
        try { rpc(JSON.stringify({ reqId: id, action: 'capture', clip: clip || null })); } catch { map.delete(id); resolve(null); }
      });
    }

    async function captureCleanViewport() {
      const prevVis = layerEl?.style ? layerEl.style.visibility : '';
      const dock = doc?.querySelector?.('.ag-ab-dock');
      const prevDockVis = dock?.style ? dock.style.visibility : '';
      if (layerEl?.style) layerEl.style.visibility = 'hidden';
      if (dock?.style) dock.style.visibility = 'hidden';
      try {
        await new Promise((r) => (isFn(win?.requestAnimationFrame) ? win.requestAnimationFrame(() => win.requestAnimationFrame(r)) : setTimeout(r, 32)));
        const res = await requestVisualCapture(null);
        if (res?.ok && res.base64) {
          baseShot = { base64: res.base64, viewport: { w: Number(win?.innerWidth) || 1280, h: Number(win?.innerHeight) || 800 } };
          if (win) win.__agPrismLastVisualShot = baseShot;
          return baseShot;
        }
      } finally {
        if (layerEl?.style) layerEl.style.visibility = prevVis;
        if (dock?.style) dock.style.visibility = prevDockVis;
      }
      return null;
    }

    const mk = (tag, cls, txt) => {
      const el = doc.createElement(tag);
      if (cls) el.className = cls;
      if (txt != null) el.textContent = String(txt);
      return el;
    };

    function setSpotlight(boxNode) {
      if (spotlightBoxEl && spotlightBoxEl !== boxNode) spotlightBoxEl.classList?.remove?.('is-spotlight');
      spotlightBoxEl = boxNode || null;
      if (spotlightBoxEl) {
        spotlightBoxEl.classList?.add?.('is-spotlight');
        layerEl?.classList?.add?.('has-spotlight');
      } else {
        layerEl?.classList?.remove?.('has-spotlight');
      }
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

    function captureFreezeHint() {
      const body = doc?.querySelector?.('[data-side-panel-body]');
      const br = body?.getBoundingClientRect?.();
      const hasHole = doc?.body?.getAttribute?.('data-has-browser-hole') === 'true';
      const title = String(getPreviewTitle() || '').trim().slice(0, 80);
      return {
        previewTitle: title || 'Preview',
        hasBrowserHole: hasHole,
        panelRect: br ? { x: Math.round(br.left), y: Math.round(br.top), w: Math.round(br.width), h: Math.round(br.height) } : null,
        viewport: { w: Number(win?.innerWidth) || 1280, h: Number(win?.innerHeight) || 800 },
      };
    }

    function updateCountBadge() {
      if (countEl) countEl.textContent = tr('capCount', { n: boxes.length });
    }

    function closeEditor() {
      try { editorEl?.remove?.(); } catch {}
      editorEl = null;
    }

    function commitBox(rect, noteText, boxNode, badgeNode) {
      setSpotlight(null);
      const note = String(noteText || '').trim();
      if (!note) {
        try { boxNode?.remove?.(); } catch {}
        return null;
      }
      const idx = boxes.length + 1;
      const snap = captureFreezeHint();
      const sourceLabel = `${snap.previewTitle} (${tr('capRegionLabel', { n: idx })} @ ${rect.x},${rect.y} ${rect.w}x${rect.h})`;
      const basket = getBasket();
      let added = null;
      if (basket?.add) {
        added = basket.add({
          kind: 'visual-box',
          sourceLabel,
          note,
          meta: { rect, viewport: snap.viewport, previewTitle: snap.previewTitle, hasBrowserHole: snap.hasBrowserHole, shotBase64: baseShot?.base64 || win?.__agPrismLastVisualShot?.base64 || '' },
        });
      }
      const finalIdx = added?.index || idx;
      if (badgeNode) badgeNode.textContent = circle(finalIdx);
      boxes.push({ id: added?.id || `local-${idx}`, rect, note, el: boxNode });
      updateCountBadge();
      return added;
    }

    function openNoteEditor(rect, boxNode, badgeNode) {
      closeEditor();
      if (!layerEl) return;
      setSpotlight(boxNode);
      const ed = markOwned(mk('div', 'ag-ss-cap-editor'));
      ed.setAttribute('data-ag-cs-prism-box', '1');
      ed.setAttribute('data-ag-cs-prism-reflect', 'bottom');
      ed.addEventListener('pointerdown', (e) => e.stopPropagation?.());

      const ta = mk('textarea', 'ag-ss-cap-ta');
      ta.setAttribute('placeholder', tr('capNotePlaceholder'));
      ta.setAttribute('aria-label', tr('capNotePlaceholder'));
      const row = mk('div', 'ag-ss-cap-row');
      const btnCancel = mk('button', 'ag-ss-cap-btn', tr('capCancel'));
      btnCancel.type = 'button';
      const btnSave = mk('button', 'ag-ss-cap-btn is-primary', tr('capSave'));
      btnSave.type = 'button';
      btnSave.setAttribute('data-ag-ss-cap-save', '1');

      const cancel = () => { closeEditor(); setSpotlight(null); try { boxNode?.remove?.(); } catch {} };
      const save = () => {
        const val = String(ta.value || '').trim();
        closeEditor();
        if (!val) { setSpotlight(null); try { boxNode?.remove?.(); } catch {} return; }
        commitBox(rect, val, boxNode, badgeNode);
      };

      btnCancel.addEventListener('click', (e) => { stopEv(e); cancel(); });
      btnSave.addEventListener('click', (e) => { stopEv(e); save(); });
      ta.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { stopEv(e); cancel(); }
        else if (e.key === 'Enter' && !e.shiftKey) { stopEv(e); save(); }
      });

      row.appendChild(btnCancel);
      row.appendChild(btnSave);
      ed.appendChild(ta);
      ed.appendChild(row);
      layerEl.appendChild(ed);

      const vw = Number(win?.innerWidth) || 1280;
      const vh = Number(win?.innerHeight) || 800;
      const ew = 276, eh = 122;
      const left = Math.max(10, Math.min(rect.x + rect.w + 8 <= vw - ew - 10 ? rect.x + rect.w + 8 : rect.x, vw - ew - 10));
      const top = Math.max(58, Math.min(rect.y + rect.h + 8 <= vh - eh - 10 ? rect.y + rect.h + 8 : rect.y - eh - 8, vh - eh - 10));
      if (ed.style) { ed.style.left = Math.round(left) + 'px'; ed.style.top = Math.round(top) + 'px'; }
      editorEl = ed;
      try { win?.__agPrismStrictInputFocus?.allowReturnFocus?.(doc, ta, 320); } catch {}
      try { ta.focus?.(); } catch {}
      try { win?.__agPrismRim?.mountNewBoxes?.(); } catch {}
    }

    function open() {
      if (active || !doc?.body) return false;
      const portal = ensurePortal();
      if (!portal) return false;
      active = true;
      boxes.length = 0;
      baseShot = null;

      // Hard invariant: NEVER set role="dialog" here; 2.39.0 Browser Hole occluder blacks out the screen on [role="dialog"].
      const layer = markOwned(mk('div', 'ag-ss-cap-layer'));
      layer.setAttribute('data-ag-ss-capture', '1');
      layer.setAttribute('aria-label', tr('annotateBtn'));

      const hud = markOwned(mk('div', 'ag-ss-cap-hud'));
      hud.setAttribute('data-ag-cs-prism-box', '1');
      hud.setAttribute('data-ag-cs-prism-reflect', 'bottom');
      hud.addEventListener('pointerdown', (e) => e.stopPropagation?.());

      const hint = mk('span', '', tr('capHint'));
      const cnt = mk('span', 'ag-ss-cap-count', tr('capCount', { n: 0 }));
      const doneBtn = mk('button', 'ag-ss-cap-btn is-primary', tr('capDone'));
      doneBtn.type = 'button';
      doneBtn.setAttribute('data-ag-ss-cap-done', '1');
      doneBtn.addEventListener('click', (e) => { stopEv(e); close(); });

      hud.appendChild(hint);
      hud.appendChild(cnt);
      hud.appendChild(doneBtn);
      layer.appendChild(hud);
      portal.appendChild(layer);

      layerEl = layer;
      hudEl = hud;
      countEl = cnt;
      void captureCleanViewport();

      const onDown = (ev) => {
        if (!active || ev.button === 2) return;
        if (editorEl && editorEl.contains?.(ev.target)) return;
        if (hudEl && hudEl.contains?.(ev.target)) return;
        stopEv(ev);
        if (spotlightBoxEl && !boxes.some((b) => b.el === spotlightBoxEl)) {
          try { spotlightBoxEl.remove(); } catch {}
        }
        closeEditor();
        setSpotlight(null);
        dragStart = { x: Number(ev.clientX) || 0, y: Number(ev.clientY) || 0 };
        const box = markOwned(mk('div', 'ag-ss-cap-box'));
        if (box.style) {
          box.style.left = dragStart.x + 'px';
          box.style.top = dragStart.y + 'px';
          box.style.width = '2px';
          box.style.height = '2px';
        }
        layer.appendChild(box);
        draftBoxEl = box;
        setSpotlight(box);
      };

      const onMove = (ev) => {
        if (!dragStart || !draftBoxEl) return;
        const cx = Number(ev.clientX) || 0;
        const cy = Number(ev.clientY) || 0;
        const x = Math.min(dragStart.x, cx);
        const y = Math.min(dragStart.y, cy);
        const w = Math.abs(cx - dragStart.x);
        const h = Math.abs(cy - dragStart.y);
        if (draftBoxEl.style) {
          draftBoxEl.style.left = Math.round(x) + 'px';
          draftBoxEl.style.top = Math.round(y) + 'px';
          draftBoxEl.style.width = Math.max(4, Math.round(w)) + 'px';
          draftBoxEl.style.height = Math.max(4, Math.round(h)) + 'px';
        }
      };

      const onUp = (ev) => {
        if (!dragStart || !draftBoxEl) return;
        const cx = Number(ev.clientX) || 0;
        const cy = Number(ev.clientY) || 0;
        const x = Math.round(Math.min(dragStart.x, cx));
        const y = Math.round(Math.min(dragStart.y, cy));
        const w = Math.round(Math.abs(cx - dragStart.x));
        const h = Math.round(Math.abs(cy - dragStart.y));
        const box = draftBoxEl;
        dragStart = null;
        draftBoxEl = null;
        if (w < 10 || h < 10) {
          setSpotlight(null);
          try { box.remove(); } catch {}
          return;
        }
        const badge = mk('span', 'ag-ss-cap-badge', circle(boxes.length + 1));
        box.appendChild(badge);
        openNoteEditor({ x, y, w, h }, box, badge);
      };

      const onKey = (ev) => {
        if (ev?.key === 'Escape' && !editorEl) {
          stopEv(ev);
          close();
        }
      };

      const bind = (t, n, f, o) => {
        if (!isFn(t?.addEventListener)) return;
        t.addEventListener(n, f, o);
        unsubs.push(() => { try { t.removeEventListener?.(n, f, o); } catch {} });
      };
      bind(layer, 'pointerdown', onDown, false);
      bind(win, 'pointermove', onMove, false);
      bind(win, 'pointerup', onUp, false);
      bind(doc, 'keydown', onKey, true);
      try { win?.__agPrismRim?.mountNewBoxes?.(); } catch {}
      return true;
    }

    function close() {
      if (!active && !layerEl) return;
      active = false;
      dragStart = null;
      draftBoxEl = null;
      setSpotlight(null);
      closeEditor();
      while (unsubs.length) try { unsubs.pop()(); } catch {}
      try { layerEl?.remove?.(); } catch {}
      layerEl = null;
      hudEl = null;
      countEl = null;
      baseShot = null;
      boxes.length = 0;
      if (isFn(opts.onClose)) try { opts.onClose(); } catch {}
    }

    return { open, close, isOpen: () => active, destroy: close, captureCleanViewport };
  }

  const api = { createCaptureOverlay };
  G.__agPrismSideStageCapture = api;
  if (typeof window !== 'undefined' && window && window !== G) window.__agPrismSideStageCapture = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
