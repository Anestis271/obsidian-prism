// Obsidian Prism — M5 Node-Side High-Aesthetic SVG Vector Artboard & Floating HUD Stage (<= 550 lines)
export function createWorkbenchSvgStage({
  el,
  tr,
  copyPlainText,
  showToast,
  formatBytes,
  triggerBlobDownload,
  mountSafeSvgDom,
  readSvgDimensionsFromElement,
  serializeSafeSvgNode,
}) {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const BG_BACKDROP_MAP = {
    light: '#F8FAFC',
    'checker-light': '#F8FAFC',
    checker: '#F8FAFC',
    'checker-dark': '#14161E',
    dark: '#0B0D12',
  };

  function createShieldIcon() {
    const ico = document.createElementNS(SVG_NS, 'svg');
    ico.setAttribute('class', 'wb-shield-ico');
    ico.setAttribute('viewBox', '0 0 16 16');
    ico.setAttribute('width', '12');
    ico.setAttribute('height', '12');
    ico.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('fill', 'currentColor');
    p.setAttribute('d', 'M8 1.2 2.5 3.4v4.1c0 3.3 2.3 6.2 5.5 7.3 3.2-1.1 5.5-4 5.5-7.3V3.4L8 1.2zm0 2.1 3.7 1.5v2.7c0 2.3-1.5 4.4-3.7 5.3V3.3z');
    ico.appendChild(p);
    return ico;
  }

  function exportArtboardPng({ svgMarkup, scaleMul, backdropMode, withBackdrop, baseName, copyToClipboard }) {
    const svgEl = mountSafeSvgDom(document, svgMarkup);
    if (!svgEl) return;
    const dims = readSvgDimensionsFromElement(svgEl);
    const MAX_DIM = 8192;
    const MAX_PIXELS = 33554432;
    let outW = Math.max(1, Math.round(dims.width * scaleMul));
    let outH = Math.max(1, Math.round(dims.height * scaleMul));
    if (outW > MAX_DIM || outH > MAX_DIM) {
      const k = MAX_DIM / Math.max(outW, outH);
      outW = Math.max(1, Math.floor(outW * k));
      outH = Math.max(1, Math.floor(outH * k));
    }
    if (outW * outH > MAX_PIXELS) {
      const k = Math.sqrt(MAX_PIXELS / (outW * outH));
      outW = Math.max(1, Math.floor(outW * k));
      outH = Math.max(1, Math.floor(outH * k));
    }
    const cleanXml = serializeSafeSvgNode(svgEl);
    if (!cleanXml) return;
    const blob = new Blob([cleanXml], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = outW;
      cv.height = outH;
      const ctx = cv.getContext('2d');
      if (ctx) {
        try {
          if (withBackdrop) {
            ctx.fillStyle = BG_BACKDROP_MAP[backdropMode] || '#F8FAFC';
            ctx.fillRect(0, 0, outW, outH);
          }
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, outW, outH);
          cv.toBlob(async (pngBlob) => {
            if (!pngBlob) return;
            if (copyToClipboard && typeof navigator !== 'undefined' && navigator.clipboard?.write && typeof ClipboardItem !== 'undefined') {
              try {
                await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
                showToast(`${tr('copiedOk')} (${outW}×${outH})`);
                return;
              } catch {}
            }
            const stem = (baseName || 'vector').replace(/\.[^.]+$/, '');
            triggerBlobDownload(pngBlob, `${stem}-${scaleMul}x.png`);
            showToast(`${tr('savedPng')} (${outW}×${outH})`);
          }, 'image/png');
        } catch {
          showToast(tr('loadError'));
        }
      }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => URL.revokeObjectURL(url);
    img.src = url;
  }

  function mountSvgStage({ svgMarkup, rawSource, state, toolsEl, stageEl, setMetaPills }) {
    let viewMode = 'canvas';
    let backdrop = 'checker';
    let scale = 1;
    let panX = 0;
    let panY = 0;
    let natW = 800;
    let natH = 600;
    let viewBoxStr = '';
    let userTransformed = false;
    let exportWithBg = false;

    toolsEl.replaceChildren();
    stageEl.replaceChildren();

    const svgEl = mountSafeSvgDom(document, svgMarkup);
    if (!svgEl) {
      stageEl.replaceChildren(el('div', 'wb-empty', state.kind === 'mermaid' ? tr('waitingMermaid') : tr('emptyData')));
      return () => {};
    }

    const dims = readSvgDimensionsFromElement(svgEl);
    natW = dims.width;
    natH = dims.height;
    viewBoxStr = dims.viewBox;
    svgEl.style.width = `${natW}px`;
    svgEl.style.height = `${natH}px`;

    const viewport = el('div', 'wb-panzoom-viewport wb-svg-viewport');
    viewport.setAttribute('data-backdrop', backdrop);
    const layer = el('div', 'wb-panzoom-layer');
    const artboard = el('div', 'wb-svg-artboard');
    artboard.style.width = `${natW}px`;
    artboard.style.height = `${natH}px`;
    artboard.setAttribute('data-backdrop', backdrop);
    artboard.appendChild(svgEl);
    layer.appendChild(artboard);
    viewport.appendChild(layer);

    const sourcePane = el('pre', 'wb-source-pane');
    sourcePane.style.borderLeft = '0';
    sourcePane.hidden = true;
    sourcePane.textContent = rawSource || svgMarkup || '';

    const hud = el('div', 'wb-float-hud');
    viewport.appendChild(hud);
    stageEl.append(viewport, sourcePane);

    const zoomReadoutTop = el('span', 'wb-mono-readout wb-top-hide-embed', '100%');
    const zoomReadoutHud = el('span', 'wb-mono-readout', '100%');
    const applyTransform = () => {
      layer.style.transform = `translate3d(${panX.toFixed(2)}px, ${panY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      const pct = `${Math.round(scale * 100)}%`;
      zoomReadoutTop.textContent = pct;
      zoomReadoutHud.textContent = pct;
    };

    const fitToViewport = () => {
      const vw = viewport.clientWidth || 640;
      const vh = viewport.clientHeight || 420;
      if (natW <= 0 || natH <= 0) return;
      const pad = 44;
      const fitS = Math.min((vw - pad) / natW, (vh - pad) / natH, 4);
      scale = Math.max(0.1, Math.min(16, Number.isFinite(fitS) && fitS > 0 ? fitS : 1));
      panX = (vw - natW * scale) * 0.5;
      panY = (vh - natH * scale) * 0.5;
      userTransformed = false;
      applyTransform();
    };

    const setZoomOneToOne = () => {
      const vw = viewport.clientWidth || 640;
      const vh = viewport.clientHeight || 420;
      scale = 1;
      panX = (vw - natW) * 0.5;
      panY = (vh - natH) * 0.5;
      userTransformed = true;
      applyTransform();
    };

    const zoomAroundPoint = (nextScaleRaw, cx, cy) => {
      const nextS = Math.max(0.1, Math.min(16, nextScaleRaw));
      const ratio = nextS / scale;
      panX = cx - (cx - panX) * ratio;
      panY = cy - (cy - panY) * ratio;
      scale = nextS;
      userTransformed = true;
      applyTransform();
    };

    const topBgBtns = [];
    const hudDotBtns = [];
    const setBackdrop = (nextBg) => {
      backdrop = nextBg;
      viewport.setAttribute('data-backdrop', nextBg);
      artboard.setAttribute('data-backdrop', nextBg);
      for (const b of topBgBtns) b.setAttribute('data-active', b.getAttribute('data-bg-id') === nextBg ? '1' : '0');
      for (const d of hudDotBtns) {
        const dId = d.getAttribute('data-hud-bg');
        const active = dId === nextBg || (nextBg === 'checker' && dId === 'checker-light');
        d.setAttribute('data-active', active ? '1' : '0');
      }
    };

    // 1. Unified single 32px topbar controls
    const modeSeg = el('div', 'wb-seg');
    const bCanvas = el('button', 'wb-seg-btn', tr('viewCanvas'));
    const bSrc = el('button', 'wb-seg-btn', tr('viewSource'));
    bCanvas.type = bSrc.type = 'button';
    bCanvas.setAttribute('data-active', '1');
    bSrc.setAttribute('data-active', '0');
    const setMode = (m) => {
      viewMode = m;
      const showCanvas = m === 'canvas';
      viewport.hidden = !showCanvas;
      sourcePane.hidden = showCanvas;
      bCanvas.setAttribute('data-active', showCanvas ? '1' : '0');
      bSrc.setAttribute('data-active', showCanvas ? '0' : '1');
    };
    bCanvas.onclick = () => setMode('canvas');
    bSrc.onclick = () => setMode('source');
    modeSeg.append(bCanvas, bSrc);
    toolsEl.appendChild(modeSeg);

    const shield = el('span', 'wb-sandbox-badge');
    shield.setAttribute('data-testid', 'wb-sandbox-badge');
    shield.title = tr('sandboxIsolated');
    shield.appendChild(createShieldIcon());
    shield.appendChild(document.createTextNode(tr('sandboxIsolated')));
    toolsEl.appendChild(shield);

    // Topbar backdrop + zoom strip (hidden cleanly in ?embed=aux where floating HUD leads)
    const topBgSeg = el('div', 'wb-seg wb-top-hide-embed');
    for (const [id, k] of [
      ['checker', 'bgChecker'],
      ['checker-light', 'bgCheckerLight'],
      ['checker-dark', 'bgCheckerDark'],
      ['dark', 'bgDark'],
      ['light', 'bgLight'],
    ]) {
      const b = el('button', 'wb-seg-btn', tr(k));
      b.type = 'button';
      b.setAttribute('data-bg-id', id);
      b.setAttribute('data-active', id === backdrop ? '1' : '0');
      b.onclick = () => setBackdrop(id);
      topBgBtns.push(b);
      topBgSeg.appendChild(b);
    }
    toolsEl.appendChild(topBgSeg);

    const btnOutTop = el('button', 'wb-btn wb-top-hide-embed', '−');
    const btnInTop = el('button', 'wb-btn wb-top-hide-embed', '+');
    const btnFitTop = el('button', 'wb-btn wb-top-hide-embed', tr('fitWin'));
    const btn100Top = el('button', 'wb-btn wb-top-hide-embed', tr('zoom100'));
    btnOutTop.type = btnInTop.type = btnFitTop.type = btn100Top.type = 'button';
    btnOutTop.onclick = () => zoomAroundPoint(scale / 1.25, (viewport.clientWidth || 400) * 0.5, (viewport.clientHeight || 300) * 0.5);
    btnInTop.onclick = () => zoomAroundPoint(scale * 1.25, (viewport.clientWidth || 400) * 0.5, (viewport.clientHeight || 300) * 0.5);
    btnFitTop.onclick = fitToViewport;
    btn100Top.onclick = setZoomOneToOne;
    toolsEl.append(btnOutTop, zoomReadoutTop, btnInTop, btnFitTop, btn100Top);

    const btnPng2x = el('button', 'wb-btn', '2x PNG');
    btnPng2x.type = 'button';
    btnPng2x.onclick = () => exportArtboardPng({ svgMarkup, scaleMul: 2, backdropMode: backdrop, withBackdrop: exportWithBg, baseName: state.name || 'diagram', copyToClipboard: false });
    const cpBtn = el('button', 'wb-btn', tr('copySvg'));
    cpBtn.type = 'button';
    cpBtn.onclick = () => void copyPlainText(rawSource || svgMarkup);
    const fsBtn = el('button', 'wb-btn', '⛶');
    fsBtn.type = 'button';
    fsBtn.title = tr('fullscreen');
    const toggleFullscreen = () => {
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        document.exitFullscreen?.().catch?.(() => {});
      } else if (typeof viewport.requestFullscreen === 'function') {
        viewport.requestFullscreen().catch?.(() => {
          const next = viewport.getAttribute('data-fullscreen') !== '1';
          viewport.setAttribute('data-fullscreen', next ? '1' : '0');
        });
      } else {
        const next = viewport.getAttribute('data-fullscreen') !== '1';
        viewport.setAttribute('data-fullscreen', next ? '1' : '0');
      }
    };
    fsBtn.onclick = toggleFullscreen;
    toolsEl.append(btnPng2x, cpBtn, fsBtn);

    // 2. Centered floating bottom translucent HUD
    const dotGroup = el('div', 'wb-hud-group');
    for (const [dotId, dotTitleKey] of [
      ['light', 'bgLight'],
      ['checker-light', 'bgCheckerLight'],
      ['checker-dark', 'bgCheckerDark'],
      ['dark', 'bgDark'],
    ]) {
      const dot = el('button', 'wb-hud-dot');
      dot.type = 'button';
      dot.title = tr(dotTitleKey);
      dot.setAttribute('data-hud-bg', dotId);
      dot.setAttribute('data-active', dotId === 'checker-light' ? '1' : '0');
      dot.onclick = () => setBackdrop(dotId);
      hudDotBtns.push(dot);
      dotGroup.appendChild(dot);
    }

    const hudZoom = el('div', 'wb-hud-group');
    const hOut = el('button', 'wb-hud-btn', '−');
    const hIn = el('button', 'wb-hud-btn', '+');
    const h100 = el('button', 'wb-hud-btn', tr('zoom100'));
    const hFit = el('button', 'wb-hud-btn', tr('fitWin'));
    hOut.type = hIn.type = h100.type = hFit.type = 'button';
    hOut.onclick = () => zoomAroundPoint(scale / 1.25, (viewport.clientWidth || 400) * 0.5, (viewport.clientHeight || 300) * 0.5);
    hIn.onclick = () => zoomAroundPoint(scale * 1.25, (viewport.clientWidth || 400) * 0.5, (viewport.clientHeight || 300) * 0.5);
    h100.onclick = setZoomOneToOne;
    hFit.onclick = fitToViewport;
    hudZoom.append(hOut, zoomReadoutHud, hIn, h100, hFit);

    const hudExport = el('div', 'wb-hud-group');
    const bgFillBtn = el('button', 'wb-hud-btn', tr('exportAlpha'));
    bgFillBtn.type = 'button';
    bgFillBtn.setAttribute('data-active', '0');
    bgFillBtn.onclick = () => {
      exportWithBg = !exportWithBg;
      bgFillBtn.setAttribute('data-active', exportWithBg ? '1' : '0');
      bgFillBtn.textContent = exportWithBg ? tr('exportWithBg') : tr('exportAlpha');
    };
    const copyPngBtn = el('button', 'wb-hud-btn', tr('copyPng'));
    copyPngBtn.type = 'button';
    copyPngBtn.onclick = () => exportArtboardPng({ svgMarkup, scaleMul: 2, backdropMode: backdrop, withBackdrop: exportWithBg, baseName: state.name || 'diagram', copyToClipboard: true });
    hudExport.append(bgFillBtn, copyPngBtn);

    const metaLabel = `${natW}×${natH}` + (state.meta?.size ? ` · ${formatBytes(state.meta.size)}` : '');
    hud.append(dotGroup, hudZoom, el('span', 'wb-hud-meta', metaLabel), hudExport);

    setMetaPills([`${natW}×${natH}`, viewBoxStr ? `viewBox ${viewBoxStr}` : '', state.meta?.size ? formatBytes(state.meta.size) : '']);

    // Pointer pan & wheel zoom with full teardown tracking
    const onWheel = (ev) => {
      ev.preventDefault();
      const rect = viewport.getBoundingClientRect ? viewport.getBoundingClientRect() : { left: 0, top: 0 };
      const cx = ev.clientX - rect.left;
      const cy = ev.clientY - rect.top;
      const factor = ev.deltaY < 0 ? 1.14 : 1 / 1.14;
      zoomAroundPoint(scale * factor, cx, cy);
    };
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const onDown = (ev) => {
      if (ev.button !== 0 && ev.button !== 1) return;
      if (hud.contains?.(ev.target)) return;
      dragging = true;
      lastX = ev.clientX;
      lastY = ev.clientY;
      userTransformed = true;
      viewport.setPointerCapture?.(ev.pointerId);
    };
    const onMove = (ev) => {
      if (!dragging) return;
      panX += ev.clientX - lastX;
      panY += ev.clientY - lastY;
      lastX = ev.clientX;
      lastY = ev.clientY;
      applyTransform();
    };
    const onUp = (ev) => {
      if (!dragging) return;
      dragging = false;
      viewport.releasePointerCapture?.(ev.pointerId);
    };
    viewport.addEventListener('wheel', onWheel, { passive: false });
    viewport.addEventListener('pointerdown', onDown);
    viewport.addEventListener('pointermove', onMove);
    viewport.addEventListener('pointerup', onUp);
    viewport.addEventListener('pointercancel', onUp);

    let ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(() => {
        if (!userTransformed && viewMode === 'canvas') fitToViewport();
      });
      ro.observe(viewport);
    }
    requestAnimationFrame(fitToViewport);

    return () => {
      viewport.removeEventListener('wheel', onWheel);
      viewport.removeEventListener('pointerdown', onDown);
      viewport.removeEventListener('pointermove', onMove);
      viewport.removeEventListener('pointerup', onUp);
      viewport.removeEventListener('pointercancel', onUp);
      if (ro) {
        try { ro.disconnect(); } catch {}
      }
      if (typeof document !== 'undefined' && document.fullscreenElement === viewport) {
        document.exitFullscreen?.().catch?.(() => {});
      }
    };
  }

  return { mountSvgStage, exportArtboardPng };
}
