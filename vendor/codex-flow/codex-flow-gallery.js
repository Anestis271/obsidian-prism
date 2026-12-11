// Obsidian Prism -- Ch27 Inline Image Gallery & Frosted Glass Lightbox (vendor/codex-flow/codex-flow-gallery.js)
// Zero disk-path leakage in DOM (opaque 128-bit mediaId only), <360,000 px blob thumbs (bypasses Ch26), 0 innerHTML.
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const PORTAL_ID = 'ag-prism-overlay-portal';
  const MAX_VISIBLE_THUMBS = 6;
  const AUTO_EXPAND_RECENT_TURNS = 2;
  const THUMB_MAX_DIM = 320;
  const MAX_THUMB_PIXELS = 340000;
  const RPC_TIMEOUT_MS = 5500;
  const MAX_CACHE = 128;
  const IMAGE_EXT_RE = /\.(?:png|jpe?g|webp|gif|bmp|avif|svg)(?:$|[?#])/i;
  const BARE_IMG_RE = /(?:[A-Za-z]:[\\/][^\s<>"'|?*:\r\n]+\.(?:png|jpe?g|webp|gif|bmp|avif|svg)|(?<![A-Za-z0-9_@:/.-])(?:\.{1,2}\/|~\/|\/(?![\/\s])|[A-Za-z0-9_.-]+\/)(?:[A-Za-z0-9_.-]+\/)*[A-Za-z0-9_.-]+\.(?:png|jpe?g|webp|gif|bmp|avif|svg))(?=$|[\s.,;:!?)\]>"'`])/gi;
  const SVG_EXT_RE = /\.svg(?:$|[?#])/i;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const NO_TR = [['translate', 'no'], ['data-no-translate', 'true'], ['data-ag-localization-skip', 'true'], ['data-agy-no-translate', 'true'], ['data-antigravity-zh-skip', '1'], ['data-ag-no-i18n', ''], ['data-agi18n-ignore', 'true'], ['data-ag-owned', '1']];
  const ICONS = {
    img: ['M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z', 'M8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z', 'M21 15l-5-5L5 21'],
    chev: ['M6 9l6 6 6-6'], close: ['M18 6L6 18', 'M6 6l12 12'],
    ext: ['M15 3h6v6', 'M10 14L21 3', 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6'],
    prev: ['M15 18l-6-6 6-6'], next: ['M9 18l6-6-6-6'], plus: ['M12 5v14', 'M5 12h14'],
    minus: ['M5 12h14'], quote: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
    copy: ['M9 9h11v11H9z', 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'],
    folder: ['M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z'],
    check: ['M20 6L9 17l-5-5'],
  };

  const isFn = (v) => typeof v === 'function';
  const isStr = (v) => typeof v === 'string';
  const isObj = (v) => Boolean(v && typeof v === 'object');
  const stopEv = (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); };
  const markOwned = (el) => { if (isFn(el?.setAttribute)) for (let i = 0; i < NO_TR.length; i++) el.setAttribute(NO_TR[i][0], NO_TR[i][1]); return el; };

  function safeBasename(raw) {
    const clean = String(raw || '').split(/[?#]/)[0].replace(/\\/g, '/').replace(/\/+$/, '');
    const parts = clean.split('/');
    return (parts[parts.length - 1] || 'image').slice(0, 96);
  }

  function normalizePathUri(raw) {
    if (!isStr(raw)) return '';
    let s = raw.trim();
    if (!s) return '';
    if (/^(?:file|vscode-file|antigravity-ide):/i.test(s)) {
      s = s.replace(/^(?:file|vscode-file|antigravity-ide):\/\/(?:file\/)?/i, '');
      try { s = decodeURIComponent(s); } catch {}
      if (/^\/[A-Za-z]:/.test(s)) s = s.slice(1);
    }
    return s.split(/[?#]/)[0];
  }

  function canonPathKey(p) {
    return normalizePathUri(p).replace(/\\/g, '/').replace(/^([A-Za-z]):/, (_, d) => d.toLowerCase() + ':');
  }

  function isLocalImagePath(raw) {
    const s = normalizePathUri(raw);
    return Boolean(s && !/^(?:https?|data|blob):/i.test(s) && IMAGE_EXT_RE.test(s));
  }

  function mkSvg(doc, paths, sz = 14) {
    if (!isFn(doc?.createElementNS)) return doc.createElement('span');
    const svg = doc.createElementNS(SVG_NS, 'svg');
    for (const [k, v] of [['width', sz], ['height', sz], ['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '1.65'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']]) {
      svg.setAttribute(k, String(v));
    }
    for (let i = 0; i < paths.length; i++) {
      const p = doc.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', paths[i]);
      svg.appendChild(p);
    }
    return svg;
  }

  function base64ToBlob(b64, mimeType, win) {
    try {
      const atobFn = win?.atob || (typeof atob === 'function' ? atob : null);
      const BlobCtor = win?.Blob || (typeof Blob === 'function' ? Blob : null);
      if (!atobFn || !BlobCtor) return null;
      const bin = atobFn(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new BlobCtor([bytes], { type: mimeType || 'image/png' });
    } catch { return null; }
  }

  function createCodexFlowGallery(opts = {}) {
    const win = opts.win || opts.window || (typeof window !== 'undefined' ? window : G);
    const doc = opts.doc || opts.document || win?.document || (typeof document !== 'undefined' ? document : null);
    const i18n = opts.i18n || G.__agPrismCodexFlowI18n || (typeof module === 'object' && typeof require === 'function' ? require('./codex-flow-i18n.js') : null);
    const getLang = isFn(opts.getLang) ? opts.getLang : () => (i18n ? i18n.resolveLang(doc, win, opts.config) : 'en');
    const tr = (k, v) => (i18n ? i18n.t(getLang(), k, v) : k);

    let dead = false, reqSeq = 1, lastCascadeId = '', lightboxCleanup = null;
    const pendingRpc = new Map(), mediaCache = new Map(), registeredIds = new Set(), trackedBlobs = new Set(), turnState = new WeakMap();

    const mk = (tag, cls, txt) => {
      const el = doc.createElement(tag);
      if (cls) el.className = cls;
      if (txt != null) el.textContent = String(txt);
      return el;
    };
    const mkBtn = (cls, label, icon, sz, onClick) => {
      const b = mk('button', cls);
      b.type = 'button';
      if (label) { b.setAttribute('title', label); b.setAttribute('aria-label', label); }
      if (icon) b.appendChild(mkSvg(doc, ICONS[icon], sz || 13));
      if (onClick) b.addEventListener('click', (ev) => { stopEv(ev); onClick(ev); });
      return b;
    };

    function createTrackedBlobUrl(blob) {
      const U = win?.URL || (typeof URL !== 'undefined' ? URL : null);
      if (!blob || !isFn(U?.createObjectURL)) return '';
      try { const u = U.createObjectURL(blob); if (u) trackedBlobs.add(u); return u; } catch { return ''; }
    }
    function revokeAllBlobs() {
      const U = win?.URL || (typeof URL !== 'undefined' ? URL : null);
      if (isFn(U?.revokeObjectURL)) for (const u of trackedBlobs) try { U.revokeObjectURL(u); } catch {}
      trackedBlobs.clear();
    }
    function onRpcResolve(reqId, resultObj) {
      const entry = pendingRpc.get(reqId);
      if (!entry) return;
      pendingRpc.delete(reqId);
      if (entry.timer) clearTimeout(entry.timer);
      try { entry.resolve(resultObj || null); } catch {}
    }
    if (win) try { win.__agPrismCodexMediaResolve = onRpcResolve; } catch {}

    function callMediaRpc(payload) {
      if (dead || !isFn(win?.__agPrismCodexMediaRpc)) return Promise.resolve(null);
      try { win.__agPrismCodexMediaResolve = onRpcResolve; } catch {}
      const reqId = reqSeq++;
      return new Promise((resolve) => {
        const timer = setTimeout(() => { if (pendingRpc.delete(reqId)) resolve({ ok: false, error: 'timeout' }); }, RPC_TIMEOUT_MS);
        pendingRpc.set(reqId, { resolve, timer });
        try { win.__agPrismCodexMediaRpc(JSON.stringify({ reqId, ...payload })); }
        catch { const h = pendingRpc.get(reqId); if (h) { pendingRpc.delete(reqId); clearTimeout(h.timer); } resolve({ ok: false, error: 'rpc_error' }); }
      });
    }

    function revokeRegisteredMedia() {
      if (!registeredIds.size) return;
      const ids = [...registeredIds];
      registeredIds.clear();
      mediaCache.clear();
      if (isFn(win?.__agPrismCodexMediaRpc)) {
        try { win.__agPrismCodexMediaRpc(JSON.stringify({ reqId: reqSeq++, action: 'revoke', mediaIds: ids })); } catch {}
      }
    }

    function checkConversationSwitch() {
      let cid = '';
      try { cid = String(win?.__agPrismHostLsBridge?.readCascadeId?.() || ''); } catch {}
      if (!cid) try { cid = String(doc?.querySelector?.('[data-cascade-id]')?.getAttribute?.('data-cascade-id') || ''); } catch {}
      if (cid && lastCascadeId && cid !== lastCascadeId) { closeLightbox(); revokeAllBlobs(); revokeRegisteredMedia(); }
      if (cid) lastCascadeId = cid;
      return cid;
    }

    function extractMetaCandidates(meta) {
      const out = [];
      if (!isObj(meta)) return out;
      const wsRoot = isStr(meta.workspaceRoot) ? meta.workspaceRoot : '';
      const cid = isStr(meta.cascadeId) ? meta.cascadeId : '';
      for (const k of ['absolutePathUri', 'uri', 'filePath', 'path', 'screenshotUri', 'screenshotPath']) {
        if (isLocalImagePath(meta[k])) out.push({ kind: 'path', path: normalizePathUri(meta[k]), workspaceRoot: wsRoot, cascadeId: cid });
      }
      if (Array.isArray(meta.uris)) {
        for (const u of meta.uris) if (isLocalImagePath(u)) out.push({ kind: 'path', path: normalizePathUri(u), workspaceRoot: wsRoot, cascadeId: cid });
      }
      if (Array.isArray(meta.media)) {
        for (const m of meta.media) {
          if (!isObj(m)) continue;
          if (isLocalImagePath(m.uri)) out.push({ kind: 'path', path: normalizePathUri(m.uri), workspaceRoot: wsRoot, cascadeId: cid });
          else if (isStr(m.data) && m.data.length > 16) out.push({ kind: 'inline', mimeType: String(m.mimeType || 'image/png'), data: m.data, name: safeBasename(m.uri || 'generated.png') });
        }
      }
      const gm = meta.generatedMedia;
      if (isObj(gm)) {
        if (isLocalImagePath(gm.uri)) out.push({ kind: 'path', path: normalizePathUri(gm.uri), workspaceRoot: wsRoot, cascadeId: cid });
        if (Array.isArray(gm.uris)) for (const u of gm.uris) if (isLocalImagePath(u)) out.push({ kind: 'path', path: normalizePathUri(u), workspaceRoot: wsRoot, cascadeId: cid });
      }
      const inl = meta.inlineData || gm?.inlineData;
      if (isObj(inl) && isStr(inl.data) && inl.data.length > 16) {
        out.push({ kind: 'inline', mimeType: String(inl.mimeType || 'image/png'), data: inl.data, name: String(inl.name || 'generated.png') });
      }
      return out;
    }

    const USER_MEDIA_EXCL = '[data-testid="user-message-media-scroll"],[data-testid="user-message"],[data-testid="user-message-bubble"]';
    const isInUserZone = (el) => Boolean(el?.closest?.(USER_MEDIA_EXCL));

    function resolveFallbackWsRoot(turnEl) {
      let ws = '';
      try { ws = String(win?.__agPrismHostLsBridge?.readTurnMeta?.(turnEl)?.workspaceRoot || '').trim(); } catch {}
      if (!ws) ws = String(doc?.documentElement?.getAttribute?.('data-workspace-root') || '').trim();
      if (!ws) try { ws = String(win?.__agPrismOmni?.getState?.()?.workspaceRoot || '').trim(); } catch {}
      return ws;
    }

    function collectTurnImages(turnEl) {
      if (!turnEl || !isFn(turnEl.querySelectorAll)) return [];
      const items = [], seen = new Set();
      const addUniq = (key, entry) => { if (key && !seen.has(key)) { seen.add(key); items.push(entry); } };
      const bridge = win?.__agPrismHostLsBridge;
      let turnCid = '';
      try { turnCid = String(bridge?.readTurnMeta?.(turnEl)?.cascadeId || '').trim(); } catch {}
      const fallbackWs = resolveFallbackWsRoot(turnEl);
      const addLocalPath = (rawPath, wsRoot, sourceEl, itemCid) => {
        if (!isLocalImagePath(rawPath)) return;
        let p = normalizePathUri(rawPath);
        if (!/^(?:[A-Za-z]:[\\/]|\/)/.test(p) && win?.__agPrismOmni?.resolvePath) {
          try { const r = win.__agPrismOmni.resolvePath(p); if (r?.filePath) p = r.filePath; } catch {}
        }
        addUniq('p:' + canonPathKey(p), { kind: 'path', path: p, workspaceRoot: wsRoot || '', cascadeId: itemCid || turnCid || '', displayName: safeBasename(p), isSvg: SVG_EXT_RE.test(p), sourceEl });
      };
      const stepSel = '[data-testid="view-file-step"],[data-testid="tool-call-row"],[data-ag-tool-row="1"],[data-testid="entity-pill"],button.inline-pill,.inline-pill[data-uri],.inline-pill[title],a[href]';
      const stepNodes = turnEl.querySelectorAll(stepSel);
      for (let i = 0; i < stepNodes.length; i++) {
        const el = stepNodes[i];
        if (!el || el.closest?.('.ag-cf-gallery') || isInUserZone(el)) continue;
        if (el.tagName === 'A') {
          const href = String(el.getAttribute?.('href') || '');
          if (!/^(?:file|vscode-file|antigravity-ide):/i.test(href)) continue;
        }
        let stepCid = turnCid;
        if (bridge && isFn(bridge.readStepMeta)) {
          let meta = null;
          try { meta = bridge.readStepMeta(el); } catch {}
          if (isStr(meta?.cascadeId) && meta.cascadeId) stepCid = meta.cascadeId;
          for (const c of extractMetaCandidates(meta)) {
            if (c.kind === 'path') addLocalPath(c.path, c.workspaceRoot || fallbackWs, el, c.cascadeId || stepCid);
            else addUniq('inl:' + c.data.slice(0, 32) + ':' + c.data.length, { kind: 'inline', mimeType: c.mimeType, data: c.data, displayName: safeBasename(c.name), isSvg: /svg/i.test(c.mimeType), sourceEl: el });
          }
        }
        const rawUri = el.getAttribute?.('data-uri') || el.getAttribute?.('data-path') || el.getAttribute?.('href') || el.getAttribute?.('title') || '';
        addLocalPath(rawUri, fallbackWs, el, stepCid);
      }
      const proseNodes = turnEl.querySelectorAll('[data-testid="planner-response-text"],[data-testid="agent-response"],[data-testid="worked-for-collapsible"],[data-testid="tool-group-collapsible"]');
      for (let i = 0; i < proseNodes.length; i++) {
        const box = proseNodes[i];
        if (!box || box.closest?.('.ag-cf-gallery') || isInUserZone(box)) continue;
        const txt = String(box.textContent || '');
        if (!txt || txt.length > 32000 || !/\.(?:png|jpe?g|webp|gif|bmp|avif|svg)\b/i.test(txt)) continue;
        BARE_IMG_RE.lastIndex = 0;
        let m;
        while ((m = BARE_IMG_RE.exec(txt)) !== null) {
          addLocalPath(m[0], fallbackWs, box, turnCid);
        }
      }
      const imgs = turnEl.querySelectorAll('img');
      for (let i = 0; i < imgs.length; i++) {
        const img = imgs[i];
        if (!img || img.closest?.('.ag-cf-gallery') || isInUserZone(img)) continue;
        const src = String(img.getAttribute?.('src') || img.src || '').trim();
        if (!src || (!src.startsWith('data:image/') && !src.startsWith('blob:') && !src.startsWith('http://127.0.0.1'))) continue;
        let inTarget = false;
        for (let cur = img.parentElement, d = 0; cur && cur !== turnEl && d < 10; cur = cur.parentElement, d++) {
          const tid = String(cur.getAttribute?.('data-testid') || '').toLowerCase();
          if (/generate|media|browser|subagent|screenshot|view-file/.test(tid)) { inTarget = true; break; }
        }
        if (inTarget) addUniq('src:' + src.slice(0, 96) + ':' + src.length, { kind: 'direct', directUrl: src, displayName: safeBasename(img.getAttribute?.('alt') || 'screenshot.png'), isSvg: /^data:image\/svg/i.test(src) || SVG_EXT_RE.test(src), sourceEl: img });
      }
      return items;
    }

    async function fetchBlob(url) {
      const f = win?.fetch || (typeof fetch === 'function' ? fetch : null);
      if (!url || !isFn(f)) return null;
      try { const r = await f(url, { credentials: 'omit' }); return r?.ok ? await r.blob() : null; } catch { return null; }
    }

    async function ensureFullBlobUrl(item) {
      if (!item) return '';
      if (item.fullBlobUrl) return item.fullBlobUrl;
      const url = item.httpUrl;
      if (!url || !/^http:\/\/127\.0\.0\.1/i.test(url)) return item.fullUrl || item.thumbUrl || '';
      const u = createTrackedBlobUrl(await fetchBlob(url));
      if (u) { item.fullBlobUrl = u; item.fullUrl = u; }
      return item.fullUrl || item.thumbUrl || '';
    }

    async function compressToSafeThumbBlobUrl(srcUrl, isSvg, inlineBlob) {
      let blob = inlineBlob || (srcUrl ? await fetchBlob(srcUrl) : null);
      if (isSvg) return (blob ? createTrackedBlobUrl(blob) : '') || srcUrl || '';
      if (!blob) return srcUrl || '';
      const createBmp = win?.createImageBitmap || (typeof createImageBitmap === 'function' ? createImageBitmap : null);
      if (!isFn(createBmp) || !isFn(doc?.createElement)) return createTrackedBlobUrl(blob) || srcUrl;
      let bmp = null;
      try {
        bmp = await createBmp(blob, { resizeWidth: THUMB_MAX_DIM });
        let w = Math.max(1, Math.round(bmp.width || THUMB_MAX_DIM));
        let h = Math.max(1, Math.round(bmp.height || THUMB_MAX_DIM));
        if (w * h > MAX_THUMB_PIXELS) { const sc = Math.sqrt(MAX_THUMB_PIXELS / (w * h)); w = Math.max(1, Math.floor(w * sc)); h = Math.max(1, Math.floor(h * sc)); }
        const cv = doc.createElement('canvas'); cv.width = w; cv.height = h;
        const ctx = isFn(cv.getContext) ? cv.getContext('2d') : null;
        if (!ctx || !isFn(ctx.drawImage) || !isFn(cv.toBlob)) { try { bmp.close?.(); } catch {} return createTrackedBlobUrl(blob) || srcUrl; }
        ctx.drawImage(bmp, 0, 0, w, h);
        try { bmp.close?.(); } catch {}
        bmp = null;
        const tb = await new Promise((res) => { try { cv.toBlob((b) => res(b || null), 'image/webp', 0.86); } catch { res(null); } });
        return createTrackedBlobUrl(tb || blob) || srcUrl;
      } catch {
        try { bmp?.close?.(); } catch {}
        return createTrackedBlobUrl(blob) || srcUrl;
      }
    }

    async function hydrateItem(item, cascadeId) {
      if (item.hydrated) return item;
      if (item.kind === 'inline') {
        const blob = base64ToBlob(item.data, item.mimeType, win);
        item.fullUrl = blob ? createTrackedBlobUrl(blob) : '';
        item.thumbUrl = item.isSvg ? item.fullUrl : await compressToSafeThumbBlobUrl('', false, blob);
        item.mediaId = 'inline-' + (reqSeq++);
        item.hydrated = true;
        return item;
      }
      if (item.kind === 'direct') {
        item.fullUrl = item.directUrl;
        item.thumbUrl = item.isSvg ? item.directUrl : await compressToSafeThumbBlobUrl(item.directUrl, false, null);
        item.mediaId = 'direct-' + (reqSeq++);
        item.hydrated = true;
        return item;
      }
      const effCid = item.cascadeId || cascadeId || '';
      const cacheKey = effCid + '|' + item.path;
      const hit = mediaCache.get(cacheKey);
      if (hit) { Object.assign(item, { mediaId: hit.mediaId, httpUrl: hit.url, fullUrl: hit.thumbUrl || hit.url, thumbUrl: hit.thumbUrl || hit.url, isSvg: hit.isSvg, hydrated: true }); return item; }
      const rpcReq = { action: 'register', paths: [item.path], cascadeId: effCid };
      const wsRoot = item.workspaceRoot || resolveFallbackWsRoot(item.sourceEl);
      if (wsRoot) rpcReq.workspaceRoot = wsRoot;
      const resp = await callMediaRpc(rpcReq);
      const rec = Array.isArray(resp?.items) ? resp.items[0] : null;
      if (!resp?.ok || !rec || rec.ok === false || !rec.mediaId || !rec.url) { item.failed = true; item.hydrated = true; return item; }
      const isSvg = Boolean(rec.isSvg || item.isSvg);
      const thumbUrl = await compressToSafeThumbBlobUrl(rec.url, isSvg, null);
      if (mediaCache.size >= MAX_CACHE) { const fk = mediaCache.keys().next().value; if (fk !== undefined) mediaCache.delete(fk); }
      mediaCache.set(cacheKey, { mediaId: rec.mediaId, url: rec.url, mimeType: rec.mimeType, isSvg, thumbUrl });
      registeredIds.add(rec.mediaId);
      Object.assign(item, { mediaId: rec.mediaId, httpUrl: rec.url, fullUrl: thumbUrl || rec.url, thumbUrl: thumbUrl || rec.url, isSvg, hydrated: true });
      return item;
    }

    function ensurePortal() {
      if (!doc?.body || !isFn(doc.createElement)) return null;
      let p = (isFn(doc.getElementById) ? doc.getElementById(PORTAL_ID) : null) || doc.body.querySelector?.('#' + PORTAL_ID);
      if (!p) {
        p = markOwned(doc.createElement('div'));
        p.id = PORTAL_ID; p.setAttribute('id', PORTAL_ID);
        if (p.style) p.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9990;contain:layout style';
        doc.body.appendChild(p);
      }
      return p;
    }

    function insertQuoteToComposer(item) {
      const prompt = tr('quoteTemplate', { name: item.displayName || 'image' });
      const dom = win?.__agPrismComposerDraftsDom;
      const found = (dom?.findComposer ? dom.findComposer(doc) : null) || (() => {
        const r = doc?.querySelector?.('[data-testid="agent-input-box"]');
        const ed = r?.querySelector?.('[data-lexical-editor="true"],[contenteditable="true"],textarea');
        return ed ? { rootEl: r, editor: ed } : null;
      })();
      if (!found?.editor) return false;
      try { win?.__agPrismStrictInputFocus?.allowReturnFocus?.(doc, found.editor, 280); } catch {}
      if (isFn(dom?.insertNativeQuotePill)) {
        return Boolean(dom.insertNativeQuotePill(win, doc, found.editor, prompt, 'Quote'));
      }
      if (isFn(dom?.appendEditorPlainText)) {
        return Boolean(dom.appendEditorPlainText(win, doc, found.editor, prompt));
      }
      if (dom?.writeEditorPlainText) {
        const prev = isFn(dom.readEditorPlainText) ? dom.readEditorPlainText(found.editor) : '';
        return Boolean(dom.writeEditorPlainText(win, doc, found.editor, prev?.trim() ? prev.replace(/\s+$/, '') + '\n' + prompt : prompt));
      }
      try { if (isStr(found.editor.value)) found.editor.value = prompt; else found.editor.textContent = prompt; return true; } catch { return false; }
    }

    function closeLightbox() {
      if (isFn(lightboxCleanup)) { const fn = lightboxCleanup; lightboxCleanup = null; try { fn(); } catch {} }
    }

    async function copyImageBitmap(item) {
      const src = item?.fullBlobUrl || item?.httpUrl || item?.fullUrl || item?.thumbUrl || '';
      const navClip = win?.navigator?.clipboard, ClipItem = win?.ClipboardItem || (typeof ClipboardItem === 'function' ? ClipboardItem : null);
      if (!src || !isFn(navClip?.write) || !ClipItem) return false;
      try {
        let blob = await fetchBlob(src);
        if (!blob) return false;
        if (blob.type !== 'image/png' && isFn(doc?.createElement)) {
          const createBmp = win?.createImageBitmap || (typeof createImageBitmap === 'function' ? createImageBitmap : null);
          if (isFn(createBmp)) {
            const bmp = await createBmp(blob);
            const cv = doc.createElement('canvas');
            cv.width = Math.max(1, bmp.width || 1);
            cv.height = Math.max(1, bmp.height || 1);
            const ctx = cv.getContext?.('2d');
            if (ctx && isFn(cv.toBlob)) {
              ctx.drawImage(bmp, 0, 0);
              bmp.close?.();
              const png = await new Promise((r) => cv.toBlob((b) => r(b || null), 'image/png'));
              if (png) blob = png;
            } else bmp.close?.();
          }
        }
        await navClip.write([new ClipItem({ 'image/png': blob })]);
        return true;
      } catch { return false; }
    }

    function openLightbox(items, startIdx) {
      if (dead || !doc || !items.length) return;
      closeLightbox();
      const portal = ensurePortal();
      if (!portal) return;

      let idx = Math.max(0, Math.min(items.length - 1, startIdx || 0)), zoom = 1, panX = 0, panY = 0, compareMode = 'off', wipePct = 50, dragState = null;
      const overlay = markOwned(mk('div', 'ag-cf-lightbox'));
      overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-modal', 'true');

      const titleBadge = mk('div', 'ag-cf-lb-title', '');
      overlay.appendChild(titleBadge);

      const topBar = mk('div', 'ag-cf-lb-top');
      const sbBtn = mkBtn('ag-cf-lb-btn', tr('openSidebar'), 'ext', 13, () => {
        const cur = items[idx];
        closeLightbox();
        try {
          if (cur?.path && isFn(win?.__agPrismOmni?.openFile)) void win.__agPrismOmni.openFile(cur.path);
          else cur?.sourceEl?.click?.();
        } catch {}
      });
      sbBtn.appendChild(mk('span', '', tr('openSidebar')));
      topBar.appendChild(sbBtn);
      topBar.appendChild(mkBtn('ag-cf-lb-btn', tr('close'), 'close', 14, closeLightbox));
      overlay.appendChild(topBar);

      const stage = mk('div', 'ag-cf-lb-stage');
      overlay.appendChild(stage);

      const stepIdx = (delta) => { idx = (idx + delta + items.length) % items.length; resetView(); renderStage(); };
      if (items.length > 1) {
        overlay.appendChild(mkBtn('ag-cf-lb-nav is-prev', tr('prevImage'), 'prev', 16, () => stepIdx(-1)));
        overlay.appendChild(mkBtn('ag-cf-lb-nav is-next', tr('nextImage'), 'next', 16, () => stepIdx(1)));
      }

      const hud = mk('div', 'ag-cf-lb-hud');
      hud.setAttribute('data-ag-cs-prism-box', '1');
      hud.setAttribute('data-ag-cs-prism-reflect', 'bottom');
      const zoomLabel = mk('button', 'ag-cf-lb-btn', '100%');
      zoomLabel.type = 'button'; zoomLabel.setAttribute('title', tr('zoomFit'));
      const applyZoom = (nz) => {
        zoom = Math.max(0.25, Math.min(6, Math.round(nz * 100) / 100));
        if (zoom <= 1) { panX = 0; panY = 0; }
        zoomLabel.textContent = Math.round(zoom * 100) + '%';
        const im = stage.querySelector?.('.ag-cf-lb-img');
        if (im?.style) im.style.transform = `translate3d(${panX}px,${panY}px,0) scale(${zoom})`;
      };
      const resetView = () => { zoom = 1; panX = 0; panY = 0; zoomLabel.textContent = '100%'; };
      zoomLabel.addEventListener('click', (ev) => { stopEv(ev); applyZoom(zoom === 1 ? 1.5 : 1); });
      hud.appendChild(mkBtn('ag-cf-lb-btn', tr('zoomOut'), 'minus', 13, () => applyZoom(zoom / 1.25)));
      hud.appendChild(zoomLabel);
      hud.appendChild(mkBtn('ag-cf-lb-btn', tr('zoomIn'), 'plus', 13, () => applyZoom(zoom * 1.25)));

      let cmpBtn = null;
      if (items.length >= 2) {
        hud.appendChild(mk('span', 'ag-cf-lb-sep'));
        cmpBtn = mkBtn('ag-cf-lb-btn', '', null, 13, () => {
          compareMode = compareMode === 'off' ? 'split' : compareMode === 'split' ? 'wipe' : 'off';
          resetView(); renderStage();
        });
        hud.appendChild(cmpBtn);
      }
      hud.appendChild(mk('span', 'ag-cf-lb-sep'));
      const counterEl = mk('span', 'ag-cf-lb-meta', (idx + 1) + ' / ' + items.length);
      hud.appendChild(counterEl);
      hud.appendChild(mk('span', 'ag-cf-lb-sep'));
      const cpBtn = mkBtn('ag-cf-lb-btn', tr('copyImage'), 'copy', 13, async () => {
        const ok = await copyImageBitmap(items[idx]);
        const lbl = cpBtn.querySelector?.('.ag-cf-lb-cp-lbl');
        if (lbl) { lbl.textContent = tr(ok ? 'copiedImage' : 'copyFailed'); setTimeout(() => { if (!dead && lbl.isConnected !== false) lbl.textContent = tr('copyImage'); }, 1400); }
      });
      cpBtn.appendChild(mk('span', 'ag-cf-lb-cp-lbl', tr('copyImage')));
      hud.appendChild(cpBtn);
      const qBtn = mkBtn('ag-cf-lb-btn', tr('quoteAsk'), 'quote', 13, () => { if (items[idx]) insertQuoteToComposer(items[idx]); closeLightbox(); });
      qBtn.appendChild(mk('span', '', tr('quoteAsk')));
      hud.appendChild(qBtn);
      const revBtn = mkBtn('ag-cf-lb-btn', tr('revealFolder'), 'folder', 13, () => {
        const cur = items[idx];
        if (cur?.path) try { win?.__agPrismOmni?.revealInFolder?.(cur.path); } catch {}
      });
      revBtn.appendChild(mk('span', '', tr('revealFolder')));
      hud.appendChild(revBtn);
      overlay.appendChild(hud);

      function renderStage() {
        while (stage.firstChild) stage.removeChild(stage.firstChild);
        const cur = items[idx], nxt = items[(idx + 1) % items.length];
        counterEl.textContent = (idx + 1) + ' / ' + items.length;
        revBtn.hidden = !cur?.path;
        titleBadge.textContent = (compareMode !== 'off' && items.length >= 2) ? `${cur?.displayName || 'A'}  vs  ${nxt?.displayName || 'B'}` : (cur?.displayName || 'image');
        if (cmpBtn) {
          cmpBtn.textContent = tr(compareMode === 'split' ? 'compareSplit' : compareMode === 'wipe' ? 'compareWipe' : 'compareOff');
          cmpBtn.setAttribute('data-active', compareMode === 'off' ? '0' : '1');
        }
        const sA = cur?.fullBlobUrl || cur?.fullUrl || cur?.thumbUrl || '', sB = nxt?.fullBlobUrl || nxt?.fullUrl || nxt?.thumbUrl || '';
        const upgradeImg = (imEl, it) => {
          if (!imEl || !it || it.fullBlobUrl || !it.httpUrl) return;
          ensureFullBlobUrl(it).then((u) => { if (!dead && u && imEl.isConnected !== false) imEl.src = u; });
        };
        if (compareMode === 'split' && items.length >= 2) {
          const w = mk('div', 'ag-cf-lb-split');
          for (const [it, src] of [[cur, sA], [nxt, sB]]) {
            const p = mk('div', 'ag-cf-lb-split-pane'), im = mk('img', '');
            im.src = src; im.alt = it?.displayName || 'image'; p.appendChild(im); w.appendChild(p);
            upgradeImg(im, it);
          }
          stage.appendChild(w);
          return;
        }
        if (compareMode === 'wipe' && items.length >= 2) {
          const wipe = mk('div', 'ag-cf-lb-wipe');
          const bImg = mk('img', 'ag-cf-lb-wipe-base'), oImg = mk('img', 'ag-cf-lb-wipe-over'), rail = mk('div', 'ag-cf-lb-wipe-rail');
          bImg.src = sB; bImg.alt = nxt?.displayName || 'B'; oImg.src = sA; oImg.alt = cur?.displayName || 'A';
          upgradeImg(bImg, nxt); upgradeImg(oImg, cur);
          rail.appendChild(mk('div', 'ag-cf-lb-wipe-knob', '↔'));
          const syncW = (pct) => {
            wipePct = Math.max(4, Math.min(96, pct));
            if (oImg.style) oImg.style.clipPath = `inset(0 ${(100 - wipePct).toFixed(2)}% 0 0)`;
            if (rail.style) rail.style.left = wipePct.toFixed(2) + '%';
          };
          syncW(wipePct);
          rail.addEventListener('pointerdown', (ev) => {
            stopEv(ev);
            dragState = { onMove: (e) => { const r = wipe.getBoundingClientRect?.(); if (r?.width) syncW(((e.clientX - r.left) / r.width) * 100); } };
          });
          wipe.appendChild(bImg); wipe.appendChild(oImg); wipe.appendChild(rail); stage.appendChild(wipe);
          return;
        }
        const im = mk('img', 'ag-cf-lb-img');
        im.src = sA; im.alt = cur?.displayName || 'image';
        upgradeImg(im, cur);
        if (cur?.mediaId) im.setAttribute('data-ag-cf-media-id', cur.mediaId);
        im.addEventListener('pointerdown', (ev) => {
          if (zoom <= 1) return;
          stopEv(ev); im.setAttribute('data-dragging', '1');
          const sx = ev.clientX - panX, sy = ev.clientY - panY;
          dragState = { img: im, onMove: (e) => { panX = e.clientX - sx; panY = e.clientY - sy; if (im.style) im.style.transform = `translate3d(${panX}px,${panY}px,0) scale(${zoom})`; } };
        });
        stage.appendChild(im);
      }

      const onWheel = (ev) => { if (compareMode === 'off') { stopEv(ev); applyZoom(zoom * (ev.deltaY < 0 ? 1.15 : 0.87)); } };
      const onPtrMove = (ev) => { if (dragState?.onMove) dragState.onMove(ev); };
      const onPtrUp = () => { if (dragState?.img) dragState.img.removeAttribute('data-dragging'); dragState = null; };
      const onKey = (ev) => {
        if (ev?.key === 'Escape') { stopEv(ev); closeLightbox(); }
        else if (ev?.key === 'ArrowLeft' && items.length > 1) { stopEv(ev); stepIdx(-1); }
        else if (ev?.key === 'ArrowRight' && items.length > 1) { stopEv(ev); stepIdx(1); }
        else if (ev?.key === '+' || ev?.key === '=') { stopEv(ev); applyZoom(zoom * 1.25); }
        else if (ev?.key === '-') { stopEv(ev); applyZoom(zoom / 1.25); }
        else if (ev?.key === '0') { stopEv(ev); applyZoom(1); }
      };
      overlay.addEventListener('click', (ev) => { if (ev.target === overlay || ev.target === stage) closeLightbox(); });
      overlay.addEventListener('wheel', onWheel, { passive: false });
      win?.addEventListener?.('pointermove', onPtrMove);
      win?.addEventListener?.('pointerup', onPtrUp);
      win?.addEventListener?.('keydown', onKey, true);
      renderStage();
      portal.appendChild(overlay);
      try { win?.__agPrismRim?.mountNewBoxes?.(); } catch {}

      lightboxCleanup = () => {
        win?.removeEventListener?.('pointermove', onPtrMove);
        win?.removeEventListener?.('pointerup', onPtrUp);
        win?.removeEventListener?.('keydown', onKey, true);
        try { overlay.remove(); } catch {}
      };
    }

    function renderTurnGallery(turnEl, state, cascadeId) {
      if (dead || !doc || !turnEl || turnEl.isConnected === false) return;
      const items = state.items;
      if (!items.length) { if (state.rootEl) { try { state.rootEl.remove(); } catch {} state.rootEl = null; } return; }
      if (!state.rootEl || state.rootEl.isConnected === false) {
        state.rootEl = markOwned(mk('div', 'ag-cf-gallery'));
        state.rootEl.setAttribute('data-ag-cf-gallery', '1');
        turnEl.appendChild(state.rootEl);
      }
      const rootEl = state.rootEl;
      while (rootEl.firstChild) rootEl.removeChild(rootEl.firstChild);

      const toggleBtn = mkBtn('ag-cf-gal-toggle', '', 'img', 13, () => {
        state.expanded = !state.expanded; state.userTouched = true;
        renderTurnGallery(turnEl, state, cascadeId);
      });
      toggleBtn.setAttribute('aria-expanded', state.expanded ? 'true' : 'false');
      toggleBtn.appendChild(mk('span', '', tr('galleryCount', { n: items.length })));
      const chev = mkSvg(doc, ICONS.chev, 13); chev.setAttribute('class', 'ag-cf-gal-chev');
      toggleBtn.appendChild(chev);
      rootEl.appendChild(toggleBtn);

      const body = mk('div', 'ag-cf-gal-body');
      if (!state.expanded) { body.hidden = true; body.setAttribute('hidden', ''); rootEl.appendChild(body); return; }

      const grid = mk('div', 'ag-cf-gal-grid');
      const limit = state.showAll ? items.length : Math.min(items.length, MAX_VISIBLE_THUMBS);
      const syncRootVis = () => {
        const vis = items.slice(0, limit);
        rootEl.hidden = Boolean(vis.length && vis.every((it) => it.hydrated) && !vis.some((it) => !it.failed && (it.thumbUrl || it.fullUrl)));
      };
      for (let i = 0; i < limit; i++) {
        const item = items[i];
        const btn = mk('button', 'ag-cf-thumb');
        btn.type = 'button';
        btn.setAttribute('aria-label', item.displayName || 'image');
        btn.setAttribute('title', item.displayName || 'image');
        const mount = () => {
          while (btn.firstChild) btn.removeChild(btn.firstChild);
          if (item.mediaId) btn.setAttribute('data-ag-cf-media-id', item.mediaId);
          if (item.failed || !(item.thumbUrl || item.fullUrl)) { btn.hidden = true; btn.appendChild(mk('span', 'ag-cf-thumb-fallback', tr('imageLoadErr'))); syncRootVis(); return; }
          btn.hidden = false;
          const im = mk('img', '');
          im.src = item.thumbUrl || item.fullUrl; im.alt = item.displayName || 'image';
          im.setAttribute('decoding', 'async'); im.setAttribute('loading', 'lazy');
          btn.appendChild(im);
          btn.appendChild(mk('span', 'ag-cf-thumb-name', item.displayName || 'image'));
          syncRootVis();
        };
        if (item.hydrated) mount();
        else hydrateItem(item, cascadeId).then(() => { if (!dead && btn.isConnected !== false) mount(); });
        btn.addEventListener('click', (ev) => {
          stopEv(ev);
          Promise.all(items.map((it) => hydrateItem(it, cascadeId))).then(() => {
            if (dead) return;
            const valid = items.filter((it) => !it.failed && (it.fullUrl || it.thumbUrl));
            openLightbox(valid, Math.max(0, valid.indexOf(item)));
          });
        });
        grid.appendChild(btn);
      }
      body.appendChild(grid);

      if (items.length > MAX_VISIBLE_THUMBS) {
        const rem = items.length - MAX_VISIBLE_THUMBS;
        const mBtn = mk('button', 'ag-cf-gal-more', state.showAll ? tr('galleryCollapse') : '··· +' + rem);
        mBtn.type = 'button'; mBtn.setAttribute('data-ag-cf-gal-more', '1');
        mBtn.setAttribute('title', state.showAll ? tr('galleryCollapse') : tr('galleryMore', { n: rem }));
        mBtn.addEventListener('click', (ev) => { stopEv(ev); state.showAll = !state.showAll; renderTurnGallery(turnEl, state, cascadeId); });
        body.appendChild(mBtn);
      }
      rootEl.appendChild(body);
    }

    function syncTurns(turns) {
      if (dead || !Array.isArray(turns)) return;
      const cid = checkConversationSwitch();
      for (let i = 0; i < turns.length; i++) {
        const turnEl = turns[i], fromEnd = turns.length - 1 - i;
        const collected = collectTurnImages(turnEl), prev = turnState.get(turnEl);
        if (!collected.length) { if (prev?.rootEl) { try { prev.rootEl.remove(); } catch {} prev.rootEl = null; prev.items = []; prev.sig = ''; } continue; }
        const sig = String(getLang() || 'en') + '::' + collected.map((c) => c.path || c.directUrl || (c.data ? c.data.slice(0, 24) : '')).join('|');
        const defExp = fromEnd < AUTO_EXPAND_RECENT_TURNS;
        if (prev && prev.sig === sig && prev.rootEl?.isConnected !== false) {
          if (!prev.userTouched && prev.expanded !== defExp) { prev.expanded = defExp; renderTurnGallery(turnEl, prev, cid); }
          continue;
        }
        const next = { expanded: prev?.userTouched ? prev.expanded : defExp, showAll: Boolean(prev?.showAll), userTouched: Boolean(prev?.userTouched), sig, rootEl: prev?.rootEl || null, items: collected };
        turnState.set(turnEl, next);
        renderTurnGallery(turnEl, next, cid);
      }
    }

    function destroy() {
      if (dead) return;
      dead = true;
      closeLightbox();
      for (const e of pendingRpc.values()) { if (e?.timer) clearTimeout(e.timer); try { e?.resolve?.(null); } catch {} }
      pendingRpc.clear();
      revokeAllBlobs();
      revokeRegisteredMedia();
      if (win && win.__agPrismCodexMediaResolve === onRpcResolve) try { delete win.__agPrismCodexMediaResolve; } catch {}
      try { doc?.querySelectorAll?.('.ag-cf-gallery')?.forEach?.((n) => n.remove()); } catch {}
    }

    const apiObj = {
      syncTurns, collectTurnImages, openLightbox, closeLightbox, destroy,
      getStats: () => ({ trackedBlobs: trackedBlobs.size, cachedMedia: mediaCache.size, registeredMedia: registeredIds.size, lightboxOpen: Boolean(lightboxCleanup) }),
    };
    const openSingleFromInst = (spec = {}) => {
      const s = isStr(spec) ? { src: spec } : (spec || {}), src = String(s.src || s.node?.currentSrc || s.node?.src || s.node?.getAttribute?.('src') || '').trim();
      if (!src || dead) return false;
      ensureFlowCss(doc, win);
      openLightbox([{ fullUrl: src, thumbUrl: src, displayName: String(s.alt || s.node?.alt || safeBasename(src)), sourceEl: s.node || null }], 0);
      return true;
    };
    activeLightboxOpener = openSingleFromInst;
    return apiObj;
  }

  let activeLightboxOpener = null;
  function ensureFlowCss(doc, win) {
    const css = win?.__agPrismCodexFlowCss || G.__agPrismCodexFlowCss, sid = win?.__agPrismCodexFlowStyleId || G.__agPrismCodexFlowStyleId || 'ag-prism-codex-flow-css';
    if (!css || !doc?.createElement || doc.getElementById?.(sid)) return;
    const st = markOwned(doc.createElement('style'));
    st.id = sid; st.textContent = css;
    (doc.head || doc.documentElement || doc.body)?.appendChild?.(st);
  }
  function openSingle(spec = {}) {
    const s = isStr(spec) ? { src: spec } : (spec || {});
    if (isFn(activeLightboxOpener) && activeLightboxOpener(s)) return true;
    const win = s.win || (typeof window !== 'undefined' ? window : G), doc = s.doc || win?.document || (typeof document !== 'undefined' ? document : null);
    const src = String(s.src || s.node?.currentSrc || s.node?.src || s.node?.getAttribute?.('src') || '').trim();
    if (!doc || !src) return false;
    ensureFlowCss(doc, win);
    const inst = createCodexFlowGallery({ win, doc });
    activeLightboxOpener = (n) => {
      const o = isStr(n) ? { src: n } : (n || {}), u = String(o.src || o.node?.currentSrc || o.node?.src || o.node?.getAttribute?.('src') || '').trim();
      if (!u) return false;
      inst.openLightbox([{ fullUrl: u, thumbUrl: u, displayName: String(o.alt || o.node?.alt || safeBasename(u)), sourceEl: o.node || null }], 0);
      return true;
    };
    return activeLightboxOpener(s);
  }

  const lightboxApi = { openSingle };
  const api = { createCodexFlowGallery, openSingle, safeBasename, isLocalImagePath, MAX_VISIBLE_THUMBS, AUTO_EXPAND_RECENT_TURNS, MAX_THUMB_PIXELS };
  G.__agPrismCodexFlowGallery = api;
  G.__agPrismGalleryLightbox = lightboxApi;
  if (typeof window !== 'undefined' && window && window !== G) {
    window.__agPrismCodexFlowGallery = api;
    window.__agPrismGalleryLightbox = lightboxApi;
  }
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
