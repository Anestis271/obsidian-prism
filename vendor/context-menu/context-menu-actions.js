// Obsidian Prism -- Ch16 Restored Flat File/Link/Diff Actions (vendor/context-menu/context-menu-actions.js)
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const getOmni = (win, env) => env?.omni || win?.__agPrismOmni || G.__agPrismOmni || null;

  function cleanFileRef(raw) {
    const s = str(raw);
    if (!s) return '';
    if (!/^file:\/\//i.test(s)) return s;
    try {
      let p = decodeURIComponent(s.replace(/^file:\/\//i, ''));
      if (/^\/[A-Za-z]:/.test(p)) p = p.slice(1);
      return p;
    } catch {
      return s.replace(/^file:\/\//i, '');
    }
  }

  function resolveTargetRef(ctx) {
    return str(ctx?.uri || ctx?.filePath || ctx?.href || ctx?.rawUri || ctx?.label);
  }

  function stripLineSuffix(p) {
    return String(p || '').replace(/(?::\d+(?::\d+)?|#L\d+(?:C\d+)?(?:-L?\d+(?:C\d+)?)?)$/i, '');
  }

  function computeFallbackRel(absPath, doc) {
    const clean = cleanFileRef(absPath).replace(/\\/g, '/');
    const rootAttr = str(doc?.documentElement?.getAttribute?.('data-workspace-root') || doc?.body?.getAttribute?.('data-workspace-root'));
    if (rootAttr) {
      const nr = rootAttr.replace(/\\/g, '/').replace(/\/+$/, '');
      if (clean.toLowerCase().startsWith(nr.toLowerCase() + '/')) return clean.slice(nr.length + 1);
    }
    return clean;
  }

  async function resolveAbsPath(rawRef, omni) {
    const raw = cleanFileRef(rawRef);
    if (!raw) return '';
    if (typeof omni?.resolvePath === 'function') {
      try {
        const res = await omni.resolvePath(stripLineSuffix(raw));
        const resolved = str(res?.resolvedPath || res?.path || (typeof res === 'string' ? res : ''));
        if (resolved) return resolved;
      } catch {}
    }
    return raw;
  }

  async function copyPath(ctx, mode, deps) {
    const { doc, win, env, t, copyWithToast } = deps;
    const omni = getOmni(win, env);
    const rawRef = resolveTargetRef(ctx);
    const abs = await resolveAbsPath(rawRef, omni);
    let out = abs;
    if (mode === 'rel') {
      if (typeof omni?.toRelativePath === 'function') {
        try { out = str(omni.toRelativePath(abs || rawRef)) || computeFallbackRel(abs || rawRef, doc); } catch { out = computeFallbackRel(abs || rawRef, doc); }
      } else {
        out = computeFallbackRel(abs || rawRef, doc);
      }
    }
    return copyWithToast(win, out, env, t('copied'), t('copyFailedToast'));
  }

  function openSidebarTarget(ctx, rawRef, omni) {
    if (typeof omni?.openFile === 'function' && rawRef) {
      return omni.openFile(rawRef, { target: 'workbench' });
    }
    if (typeof ctx?.node?.click === 'function') {
      ctx.node.click();
      return true;
    }
    return false;
  }

  function openEditorTarget(ctx, rawRef, omni) {
    if (typeof ctx?.node?.click === 'function') {
      ctx.node.click();
      return true;
    }
    if (typeof omni?.openExternal === 'function' && rawRef) {
      return omni.openExternal(stripLineSuffix(cleanFileRef(rawRef)));
    }
    return false;
  }

  function mentionTarget(ctx, rawRef, omni, quoteToComposer, env, doc) {
    const clean = cleanFileRef(rawRef);
    if (typeof omni?.insertFileMention === 'function' && clean) {
      return Boolean(omni.insertFileMention(stripLineSuffix(clean)));
    }
    return quoteToComposer(clean || ctx?.label || '', env, doc);
  }

  function buildFileChipFlatMenu(ctx, deps) {
    const { doc, win, env, t, quoteToComposer } = deps;
    const omni = getOmni(win, env);
    const rawRef = resolveTargetRef(ctx);
    const clean = cleanFileRef(rawRef);
    return [
      { id: 'openInSidebar', icon: 'openInSidebar', label: t('openInSidebar'), run: () => openSidebarTarget(ctx, rawRef, omni) },
      { id: 'openInEditor', icon: 'openInEditor', label: t('openInEditor'), run: () => openEditorTarget(ctx, rawRef, omni) },
      { id: 'openExternalRun', icon: 'play', label: t('openExternalRun'), run: () => (omni?.openExternal ? omni.openExternal(stripLineSuffix(clean)) : win?.open?.(ctx.uri || clean, '_blank', 'noopener,noreferrer')) },
      { id: 'revealFolder', icon: 'revealFolder', label: t('revealFolder'), run: () => (omni?.revealInFolder ? omni.revealInFolder(stripLineSuffix(clean), ctx.rawUri || ctx.uri) : openSidebarTarget(ctx, rawRef, omni)) },
      { separator: true },
      { id: 'copyFilePath', icon: 'copy', label: t('copyFilePath'), run: () => copyPath(ctx, 'abs', deps) },
      { id: 'copyRelPath', icon: 'relPath', label: t('copyRelPath'), run: () => copyPath(ctx, 'rel', deps) },
      { id: 'mentionInChat', icon: 'atSign', label: t('mentionInChat'), run: () => mentionTarget(ctx, rawRef, omni, quoteToComposer, env, doc) },
    ];
  }

  function buildDiffChipFlatMenu(ctx, deps) {
    const { doc, win, env, t, quoteToComposer, openTurnAllDiffs } = deps;
    const omni = getOmni(win, env);
    const rawRef = resolveTargetRef(ctx);
    const clean = cleanFileRef(rawRef);
    return [
      { id: 'openTurnDiff', icon: 'diff', label: t('openTurnDiff'), run: () => openTurnAllDiffs(ctx, env) },
      { id: 'toggleDiff', icon: 'togglePreviewSource', label: ctx.isExpanded ? t('collapseDiff') : t('expandDiff'), run: () => ctx.node?.click?.() },
      { id: 'openInSidebar', icon: 'openInSidebar', label: t('openInSidebar'), run: () => openSidebarTarget(ctx, rawRef, omni) },
      { id: 'revealFolder', icon: 'revealFolder', label: t('revealFolder'), run: () => (omni?.revealInFolder ? omni.revealInFolder(stripLineSuffix(clean), ctx.rawUri || ctx.uri) : openSidebarTarget(ctx, rawRef, omni)) },
      { separator: true },
      { id: 'copyFilePath', icon: 'copy', label: t('copyFilePath'), run: () => copyPath(ctx, 'abs', deps) },
      { id: 'copyRelPath', icon: 'relPath', label: t('copyRelPath'), run: () => copyPath(ctx, 'rel', deps) },
      { id: 'mentionInChat', icon: 'atSign', label: t('mentionInChat'), run: () => mentionTarget(ctx, rawRef, omni, quoteToComposer, env, doc) },
    ];
  }

  function safeHttpUrl(raw) {
    const s = str(raw);
    if (!/^https?:\/\/\S/i.test(s)) return '';
    const UrlCtor = G?.URL || (typeof URL === 'function' ? URL : null);
    if (!UrlCtor) return s;
    try {
      const u = new UrlCtor(s);
      return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : '';
    } catch {
      return '';
    }
  }

  function buildWebLinkFlatMenu(ctx, deps) {
    const { win, env, t, copyWithToast } = deps;
    const omni = getOmni(win, env);
    const url = safeHttpUrl(ctx?.href || ctx?.uri || ctx?.label);
    if (!url) return [];
    const mdTitle = str(ctx?.label || ctx?.selectedText) || url;
    return [
      { id: 'openInBuiltinBrowser', icon: 'globe', label: t('openInBuiltinBrowser'), run: () => (omni?.openInBuiltinBrowser ? omni.openInBuiltinBrowser(url) : (env.onAuxAction ? env.onAuxAction('open-link', ctx) : ctx.node?.click?.())) },
      { id: 'openInSystemBrowser', icon: 'openExternal', label: t('openInSystemBrowser'), run: () => (omni?.openExternal ? omni.openExternal(url) : win?.open?.(url, '_blank', 'noopener,noreferrer')) },
      { separator: true },
      { id: 'copyLink', icon: 'copy', label: t('copyLink'), run: () => copyWithToast(win, url, env, t('copied'), t('copyFailedToast')) },
      { id: 'copyMarkdownLink', icon: 'markdown', label: t('copyMarkdownLink'), run: () => copyWithToast(win, '[' + mdTitle + '](' + url + ')', env, t('copied'), t('copyFailedToast')) },
    ];
  }

  const api = {
    cleanFileRef, resolveTargetRef, safeHttpUrl, buildFileChipFlatMenu, buildDiffChipFlatMenu, buildWebLinkFlatMenu,
  };
  G.__agPrismContextMenuActions = api;
  if (typeof window !== 'undefined' && window && window !== G) window.__agPrismContextMenuActions = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
