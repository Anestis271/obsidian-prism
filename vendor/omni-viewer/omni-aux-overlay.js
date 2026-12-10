// Obsidian Prism — Omni Aux View Overlay & Auto-Preview Layer Helpers (Ch2)
(function (root, factory) {
  'use strict';
  const api = factory();
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : {});
  G.__agPrismOmniAuxOverlay = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  function createOmniAuxOverlay(ctx) {
    const {
      W, D, isEnabled, isDestroyed, getServerMeta, isRemote, getStrings, markNoTranslate, getAuxPortal,
      ensureServerMeta, openFile, buildViewerUrl, detectPreviewKind, pushWorkbenchSyncToIframe,
      mountedAuxSwitches, auxSwitchByHost, auxSwitchByView, callOmniRpc, firstAttr, parseByteSize,
      readFiberFileHint, readFiberSizeHint, findClosest, matchesShallowHostError,
      parseFileUriToPath, getFileExt, AUTO_PREVIEW_MAX_BYTES, AUX_SWITCHABLE_EXTS, AUTO_PREVIEW_EXTS, AUX_FILE_VIEW_SELECTOR,
    } = ctx;
    const AUX_PANE_ANCHOR_SEL = '[data-testid="aux-pane-split"], [data-side-panel-body], [data-side-panel-maximized]';
    const AUX_DUAL_SWITCH_EXTS = new Set(['md', 'mdx', 'json', 'jsonc', 'yaml', 'yml']);
    let auxResizeObserver = null;
    let auxLayoutRaf = null;
    let auxTransitionRaf = null;
    let auxTransitionFrames = 0;
    let auxScrollTimer = null;
    function extractAuxFileRef(viewEl) {
      if (!viewEl) return '';
      const directAttr = firstAttr(viewEl, ['data-omni-aux-file', 'data-active-file-uri', 'data-file-uri', 'data-uri', 'data-file-path']);
      if (directAttr) return directAttr;
      const subNode = viewEl.querySelector?.('[data-active-file-uri], [data-file-uri], [data-uri]');
      const subAttr = firstAttr(subNode, ['data-active-file-uri', 'data-file-uri', 'data-uri']);
      if (subAttr) return subAttr;
      const fromSelf = readFiberFileHint(viewEl, 20);
      if (fromSelf) return fromSelf;
      if (viewEl.firstElementChild) {
        const fromChild = readFiberFileHint(viewEl.firstElementChild, 10);
        if (fromChild) return fromChild;
      }
      if (viewEl.parentElement && viewEl.parentElement !== D?.body && viewEl.parentElement !== D?.documentElement) {
        return readFiberFileHint(viewEl.parentElement, 20);
      }
      return '';
    }

    function readSyncFileSizeHint(viewEl, hostEl) {
      for (const el of [viewEl, hostEl]) {
        const attrVal = parseByteSize(el?.getAttribute?.('data-omni-file-size'));
        if (attrVal !== null) return attrVal;
      }
      for (const el of [hostEl, viewEl, hostEl?.firstElementChild, viewEl?.firstElementChild, hostEl?.parentElement]) {
        if (!el || el === D?.body || el === D?.documentElement) continue;
        const fz = readFiberSizeHint(el, 20);
        if (fz !== null) return fz;
      }
      return null;
    }

    function isRecStale(rec, opGen) {
      return !isEnabled() || isDestroyed() || !rec.hostEl?.isConnected || !mountedAuxSwitches.has(rec) || (opGen !== undefined && rec.gen !== opGen);
    }

    async function resolveAutoPreviewFileSize(rec, opGen) {
      if (isRemote()) return null;
      const syncSize = readSyncFileSizeHint(rec.viewEl, rec.hostEl);
      if (syncSize !== null) return syncSize;
      const hasRpc = Boolean(W?.__agPrismOmniBridge?.call || typeof W?.__agPrismOmniCall === 'function');
      if (hasRpc) {
        const res = await callOmniRpc('resolvePath', { rawPath: rec.filePath }, 1500);
        if (isRecStale(rec, opGen)) return null;
        if (res?.ok && res.exists !== false && typeof res.size === 'number' && Number.isFinite(res.size) && res.size >= 0) {
          return res.size;
        }
      }
      const fetchFn = typeof W?.fetch === 'function' ? W.fetch.bind(W) : (typeof fetch === 'function' ? fetch : null);
      if (fetchFn && getServerMeta()?.baseUrl && getServerMeta()?.token) {
        try {
          const url = `${getServerMeta().baseUrl}/meta?token=${encodeURIComponent(getServerMeta().token)}&path=${encodeURIComponent(rec.filePath)}&headBytes=1`;
          const resp = await fetchFn(url);
          if (isRecStale(rec, opGen)) return null;
          if (resp?.ok) {
            const data = await resp.json();
            if (isRecStale(rec, opGen)) return null;
            if (data && typeof data.size === 'number' && Number.isFinite(data.size) && data.size >= 0) return data.size;
          }
        } catch (_) {}
      }
      return null;
    }

    function isValidAuxShell(shell) {
      if (!shell || shell === D?.body || shell === D?.documentElement) return false;
      const shellTid = String(shell.getAttribute?.('data-testid') || '');
      if (shellTid.includes('split') || shellTid === 'overview-panel-host' || shellTid === 'conversation-view') return false;
      return !findClosest(shell, '[data-testid="conversation-view"], aside, .agy-home, .ag-omni-menu');
    }

    function resolveAuxMountHost(viewEl) {
      const tid = String(viewEl.getAttribute?.('data-testid') || '');
      if (viewEl.classList?.contains?.('relative') && viewEl.classList?.contains?.('h-full') && isValidAuxShell(viewEl)) {
        return viewEl;
      }
      const isChildLeaf =
        tid === 'binary-file-no-preview' ||
        tid === 'artifact-pdf-no-preview' ||
        viewEl.hasAttribute?.('data-omni-aux-error') ||
        viewEl.hasAttribute?.('data-omni-aux-file') ||
        matchesShallowHostError(viewEl);
      if (isChildLeaf && viewEl.parentElement) {
        const shell = findClosest(viewEl.parentElement, '.relative.h-full.w-full');
        if (isValidAuxShell(shell)) return shell;
        const parent = viewEl.parentElement;
        const ptid = String(parent.getAttribute?.('data-testid') || '');
        if (parent !== D.body && parent !== D.documentElement && !ptid.includes('split') && ptid !== 'conversation-view' && parent.children?.length === 1) {
          return parent;
        }
      }
      return viewEl;
    }

    function isAutoPreviewFilePath(filePath) {
      const ext = getFileExt(filePath);
      return Boolean(ext && AUTO_PREVIEW_EXTS.has(ext));
    }

    function isNodeAncestorOf(ancestor, node) {
      let cur = node?.parentElement;
      while (cur) {
        if (cur === ancestor) return true;
        cur = cur.parentElement;
      }
      return false;
    }

    function hasMountedAuxAncestor(el) {
      let cur = el;
      while (cur && cur.nodeType === 1) {
        if (auxSwitchByHost.has(cur) || auxSwitchByView.has(cur)) return true;
        cur = cur.parentElement;
      }
      return false;
    }

    function syncAllAuxLayerRects() {
      auxLayoutRaf = null;
      if (!mountedAuxSwitches.size) return;
      const list = Array.from(mountedAuxSwitches);
      const rects = new Array(list.length);
      for (let i = 0; i < list.length; i++) {
        const h = list[i].hostEl;
        rects[i] = h && h.isConnected && typeof h.getBoundingClientRect === 'function' ? h.getBoundingClientRect() : null;
      }
      for (let i = 0; i < list.length; i++) {
        const layer = list[i].layer;
        if (!layer || !layer.style) continue;
        const r = rects[i];
        if (!r || !(r.width > 0) || !(r.height > 0)) {
          layer.style.display = 'none';
        } else {
          layer.style.display = 'flex';
          layer.style.left = `${Math.round(r.left)}px`;
          layer.style.top = `${Math.round(r.top)}px`;
          layer.style.width = `${Math.round(r.width)}px`;
          layer.style.height = `${Math.round(r.height)}px`;
        }
      }
    }

    function cancelAuxLayoutSync() {
      if (auxScrollTimer) { clearTimeout(auxScrollTimer); auxScrollTimer = null; }
      if (auxLayoutRaf !== null) { try { W?.cancelAnimationFrame?.(auxLayoutRaf); } catch (_) {} auxLayoutRaf = null; }
      if (auxTransitionRaf !== null) { try { W?.cancelAnimationFrame?.(auxTransitionRaf); } catch (_) {} auxTransitionRaf = null; auxTransitionFrames = 0; }
    }

    function trackSplitTransitionRaf() {
      if (!mountedAuxSwitches.size || typeof W?.requestAnimationFrame !== 'function') return;
      if (auxTransitionRaf !== null) return;
      auxTransitionFrames = 0;
      const step = () => {
        auxTransitionRaf = null;
        if (!mountedAuxSwitches.size) return;
        syncAllAuxLayerRects();
        const active = Boolean(D?.querySelector?.('[data-split-transition]:not([data-split-transition="false"])'));
        if (active && ++auxTransitionFrames < 60) {
          auxTransitionRaf = W.requestAnimationFrame(step);
        }
      };
      auxTransitionRaf = W.requestAnimationFrame(step);
    }

    function scheduleAuxLayoutSync(throttled = false, trackTransition = false) {
      if (!mountedAuxSwitches.size) return;
      if (trackTransition) { trackSplitTransitionRaf(); return; }
      if (throttled) {
        if (auxScrollTimer) return;
        auxScrollTimer = setTimeout(() => {
          auxScrollTimer = null;
          scheduleAuxLayoutSync(false);
        }, 48);
        return;
      }
      if (auxLayoutRaf !== null) return;
      if (typeof W?.requestAnimationFrame === 'function') {
        auxLayoutRaf = W.requestAnimationFrame(syncAllAuxLayerRects);
      } else {
        syncAllAuxLayerRects();
      }
    }

    function ensureAuxResizeObserver() {
      if (!auxResizeObserver && typeof W?.ResizeObserver === 'function') {
        try {
          auxResizeObserver = new W.ResizeObserver(() => scheduleAuxLayoutSync(false));
        } catch (_) {}
      }
      return auxResizeObserver;
    }

    function syncAuxBarUi(rec, strings) {
      if (!rec || !rec.bar) return;
      const s = strings || getStrings();
      const isAuto = isAutoPreviewFilePath(rec.filePath);
      const hideOuterBar = Boolean(isAuto && rec.activeMode === 'workbench');
      rec.bar.hidden = hideOuterBar;
      if (hideOuterBar) rec.layer?.setAttribute?.('data-aux-single-bar', '1');
      else rec.layer?.removeAttribute?.('data-aux-single-bar');
      if (rec.btnWb) rec.btnWb.textContent = isAuto ? s.omniViewPreview : s.omniViewWorkbench;
      if (rec.btnRaw) rec.btnRaw.textContent = isAuto ? s.omniViewSource : s.omniViewRaw;
      if (rec.sizeBlocked && rec.activeMode === 'raw') {
        if (!rec.noticeEl && D) {
          const notice = markNoTranslate(D.createElement('span'));
          notice.className = 'ag-omni-aux-notice';
          notice.setAttribute('data-testid', 'ag-omni-large-file-notice');
          notice.setAttribute('data-ag-prism-omni-owned', '1');
          rec.noticeEl = notice;
        }
        if (rec.noticeEl) {
          rec.noticeEl.textContent = s.omniLargeAutoPreviewSkipped;
          rec.noticeEl.title = s.omniLargeAutoPreviewSkipped;
          if (rec.noticeEl.parentNode !== rec.bar) {
            if (rec.sandboxBadge && rec.sandboxBadge.parentNode === rec.bar) rec.bar.insertBefore(rec.noticeEl, rec.sandboxBadge);
            else rec.bar.appendChild(rec.noticeEl);
          }
        }
      } else if (rec.noticeEl) {
        try { rec.noticeEl.remove?.(); } catch (_) {}
        rec.noticeEl = null;
      }
      if (isAuto) {
        if (!rec.sandboxBadge && D) {
          const badge = markNoTranslate(D.createElement('span'));
          badge.className = 'ag-omni-sandbox-badge';
          badge.setAttribute('data-testid', 'ag-omni-sandbox-badge');
          badge.setAttribute('data-ag-prism-omni-owned', '1');
          rec.sandboxBadge = badge;
        }
        if (rec.sandboxBadge) {
          rec.sandboxBadge.textContent = s.omniSandboxIsolated;
          rec.sandboxBadge.title = s.omniSandboxIsolated;
          if (rec.sandboxBadge.parentNode !== rec.bar) rec.bar.appendChild(rec.sandboxBadge);
        }
      } else if (rec.sandboxBadge) {
        try { rec.sandboxBadge.remove?.(); } catch (_) {}
        rec.sandboxBadge = null;
      }
    }

    function isDualSwitchFilePath(filePath) {
      const ext = getFileExt(filePath);
      return Boolean(ext && (AUTO_PREVIEW_EXTS.has(ext) || AUX_DUAL_SWITCH_EXTS.has(ext)));
    }

    function isAutoPreviewAuxShell(shell) {
      if (!isValidAuxShell(shell)) return false;
      if (!findClosest(shell, AUX_PANE_ANCHOR_SEL)) return false;
      if (findClosest(shell, '[data-testid="csv-file-viewer"], video, [data-testid="artifact-view"]')) return false;
      if (shell.querySelector?.('[data-testid="conversation-view"], aside, .agy-home, [data-testid="csv-file-viewer"], video, [data-testid="artifact-view"]')) return false;
      const rawRef = extractAuxFileRef(shell);
      if (!rawRef) return false;
      return isDualSwitchFilePath(parseFileUriToPath(rawRef).filePath);
    }

    function unmountSingleAuxSwitch(rec) {
      if (!rec) return;
      rec.gen += 1;
      try { auxResizeObserver?.unobserve?.(rec.hostEl); } catch (_) {}
      try { rec.layer?.remove?.(); } catch (_) {}
      auxSwitchByHost.delete(rec.hostEl);
      auxSwitchByView.delete(rec.viewEl);
      rec.sandboxBadge = null;
      rec.noticeEl = null;
      mountedAuxSwitches.delete(rec);
      if (!mountedAuxSwitches.size) {
        cancelAuxLayoutSync();
        if (auxResizeObserver) { try { auxResizeObserver.disconnect(); } catch (_) {} auxResizeObserver = null; }
      }
    }

    function hasHostUnsupportedState(viewEl, hostEl) {
      const root = hostEl || viewEl;
      if (!root) return false;
      const tid = String(viewEl?.getAttribute?.('data-testid') || '');
      if (
        viewEl?.isConnected &&
        (tid === 'binary-file-no-preview' ||
          tid === 'artifact-pdf-no-preview' ||
          viewEl.hasAttribute?.('data-omni-aux-error') ||
          viewEl.hasAttribute?.('data-omni-aux-file'))
      ) {
        return true;
      }
      if (root.querySelector?.(AUX_FILE_VIEW_SELECTOR)) return true;
      return matchesShallowHostError(root);
    }

async function maybeAutoActivateAux(rec) {
if (isRemote()) return;
const opGen = rec.gen;
if (hasHostUnsupportedState(rec.viewEl, rec.hostEl)) {
if (rec.activeMode === 'workbench' && rec.iframe && getServerMeta()?.baseUrl && getServerMeta()?.token) {
const nextSrc = buildViewerUrl(getServerMeta(), { filePath: rec.filePath, kind: detectPreviewKind(rec.filePath), embed: 'aux' });
if (rec.iframe.src !== nextSrc) { rec.iframe.removeAttribute('data-wb-ready'); rec.iframe.src = nextSrc; }
pushWorkbenchSyncToIframe(rec.iframe, { filePath: rec.filePath });
} else {
await rec.switchMode(true, { auto: true, gen: opGen });
}
return;
}
if (!isAutoPreviewFilePath(rec.filePath)) return;
let size = readSyncFileSizeHint(rec.viewEl, rec.hostEl);
if (size === null) {
size = await resolveAutoPreviewFileSize(rec, opGen);
if (isRecStale(rec, opGen) || rec.userToggled) return;
}
rec.fileSize = size;
if (size !== null && size > AUTO_PREVIEW_MAX_BYTES) {
rec.sizeBlocked = true;
if (rec.activeMode === 'workbench') await rec.switchMode(false, { auto: true, gen: opGen });
else syncAuxBarUi(rec, getStrings());
return;
}
rec.sizeBlocked = false;
await rec.switchMode(true, { auto: true, gen: opGen });
}

function reconcileMountedAuxSwitches() {
if (!mountedAuxSwitches.size) return;
for (const rec of Array.from(mountedAuxSwitches)) {
if (!rec.hostEl || !rec.hostEl.isConnected) {
unmountSingleAuxSwitch(rec);
continue;
}
const hostUnsupported = hasHostUnsupportedState(rec.viewEl, rec.hostEl);
if (!hostUnsupported && rec.hostEl.querySelector?.('[data-testid="csv-file-viewer"], video')) {
unmountSingleAuxSwitch(rec);
continue;
}
const curRaw = extractAuxFileRef(rec.hostEl) || extractAuxFileRef(rec.viewEl);
if (!curRaw) continue;
const curPath = parseFileUriToPath(curRaw).filePath;
if (curPath && curPath !== rec.filePath) {
const nextExt = getFileExt(curPath);
const keepUnsupported = Boolean(nextExt && AUX_SWITCHABLE_EXTS.has(nextExt) && hostUnsupported);
const keepAutoPreview = Boolean(nextExt && (AUTO_PREVIEW_EXTS.has(nextExt) || AUX_DUAL_SWITCH_EXTS.has(nextExt)) && isAutoPreviewAuxShell(rec.hostEl));
if (keepUnsupported || keepAutoPreview) {
rec.filePath = curPath;
rec.userToggled = false;
rec.sizeBlocked = false;
rec.fileSize = null;
rec.gen += 1;
syncAuxBarUi(rec, getStrings());
void maybeAutoActivateAux(rec);
} else {
unmountSingleAuxSwitch(rec);
}
}
}
if (mountedAuxSwitches.size) syncAllAuxLayerRects();
}

function collectAuxCandidateViews(scopeEl) {
const seen = new Set();
const candidates = [];
const pushUnique = (el) => {
if (el && el.nodeType === 1 && !seen.has(el)) { seen.add(el); candidates.push(el); }
};
if (typeof scopeEl.matches === 'function' && scopeEl.matches(AUX_FILE_VIEW_SELECTOR)) pushUnique(scopeEl);
for (const el of scopeEl.querySelectorAll(AUX_FILE_VIEW_SELECTOR)) pushUnique(el);

const shellPool = new Set();
if (scopeEl !== D.body && scopeEl !== D.documentElement) {
const ancShell = findClosest(scopeEl, '.relative.h-full.w-full');
if (isValidAuxShell(ancShell)) shellPool.add(ancShell);
}
for (const sh of scopeEl.querySelectorAll('.relative.h-full.w-full')) {
if (isValidAuxShell(sh)) shellPool.add(sh);
}

const autoShells = [];
for (const sh of shellPool) {
if (sh.querySelector?.(AUX_FILE_VIEW_SELECTOR)) continue;
if (matchesShallowHostError(sh)) pushUnique(sh);
else if (isAutoPreviewAuxShell(sh)) autoShells.push(sh);
}
for (const sh of autoShells) {
if (!autoShells.some((other) => other !== sh && isNodeAncestorOf(sh, other))) pushUnique(sh);
}
return candidates;
}

function decorateAuxUnsupportedViews(scopeEl) {
if (isRemote()) {
for (const rec of Array.from(mountedAuxSwitches)) unmountSingleAuxSwitch(rec);
return;
}
if (!D || !scopeEl || typeof scopeEl.querySelectorAll !== 'function') return;
reconcileMountedAuxSwitches();
      const candidates = collectAuxCandidateViews(scopeEl);
      for (const viewEl of candidates) {
if (hasMountedAuxAncestor(viewEl)) continue;
const rawAttr = extractAuxFileRef(viewEl);
if (!rawAttr) continue;
const { filePath } = parseFileUriToPath(rawAttr);
const ext = getFileExt(filePath);
if (!ext || !AUX_SWITCHABLE_EXTS.has(ext)) continue;
const hostEl = resolveAuxMountHost(viewEl);
if (auxSwitchByHost.has(hostEl) || hasMountedAuxAncestor(hostEl)) continue;
const portal = getAuxPortal();
if (!portal) continue;
const layer = markNoTranslate(D.createElement('div'));
layer.className = 'ag-omni-aux-layer';
layer.setAttribute('data-testid', 'ag-omni-aux-layer');
layer.setAttribute('data-ag-prism-omni-owned', '1');
if (layer.style) {
layer.style.position = 'fixed';
layer.style.display = 'flex';
layer.style.flexDirection = 'column';
layer.style.pointerEvents = 'none';
layer.style.overflow = 'hidden';
}
const bar = markNoTranslate(D.createElement('div'));
bar.className = 'ag-omni-aux-bar';
bar.setAttribute('data-testid', 'ag-omni-aux-switcher');
bar.setAttribute('data-ag-prism-omni-owned', '1');
if (bar.style) bar.style.pointerEvents = 'auto';
const btnWb = D.createElement('button');
btnWb.type = 'button'; btnWb.className = 'ag-omni-btn';
const btnRaw = D.createElement('button');
btnRaw.type = 'button'; btnRaw.className = 'ag-omni-btn';
btnRaw.setAttribute('data-active', '1');
bar.appendChild(btnWb); bar.appendChild(btnRaw);
layer.appendChild(bar);
portal.appendChild(layer);
const rec = {
viewEl, hostEl, layer, bar, btnWb, btnRaw,
sandboxBadge: null, noticeEl: null, iframe: null,
filePath, activeMode: 'raw', userToggled: false, sizeBlocked: false, fileSize: null, gen: 1,
};
syncAuxBarUi(rec, getStrings());
const switchMode = async (toWorkbench, opts = {}) => {
const isAuto = Boolean(opts.auto);
const opGen = opts.gen ?? rec.gen;
if (!isAuto) rec.userToggled = true;
if (toWorkbench) {
const meta = await ensureServerMeta();
if (isRecStale(rec, opGen)) return;
if (isAuto && rec.userToggled) return;
if (!meta) { if (!isAuto) void openFile(rec.filePath, { mode: 'workbench' }); return; }
btnWb.setAttribute('data-active', '1');
btnRaw.removeAttribute('data-active');
rec.activeMode = 'workbench';
rec.layer.setAttribute('data-active-mode', 'workbench');
if (!rec.iframe) {
const ifr = markNoTranslate(D.createElement('iframe'));
ifr.className = 'ag-omni-aux-overlay';
ifr.setAttribute('data-testid', 'ag-omni-aux-iframe');
ifr.setAttribute('data-ag-prism-omni-owned', '1');
ifr.setAttribute('referrerpolicy', 'no-referrer');
ifr.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms');
if (ifr.style) {
ifr.style.backgroundColor = 'var(--ag-cs-tonal-0,var(--background,#0B0B0E))';
ifr.style.opacity = '1';
ifr.style.pointerEvents = 'auto';
}
ifr.addEventListener('load', () => {
if (!mountedAuxSwitches.has(rec)) return;
pushWorkbenchSyncToIframe(ifr, { filePath: rec.filePath });
if (!ifr.hasAttribute('data-wb-ready')) ifr.setAttribute('data-wb-ready', '1');
});
rec.iframe = ifr;
rec.layer.appendChild(ifr);
}
const nextSrc = buildViewerUrl(meta, { filePath: rec.filePath, kind: detectPreviewKind(rec.filePath), embed: 'aux' });
rec.iframe.hidden = false;
if (rec.iframe.style) {
rec.iframe.style.opacity = '1';
rec.iframe.style.pointerEvents = 'auto';
rec.iframe.style.backgroundColor = 'var(--ag-cs-tonal-0,var(--background,#0B0B0E))';
}
if (rec.iframe.src !== nextSrc) { rec.iframe.removeAttribute('data-wb-ready'); rec.iframe.src = nextSrc; }
pushWorkbenchSyncToIframe(rec.iframe, { filePath: rec.filePath });
syncAuxBarUi(rec, getStrings());
syncAllAuxLayerRects();
} else {
btnRaw.setAttribute('data-active', '1');
btnWb.removeAttribute('data-active');
rec.activeMode = 'raw';
rec.layer.removeAttribute('data-active-mode');
if (rec.iframe) {
rec.iframe.hidden = true;
if (rec.iframe.style) rec.iframe.style.pointerEvents = 'none';
}
syncAuxBarUi(rec, getStrings());
}
};
rec.switchMode = switchMode;
btnWb.addEventListener('click', () => void switchMode(true));
btnRaw.addEventListener('click', () => void switchMode(false));
auxSwitchByHost.set(hostEl, rec);
auxSwitchByView.set(viewEl, rec);
mountedAuxSwitches.add(rec);
try { ensureAuxResizeObserver()?.observe?.(hostEl); } catch (_) {}
syncAllAuxLayerRects();
void maybeAutoActivateAux(rec);
}
}
    function disconnectAuxObserver() {
      if (auxResizeObserver) { try { auxResizeObserver.disconnect(); } catch (_) {} auxResizeObserver = null; }
    }
    return { syncAllAuxLayerRects, cancelAuxLayoutSync, scheduleAuxLayoutSync, syncAuxBarUi, unmountSingleAuxSwitch, decorateAuxUnsupportedViews, disconnectAuxObserver };
  }
  return { createOmniAuxOverlay };
});
