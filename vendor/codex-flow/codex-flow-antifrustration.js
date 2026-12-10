// Obsidian Prism -- Ch27 S3 Anti-Frustration UX (vendor/codex-flow/codex-flow-antifrustration.js)
// #267 scroll-up lock & LRU reading pos | #269 queued recall-edit & safe permission folding |
// #266 side-question/subagent outline, cross-pane quote & approval badge | #270 2500ms chime/notification cooldown.
// Pure DOM APIs only, SVG setAttribute('class', ...), pure ASCII CSS, 0 :has(), 100% --ag-prism-*, 11 locales (0 CJK in non-CJK).
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const STYLE_ID = 'ag-prism-antifrustration-css';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SCROLL_LOCK_DIST_PX = 96;
  const SCROLL_UNLOCK_DIST_PX = 48;
  const LRU_MAX = 48;
  const DEFAULT_COOLDOWN_MS = 2500;
  const PERM_LONG_TEXT = 72;
  const PERM_LIST_MAX = 3;
  const PERM_CARD_SEL = '[data-testid="inline-permission-card"],[data-testid="computer-confirmation-card"],[data-testid="computer-permissions-card"]';
  const SIDE_PANE_SEL = '[data-testid="side-question-panel"],[data-testid="subagent-tab-conversation"]';
  const NO_TR = 'translate:no,data-no-translate:true,data-ag-localization-skip:true,data-agy-no-translate:true,data-antigravity-zh-skip:1,data-ag-no-i18n:1,data-agi18n-ignore:true,data-ag-owned:1'.split(',').map((s) => s.split(':'));
  const SUPPORTED_LOCALES = Object.freeze(['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'tr', 'vi', 'pt-BR']);

  const I18N = Object.freeze({
    'zh-CN': { newOutput: '有新输出', recallEdit: '撤回并编辑', expandDetails: '展开详情 ({n})', collapseDetails: '收起详情', outline: '大纲', quoteToMain: '引用到主对话', pendingApproval: '待审批', emptyOutline: '暂无节点', turnItem: '节点 {n}' },
    'zh-TW': { newOutput: '有新輸出', recallEdit: '撤回並編輯', expandDetails: '展開詳情 ({n})', collapseDetails: '收合詳情', outline: '大綱', quoteToMain: '引用至主對話', pendingApproval: '待審批', emptyOutline: '暫無節點', turnItem: '節點 {n}' },
    en: { newOutput: 'New output', recallEdit: 'Recall & edit', expandDetails: 'Expand details ({n})', collapseDetails: 'Collapse details', outline: 'Outline', quoteToMain: 'Quote to main chat', pendingApproval: 'Pending approval', emptyOutline: 'No sections yet', turnItem: 'Section {n}' },
    ja: { newOutput: '新しい出力', recallEdit: '取り消して編集', expandDetails: '詳細を展開 ({n})', collapseDetails: '詳細を折りたたむ', outline: 'アウトライン', quoteToMain: 'メイン会話へ引用', pendingApproval: '承認待ち', emptyOutline: '項目がありません', turnItem: '項目 {n}' },
    ko: { newOutput: '새 출력', recallEdit: '회수하여 편집', expandDetails: '세부 정보 펼치기 ({n})', collapseDetails: '세부 정보 접기', outline: '개요', quoteToMain: '메인 대화로 인용', pendingApproval: '승인 대기', emptyOutline: '항목 없음', turnItem: '항목 {n}' },
    es: { newOutput: 'Nueva salida', recallEdit: 'Recuperar y editar', expandDetails: 'Ver detalles ({n})', collapseDetails: 'Ocultar detalles', outline: 'Indice', quoteToMain: 'Citar en chat principal', pendingApproval: 'Aprobacion pendiente', emptyOutline: 'Sin secciones', turnItem: 'Seccion {n}' },
    fr: { newOutput: 'Nouvelle sortie', recallEdit: 'Rappeler et editer', expandDetails: 'Afficher details ({n})', collapseDetails: 'Masquer details', outline: 'Plan', quoteToMain: 'Citer dans le chat principal', pendingApproval: 'Approbation en attente', emptyOutline: 'Aucune section', turnItem: 'Section {n}' },
    de: { newOutput: 'Neue Ausgabe', recallEdit: 'Zurueckholen & bearbeiten', expandDetails: 'Details anzeigen ({n})', collapseDetails: 'Details ausblenden', outline: 'Gliederung', quoteToMain: 'In Hauptchat zitieren', pendingApproval: 'Freigabe ausstehend', emptyOutline: 'Keine Abschnitte', turnItem: 'Abschnitt {n}' },
    tr: { newOutput: 'Yeni cikti', recallEdit: 'Geri al ve duzenle', expandDetails: 'Detaylari ac ({n})', collapseDetails: 'Detaylari gizle', outline: 'Anahat', quoteToMain: 'Ana sohbete alintila', pendingApproval: 'Onay bekliyor', emptyOutline: 'Bolum yok', turnItem: 'Bolum {n}' },
    vi: { newOutput: 'Co ket qua moi', recallEdit: 'Thu hoi va sua', expandDetails: 'Mo rong chi tiet ({n})', collapseDetails: 'Thu gon chi tiet', outline: 'Muc luc', quoteToMain: 'Trich dan sang khung chinh', pendingApproval: 'Cho phe duyet', emptyOutline: 'Chua co muc nao', turnItem: 'Muc {n}' },
    'pt-BR': { newOutput: 'Nova saida', recallEdit: 'Recolher e editar', expandDetails: 'Expandir detalhes ({n})', collapseDetails: 'Recolher detalhes', outline: 'Sumario', quoteToMain: 'Citar no chat principal', pendingApproval: 'Aprovacao pendente', emptyOutline: 'Sem secoes', turnItem: 'Secao {n}' },
  });

  const ANTIFRUSTRATION_CSS = [
    'html[data-ag-cs-style]{',
    '& .ag-af-new-out-pill{position:fixed;right:26px;bottom:92px;z-index:9940;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;background:var(--ag-prism-bg-popover);border:1px solid var(--ag-prism-border-default);box-shadow:inset 0 1px 0 var(--ag-prism-glass-sheen),var(--ag-prism-shadow-popover);color:var(--ag-prism-text-primary);font:500 12px/1.2 var(--font-sans,system-ui,sans-serif);cursor:pointer;transition:transform .14s ease,border-color .14s ease,background-color .14s ease;&:hover{background:var(--ag-prism-bg-hover);border-color:var(--ag-prism-accent-border);transform:translateY(-1px);}}',
    '& .ag-af-new-out-pill[data-visible="0"]{display:none !important;}',
    '& .ag-af-recall-btn{appearance:none;width:22px;height:22px;padding:0;margin-right:4px;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--ag-prism-text-muted);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto;transition:background-color .12s ease,color .12s ease,border-color .12s ease;&:hover{background:var(--ag-prism-bg-hover);color:var(--ag-prism-text-primary);border-color:var(--ag-prism-border-subtle);}}',
    '& .ag-af-perm-folded{max-height:54px !important;overflow:hidden !important;position:relative;}',
    '& .ag-af-perm-item-hidden{display:none !important;}',
    '& .ag-af-perm-toggle{appearance:none;margin-top:4px;padding:2px 8px;border:1px solid var(--ag-prism-border-subtle);border-radius:6px;background:var(--ag-prism-bg-elevated);color:var(--ag-prism-text-secondary);font:500 11px/1.4 var(--font-sans,system-ui,sans-serif);cursor:pointer;display:inline-flex;align-items:center;gap:4px;transition:background-color .12s ease,color .12s ease;&:hover{background:var(--ag-prism-bg-hover);color:var(--ag-prism-text-primary);}}',
    '& .ag-af-side-bar{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 8px;margin-bottom:6px;border-bottom:1px solid var(--ag-prism-border-subtle);background:var(--ag-prism-bg-pill);border-radius:8px;position:relative;}',
    '& .ag-af-side-btn{appearance:none;display:inline-flex;align-items:center;gap:5px;padding:3px 8px;border:1px solid var(--ag-prism-border-subtle);border-radius:7px;background:var(--ag-prism-bg-elevated);color:var(--ag-prism-text-secondary);font:500 11.5px/1.3 var(--font-sans,system-ui,sans-serif);cursor:pointer;transition:background-color .12s ease,color .12s ease,border-color .12s ease;&:hover{background:var(--ag-prism-bg-hover);color:var(--ag-prism-text-primary);border-color:var(--ag-prism-accent-border);}}',
    '& .ag-af-outline-pop{position:absolute;top:calc(100% + 4px);left:6px;z-index:9945;min-width:190px;max-width:290px;max-height:240px;overflow:auto;padding:4px;border-radius:12px;background:var(--ag-prism-bg-popover);border:1px solid var(--ag-prism-border-default);box-shadow:inset 0 1px 0 var(--ag-prism-glass-sheen),var(--ag-prism-shadow-popover);}',
    '& .ag-af-outline-item{appearance:none;width:100%;text-align:left;padding:5px 8px;border:0;border-radius:7px;background:transparent;color:var(--ag-prism-text-primary);font:400 12px/1.35 var(--font-sans,system-ui,sans-serif);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block;&:hover{background:var(--ag-prism-bg-hover);}}',
    '& .ag-af-subagent-badge{display:inline-flex;align-items:center;justify-content:center;width:8px;height:8px;border-radius:999px;background:var(--ag-prism-status-warning);box-shadow:0 0 0 2px var(--ag-prism-bg-card);margin-left:5px;flex:0 0 auto;pointer-events:none;}',
    '}',
  ].join('\n');

  const isFn = (v) => typeof v === 'function';
  const markOwned = (el) => { if (isFn(el?.setAttribute)) for (let i = 0; i < NO_TR.length; i++) el.setAttribute(NO_TR[i][0], NO_TR[i][1]); return el; };

  function normalizeLang(raw, win) {
    let s = String(raw || '').trim().toLowerCase().replace(/_/g, '-');
    if (!s || s === 'auto') s = String(win?.navigator?.language || 'en').toLowerCase().replace(/_/g, '-');
    if (s === 'yue' || s.startsWith('yue-')) return 'zh-CN';
    if (s.startsWith('zh')) return /tw|hk|mo|hant/.test(s) ? 'zh-TW' : 'zh-CN';
    for (const loc of ['ja', 'ko', 'es', 'fr', 'de', 'tr', 'vi']) if (s.startsWith(loc)) return loc;
    return s.startsWith('pt') ? 'pt-BR' : 'en';
  }

  function t(lang, key, vars) {
    const loc = I18N[lang] ? lang : normalizeLang(lang);
    let out = (I18N[loc] || I18N.en)[key] || I18N.en[key] || key;
    if (vars) for (const k of Object.keys(vars)) out = out.split('{' + k + '}').join(String(vars[k]));
    return out;
  }

  function mkSvg(doc, paths, cls = '', sz = 13) {
    if (!isFn(doc?.createElementNS)) return doc.createElement('span');
    const svg = doc.createElementNS(SVG_NS, 'svg');
    if (cls) svg.setAttribute('class', cls);
    for (const [k, v] of [['width', sz], ['height', sz], ['viewBox', '0 0 24 24'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', '1.8'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']]) {
      svg.setAttribute(k, String(v));
    }
    for (const d of paths) { const p = doc.createElementNS(SVG_NS, 'path'); p.setAttribute('d', d); svg.appendChild(p); }
    return svg;
  }

  function resolveCascadeId(win, doc) {
    const conv = doc?.querySelector?.('[data-testid="conversation-view"]');
    const attrId = conv?.getAttribute?.('data-cascade-id') || conv?.getAttribute?.('data-conversation-id');
    if (attrId) return String(attrId);
    const p = String(win?.location?.pathname || '');
    const m = p.match(/\/(?:conversations?|chat|c)\/([^/?#]+)/i);
    if (m && m[1]) return m[1];
    const q = String(win?.location?.search || '');
    const qm = q.match(/[?&](?:cascadeId|conversationId)=([^&]+)/i);
    if (qm && qm[1]) return qm[1];
    return '__default__';
  }

  function findMainComposer(win, doc) {
    const dom = win?.__agPrismComposerDraftsDom || G.__agPrismComposerDraftsDom;
    if (isFn(dom?.findComposer)) {
      const found = dom.findComposer(doc);
      const ed = found?.editor || found;
      if (ed && !ed.closest?.(SIDE_PANE_SEL)) return ed;
    }
    const cands = doc?.querySelectorAll?.('[data-testid="chat-input"] [contenteditable="true"], .surface-composer-card [contenteditable="true"], [data-lexical-editor="true"], textarea') || [];
    for (let i = 0; i < cands.length; i++) {
      if (!cands[i].closest?.(SIDE_PANE_SEL)) return cands[i];
    }
    return null;
  }

  function writeToMainComposer(win, doc, text, mode = 'append') {
    const clean = String(text || '').trim();
    if (!clean) return false;
    const ed = findMainComposer(win, doc);
    if (!ed) return false;
    const dom = win?.__agPrismComposerDraftsDom || G.__agPrismComposerDraftsDom;
    const sf = win?.__agPrismStrictInputFocus || G.__agPrismStrictInputFocus;
    try { sf?.allowReturnFocus?.(doc, ed, 320); } catch {}
    let prev = '';
    if (isFn(dom?.readEditorPlainText)) prev = String(dom.readEditorPlainText(ed) || '');
    else prev = String(typeof ed.value === 'string' ? ed.value : ed.textContent || '');
    const next = mode === 'replace' || !prev.trim() ? clean : prev.replace(/\s+$/, '') + '\n' + clean;
    if (isFn(dom?.writeEditorPlainText)) {
      const ok = Boolean(dom.writeEditorPlainText(win, doc, ed, next));
      try { ed.focus?.(); } catch {}
      return ok;
    }
    if (typeof ed.value === 'string') ed.value = next;
    else ed.textContent = next;
    try {
      const Ev = win?.Event || G.Event;
      if (isFn(Ev)) ed.dispatchEvent?.(new Ev('input', { bubbles: true }));
      ed.focus?.();
    } catch {}
    return true;
  }

  function isApprovalControl(node) {
    if (!node) return false;
    const tag = String(node.tagName || '').toUpperCase();
    if (tag === 'BUTTON' || node.getAttribute?.('role') === 'button') return true;
    const tid = String(node.getAttribute?.('data-testid') || '').toLowerCase();
    if (/(?:approve|allow|confirm|reject|deny|accept|proceed|cancel|always)/.test(tid)) return true;
    return Boolean(node.querySelector?.('button,[role="button"],[data-testid*="approve" i],[data-testid*="allow" i],[data-testid*="reject" i],[data-testid*="confirm" i]'));
  }

  function extractRowCleanText(row) {
    const out = [];
    const walk = (n) => {
      if (!n) return;
      if (n.nodeType === 3) { const s = String(n.nodeValue || '').trim(); if (s) out.push(s); return; }
      const tag = String(n.tagName || '').toUpperCase();
      if (tag === 'BUTTON' || tag === 'SVG' || n.getAttribute?.('data-ag-owned') === '1' || n.getAttribute?.('role') === 'button') return;
      if (n.children && n.children.length) {
        if (n._text && typeof n._text === 'string' && n._text.trim()) out.push(n._text.trim());
        for (let i = 0; i < n.children.length; i++) walk(n.children[i]);
      } else {
        const s = String(n.textContent || '').trim();
        if (s) out.push(s);
      }
    };
    walk(row);
    return out.join(' ').replace(/\s+/g, ' ').trim();
  }

  function isShortAmbientChime(mediaEl) {
    if (!mediaEl) return false;
    const tag = String(mediaEl.tagName || '').toUpperCase();
    if (tag === 'VIDEO') return false;
    if (mediaEl.controls || mediaEl.hasAttribute?.('controls')) return false;
    if (mediaEl.loop || mediaEl.hasAttribute?.('loop')) return false;
    const dur = Number(mediaEl.duration);
    if (Number.isFinite(dur) && dur > 4) return false;
    return true;
  }

  function createAntiFrustrationController(opts = {}) {
    const win = opts.win || (typeof window !== 'undefined' ? window : G);
    const doc = opts.doc || win?.document || (typeof document !== 'undefined' ? document : null);
    const getLang = isFn(opts.getLang) ? opts.getLang : () => 'en';
    const cooldownMs = Math.max(200, Number(opts.cooldownMs) || DEFAULT_COOLDOWN_MS);
    const nowFn = isFn(opts.now) ? opts.now : () => Date.now();
    const tr = (k, v) => t(getLang(), k, v);

    const foldedNodes = new Set();
    let dead = false, styleEl = null, pillEl = null;
    // #267 state
    const lru = new Map();
    let curVp = null, curCid = '', locked = false, lockedTop = 0, lastTop = 0, lastScrollH = 0;
    let userScrollDownTs = 0, userPtrDownTs = 0, restoringScroll = false, hasNewOutput = false, restoreRaf = 0;
    const vpUnsubs = [];
    // #270 state
    let lastChimeAt = -1e12, lastNotifyAt = -1e12, suppressedChimes = 0, suppressedNotifies = 0;
    let origMediaPlay = null, wrappedMediaPlay = null, mediaProto = null;
    let origNotification = null, wrappedNotification = null;
    const activePopCloses = [];

    function ensureStyle() {
      if (dead || !doc?.createElement) return null;
      let st = isFn(doc.getElementById) ? doc.getElementById(STYLE_ID) : null;
      if (!st) {
        st = markOwned(doc.createElement('style'));
        st.id = STYLE_ID;
        st.textContent = ANTIFRUSTRATION_CSS;
        (doc.head || doc.documentElement || doc.body)?.appendChild?.(st);
      } else if (st.textContent !== ANTIFRUSTRATION_CSS) st.textContent = ANTIFRUSTRATION_CSS;
      return (styleEl = st);
    }

    function lruSet(cid, val) {
      if (!cid) return;
      if (lru.has(cid)) lru.delete(cid);
      lru.set(cid, { ...val, ts: nowFn() });
      while (lru.size > LRU_MAX) lru.delete(lru.keys().next().value);
    }

    const distFromBottom = (vp) => Math.max(0, (Number(vp?.scrollHeight) || 0) - (Number(vp?.scrollTop) || 0) - (Number(vp?.clientHeight) || 0));

    function updatePill() {
      if (dead || !doc?.body) return;
      const show = Boolean(locked && hasNewOutput && curVp);
      if (!show) {
        if (pillEl) pillEl.setAttribute('data-visible', '0');
        return;
      }
      if (!pillEl || pillEl.isConnected === false) {
        pillEl = markOwned(doc.createElement('button'));
        pillEl.type = 'button';
        pillEl.className = 'ag-af-new-out-pill';
        pillEl.setAttribute('data-ag-cs-prism-box', '1');
        pillEl.setAttribute('data-ag-cs-prism-reflect', 'bottom');
        pillEl.addEventListener('click', (e) => {
          e?.preventDefault?.(); e?.stopPropagation?.();
          if (!curVp) return;
          locked = false; hasNewOutput = false; userScrollDownTs = nowFn();
          const targetBottom = Math.max(0, (curVp.scrollHeight || 0) - (curVp.clientHeight || 0));
          if (isFn(curVp.scrollTo)) try { curVp.scrollTo({ top: targetBottom, behavior: 'smooth' }); } catch { curVp.scrollTop = targetBottom; }
          else curVp.scrollTop = targetBottom;
          lastTop = curVp.scrollTop;
          lruSet(curCid, { scrollTop: curVp.scrollTop, locked: false });
          updatePill();
        });
        doc.body.appendChild(pillEl);
      }
      const lbl = tr('newOutput');
      pillEl.setAttribute('aria-label', lbl);
      pillEl.setAttribute('data-visible', '1');
      while (pillEl.firstChild) pillEl.removeChild(pillEl.firstChild);
      pillEl.appendChild(mkSvg(doc, ['M12 5v14', 'M6 13l6 6 6-6'], 'ag-af-pill-ico', 13));
      const sp = doc.createElement('span'); sp.textContent = lbl; pillEl.appendChild(sp);
    }

    function unbindViewport() {
      while (vpUnsubs.length) try { vpUnsubs.pop()(); } catch {}
      curVp = null;
    }

    function onViewportWheel(ev) {
      if (dead || !curVp) return;
      const dy = Number(ev?.deltaY) || 0;
      if (dy > 0) userScrollDownTs = nowFn();
      else if (dy < 0 && distFromBottom(curVp) > SCROLL_LOCK_DIST_PX) {
        locked = true; lockedTop = curVp.scrollTop; lruSet(curCid, { scrollTop: lockedTop, locked: true });
      }
    }

    function onViewportPointerDown() { if (!dead) userPtrDownTs = nowFn(); }

    function onViewportScroll() {
      if (dead || !curVp || restoringScroll) return;
      const top = Number(curVp.scrollTop) || 0;
      const dist = distFromBottom(curVp);
      const userDriving = (nowFn() - userScrollDownTs < 400) || (nowFn() - userPtrDownTs < 1500);
      if (locked) {
        if (!userDriving && top > lockedTop + 24) {
          restoringScroll = true;
          try { curVp.scrollTop = lockedTop; } finally { restoringScroll = false; }
          hasNewOutput = true;
          updatePill();
          return;
        }
        if (dist <= SCROLL_UNLOCK_DIST_PX) {
          locked = false; hasNewOutput = false; lastTop = top;
          lruSet(curCid, { scrollTop: top, locked: false });
          updatePill();
          return;
        }
        lockedTop = top; lastTop = top;
        lruSet(curCid, { scrollTop: top, locked: true });
        return;
      }
      if (top < lastTop - 4 && dist > SCROLL_LOCK_DIST_PX) {
        locked = true; lockedTop = top;
        lruSet(curCid, { scrollTop: top, locked: true });
      } else {
        lruSet(curCid, { scrollTop: top, locked: false });
      }
      lastTop = top;
    }

    function syncScrollGuard() {
      if (dead || !doc) return;
      const vp = doc.querySelector?.('[data-testid="autoscroll-viewport"]');
      if (!vp) { unbindViewport(); hasNewOutput = false; updatePill(); return; }
      const cid = resolveCascadeId(win, doc);
      const switchedCid = cid !== curCid;
      if (curVp !== vp) {
        unbindViewport();
        curVp = vp;
        lastTop = Number(vp.scrollTop) || 0;
        lastScrollH = Number(vp.scrollHeight) || 0;
        if (isFn(vp.addEventListener)) {
          vp.addEventListener('scroll', onViewportScroll, { passive: true });
          vp.addEventListener('wheel', onViewportWheel, { passive: true });
          vp.addEventListener('pointerdown', onViewportPointerDown, { passive: true });
          vpUnsubs.push(
            () => vp.removeEventListener('scroll', onViewportScroll),
            () => vp.removeEventListener('wheel', onViewportWheel),
            () => vp.removeEventListener('pointerdown', onViewportPointerDown)
          );
        }
      }
      if (switchedCid) {
        curCid = cid;
        const saved = lru.get(cid);
        if (saved) {
          const applySaved = () => {
            restoreRaf = 0;
            if (dead || !curVp || curCid !== cid) return;
            restoringScroll = true;
            try { curVp.scrollTop = saved.scrollTop; } finally { restoringScroll = false; }
            lastTop = curVp.scrollTop;
            locked = Boolean(saved.locked && distFromBottom(curVp) > SCROLL_LOCK_DIST_PX);
            lockedTop = curVp.scrollTop;
            hasNewOutput = false;
            updatePill();
          };
          if (restoreRaf) { try { win?.cancelAnimationFrame?.(restoreRaf); } catch {} restoreRaf = 0; }
          if (isFn(win?.requestAnimationFrame)) restoreRaf = win.requestAnimationFrame(applySaved);
          else applySaved();
        } else {
          locked = false; hasNewOutput = false; lockedTop = Number(vp.scrollTop) || 0; lastTop = lockedTop;
          updatePill();
        }
      } else {
        const sh = Number(vp.scrollHeight) || 0;
        if (locked && sh > lastScrollH + 8) { hasNewOutput = true; updatePill(); }
        lastScrollH = sh;
      }
    }

    // #269: Queued message recall-edit & safe permission card folding
    function syncQueuedRecall() {
      if (dead || !doc?.querySelectorAll) return;
      const cards = doc.querySelectorAll('[data-testid="queued-messages-card"]');
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        let rows = card.querySelectorAll?.('[data-testid="queued-message-item"],[data-queued-message],li');
        if (!rows || !rows.length) rows = Array.from(card.children || []).filter((ch) => ch.querySelector?.('button'));
        for (let j = 0; j < rows.length; j++) {
          const row = rows[j];
          if (!row || row.querySelector?.('.ag-af-recall-btn')) continue;
          const nativeBtns = Array.from(row.querySelectorAll?.('button') || []).filter((b) => b.getAttribute?.('data-ag-owned') !== '1');
          const delBtn = nativeBtns.find((b) => /delete|remove|cancel|trash|close|删除|移除|取消/i.test(String(b.getAttribute?.('data-testid') || '') + ' ' + String(b.getAttribute?.('aria-label') || '') + ' ' + String(b.getAttribute?.('title') || '') + ' ' + String(b.textContent || ''))) || nativeBtns[nativeBtns.length - 1];
          if (!delBtn) continue;
          const btn = markOwned(doc.createElement('button'));
          btn.type = 'button';
          btn.className = 'ag-af-recall-btn';
          const lbl = tr('recallEdit');
          btn.setAttribute('title', lbl);
          btn.setAttribute('aria-label', lbl);
          btn.appendChild(mkSvg(doc, ['M9 14l-4-4 4-4', 'M5 10h11a4 4 0 0 1 0 8h-1'], 'ag-af-recall-ico', 13));
          btn.addEventListener('click', (e) => {
            e?.preventDefault?.(); e?.stopPropagation?.();
            const txt = extractRowCleanText(row);
            try { delBtn.click?.(); } catch {}
            if (txt) writeToMainComposer(win, doc, txt, 'append');
          });
          if (delBtn.parentNode && isFn(delBtn.parentNode.insertBefore)) delBtn.parentNode.insertBefore(btn, delBtn);
          else row.appendChild(btn);
        }
      }
    }

    function attachPermFoldToggle(targetEl, extraCount, isList) {
      if (targetEl.getAttribute?.('data-ag-af-fold-bound') === '1') return;
      targetEl.setAttribute('data-ag-af-fold-bound', '1');
      foldedNodes.add(targetEl);
      const applyFold = (expanded) => {
        targetEl.setAttribute('data-ag-af-expanded', expanded ? '1' : '0');
        if (isList) {
          const items = Array.from(targetEl.children || []);
          for (let k = PERM_LIST_MAX; k < items.length; k++) {
            if (!isApprovalControl(items[k])) items[k].classList?.toggle?.('ag-af-perm-item-hidden', !expanded);
          }
        } else {
          targetEl.classList?.toggle?.('ag-af-perm-folded', !expanded);
        }
      };
      applyFold(false);
      const tog = markOwned(doc.createElement('button'));
      tog.type = 'button';
      tog.className = 'ag-af-perm-toggle';
      const refreshLabel = () => {
        const exp = targetEl.getAttribute?.('data-ag-af-expanded') === '1';
        tog.textContent = exp ? tr('collapseDetails') : tr('expandDetails', { n: extraCount });
        tog.setAttribute('aria-expanded', exp ? 'true' : 'false');
      };
      refreshLabel();
      tog.addEventListener('click', (e) => {
        e?.preventDefault?.(); e?.stopPropagation?.();
        applyFold(targetEl.getAttribute?.('data-ag-af-expanded') !== '1');
        refreshLabel();
      });
      if (targetEl.parentNode && isFn(targetEl.parentNode.insertBefore)) targetEl.parentNode.insertBefore(tog, targetEl.nextSibling || null);
      else targetEl.parentNode?.appendChild?.(tog);
    }

    function syncPermissionCards() {
      if (dead || !doc?.querySelectorAll) return;
      const cards = doc.querySelectorAll(PERM_CARD_SEL);
      for (let i = 0; i < cards.length; i++) {
        const card = cards[i];
        const lists = card.querySelectorAll?.('ul,ol,[data-testid*="dir" i],[data-testid*="list" i]') || [];
        for (let j = 0; j < lists.length; j++) {
          const list = lists[j];
          if (isApprovalControl(list) || (list.children?.length || 0) <= PERM_LIST_MAX) continue;
          attachPermFoldToggle(list, list.children.length, true);
        }
        const texts = card.querySelectorAll?.('pre,code,[data-testid*="path" i],[data-testid*="command" i],[data-testid*="detail" i]') || [];
        for (let j = 0; j < texts.length; j++) {
          const nd = texts[j];
          if (isApprovalControl(nd) || nd.closest?.('[data-ag-af-fold-bound="1"]')) continue;
          const len = String(nd.textContent || '').trim().length;
          if (len > PERM_LONG_TEXT) attachPermFoldToggle(nd, len, false);
        }
      }
    }

    // #266: Side-question / subagent outline nav, cross-pane quote & approval badge
    function syncSidePanels() {
      if (dead || !doc?.querySelectorAll) return;
      const panels = doc.querySelectorAll(SIDE_PANE_SEL);
      for (let i = 0; i < panels.length; i++) {
        const pane = panels[i];
        if (pane.querySelector?.('.ag-af-side-bar')) continue;
        const bar = markOwned(doc.createElement('div'));
        bar.className = 'ag-af-side-bar';
        const outBtn = markOwned(doc.createElement('button'));
        outBtn.type = 'button'; outBtn.className = 'ag-af-side-btn ag-af-outline-btn';
        outBtn.appendChild(mkSvg(doc, ['M4 6h16', 'M4 12h12', 'M4 18h8'], 'ag-af-side-ico', 12));
        const outTxt = doc.createElement('span'); outTxt.textContent = tr('outline'); outBtn.appendChild(outTxt);
        let pop = null, popUnsubs = [];
        const closePop = () => {
          while (popUnsubs.length) try { popUnsubs.pop()(); } catch {}
          try { pop?.remove?.(); } catch {}
          pop = null;
        };
        outBtn.addEventListener('click', (e) => {
          e?.preventDefault?.(); e?.stopPropagation?.();
          if (pop) { closePop(); return; }
          pop = markOwned(doc.createElement('div'));
          pop.className = 'ag-af-outline-pop';
          pop.setAttribute('data-ag-cs-prism-box', '1');
          pop.setAttribute('data-ag-cs-prism-reflect', 'bottom');
          const nodes = pane.querySelectorAll?.('[data-testid="planner-response-text"],[data-testid="agent-response"],[data-testid="conversation-turn"],h1,h2,h3') || [];
          if (!nodes.length) {
            const emp = doc.createElement('div'); emp.className = 'ag-af-outline-item'; emp.textContent = tr('emptyOutline'); pop.appendChild(emp);
          } else {
            for (let k = 0; k < nodes.length && k < 24; k++) {
              const target = nodes[k];
              const item = markOwned(doc.createElement('button'));
              item.type = 'button'; item.className = 'ag-af-outline-item';
              item.textContent = String(target.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 56) || tr('turnItem', { n: k + 1 });
              item.addEventListener('click', (ev) => {
                ev?.preventDefault?.(); ev?.stopPropagation?.();
                try { target.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); } catch {}
                closePop();
              });
              pop.appendChild(item);
            }
          }
          bar.appendChild(pop);
          if (isFn(doc?.addEventListener)) {
            const onOut = (ev) => { if (pop && !pop.contains?.(ev?.target) && ev?.target !== outBtn && !outBtn.contains?.(ev?.target)) closePop(); };
            const onEsc = (ev) => { if (ev?.key === 'Escape') closePop(); };
            doc.addEventListener('pointerdown', onOut, true); doc.addEventListener('keydown', onEsc, true);
            popUnsubs.push(() => doc.removeEventListener('pointerdown', onOut, true), () => doc.removeEventListener('keydown', onEsc, true));
          }
        });
        activePopCloses.push(closePop);

        const qBtn = markOwned(doc.createElement('button'));
        qBtn.type = 'button'; qBtn.className = 'ag-af-side-btn ag-af-quote-btn';
        qBtn.appendChild(mkSvg(doc, ['M3 21c3 0 7-1 7-8V5c0-1.25-.75-2-2-2H4c-1.25 0-2 .75-2 2v6c0 1.25.75 2 2 2h4', 'M15 21c3 0 7-1 7-8V5c0-1.25-.75-2-2-2h-4c-1.25 0-2 .75-2 2v6c0 1.25.75 2 2 2h4'], 'ag-af-side-ico', 12));
        const qTxt = doc.createElement('span'); qTxt.textContent = tr('quoteToMain'); qBtn.appendChild(qTxt);
        qBtn.addEventListener('click', (e) => {
          e?.preventDefault?.(); e?.stopPropagation?.();
          let sel = '';
          try {
            const s = win?.getSelection?.();
            if (s && s.anchorNode && pane.contains?.(s.anchorNode)) sel = String(s.toString() || '').trim();
          } catch {}
          if (!sel) {
            const resps = pane.querySelectorAll?.('[data-testid="planner-response-text"],[data-testid="agent-response"]') || [];
            const last = resps[resps.length - 1];
            sel = String(last?.textContent || '').trim().slice(0, 600);
          }
          if (!sel) return;
          const quoted = sel.split('\n').map((l) => '> ' + l).join('\n');
          writeToMainComposer(win, doc, quoted, 'append');
        });
        bar.appendChild(outBtn);
        bar.appendChild(qBtn);
        if (pane.firstChild && isFn(pane.insertBefore)) pane.insertBefore(bar, pane.firstChild);
        else pane.appendChild(bar);
      }

      // Pending-approval amber badge on matching subagent tab across all [data-side-panel-strip] instances
      const strips = doc.querySelectorAll?.('[data-side-panel-strip]') || [];
      if (!strips.length) return;
      const subConvs = doc.querySelectorAll?.('[data-testid="subagent-tab-conversation"]') || [];
      const pendingIds = new Set();
      let anyActivePending = false;
      for (let i = 0; i < subConvs.length; i++) {
        const sc = subConvs[i];
        if (!sc.querySelector?.(PERM_CARD_SEL + ',[data-status="pending-approval"]')) continue;
        anyActivePending = true;
        const sid = sc.getAttribute?.('data-subagent-id') || sc.getAttribute?.('data-tab-id') || sc.getAttribute?.('data-cascade-id');
        if (sid) pendingIds.add(String(sid));
      }
      for (let s = 0; s < strips.length; s++) {
        const tabs = strips[s].querySelectorAll?.('button,[role="tab"],[data-subagent-id],[data-tab-id]') || [];
        for (let i = 0; i < tabs.length; i++) {
          const tab = tabs[i];
          const tid = tab.getAttribute?.('data-subagent-id') || tab.getAttribute?.('data-tab-id') || tab.getAttribute?.('data-cascade-id') || '';
          const isPending = tab.getAttribute?.('data-pending-approval') === 'true' || tab.getAttribute?.('data-status') === 'pending-approval' ||
            (tid && pendingIds.has(String(tid))) ||
            (anyActivePending && !pendingIds.size && (tab.getAttribute?.('aria-selected') === 'true' || tab.getAttribute?.('data-active') === 'true'));
          const existing = tab.querySelector?.('.ag-af-subagent-badge');
          if (isPending && !existing) {
            const dot = markOwned(doc.createElement('span'));
            dot.className = 'ag-af-subagent-badge';
            dot.setAttribute('title', tr('pendingApproval'));
            dot.setAttribute('aria-label', tr('pendingApproval'));
            tab.appendChild(dot);
          } else if (!isPending && existing) { try { existing.remove(); } catch {} }
        }
      }
    }

    // #270: 2500ms cooldown on short ambient chimes + window.Notification (NEVER blocks <video> or controls media)
    function installAlertCooldown() {
      const HME = win?.HTMLMediaElement || G.HTMLMediaElement;
      if (HME?.prototype && isFn(HME.prototype.play) && !wrappedMediaPlay) {
        mediaProto = HME.prototype;
        let basePlay = mediaProto.play;
        while (basePlay && isFn(basePlay.__agPrismAfOrig)) basePlay = basePlay.__agPrismAfOrig;
        origMediaPlay = basePlay;
        const prevPlay = basePlay;
        wrappedMediaPlay = function agPrismCooldownPlay() {
          if (!dead && isShortAmbientChime(this)) {
            const tNow = nowFn();
            if (tNow - lastChimeAt < cooldownMs) { suppressedChimes += 1; return Promise.resolve(); }
            lastChimeAt = tNow;
          }
          return prevPlay.apply(this, arguments);
        };
        wrappedMediaPlay.__agPrismAfOrig = prevPlay;
        try { mediaProto.play = wrappedMediaPlay; } catch { mediaProto = null; origMediaPlay = null; wrappedMediaPlay = null; }
      }
      if (win && isFn(win.Notification) && !wrappedNotification) {
        let baseNotif = win.Notification;
        while (baseNotif && isFn(baseNotif.__agPrismAfOrig)) baseNotif = baseNotif.__agPrismAfOrig;
        origNotification = baseNotif;
        const prevNotif = baseNotif;
        wrappedNotification = new Proxy(prevNotif, {
          get(target, prop, receiver) { return prop === '__agPrismAfOrig' ? prevNotif : Reflect.get(target, prop, receiver); },
          construct(target, args, newTarget) {
            if (!dead) {
              const tNow = nowFn();
              if (tNow - lastNotifyAt < cooldownMs) {
                suppressedNotifies += 1;
                return { title: String(args[0] || ''), suppressed: true, close() {}, addEventListener() {}, removeEventListener() {} };
              }
              lastNotifyAt = tNow;
            }
            return Reflect.construct(target, args, newTarget === wrappedNotification ? target : newTarget);
          },
        });
        try { win.Notification = wrappedNotification; } catch { origNotification = null; wrappedNotification = null; }
      }
    }

    function restoreAlertCooldown() {
      if (mediaProto && wrappedMediaPlay && mediaProto.play === wrappedMediaPlay) try { mediaProto.play = origMediaPlay; } catch {}
      mediaProto = null; origMediaPlay = null; wrappedMediaPlay = null;
      if (win && wrappedNotification && win.Notification === wrappedNotification) try { win.Notification = origNotification; } catch {}
      origNotification = null; wrappedNotification = null;
    }

    function sync() {
      if (dead) return;
      ensureStyle(); syncScrollGuard(); syncQueuedRecall(); syncPermissionCards(); syncSidePanels();
    }

    function destroy() {
      if (dead) return;
      dead = true;
      if (restoreRaf) { try { win?.cancelAnimationFrame?.(restoreRaf); } catch {} restoreRaf = 0; }
      unbindViewport(); restoreAlertCooldown();
      while (activePopCloses.length) try { activePopCloses.pop()(); } catch {}
      for (const nd of foldedNodes) {
        nd.classList?.remove?.('ag-af-perm-folded'); nd.removeAttribute?.('data-ag-af-fold-bound'); nd.removeAttribute?.('data-ag-af-expanded');
        const kids = Array.from(nd.children || []);
        for (let i = 0; i < kids.length; i++) kids[i].classList?.remove?.('ag-af-perm-item-hidden');
      }
      foldedNodes.clear();
      try { pillEl?.remove?.(); } catch {}
      pillEl = null;
      try { doc?.querySelectorAll?.('.ag-af-new-out-pill,.ag-af-recall-btn,.ag-af-perm-toggle,.ag-af-side-bar,.ag-af-subagent-badge')?.forEach?.((n) => n.remove()); } catch {}
      try { (isFn(doc?.getElementById) ? doc.getElementById(STYLE_ID) : styleEl)?.remove?.(); } catch {}
      styleEl = null;
    }

    installAlertCooldown(); sync();
    return {
      sync, destroy,
      getDebugState: () => ({ destroyed: dead, locked, hasNewOutput, curCid, lruSize: lru.size, suppressedChimes, suppressedNotifies, styleMounted: Boolean(doc?.getElementById?.(STYLE_ID)) }),
    };
  }

  const api = {
    STYLE_ID, ANTIFRUSTRATION_CSS, SUPPORTED_LOCALES, I18N, normalizeLang, t,
    isShortAmbientChime, isApprovalControl, createAntiFrustrationController,
  };
  G.__agPrismCodexFlowAntiFrustration = api;
  if (typeof window !== 'undefined' && window && window !== G) window.__agPrismCodexFlowAntiFrustration = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : this);
