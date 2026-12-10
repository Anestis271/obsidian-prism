// Obsidian Prism — M5 Node-Side Structured Data (JSON/JSONC/YAML) & Bitmap Image Stage (<= 500 lines)
export function createWorkbenchDataStage({ el, tr, copyPlainText, formatBytes }) {
  function stripJsonComments(raw) {
    const src = String(raw || '').replace(/^\uFEFF/, '');
    let out = '';
    let inStr = false;
    let quote = '';
    let esc = false;
    let mode = 0; // 0=code, 1=line-comment, 2=block-comment
    for (let i = 0; i < src.length; i += 1) {
      const ch = src[i];
      const next = src[i + 1] || '';
      if (mode === 1) {
        if (ch === '\n' || ch === '\r') { mode = 0; out += ch; }
        continue;
      }
      if (mode === 2) {
        if (ch === '*' && next === '/') { mode = 0; i += 1; }
        continue;
      }
      if (inStr) {
        out += ch;
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === quote) inStr = false;
        continue;
      }
      if (ch === '"' || ch === "'") { inStr = true; quote = ch; out += ch; continue; }
      if (ch === '/' && next === '/') { mode = 1; i += 1; continue; }
      if (ch === '/' && next === '*') { mode = 2; i += 1; continue; }
      out += ch;
    }
    return out.replace(/,\s*([}\]])/g, '$1');
  }

  function parseScalar(raw) {
    const s = String(raw || '').trim();
    if (!s || s === '~' || /^null$/i.test(s)) return null;
    if (/^true$/i.test(s)) return true;
    if (/^false$/i.test(s)) return false;
    if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) return s.slice(1, -1);
    if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(s)) return Number(s);
    if ((s.startsWith('[') && s.endsWith(']')) || (s.startsWith('{') && s.endsWith('}'))) {
      try { return JSON.parse(stripJsonComments(s)); } catch {}
    }
    return s;
  }

  function stripYamlComment(line) {
    let inQ = '';
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (inQ) { if (ch === '\\') { i += 1; continue; } if (ch === inQ) inQ = ''; }
      else if (ch === '"' || ch === "'") inQ = ch;
      else if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i);
    }
    return line;
  }

  function parseLightweightYaml(raw) {
    const lines = String(raw || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n');
    const tokens = [];
    for (const line of lines) {
      const cleaned = stripYamlComment(line), t = cleaned.trim();
      if (t && t !== '---' && t !== '...') tokens.push({ indent: cleaned.length - cleaned.trimStart().length, text: t });
    }
    if (!tokens.length) return {};

    function parseBlock(pos, minIndent) {
      const first = tokens[pos];
      if (!first) return [null, pos];
      if (first.text.startsWith('- ') || first.text === '-') {
        const arr = [];
        let p = pos;
        while (p < tokens.length && tokens[p].indent === minIndent) {
          const t = tokens[p].text;
          if (!(t.startsWith('- ') || t === '-')) break;
          const rest = t === '-' ? '' : t.slice(2).trim();
          p += 1;
          if (!rest) {
            if (p < tokens.length && tokens[p].indent > minIndent) {
              const [child, nextP] = parseBlock(p, tokens[p].indent);
              arr.push(child);
              p = nextP;
            } else arr.push(null);
            continue;
          }
          const cIdx = rest.indexOf(':');
          if (cIdx > 0 && (rest[cIdx + 1] === ' ' || cIdx === rest.length - 1)) {
            const k = rest.slice(0, cIdx).trim().replace(/^['"]|['"]$/g, '');
            const vStr = rest.slice(cIdx + 1).trim();
            const obj = {};
            const isUnsafe = (kStr) => kStr === '__proto__' || kStr === 'constructor' || kStr === 'prototype';
            if (!isUnsafe(k)) {
              if (vStr) obj[k] = parseScalar(vStr);
              else if (p < tokens.length && tokens[p].indent > minIndent) {
                const [child, nextP] = parseBlock(p, tokens[p].indent);
                obj[k] = child;
                p = nextP;
              } else obj[k] = null;
            }
            if (p < tokens.length && tokens[p].indent > minIndent) {
              const [more, nextP] = parseBlock(p, tokens[p].indent);
              if (more && typeof more === 'object' && !Array.isArray(more)) {
                for (const [mk, mv] of Object.entries(more)) { if (!isUnsafe(mk)) obj[mk] = mv; }
              }
              p = nextP;
            }
            arr.push(obj);
          } else arr.push(parseScalar(rest));
        }
        return [arr, p];
      }

      const obj = {};
      let p = pos;
      while (p < tokens.length && tokens[p].indent === minIndent) {
        const t = tokens[p].text;
        const cIdx = t.indexOf(':');
        if (cIdx <= 0) { p += 1; continue; }
        const key = t.slice(0, cIdx).trim().replace(/^['"]|['"]$/g, '');
        const safeKey = key !== '__proto__' && key !== 'constructor' && key !== 'prototype';
        const valRaw = t.slice(cIdx + 1).trim();
        p += 1;
        if (!valRaw) {
          if (p < tokens.length && tokens[p].indent > minIndent) {
            const [child, nextP] = parseBlock(p, tokens[p].indent);
            if (safeKey) obj[key] = child;
            p = nextP;
          } else if (safeKey) obj[key] = null;
        } else if (valRaw === '|' || valRaw === '>') {
          const block = [];
          const blockMin = p < tokens.length ? tokens[p].indent : minIndent + 2;
          while (p < tokens.length && tokens[p].indent >= blockMin) { block.push(tokens[p].text); p += 1; }
          if (safeKey) obj[key] = valRaw === '|' ? block.join('\n') : block.join(' ');
        } else if (safeKey) {
          obj[key] = parseScalar(valRaw);
        }
      }
      return [obj, p];
    }

    return parseBlock(0, tokens[0].indent)[0];
  }

  function parseStructuredData(rawText, ext = '') {
    const lowExt = String(ext || '').toLowerCase();
    if (lowExt === '.yaml' || lowExt === '.yml') {
      return { ok: true, format: 'YAML', data: parseLightweightYaml(rawText) };
    }
    try {
      return { ok: true, format: 'JSON', data: JSON.parse(String(rawText || '').replace(/^\uFEFF/, '')) };
    } catch {
      try {
        return { ok: true, format: 'JSONC', data: JSON.parse(stripJsonComments(rawText)) };
      } catch (err) {
        return { ok: false, format: 'RAW', error: err?.message || 'Parse error' };
      }
    }
  }

  function mountDataStage({ rawText, ext, state, toolsEl, stageEl, setMetaPills, loadMoreFn }) {
    toolsEl.replaceChildren();
    stageEl.replaceChildren();

    const parsed = parseStructuredData(rawText, ext);
    let viewMode = parsed.ok ? 'tree' : 'source';
    let filterQuery = '';
    const branchNodes = [];

    const seg = el('div', 'wb-seg');
    const bTree = el('button', 'wb-seg-btn', tr('viewPreview'));
    const bSrc = el('button', 'wb-seg-btn', tr('viewSource'));
    bTree.type = bSrc.type = 'button';

    const treeWrap = el('div', 'wb-data-wrap');
    const filterBar = el('div', 'wb-data-bar');
    const filterInput = el('input', 'wb-input wb-data-filter');
    filterInput.type = 'search';
    filterInput.placeholder = tr('filterPh');
    const expandAllBtn = el('button', 'wb-btn', tr('expandAll'));
    const collapseAllBtn = el('button', 'wb-btn', tr('collapseAll'));
    expandAllBtn.type = collapseAllBtn.type = 'button';
    filterBar.append(filterInput, expandAllBtn, collapseAllBtn);
    const treeScroll = el('div', 'wb-data-tree');
    if (!parsed.ok) treeWrap.appendChild(el('div', 'wb-data-warn', `${tr('loadError')}: ${parsed.error}`));
    treeWrap.append(filterBar, treeScroll);
    const sourcePane = el('pre', 'wb-source-pane');
    sourcePane.style.borderLeft = '0';
    sourcePane.setAttribute('data-wrap', '1');
    sourcePane.textContent = rawText || '';
    const countNodes = (v) => {
      if (!v || typeof v !== 'object') return 1;
      const entries = Array.isArray(v) ? v : Object.values(v);
      let c = 1;
      for (let k = 0; k < entries.length && c < 2000; k += 1) c += countNodes(entries[k]);
      return c;
    };
    const renderTree = () => {
      treeScroll.replaceChildren();
      branchNodes.length = 0;
      if (!parsed.ok) { treeScroll.appendChild(el('div', 'wb-empty', tr('emptyData'))); return; }
      const q = filterQuery.trim().toLowerCase();
      const matchesFilter = (val, keyPath) => {
        if (!q || keyPath.toLowerCase().includes(q)) return true;
        if (val === null || typeof val !== 'object') return String(val).toLowerCase().includes(q);
        return Array.isArray(val)
          ? val.some((item, i) => matchesFilter(item, `${keyPath}[${i}]`))
          : Object.entries(val).some(([k, v]) => matchesFilter(v, `${keyPath}.${k}`));
      };
      const mkPathBtn = (jsonPath) => {
        const b = el('button', 'wb-dt-copy', tr('copyPath'));
        b.type = 'button';
        b.onclick = () => void copyPlainText(jsonPath);
        return b;
      };
      const renderNode = (val, label, jsonPath, depth) => {
        if (q && !matchesFilter(val, jsonPath)) return null;
        const isObj = val !== null && typeof val === 'object';
        const rowWrap = el('div', 'wb-dt-node');
        rowWrap.style.paddingLeft = `${depth * 14}px`;
        const rowHead = el('div', 'wb-dt-row');
        if (isObj) {
          const isArr = Array.isArray(val);
          const keys = isArr ? val : Object.keys(val);
          let expanded = depth < 2 || Boolean(q);
          const toggle = el('button', 'wb-dt-toggle', expanded ? '▾' : '▸');
          toggle.type = 'button';
          rowHead.appendChild(toggle);
          if (label !== '') rowHead.appendChild(el('span', 'wb-dt-key', `${label}:`));
          rowHead.appendChild(el('span', 'wb-dt-badge', isArr ? `Array(${keys.length})` : `Object(${keys.length})`));
          rowHead.appendChild(mkPathBtn(jsonPath));
          rowWrap.appendChild(rowHead);
          const kidsBox = el('div', 'wb-dt-kids');
          kidsBox.hidden = !expanded;
          const entries = isArr ? val.map((item, idx) => [`[${idx}]`, `${jsonPath}[${idx}]`, item]) : keys.map((k) => [k, `${jsonPath}.${k}`, val[k]]);
          for (const [kLabel, childPath, childVal] of entries.slice(0, 500)) {
            const childEl = renderNode(childVal, kLabel, childPath, depth + 1);
            if (childEl) kidsBox.appendChild(childEl);
          }
          const setExp = (next) => { expanded = next; kidsBox.hidden = !next; toggle.textContent = next ? '▾' : '▸'; };
          toggle.onclick = () => setExp(!expanded);
          branchNodes.push(setExp);
          rowWrap.appendChild(kidsBox);
        } else {
          rowHead.appendChild(el('span', 'wb-dt-leaf-dot', '·'));
          if (label !== '') rowHead.appendChild(el('span', 'wb-dt-key', `${label}:`));
          const vType = val === null ? 'null' : typeof val;
          rowHead.appendChild(el('span', `wb-dt-val wb-dt-${vType}`, vType === 'string' ? `"${val}"` : String(val)));
          const pathBtn = el('button', 'wb-dt-copy', tr('copyPath'));
          pathBtn.type = 'button';
          pathBtn.onclick = () => void copyPlainText(jsonPath);
          rowHead.appendChild(pathBtn);
          rowWrap.appendChild(rowHead);
        }
        return rowWrap;
      };

      const built = renderNode(parsed.data, '', '$', 0);
      treeScroll.appendChild(built || el('div', 'wb-empty', tr('emptyData')));
    };

    expandAllBtn.onclick = () => { for (const fn of branchNodes) fn(true); };
    collapseAllBtn.onclick = () => { for (const fn of branchNodes) fn(false); };
    filterInput.oninput = () => { filterQuery = filterInput.value || ''; renderTree(); };

    const setMode = (next) => {
      viewMode = next;
      const isTree = next === 'tree';
      treeWrap.hidden = !isTree;
      sourcePane.hidden = isTree;
      bTree.setAttribute('data-active', isTree ? '1' : '0');
      bSrc.setAttribute('data-active', isTree ? '0' : '1');
    };
    bTree.onclick = () => setMode('tree');
    bSrc.onclick = () => setMode('source');
    seg.append(bTree, bSrc);

    const btnCopyFmt = el('button', 'wb-btn', tr('copyText'));
    btnCopyFmt.type = 'button';
    btnCopyFmt.onclick = () => void copyPlainText(parsed.ok ? JSON.stringify(parsed.data, null, 2) : (sourcePane.textContent || ''));
    toolsEl.append(seg, btnCopyFmt);

    if (state.truncated && state.nextOffset > 0 && typeof loadMoreFn === 'function') {
      const btnMore = el('button', 'wb-btn', tr('loadMore'));
      btnMore.type = 'button';
      btnMore.onclick = () => void loadMoreFn(btnMore);
      toolsEl.appendChild(btnMore);
    }

    renderTree();
    setMode(viewMode);
    const pills = [parsed.format];
    if (parsed.ok) pills.push(`${countNodes(parsed.data)} nodes`);
    if (state.meta?.size) pills.push(formatBytes(state.meta.size));
    setMetaPills(pills);
    stageEl.append(treeWrap, sourcePane);
    return () => { filterInput.oninput = null; };
  }

  function mountImageStage({ imgUrl, state, toolsEl, stageEl, setMetaPills }) {
    let backdrop = 'checker';
    let scale = 1;
    let panX = 0;
    let panY = 0;
    let natW = 800;
    let natH = 600;
    let userTransformed = false;

    toolsEl.replaceChildren();
    stageEl.replaceChildren();

    const viewport = el('div', 'wb-panzoom-viewport');
    viewport.setAttribute('data-backdrop', backdrop);
    const layer = el('div', 'wb-panzoom-layer');
    const hud = el('div', 'wb-float-hud');
    viewport.append(layer, hud);
    stageEl.appendChild(viewport);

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
      const fitS = Math.min((vw - 40) / natW, (vh - 40) / natH, 4);
      scale = Math.max(0.1, Math.min(16, Number.isFinite(fitS) && fitS > 0 ? fitS : 1));
      panX = (vw - natW * scale) * 0.5;
      panY = (vh - natH * scale) * 0.5;
      userTransformed = false;
      applyTransform();
    };

    const setZoomOneToOne = () => {
      scale = 1;
      panX = ((viewport.clientWidth || 640) - natW) * 0.5;
      panY = ((viewport.clientHeight || 420) - natH) * 0.5;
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

    let unmounted = false;
    const metaHud = el('span', 'wb-hud-meta', '');
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.alt = state.name || 'image';
    img.draggable = false;
    img.onload = () => {
      if (unmounted) return;
      natW = img.naturalWidth || 800;
      natH = img.naturalHeight || 600;
      const sizeStr = state.meta?.size ? formatBytes(state.meta.size) : '';
      setMetaPills([`${natW}×${natH}`, sizeStr]);
      metaHud.textContent = sizeStr ? `${natW}×${natH} · ${sizeStr}` : `${natW}×${natH}`;
      fitToViewport();
    };
    img.onerror = () => { if (!unmounted) stageEl.replaceChildren(el('div', 'wb-empty', tr('loadError'))); };
    img.src = imgUrl;
    layer.appendChild(img);

    const topBgBtns = [];
    const hudDotBtns = [];
    const setBackdrop = (nextBg) => {
      backdrop = nextBg;
      viewport.setAttribute('data-backdrop', nextBg);
      for (const b of topBgBtns) b.setAttribute('data-active', b.getAttribute('data-bg-id') === nextBg ? '1' : '0');
      for (const d of hudDotBtns) d.setAttribute('data-active', d.getAttribute('data-hud-bg') === nextBg ? '1' : '0');
    };

    const bgSeg = el('div', 'wb-seg wb-top-hide-embed');
    for (const [id, k] of [['checker', 'bgChecker'], ['dark', 'bgDark'], ['light', 'bgLight']]) {
      const b = el('button', 'wb-seg-btn', tr(k));
      b.type = 'button';
      b.setAttribute('data-bg-id', id);
      b.setAttribute('data-active', id === backdrop ? '1' : '0');
      b.onclick = () => setBackdrop(id);
      topBgBtns.push(b);
      bgSeg.appendChild(b);
    }
    toolsEl.appendChild(bgSeg);

    const buildZoomCluster = (btnCls, readoutEl, wrapCls) => {
      const box = el('div', wrapCls);
      const out = el('button', btnCls, '−');
      const inc = el('button', btnCls, '+');
      const fit = el('button', btnCls, tr('fitWin'));
      const one = el('button', btnCls, tr('zoom100'));
      out.type = inc.type = fit.type = one.type = 'button';
      out.onclick = () => zoomAroundPoint(scale / 1.25, (viewport.clientWidth || 400) * 0.5, (viewport.clientHeight || 300) * 0.5);
      inc.onclick = () => zoomAroundPoint(scale * 1.25, (viewport.clientWidth || 400) * 0.5, (viewport.clientHeight || 300) * 0.5);
      fit.onclick = fitToViewport;
      one.onclick = setZoomOneToOne;
      box.append(out, readoutEl, inc, fit, one);
      return box;
    };

    toolsEl.appendChild(buildZoomCluster('wb-btn wb-top-hide-embed', zoomReadoutTop, 'wb-top-right wb-top-hide-embed'));
    const fsBtn = el('button', 'wb-btn', '⛶');
    fsBtn.type = 'button';
    fsBtn.title = tr('fullscreen');
    fsBtn.onclick = () => {
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        document.exitFullscreen?.().catch?.(() => {});
      } else if (typeof viewport.requestFullscreen === 'function') {
        viewport.requestFullscreen().catch?.(() => viewport.setAttribute('data-fullscreen', viewport.getAttribute('data-fullscreen') === '1' ? '0' : '1'));
      } else {
        viewport.setAttribute('data-fullscreen', viewport.getAttribute('data-fullscreen') === '1' ? '0' : '1');
      }
    };
    toolsEl.appendChild(fsBtn);

    const dotGroup = el('div', 'wb-hud-group');
    for (const [dotId, dotTitleKey] of [['light', 'bgLight'], ['checker', 'bgChecker'], ['checker-dark', 'bgCheckerDark'], ['dark', 'bgDark']]) {
      const dot = el('button', 'wb-hud-dot');
      dot.type = 'button';
      dot.title = tr(dotTitleKey);
      dot.setAttribute('data-hud-bg', dotId);
      dot.setAttribute('data-active', dotId === backdrop ? '1' : '0');
      dot.onclick = () => setBackdrop(dotId);
      hudDotBtns.push(dot);
      dotGroup.appendChild(dot);
    }
    hud.append(dotGroup, buildZoomCluster('wb-hud-btn', zoomReadoutHud, 'wb-hud-group'), metaHud);

    const onWheel = (ev) => {
      ev.preventDefault();
      const rect = viewport.getBoundingClientRect ? viewport.getBoundingClientRect() : { left: 0, top: 0 };
      zoomAroundPoint(scale * (ev.deltaY < 0 ? 1.14 : 1 / 1.14), ev.clientX - rect.left, ev.clientY - rect.top);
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
      ro = new ResizeObserver(() => { if (!userTransformed) fitToViewport(); });
      ro.observe(viewport);
    }
    requestAnimationFrame(fitToViewport);

    return () => {
      unmounted = true;
      viewport.removeEventListener('wheel', onWheel);
      viewport.removeEventListener('pointerdown', onDown);
      viewport.removeEventListener('pointermove', onMove);
      viewport.removeEventListener('pointerup', onUp);
      viewport.removeEventListener('pointercancel', onUp);
      if (ro) { try { ro.disconnect(); } catch {} }
    };
  }

  return { stripJsonComments, parseLightweightYaml, parseStructuredData, mountDataStage, mountImageStage };
}
