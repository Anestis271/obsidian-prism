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
  const FILE_SEL = '[data-testid="entity-pill"], .ag-prism-thought-file-pill, .inline-pill[data-uri], .inline-pill[data-path], a[href^="file://"], a[data-uri], [data-testid="attached-context-pill"]';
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
    for (const a of ['data-ag-diff-uri', 'data-uri', 'data-file-path', 'data-path', 'href', 'title']) {
      const v = str(el.getAttribute(a));
      if (v && (v.startsWith('file://') || v.includes('/') || v.includes('\\'))) return v;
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

    // Zone 1: Conversation stream (deep-first: diff-chip > file-chip > image > code-block > message-bubble)
    const diffEl = target.closest?.(DIFF_SEL);
    if (diffEl) {
      return {
        zone: 'conversation', kind: 'diff-chip', target, node: diffEl, selectedText,
        uri: readFileRef(diffEl) || meta.stepMeta?.uri || '',
        isExpanded: diffEl.getAttribute?.('data-ag-inline-diff-open') === '1',
        ...meta,
      };
    }
    const fileEl = target.closest?.(FILE_SEL);
    if (fileEl) {
      return {
        zone: 'conversation', kind: 'file-chip', target, node: fileEl, selectedText,
        uri: readFileRef(fileEl) || meta.stepMeta?.uri || '',
        label: str(fileEl.textContent), ...meta,
      };
    }
    const thumbEl = target.closest?.('.ag-cf-thumb, .ag-prism-codex-gallery-item, .ag-prism-codex-gallery-card');
    const imgEl = target.tagName === 'IMG' ? target : thumbEl?.querySelector?.('img') || null;
    if (imgEl && !imgEl.closest?.('[data-side-panel-strip]')) {
      return {
        zone: 'conversation', kind: 'image', target, node: imgEl, thumbNode: thumbEl || null, selectedText,
        src: str(imgEl.getAttribute?.('src') || imgEl.src || imgEl.currentSrc),
        alt: str(imgEl.getAttribute?.('alt') || imgEl.alt || thumbEl?.getAttribute?.('aria-label')),
        mediaId: str(thumbEl?.getAttribute?.('data-ag-cf-media-id')),
        ...meta,
      };
    }
    const codeEl = target.closest?.('pre code, pre, [data-testid="code-block"]');
    if (codeEl) {
      const langCls = String(codeEl.className || '').match(/\blanguage-([a-z0-9_+-]+)/i);
      const codeText = String(codeEl.textContent || '');
      return {
        zone: 'conversation', kind: 'code-block', target, node: codeEl, selectedText,
        codeText, codeLang: langCls ? langCls[1].toLowerCase() : '', ...meta,
      };
    }
    const msgEl = target.closest?.(MSG_SEL) || (target.closest?.(CONV_BOX) ? target : null);
    if (msgEl) {
      return {
        zone: 'conversation', kind: 'message-bubble', target, node: msgEl, selectedText,
        messageText: str(msgEl.textContent),
        turns: collectTurnTurns(msgEl, doc),
        ...meta,
      };
    }

    // Zone 4 (Preview): Right aux main-frame DOM preview body
    const auxBody = target.closest?.(AUX_BODY);
    if (auxBody) {
      return {
        zone: 'aux', kind: 'aux-preview', target, bodyEl: auxBody,
        filePath: readFileRef(target) || readFileRef(auxBody),
        previewText: str(selectedText || auxBody.textContent), selectedText, ...meta,
      };
    }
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

  function quoteToComposer(text, env, doc) {
    const ed = findEditorForQuote(doc);
    if (!ed) return false;
    const quote = String(text || '').trim().split('\n').map((l) => '> ' + l).join('\n') + '\n\n';
    return pastePlainIntoComposer(ed, quote, env);
  }

  async function writeClipboard(win, text) {
    try {
      await win?.navigator?.clipboard?.writeText?.(String(text || ''));
      return true;
    } catch { return false; }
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
    const copyPayload = ctx.selectedText || ctx.codeText || ctx.uri || ctx.filePath || ctx.messageText || ctx.tabTitle || ctx.title || '';
    const forkItem = makeForkItem(ctx, doc, win, lang, env);
    const qa = [];
    const items = [];

    if (ctx.zone === 'conversation') {
      qa.push({ id: 'copy', icon: 'copy', label: t('railCopy'), run: () => writeClipboard(win, copyPayload) });
      if (ctx.uri) qa.push({ id: 'copyPath', icon: 'link', label: t('railCopyPath'), run: () => writeClipboard(win, ctx.uri) });
      else if (share?.exportTurnsToMarkdown && ctx.turns?.length) {
        qa.push({ id: 'copyMd', icon: 'markdown', label: t('railCopyMd'), run: () => writeClipboard(win, share.exportTurnsToMarkdown(ctx.turns, { lang })) });
      }
      qa.push({ id: 'quote', icon: 'quote', label: t('railQuote'), run: () => quoteToComposer(copyPayload, env, doc) });
      qa.push({ id: 'askBtw', icon: 'sparkle', label: t('railAskBtw'), run: () => btwTrigger(copyPayload) });

      if (ctx.kind === 'diff-chip') {
        items.push(
          { id: 'openTurnDiff', label: t('openTurnDiff'), run: () => openTurnAllDiffs(ctx, env) },
          { id: 'toggleDiff', label: ctx.isExpanded ? t('collapseDiff') : t('expandDiff'), run: () => ctx.node?.click?.() },
          { id: 'copyFilePath', label: t('copyFilePath'), run: () => writeClipboard(win, ctx.uri) },
          { id: 'askBtw', label: t('btwTurn'), run: () => btwTrigger(ctx.uri || copyPayload) },
          forkItem
        );
      } else if (ctx.kind === 'file-chip') {
        items.push(
          { id: 'openInSidebar', label: t('openInSidebar'), run: () => ctx.node?.click?.() },
          { id: 'copyFilePath', label: t('copyFilePath'), run: () => writeClipboard(win, ctx.uri || ctx.label) },
          { id: 'quoteReply', label: t('quoteReply'), run: () => quoteToComposer(ctx.uri || ctx.label, env, doc) },
          { id: 'askBtw', label: t('btwSel'), run: () => btwTrigger(ctx.uri || ctx.label) },
          forkItem
        );
      } else if (ctx.kind === 'image') {
        items.push(
          { id: 'copyImage', label: t('copyImage'), run: () => writeClipboard(win, ctx.src) },
          { id: 'openImageLightbox', label: t('openImageLightbox'), run: () => (ctx.thumbNode || ctx.node)?.click?.() },
          { id: 'askBtw', label: t('btwSel'), run: () => btwTrigger(ctx.alt || ctx.src) },
          { id: 'shareCard', label: t('shareCard'), run: () => share?.openShareCardModal?.({ doc, win, portal, turns: ctx.turns || [], lang, onToast: env.onToast }) }
        );
      } else if (ctx.kind === 'code-block') {
        items.push(
          { id: 'copy', label: t('copy'), run: () => writeClipboard(win, ctx.codeText || copyPayload) },
          { id: 'saveCodeBlock', label: t('saveCodeBlock'), run: () => share?.saveCodeBlockToFile?.(ctx.codeText, { lang: ctx.codeLang, doc, win }) },
          {
            id: 'diffWithClipboard', label: t('diffWithClipboard'),
            run: async () => {
              let clipText = '';
              try { clipText = String((await win?.navigator?.clipboard?.readText?.()) || ''); } catch {}
              return share?.openClipboardDiffModal?.({ doc, win, portal, codeText: ctx.codeText, clipText, lang, onToast: env.onToast });
            },
          },
          { id: 'askBtw', label: t('btwSel'), run: () => btwTrigger(ctx.selectedText || ctx.codeText) },
          forkItem
        );
      } else {
        items.push(
          { id: 'quoteReply', label: t('quoteReply'), run: () => quoteToComposer(copyPayload, env, doc) },
          { id: 'askBtw', label: ctx.selectedText ? t('btwSel') : t('btwTurn'), run: () => btwTrigger(copyPayload) },
          { id: 'openTurnDiff', label: t('openTurnDiff'), run: () => openTurnAllDiffs(ctx, env) },
          {
            id: 'shareCard', label: t('shareCard'),
            submenu: [
              { id: 'openShareCard', label: t('shareCard'), run: () => share?.openShareCardModal?.({ doc, win, portal, turns: ctx.turns || [], lang, onToast: env.onToast }) },
              { id: 'exportMarkdown', label: t('exportMarkdown'), run: () => writeClipboard(win, share?.exportTurnsToMarkdown?.(ctx.turns || [], { lang }) || copyPayload) },
            ],
          },
          forkItem
        );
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
        items.push(
          { id: 'newSession', label: t('newSession'), run: () => doc?.querySelector?.('[data-testid="new-conversation-button"]')?.click?.() },
          { id: 'togglePartition', label: t('togglePartition'), run: () => env.onSidebarAction?.('partition', ctx) }
        );
        if (ctx.filePath) items.push({ id: 'copyFilePath', label: t('copyFilePath'), run: () => writeClipboard(win, ctx.filePath) });
      }
    } else if (ctx.zone === 'composer') {
      const ed = ctx.editor;
      const pasteFromClip = async () => {
        const s = await win?.navigator?.clipboard?.readText?.().catch(() => '');
        if (s) pastePlainIntoComposer(ed, s, env);
      };
      qa.push(
        { id: 'pastePlain', icon: 'clipboard', label: t('railPaste'), run: pasteFromClip },
        { id: 'copySelection', icon: 'copy', label: t('railCopy'), run: () => writeClipboard(win, ctx.selectedText) }
      );
      items.push(
        { id: 'pastePlain', label: t('pastePlain'), run: pasteFromClip },
        { id: 'copySelection', label: t('copySelection'), disabled: !ctx.hasSelection, run: () => writeClipboard(win, ctx.selectedText) },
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
      qa.push(
        { id: 'copy', icon: 'copy', label: t('railCopy'), run: () => writeClipboard(win, copyPayload) },
        { id: 'toggleFullscreen', icon: 'maximize', label: t('toggleFullscreen'), run: () => doc?.querySelector?.('[data-testid="toggle-maximize-pane"]')?.click?.() }
      );
      if (ctx.kind === 'aux-tab' || ctx.kind === 'aux-strip') {
        items.push(
          { id: 'closeTab', label: t('closeTab'), run: () => env.onAuxAction?.('close', ctx) },
          { id: 'closeOtherTabs', label: t('closeOtherTabs'), run: () => env.onAuxAction?.('close-others', ctx) },
          { id: 'closeRightTabs', label: t('closeRightTabs'), run: () => env.onAuxAction?.('close-right', ctx) },
          { id: 'copy', label: t('copy'), run: () => writeClipboard(win, ctx.tabTitle || copyPayload) },
          { id: 'toggleFullscreen', label: t('toggleFullscreen'), run: () => doc?.querySelector?.('[data-testid="toggle-maximize-pane"]')?.click?.() }
        );
      } else {
        items.push(
          { id: 'copy', label: t('copy'), run: () => writeClipboard(win, copyPayload) },
          { id: 'togglePreviewSource', label: t('togglePreviewSource'), run: () => env.onAuxAction?.('toggle-source', ctx) },
          { id: 'toggleFullscreen', label: t('toggleFullscreen'), run: () => doc?.querySelector?.('[data-testid="toggle-maximize-pane"]')?.click?.() },
          { id: 'openExternal', label: t('openExternal'), run: () => env.onAuxAction?.('open-external', ctx) },
          { id: 'exportMarkdown', label: t('exportMarkdown'), run: () => writeClipboard(win, copyPayload) }
        );
      }
    }

    const quickActions = qa.slice(0, 4);
    const boundedItems = items.slice(0, 5);
    const totalRows = (quickActions.length > 0 ? 1 : 0) + boundedItems.length;
    return {
      zone: ctx.zone, kind: ctx.kind, lang,
      quickActions, items: boundedItems, totalRows,
      hasShiftFooter: false,
    };
  }

  const api = {
    isBrowserHoleTarget, detectContextZone, buildMenuSpec,
    buildForkPayload, executeFork, openTurnAllDiffs, pastePlainIntoComposer,
  };
  G.__agPrismContextMenuZones = api;
  if (typeof window !== 'undefined' && window && window !== G) window.__agPrismContextMenuZones = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
