// Obsidian Prism -- Ch16 Four-Zone Context Detector & Menu Spec Builder (vendor/context-menu/context-menu-zones.js)
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const COMP_CE = '[data-testid="agent-input-box"] [contenteditable], [data-testid="agent-input-box"] textarea, #antigravity\\.agentSidePanelInputBox [contenteditable], .surface-composer-card [contenteditable], [data-testid="subagent-tab-composer"] [contenteditable], [data-testid="side-question-panel"] [contenteditable], [data-testid="subagent-tab-composer"] textarea';
  const COMP_BOX = '[data-testid="agent-input-box"], #antigravity\\.agentSidePanelInputBox, .surface-composer-card, [data-testid="subagent-tab-composer"]';
  const SIDEBAR_BOX = '[data-testid="conversation-list-sidebar"], [data-testid="sidebar"], .ag-prism-partitions-root';
  const AUX_STRIP = '[data-side-panel-strip]';
  const AUX_TAB = '[role="tab"], [data-tab-id], .agy-aux-tab, [data-ag-vtabs-tab="1"]';
  const AUX_BODY = '[data-side-panel-body], [data-side-panel-focus-scope="true"]';
  const CONV_BOX = '[data-testid="conversation-view"], [data-testid="autoscroll-viewport"], [data-testid="side-question-panel"], [data-testid="subagent-tab-conversation"], [data-testid="side-question-tab-conversation"], .ag-prism-codex-flow';
  const DIFF_SEL = '[data-ag-diff-chip="1"], [data-ag-diff-uri], [data-testid="diff-line-count"], .ag-prism-codex-diff-chip, [data-testid="view-file-step"][data-uri]';
  const FILE_SEL = '[data-testid="entity-pill"], .ag-prism-thought-file-pill, .inline-pill[data-uri], .inline-pill[data-path], .ag-omni-pill[data-omni-kind="path"], .ag-omni-autolink[data-omni-path], [data-omni-file], [data-omni-path], a[href^="file://"], a[data-uri], [data-testid="attached-context-pill"]';
  const LINK_SEL = 'a[href^="http://"], a[href^="https://"], .ag-omni-pill[data-omni-kind="url"], .ag-omni-autolink[data-omni-url]';
  const MSG_SEL = '[data-testid="user-message-bubble"], [data-testid="user-message"], [data-testid="assistant-message"], [data-testid="planner-response-text"], [data-message-id], [data-turn-index], .agy-user-bubble';
  const TURN_SEL = '[data-turn-index], [data-step-index], [data-message-id], [data-testid="user-message-bubble"], [data-testid="assistant-message"], [data-testid="planner-response-text"], .ag-prism-codex-turn';

  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const getDoc = (el, env) => env?.doc || el?.ownerDocument || G.document || null;
  const getWin = (doc, env) => env?.win || doc?.defaultView || (typeof window !== 'undefined' ? window : G);
  const getBridge = (win, env) => env?.bridge || win?.__agPrismHostLsBridge || G.__agPrismHostLsBridge || null;
  const getI18n = (win, env) => env?.i18n || win?.__agPrismContextMenuI18n || G.__agPrismContextMenuI18n || null;
  const getShare = (win, env) => env?.share || win?.__agPrismContextMenuShareCard || win?.__agPrismContextMenuShare || G.__agPrismContextMenuShareCard || G.__agPrismContextMenuShare || null;
  const getDraftDom = (win, env) => env?.draftDom || win?.__agPrismComposerDraftsDom || G.__agPrismComposerDraftsDom || null;
  const getStrictFocus = (win, env) => env?.strictFocus || win?.__agPrismStrictInputFocus || G.__agPrismStrictInputFocus || null;

  const txt = (lang, key, vars, env, win) => {
    const mod = getI18n(win, env);
    return mod?.t ? mod.t(lang, key, vars) : key;
  };

  function resolveLang(doc, win, env) {
    const mod = getI18n(win, env);
    return mod?.resolveLang ? mod.resolveLang(doc, win, env?.cfg) : 'en';
  }

  function isBrowserHoleTarget(target, doc) {
    if (!target || typeof target.closest !== 'function') return false;
    if (target.closest('[data-ag-prism-ctx-menu="1"], .ag-prism-share-backdrop')) return true;
    const tag = String(target.tagName || '').toLowerCase();
    if (tag === 'iframe' || tag === 'webview' || tag === 'object' || tag === 'embed') return true;
    if (target.closest('iframe, webview, [data-ag-vtabs-hole="1"], [data-browser-hole]:not([data-browser-hole="false"])')) return true;
    if (doc && target.ownerDocument && target.ownerDocument !== doc) {
      const fe = target.ownerDocument?.defaultView?.frameElement;
      const src = str(fe?.getAttribute?.('src'));
      if (!fe || /^plugin:\/\//i.test(src) || /^https?:\/\//i.test(src) || fe.hasAttribute?.('data-cross-origin')) return true;
    }
    const bodyHole = doc?.body?.getAttribute?.('data-has-browser-hole') === 'true';
    if (bodyHole && target.closest(AUX_BODY) && !target.closest(AUX_STRIP)) return true;
    return false;
  }

  function readSelectionText(selection, target, win, doc) {
    if (typeof selection === 'string') return selection.trim();
    if (selection && typeof selection.toString === 'function') {
      const s = String(selection.toString() || '').trim();
      if (s) return s;
    }
    try {
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT') && typeof target.selectionStart === 'number') {
        const sub = String(target.value || '').slice(target.selectionStart, target.selectionEnd || 0).trim();
        if (sub) return sub;
      }
      const s = String(win?.getSelection?.()?.toString?.() || doc?.getSelection?.()?.toString?.() || '').trim();
      if (s) return s;
    } catch {}
    return '';
  }

  function readFileRef(el) {
    if (!el || typeof el.getAttribute !== 'function') return '';
    for (const a of ['data-omni-file', 'data-omni-path', 'data-ag-diff-uri', 'data-uri', 'data-file-path', 'data-path', 'href', 'title']) {
      const v = str(el.getAttribute(a));
      if (v && (a === 'data-omni-file' || a === 'data-omni-path' || v.startsWith('file://') || v.includes('/') || v.includes('\\'))) return v;
    }
    return '';
  }

  function collectTurnTurns(target, doc) {
    const turns = [];
    const scope = target?.closest?.(CONV_BOX) || doc;
    if (!scope?.querySelectorAll) return turns;
    const nodes = scope.querySelectorAll('[data-testid="user-message-bubble"], [data-testid="user-message"], [data-testid="assistant-message"], [data-testid="planner-response-text"]');
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const testId = str(n.getAttribute?.('data-testid'));
      const role = testId.includes('user') ? 'user' : 'assistant';
      const text = str(n.textContent);
      if (text) turns.push({ role, text, el: n });
    }
    return turns;
  }

  function extractBaseMeta(target, doc, win, env) {
    const bridge = getBridge(win, env);
    const stepMeta = bridge?.readStepMeta?.(target) || null;
    const turnEl = target?.closest?.(TURN_SEL) || null;
    const turnMeta = bridge?.readTurnMeta?.(turnEl || target) || null;
    let cascadeId = stepMeta?.cascadeId || turnMeta?.cascadeId || '';
    if (!cascadeId && bridge?.readCascadeId) cascadeId = str(bridge.readCascadeId(target));
    if (!cascadeId) {
      const ce = target?.closest?.('[data-cascade-id]');
      cascadeId = str(ce?.getAttribute?.('data-cascade-id'));
    }
    const rawStep = target?.closest?.('[data-step-index]')?.getAttribute?.('data-step-index');
    const stepIndex = Number.isFinite(stepMeta?.stepIndex) ? stepMeta.stepIndex
      : Number.isFinite(turnMeta?.stepIndex) ? turnMeta.stepIndex
        : (rawStep !== null && rawStep !== undefined && rawStep !== '' && Number.isFinite(Number(rawStep)) ? Number(rawStep) : null);
    return { cascadeId: cascadeId || null, stepIndex, turnEl, stepMeta, turnMeta };
  }

  function detectContextZone(target, selection, env = {}) {
    const doc = getDoc(target, env);
    const win = getWin(doc, env);
    if (!target || isBrowserHoleTarget(target, doc)) return null;
    const selectedText = readSelectionText(selection, target, win, doc);
    const meta = extractBaseMeta(target, doc, win, env);

    // Zone 3: Composer / Lexical input box
    const ce = target.closest?.(COMP_CE) || (target.matches?.(COMP_BOX) ? target.querySelector?.('[contenteditable], textarea') : null);
    if (ce) {
      const draftDom = getDraftDom(win, env);
      const rawVal = (ce.tagName === 'TEXTAREA' || ce.tagName === 'INPUT') ? ce.value : ce.textContent;
      const val = draftDom?.readEditorPlainText ? draftDom.readEditorPlainText(ce) : String(rawVal ?? '').trim();
      return {
        zone: 'composer', kind: 'composer', target, editor: ce,
        isLexical: ce.getAttribute?.('contenteditable') === 'true',
        selectedText, hasSelection: Boolean(selectedText), hasText: Boolean(val),
        ...meta,
      };
    }

    // Zone 2: Left conversation sidebar
    const sb = target.closest?.(SIDEBAR_BOX);
    if (sb) {
      const row = target.closest?.('[data-testid="conversation-row-sidebar"], .ag-prism-part-conv-row');
      if (row) {
        return {
          zone: 'sidebar', kind: 'session-item', target, rowEl: row, selectedText,
          cascadeId: str(row.getAttribute?.('data-cascade-id')) || meta.cascadeId,
          title: str(row.getAttribute?.('data-title') || row.textContent),
          pinned: row.getAttribute?.('data-pinned') === 'true',
          stepIndex: meta.stepIndex,
        };
      }
      const part = target.closest?.('.ag-prism-part-section, .ag-prism-part-sec-head, [data-ag-partition-id]');
      if (part) {
        return {
          zone: 'sidebar', kind: 'partition-group', target, partitionEl: part, selectedText,
          partitionId: str(part.getAttribute?.('data-ag-partition-id') || part.dataset?.partitionId),
          title: str(part.textContent), cascadeId: meta.cascadeId, stepIndex: meta.stepIndex,
        };
      }
      const proj = target.closest?.('[data-sidebar-section-drop-id], .ag-prism-part-project, .ag-prism-part-proj-row');
      if (proj) {
        return {
          zone: 'sidebar', kind: 'project-row', target, projectEl: proj, selectedText,
          projectId: str(proj.getAttribute?.('data-sidebar-section-drop-id') || proj.getAttribute?.('data-project-id')),
          filePath: readFileRef(proj), title: str(proj.textContent),
          cascadeId: meta.cascadeId, stepIndex: meta.stepIndex,
        };
      }
      return { zone: 'sidebar', kind: 'sidebar-empty', target, selectedText, cascadeId: meta.cascadeId, stepIndex: meta.stepIndex };
    }

    // Zone 4 (Tabs): Right aux tab strip
    const strip = target.closest?.(AUX_STRIP);
    if (strip) {
      const tab = target.closest?.(AUX_TAB);
      return {
        zone: 'aux', kind: tab ? 'aux-tab' : 'aux-strip', target, stripEl: strip, tabEl: tab || null,
        tabId: str(tab?.getAttribute?.('data-tab-id') || tab?.getAttribute?.('id')),
        tabTitle: str(tab?.getAttribute?.('title') || tab?.getAttribute?.('aria-label') || tab?.textContent),
        selectedText, ...meta,
      };
    }

    const auxBody = target.closest?.(AUX_BODY);
    if (auxBody && !target.closest?.(CONV_BOX)) {
      const isArtifact = Boolean(auxBody.closest?.('[data-testid="artifact-view"]') || auxBody.querySelector?.('[data-testid="artifact-view"]'));
      const linkEl = target.closest?.('a[href]'), href = str(linkEl?.getAttribute?.('href'));
      const imgEl = !linkEl ? (target.tagName === 'IMG' ? target : target.closest?.('img')) : null;
      if (imgEl && !imgEl.closest?.(AUX_STRIP)) {
        return { zone: 'aux', kind: 'aux-image', target, node: imgEl, bodyEl: auxBody, isArtifact, src: str(imgEl.getAttribute?.('src') || imgEl.src || imgEl.currentSrc), alt: str(imgEl.getAttribute?.('alt') || imgEl.alt), selectedText, ...meta };
      }
      const codeEl = !linkEl ? target.closest?.('pre code, pre, [data-testid="code-block"]') : null;
      const langCls = codeEl ? String(codeEl.className || '').match(/\blanguage-([a-z0-9_+-]+)/i) : null;
      const codeText = codeEl ? String(codeEl.textContent || '') : '';
      const filePath = readFileRef(target) || readFileRef(auxBody);
      return {
        zone: 'aux', kind: href ? 'aux-link' : codeEl ? 'aux-code' : 'aux-preview',
        target, bodyEl: auxBody, isArtifact, isWorkspaceFile: Boolean(filePath && !isArtifact),
        filePath, href, codeText, codeLang: langCls ? langCls[1].toLowerCase() : '',
        previewText: str(selectedText || auxBody.textContent), selectedText, ...meta,
      };
    }

    // Zone 1: Conversation stream (deep-first: diff-chip > file-chip > image > code-block > message-bubble)
    const diffEl = target.closest?.(DIFF_SEL);
    if (diffEl) return { zone: 'conversation', kind: 'diff-chip', target, node: diffEl, selectedText, uri: readFileRef(diffEl) || meta.stepMeta?.uri || '', rawUri: str(diffEl.getAttribute?.('data-uri') || diffEl.getAttribute?.('data-ag-diff-uri')), isExpanded: diffEl.getAttribute?.('data-ag-inline-diff-open') === '1', ...meta };
    const fileEl = target.closest?.(FILE_SEL);
    if (fileEl) return { zone: 'conversation', kind: 'file-chip', target, node: fileEl, selectedText, uri: readFileRef(fileEl) || meta.stepMeta?.uri || '', rawUri: str(fileEl.getAttribute?.('data-uri') || fileEl.getAttribute?.('href')), label: str(fileEl.textContent), ...meta };
    const linkEl = target.closest?.(LINK_SEL);
    if (linkEl) {
      const actMod = win?.__agPrismContextMenuActions || G.__agPrismContextMenuActions;
      const rawUrl = str(linkEl.getAttribute?.('data-omni-url') || linkEl.getAttribute?.('href'));
      const okUrl = actMod?.safeHttpUrl ? actMod.safeHttpUrl(rawUrl) : (/^https?:\/\/\S/i.test(rawUrl) ? rawUrl : '');
      if (okUrl) return { zone: 'conversation', kind: 'link', target, node: linkEl, selectedText, href: okUrl, label: str(linkEl.textContent), ...meta };
    }
    const thumbEl = target.closest?.('.ag-cf-thumb, .ag-prism-codex-gallery-item, .ag-prism-codex-gallery-card');
    const imgEl = target.tagName === 'IMG' ? target : thumbEl?.querySelector?.('img') || null;
    if (imgEl && !imgEl.closest?.('[data-side-panel-strip]')) {
      return { zone: 'conversation', kind: 'image', target, node: imgEl, thumbNode: thumbEl || null, selectedText, src: str(imgEl.getAttribute?.('src') || imgEl.src || imgEl.currentSrc), alt: str(imgEl.getAttribute?.('alt') || imgEl.alt || thumbEl?.getAttribute?.('aria-label')), mediaId: str(thumbEl?.getAttribute?.('data-ag-cf-media-id')), ...meta };
    }
    const codeEl = target.closest?.('pre code, pre, [data-testid="code-block"]');
    if (codeEl) {
      const langCls = String(codeEl.className || '').match(/\blanguage-([a-z0-9_+-]+)/i);
      return { zone: 'conversation', kind: 'code-block', target, node: codeEl, selectedText, codeText: String(codeEl.textContent || ''), codeLang: langCls ? langCls[1].toLowerCase() : '', ...meta };
    }
    const msgEl = target.closest?.(MSG_SEL) || (target.closest?.(CONV_BOX) ? target : null);
    if (msgEl) return { zone: 'conversation', kind: 'message-bubble', target, node: msgEl, selectedText, messageText: str(msgEl.textContent), turns: collectTurnTurns(msgEl, doc), ...meta };
    return null;
  }

  function buildForkPayload(ctx, mode, env = {}) {
    const doc = getDoc(ctx?.target, env);
    const win = getWin(doc, env);
    const bridge = getBridge(win, env);
    const sourceCascadeId = str(ctx?.cascadeId) || str(bridge?.readCascadeId?.(ctx?.target));
    const forkAtStepIndex = Number.isFinite(ctx?.stepIndex) ? ctx.stepIndex : undefined;
    const targetForkWorkspace = mode === 'worktree' ? 'worktree' : mode === 'new-workspace' ? 'new-workspace' : 'current';
    return { sourceCascadeId, forkAtStepIndex, targetForkWorkspace };
  }

  async function executeFork(ctx, mode, env = {}) {
    const doc = getDoc(ctx?.target, env);
    const win = getWin(doc, env);
    const lang = resolveLang(doc, win, env);
    const bridge = getBridge(win, env);
    const toast = env.onToast;
    const payload = buildForkPayload(ctx, mode, env);
    if (!payload.sourceCascadeId || typeof bridge?.callLs !== 'function') {
      toast?.(txt(lang, 'forkUnavailable', null, env, win), 'warn');
      return { ok: false, reason: 'unavailable', payload };
    }
    try {
      const res = await bridge.callLs('forkConversation', payload);
      if (!res) {
        toast?.(txt(lang, 'forkUnavailable', null, env, win), 'warn');
        return { ok: false, reason: 'null-result', payload };
      }
      return { ok: true, result: res, payload };
    } catch {
      toast?.(txt(lang, 'forkUnavailable', null, env, win), 'warn');
      return { ok: false, reason: 'error', payload };
    }
  }

  async function openTurnAllDiffs(ctx, env = {}) {
    const doc = getDoc(ctx?.target, env);
    const win = getWin(doc, env);
    const lang = resolveLang(doc, win, env);
    const bridge = getBridge(win, env);
    const turnRoot = ctx?.turnEl || ctx?.node?.closest?.(TURN_SEL) || doc;
    let opened = 0;
    const chips = turnRoot?.querySelectorAll?.('[data-ag-diff-chip="1"]:not([data-ag-inline-diff-open="1"])') || [];
    for (let i = 0; i < chips.length; i++) {
      chips[i].click?.();
      opened++;
    }
    if (ctx?.cascadeId && ctx?.stepIndex !== null && ctx?.stepIndex !== undefined && typeof bridge?.callLs === 'function') {
      const res = await bridge.callLs('getTurnDiff', { cascadeId: ctx.cascadeId, stepIndex: ctx.stepIndex });
      if (res || opened > 0) return { ok: true, opened, lsDiff: res || null };
    }
    if (opened > 0) return { ok: true, opened, lsDiff: null };
    env.onToast?.(txt(lang, 'noTurnDiff', null, env, win), 'warn');
    return { ok: false, opened: 0 };
  }

  function pastePlainIntoComposer(editor, text, env = {}) {
    const doc = getDoc(editor, env);
    const win = getWin(doc, env);
    if (!editor) return false;
    const strict = getStrictFocus(win, env);
    const draftDom = getDraftDom(win, env);
    try { strict?.allowReturnFocus?.(doc, editor, 280); } catch {}
    if (typeof editor.focus === 'function') {
      try { editor.focus({ preventScroll: true }); } catch { try { editor.focus(); } catch {} }
    }
    if (typeof draftDom?.appendEditorPlainText === 'function') {
      return Boolean(draftDom.appendEditorPlainText(win, doc, editor, text));
    }
    if (typeof draftDom?.writeEditorPlainText === 'function') {
      const cur = draftDom.readEditorPlainText ? draftDom.readEditorPlainText(editor) : '';
      const next = cur && text ? cur + text : String(text || '');
      return Boolean(draftDom.writeEditorPlainText(win, doc, editor, next));
    }
    if ('value' in editor && (editor.tagName === 'TEXTAREA' || editor.tagName === 'INPUT')) {
      editor.value = String(editor.value || '') + String(text || '');
      return true;
    }
    editor.textContent = String(editor.textContent || '') + String(text || '');
    return true;
  }

  function makeForkItem(ctx, doc, win, lang, env) {
    const t = (k) => txt(lang, k, null, env, win);
    return {
      id: 'forkSubmenu', label: t('forkSubmenu'), icon: 'git-fork',
      submenu: [
        { id: 'forkHere', label: t('forkHere'), run: () => executeFork(ctx, 'here', env) },
        { id: 'forkWorktree', label: t('forkWorktree'), run: () => executeFork(ctx, 'worktree', env) },
        { id: 'forkNewWorkspace', label: t('forkNewWorkspace'), run: () => executeFork(ctx, 'new-workspace', env) },
      ],
    };
  }

  function findEditorForQuote(doc) {
    return doc?.querySelector?.('[data-testid="agent-input-box"] [contenteditable], [data-testid="agent-input-box"] textarea, .surface-composer-card [contenteditable]') || null;
  }

  async function quoteToActiveComposer(text, env, doc, win, rawOverride, label) {
    const raw = String(text || '').trim();
    const dd = getDraftDom(win, env);
    let targetInfo = null;
    if (typeof dd?.findActiveComposerEditor === 'function') {
      targetInfo = await dd.findActiveComposerEditor(doc, win);
    }
    const ed = targetInfo?.editor || findEditorForQuote(doc);
    if (!ed) return false;
    let ok = false;
    if (rawOverride == null && raw && typeof dd?.insertNativeQuotePill === 'function') {
      ok = Boolean(dd.insertNativeQuotePill(win, doc, ed, raw, label || 'Quote'));
    } else {
      const payload = rawOverride != null ? String(rawOverride) : raw.split('\n').map((l) => '> ' + l).join('\n') + '\n\n';
      ok = pastePlainIntoComposer(ed, payload, env);
    }
    if (ok && targetInfo?.target === 'main-hidden') {
      const lang = resolveLang(doc, win, env);
      env?.onToast?.(txt(lang, 'writtenMainHidden', null, env, win), 'info');
    }
    return ok;
  }

  function quoteToComposer(text, env, doc, label) {
    const win = getWin(doc, env);
    const dd = getDraftDom(win, env);
    if (typeof dd?.findActiveComposerEditor === 'function') return quoteToActiveComposer(text, env, doc, win, null, label);
    const ed = findEditorForQuote(doc);
    if (!ed) return false;
    if (typeof dd?.insertNativeQuotePill === 'function') return Boolean(dd.insertNativeQuotePill(win, doc, ed, text, label || 'Quote'));
    const quote = String(text || '').trim().split('\n').map((l) => '> ' + l).join('\n') + '\n\n';
    return pastePlainIntoComposer(ed, quote, env);
  }

  function openImageInLightbox(ctx, doc, win, share, portal, lang) {
    if (ctx.thumbNode) { ctx.thumbNode.click?.(); return true; }
    const lb = win?.__agPrismGalleryLightbox || G.__agPrismGalleryLightbox;
    if (typeof lb?.openSingle === 'function' && lb.openSingle({ src: ctx.src, alt: ctx.alt, node: ctx.node, doc, win })) return true;
    return Boolean(share?.openImageLightboxFallback?.({ src: ctx.src, alt: ctx.alt, doc, win, portal, lang }));
  }

  async function writeClipboard(win, text) { try { await win?.navigator?.clipboard?.writeText?.(String(text || '')); return true; } catch { return false; } }
  async function copyWithToast(win, text, env, okMsg, failMsg) {
    const val = String(text || '');
    if (!val) { env?.onToast?.(failMsg || 'Empty', 'warn'); return false; }
    const ok = await writeClipboard(win, val);
    env?.onToast?.(ok ? okMsg : (failMsg || 'Copy failed'), ok ? 'ok' : 'warn');
    return ok;
  }

  function resolveAuxMarkdown(ctx, artApi) {
    const raw = str(ctx?.markdownText);
    if (raw) return raw;
    if (typeof artApi?.extractMarkdown === 'function') {
      const md = str(artApi.extractMarkdown(ctx?.bodyEl));
      if (md) return md;
    }
    return str(ctx?.previewText);
  }

  function resolveAuxFilename(ctx, artApi) {
    const fromPath = ctx?.filePath ? String(ctx.filePath).split(/[\\/]/).pop() : '';
    const base = str(ctx?.tabTitle) || str(artApi?.getTitle?.()) || fromPath || 'document';
    const clean = base.replace(/[\\/:*?"<>|]+/g, '_').replace(/\.+$/, '') || 'document';
    return /\.mdx?$/i.test(clean) ? clean : `${clean}.md`;
  }

  async function exportAuxMarkdownFile(ctx, env, doc, win, t, share, artApi) {
    const md = resolveAuxMarkdown(ctx, artApi);
    if (!md) { env?.onToast?.(t('copyFailedToast'), 'warn'); return { ok: false }; }
    const filename = resolveAuxFilename(ctx, artApi);
    let res = null;
    if (typeof share?.saveCodeBlockToFile === 'function') {
      res = await share.saveCodeBlockToFile(md, { lang: 'markdown', ext: 'md', filename, doc, win });
      if (res?.cancelled) return res;
    }
    if (!res?.ok) {
      const ok = await writeClipboard(win, md);
      if (!ok) { env?.onToast?.(t('copyFailedToast'), 'warn'); return { ok: false }; }
    }
    env?.onToast?.(t('exportMdFileToast'), 'ok');
    return { ok: true, filename };
  }

  function buildMenuSpec(ctx, env = {}) {
    if (!ctx) return null;
    const doc = getDoc(ctx.target, env);
    const win = getWin(doc, env);
    const lang = resolveLang(doc, win, env);
    const t = (k, v) => txt(lang, k, v, env, win);
    const share = getShare(win, env);
    const portal = env.portal || doc?.getElementById?.('ag-prism-overlay-portal') || doc?.body;
    const btwTrigger = env.triggerBtw || win?.__agPrismContextMenuBtw?.triggerBtw || (() => {});
    const artApi = win?.__agPrismArtifactPolish || G.__agPrismArtifactPolish || null;
    const actMod = win?.__agPrismContextMenuActions || G.__agPrismContextMenuActions || null;
    const actDeps = { doc, win, env, t, copyWithToast, quoteToComposer, openTurnAllDiffs };
    const copyPayload = ctx.selectedText || ctx.codeText || ctx.uri || ctx.filePath || ctx.href || ctx.messageText || ctx.tabTitle || ctx.title || ctx.previewText || '';
    const forkItem = makeForkItem(ctx, doc, win, lang, env);
    const qa = [];
    const items = [];
    const isFlatKind = ctx.kind === 'diff-chip' || ctx.kind === 'file-chip' || ctx.kind === 'link' || ctx.kind === 'aux-link';

    if (ctx.zone === 'conversation') {
      if (ctx.kind !== 'image' && !isFlatKind) {
        qa.push({ id: 'copy', icon: 'copy', label: t('railCopy'), run: () => copyWithToast(win, copyPayload, env, t('copied'), t('copyFailedToast')) });
      }
      if (ctx.kind === 'diff-chip') {
        items.push(...(actMod?.buildDiffChipFlatMenu ? actMod.buildDiffChipFlatMenu(ctx, actDeps) : [
          { id: 'openTurnDiff', label: t('openTurnDiff'), run: () => openTurnAllDiffs(ctx, env) },
          { id: 'toggleDiff', label: ctx.isExpanded ? t('collapseDiff') : t('expandDiff'), run: () => ctx.node?.click?.() },
          { id: 'copyFilePath', label: t('copyFilePath'), run: () => copyWithToast(win, ctx.uri, env, t('copied'), t('copyFailedToast')) },
          { id: 'quote', icon: 'quote', label: t('quoteReply'), run: () => quoteToComposer(copyPayload, env, doc) }, forkItem,
        ]));
      } else if (ctx.kind === 'file-chip') {
        items.push(...(actMod?.buildFileChipFlatMenu ? actMod.buildFileChipFlatMenu(ctx, actDeps) : [
          { id: 'openInSidebar', label: t('openInSidebar'), run: () => ctx.node?.click?.() },
          { id: 'copyFilePath', label: t('copyFilePath'), run: () => copyWithToast(win, ctx.uri, env, t('copied'), t('copyFailedToast')) },
          { id: 'quote', icon: 'quote', label: t('quoteReply'), run: () => quoteToComposer(copyPayload, env, doc) },
          { id: 'askBtw', icon: 'btw', label: t('railAskBtw'), run: () => btwTrigger(copyPayload, ctx.target) }, forkItem,
        ]));
      } else if (ctx.kind === 'link') {
        const safeL = actMod?.safeHttpUrl ? actMod.safeHttpUrl(ctx.href) : (/^https?:\/\//i.test(str(ctx.href)) ? str(ctx.href) : '');
        if (safeL) items.push(...(actMod?.buildWebLinkFlatMenu ? actMod.buildWebLinkFlatMenu(ctx, actDeps) : [{ id: 'openLink', icon: 'openExternal', label: t('openLink'), run: () => win?.open?.(safeL, '_blank', 'noopener,noreferrer') }, { id: 'copyLink', icon: 'copy', label: t('copyLink'), run: () => copyWithToast(win, safeL, env, t('copied'), t('copyFailedToast')) }]));
      } else if (ctx.kind === 'image') {
        items.push(
          { id: 'copyImage', icon: 'copy', label: t('copyImage'), run: () => share?.copyImageToClipboard?.(ctx.node, ctx.src, { doc, win, lang, onToast: env.onToast }) },
          { id: 'saveImage', icon: 'save', label: t('saveImage'), run: () => share?.saveImageToFile?.(ctx.node, ctx.src, ctx.alt, { doc, win, lang, onToast: env.onToast }) },
          { id: 'openImageLightbox', icon: 'eye', label: t('openImageLightbox'), run: () => openImageInLightbox(ctx, doc, win, share, portal, lang) }
        );
      } else if (ctx.kind === 'code-block') {
        items.push(
          { id: 'quote', icon: 'quote', label: t('quoteReply'), run: () => quoteToComposer(ctx.codeText, env, doc) },
          { id: 'askBtw', icon: 'btw', label: t('railAskBtw'), run: () => btwTrigger(ctx.selectedText || ctx.codeText, ctx.target) },
          { id: 'saveCodeBlock', label: t('saveCodeBlock'), run: () => share?.saveCodeBlockToFile?.(ctx.codeText, { lang: ctx.codeLang, doc, win }) },
          {
            id: 'diffWithClipboard', label: t('diffWithClipboard'),
            run: async () => {
              let clipText = '';
              try { clipText = String((await win?.navigator?.clipboard?.readText?.()) || ''); } catch {}
              return share?.openClipboardDiffModal?.({ doc, win, portal, codeText: ctx.codeText, clipText, lang, onToast: env.onToast });
            },
          },
          forkItem
        );
      } else {
        items.push(
          { id: 'quote', icon: 'quote', label: t('quoteReply'), run: () => quoteToComposer(copyPayload, env, doc) },
          { id: 'askBtw', icon: 'btw', label: t('railAskBtw'), run: () => btwTrigger(copyPayload, ctx.target) },
          { id: 'openTurnDiff', label: t('openTurnDiff'), run: () => openTurnAllDiffs(ctx, env) }
        );
        if (ctx.turns?.length) {
          items.push({
            id: 'shareCard', label: t('shareCard'),
            submenu: [
              { id: 'openShareCard', label: t('shareCard'), run: () => share?.openShareCardModal?.({ doc, win, portal, turns: ctx.turns, lang, onToast: env.onToast }) },
              { id: 'exportMarkdown', label: t('exportMarkdown'), run: () => copyWithToast(win, share?.exportTurnsToMarkdown?.(ctx.turns, { lang }) || copyPayload, env, t('exportedMdToast'), t('copyFailedToast')) },
            ],
          });
        }
        items.push(forkItem);
      }
    } else if (ctx.zone === 'sidebar') {
      qa.push(
        { id: 'newSession', icon: 'plus', label: t('newSession'), run: () => doc?.querySelector?.('[data-testid="new-conversation-button"]')?.click?.() },
        { id: 'copy', icon: 'copy', label: t('railCopy'), run: () => writeClipboard(win, ctx.title || ctx.filePath) }
      );
      if (ctx.kind === 'session-item') {
        items.push(
          forkItem,
          { id: 'renameSession', label: t('renameSession'), run: () => env.onSidebarAction?.('rename', ctx) },
          { id: 'pinSession', label: t('pinSession'), run: () => env.onSidebarAction?.('pin', ctx) },
          { id: 'togglePartition', label: t('togglePartition'), run: () => env.onSidebarAction?.('partition', ctx) },
          { id: 'deleteSession', label: t('deleteSession'), run: () => env.onSidebarAction?.('delete', ctx) }
        );
      } else {
        items.push({ id: 'togglePartition', label: t('togglePartition'), run: () => env.onSidebarAction?.('partition', ctx) });
        if (ctx.filePath) items.push({ id: 'copyFilePath', label: t('copyFilePath'), run: () => writeClipboard(win, ctx.filePath) });
      }
    } else if (ctx.zone === 'composer') {
      const ed = ctx.editor;
      const pasteFromClip = async () => {
        const s = await win?.navigator?.clipboard?.readText?.().catch(() => '');
        if (s) pastePlainIntoComposer(ed, s, env);
      };
      qa.push({ id: 'pastePlain', icon: 'clipboard', label: t('railPaste'), run: pasteFromClip });
      if (ctx.hasSelection) qa.push({ id: 'copySelection', icon: 'copy', label: t('railCopy'), run: () => writeClipboard(win, ctx.selectedText) });
      items.push(
        {
          id: 'clearComposer', label: t('clearComposer'), disabled: !ctx.hasText,
          run: () => {
            const dd = getDraftDom(win, env);
            if (typeof dd?.writeEditorPlainText === 'function') return Boolean(dd.writeEditorPlainText(win, doc, ed, ''));
            if (ed) { if (ed.tagName === 'TEXTAREA' || ed.tagName === 'INPUT') ed.value = ''; else ed.textContent = ''; }
            return true;
          },
        },
        {
          id: 'slashCommands', label: t('slashCommands'),
          submenu: [
            { id: 'cmdCompact', label: t('cmdCompact'), run: () => pastePlainIntoComposer(ed, '/compact ', env) },
            { id: 'cmdLearn', label: t('cmdLearn'), run: () => pastePlainIntoComposer(ed, '/learn ', env) },
            { id: 'cmdGrillMe', label: t('cmdGrillMe'), run: () => pastePlainIntoComposer(ed, '/grill-me ', env) },
            { id: 'cmdPlan', label: t('cmdPlan'), run: () => pastePlainIntoComposer(ed, '/plan ', env) },
          ],
        }
      );
    } else if (ctx.zone === 'aux') {
      const auxAct = env.onAuxAction || win?.__agPrismOmni?.handleAuxAction;
      const maxPaneLabel = str(doc?.querySelector?.('[data-testid="toggle-maximize-pane"]')?.getAttribute?.('aria-label'));
      const isFullscreen = Boolean(ctx.isFullscreen || doc?.querySelector?.('.agy-sheet[data-side-panel-maximized="true"]') || /\brestore\b|退出全屏|还原/i.test(maxPaneLabel));
      const fsLabel = isFullscreen ? t('exitFullscreen') : t('enterFullscreen');
      const fsIcon = isFullscreen ? 'exitFullscreen' : 'maximize';
      const runFullscreen = () => { if (auxAct?.('toggle-fullscreen', ctx)) return true; doc?.querySelector?.('[data-testid="toggle-maximize-pane"]')?.click?.(); return true; };
      const wbHasPath = Boolean(ctx.isWorkspaceFile || (ctx.filePath && !ctx.isArtifact));
      const canWidth = ctx.isWorkbenchMd ? Boolean(ctx.canToggleWidth) : Boolean(artApi?.canToggleWidth?.());
      const widthMode = ctx.isWorkbenchMd ? (ctx.widthMode || 'centered') : (artApi?.getWidthMode?.() || 'centered');

      const runCapture = () => (win?.__agPrismSideStage || G.__agPrismSideStage)?.startCapture?.();
      if (ctx.kind === 'aux-tab' || ctx.kind === 'aux-strip') {
        qa.push(
          { id: 'copy', icon: 'copy', label: t('railCopy'), run: () => copyWithToast(win, ctx.tabTitle || copyPayload, env, t('copied'), t('copyFailedToast')) },
          { id: 'toggleFullscreen', icon: fsIcon, label: fsLabel, run: runFullscreen }
        );
        items.push(
          { id: 'closeTab', label: t('closeTab'), run: () => auxAct?.('close', ctx) },
          { id: 'closeOtherTabs', label: t('closeOtherTabs'), run: () => auxAct?.('close-others', ctx) },
          { id: 'closeRightTabs', label: t('closeRightTabs'), run: () => auxAct?.('close-right', ctx) }
        );
      } else if (ctx.kind === 'aux-image') {
        qa.push({ id: 'toggleFullscreen', icon: fsIcon, label: fsLabel, run: runFullscreen });
        items.push(
          { id: 'copyImage', icon: 'copy', label: t('copyImage'), run: () => share?.copyImageToClipboard?.(ctx.node, ctx.src, { doc, win, lang, onToast: env.onToast }) },
          { id: 'saveImage', icon: 'save', label: t('saveImage'), run: () => share?.saveImageToFile?.(ctx.node, ctx.src, ctx.alt, { doc, win, lang, onToast: env.onToast }) },
          { id: 'openImageLightbox', icon: 'eye', label: t('openImageLightbox'), run: () => openImageInLightbox(ctx, doc, win, share, portal, lang) },
          { id: 'startCapture', icon: 'capture', label: t('captureAnnotate'), run: runCapture }
        );
      } else if (ctx.kind === 'aux-link' && ctx.href) {
        if (actMod?.buildWebLinkFlatMenu) items.push(...actMod.buildWebLinkFlatMenu(ctx, actDeps));
        else {
          qa.push({ id: 'copyLink', icon: 'copy', label: t('copyLink'), run: () => copyWithToast(win, ctx.href, env, t('copied'), t('copyFailedToast')) }, { id: 'toggleFullscreen', icon: fsIcon, label: fsLabel, run: runFullscreen });
          items.push({ id: 'openLink', icon: 'openExternal', label: t('openLink'), run: () => (auxAct ? auxAct('open-link', ctx) : win?.open?.(ctx.href, '_blank', 'noopener,noreferrer')) });
        }
      } else if (ctx.kind === 'aux-code' && ctx.codeText) {
        qa.push(
          { id: 'copyCode', icon: 'copy', label: t('copyCode'), run: () => copyWithToast(win, ctx.codeText, env, t('copied'), t('copyFailedToast')) },
          { id: 'toggleFullscreen', icon: fsIcon, label: fsLabel, run: runFullscreen }
        );
        items.push(
          { id: 'quoteReply', icon: 'quote', label: t('quoteReply'), run: () => quoteToComposer(ctx.codeText, env, doc) },
          { id: 'askBtw', icon: 'btw', label: t('railAskBtw'), run: () => btwTrigger(ctx.selectedText || ctx.codeText, ctx.target) },
          { id: 'saveCodeBlock', icon: 'save', label: t('saveCodeBlock'), run: () => share?.saveCodeBlockToFile?.(ctx.codeText, { lang: ctx.codeLang, doc, win }) },
          {
            id: 'diffWithClipboard', icon: 'diff', label: t('diffWithClipboard'),
            run: async () => {
              let clipText = '';
              try { clipText = String((await win?.navigator?.clipboard?.readText?.()) || ''); } catch {}
              return share?.openClipboardDiffModal?.({ doc, win, portal, codeText: ctx.codeText, clipText, lang, onToast: env.onToast });
            },
          }
        );
      } else if (ctx.selectedText) {
        qa.push({ id: 'copySelection', icon: 'copy', label: t('railCopy'), run: () => copyWithToast(win, ctx.selectedText, env, t('copied'), t('copyFailedToast')) });
        if (canWidth) {
          qa.push({ id: 'widthToggle', icon: 'widthToggle', label: widthMode === 'full' ? t('narrowPreview') : t('widenPreview'), run: () => (ctx.isWorkbenchMd ? auxAct?.('toggle-width', ctx) : artApi?.toggleWidth?.()) });
        }
        qa.push({ id: 'toggleFullscreen', icon: fsIcon, label: fsLabel, run: runFullscreen });
        items.push(
          { id: 'quoteReply', icon: 'quote', label: t('quoteReply'), run: () => quoteToComposer(ctx.selectedText, env, doc) },
          { id: 'askBtw', icon: 'btw', label: t('railAskBtw'), run: () => btwTrigger(ctx.selectedText, ctx.target) },
          { id: 'copyMarkdown', icon: 'markdown', label: t('railCopyMd'), run: () => copyWithToast(win, ctx.selectedText, env, t('copied'), t('copyFailedToast')) }
        );
      } else if (ctx.isCanvasMode && (ctx.workbenchKind === 'html' || ctx.workbenchKind === 'svg' || ctx.workbenchKind === 'image')) {
        items.push({ id: 'startCapture', icon: 'capture', label: t('captureAnnotate'), run: runCapture });
        if (ctx.workbenchKind !== 'image') items.push({ id: 'togglePreviewSource', icon: 'togglePreviewSource', label: t('togglePreviewSource'), run: () => auxAct?.('toggle-source', ctx) });
        if (ctx.workbenchKind === 'html') items.push({ id: 'reloadWb', icon: 'refresh', label: t('reloadWb'), run: () => auxAct?.('reload', ctx) });
        else items.push({ id: 'copyText', icon: 'copy', label: t('railCopy'), run: () => copyWithToast(win, ctx.markdownText || ctx.tabTitle || copyPayload, env, t('copied'), t('copyFailedToast')) });
        if (wbHasPath) items.push({ id: 'openExternal', icon: 'openExternal', label: t('openExternal'), run: () => auxAct?.('open-external', ctx) });
      } else {
        const isMd = !ctx.workbenchKind || ctx.workbenchKind === 'markdown';
        qa.push({ id: 'copyFullMarkdown', icon: 'copy', label: isMd ? t('copyFullMarkdown') : t('railCopy'), run: () => copyWithToast(win, resolveAuxMarkdown(ctx, artApi) || copyPayload, env, t('copied'), t('copyFailedToast')) });
        if (canWidth) qa.push({ id: 'widthToggle', icon: 'widthToggle', label: widthMode === 'full' ? t('narrowPreview') : t('widenPreview'), run: () => (ctx.isWorkbenchMd ? auxAct?.('toggle-width', ctx) : artApi?.toggleWidth?.()) });
        qa.push({ id: 'toggleFullscreen', icon: fsIcon, label: fsLabel, run: runFullscreen });
        if (isMd) {
          items.push(
            { id: 'exportMarkdown', icon: 'exportMd', label: t('exportMdFile'), run: () => exportAuxMarkdownFile(ctx, env, doc, win, t, share, artApi) },
            { id: 'openToc', icon: 'toc', label: t('openToc'), run: () => (ctx.isWorkbenchMd ? auxAct?.('toggle-toc', ctx) : artApi?.toggleToc?.()) },
            { id: 'startCapture', icon: 'capture', label: t('captureAnnotate'), run: runCapture }
          );
        }
        if (wbHasPath) {
          items.push(
            { id: 'togglePreviewSource', icon: 'togglePreviewSource', label: t('togglePreviewSource'), run: () => auxAct?.('toggle-source', ctx) },
            { id: 'openExternal', icon: 'openExternal', label: t('openExternal'), run: () => auxAct?.('open-external', ctx) }
          );
        }
      }
    }

    const quickActions = qa.slice(0, 4), qaSet = new Set(quickActions.map((q) => q.id)), maxItems = isFlatKind && !quickActions.length ? 8 : 5;
    const boundedItems = items.reduce((acc, it) => {
      if (!it) return acc;
      const n = acc.filter((x) => !x.separator).length;
      if (it.separator) { if (acc.length && !acc[acc.length - 1].separator && n < maxItems) acc.push(it); }
      else if (!qaSet.has(it.id) && n < maxItems) acc.push(it);
      return acc;
    }, []);
    if (boundedItems[boundedItems.length - 1]?.separator) boundedItems.pop();
    const totalRows = (quickActions.length > 0 ? 1 : 0) + boundedItems.length;
    return { zone: ctx.zone, kind: ctx.kind, lang, quickActions, items: boundedItems, totalRows, hasShiftFooter: false };
  }
  const api = { isBrowserHoleTarget, detectContextZone, buildMenuSpec, buildForkPayload, executeFork, openTurnAllDiffs, pastePlainIntoComposer };
  G.__agPrismContextMenuZones = api;
  if (typeof window !== 'undefined' && window && window !== G) window.__agPrismContextMenuZones = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
