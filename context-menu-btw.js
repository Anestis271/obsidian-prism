// Obsidian Prism -- Ch16 Unified Four-Zone Context Menu, /btw Side Chat & Turn Bar (context-menu-btw.js)
// Capture-phase on window, silent Shift+Right-Click passthrough, <=7 rows, 16px Gemini Web optics, 0 innerHTML.
(function (root) {
  'use strict';
  const G = root || (typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
  if (!G) return;

  const NS = 'http://www.w3.org/2000/svg';
  const PO_ID = 'ag-prism-overlay-portal';
  const NO_TR = 'translate:no,data-no-translate:true,data-ag-localization-skip:true,data-agy-no-translate:true,data-antigravity-zh-skip:1,data-ag-no-i18n:1,data-agi18n-ignore:true,data-ag-owned:1'.split(',').map((s) => s.split(':'));
  const CMDS = new Set(['/compact', '/learn', '/grill-me', '/plan']);
  const CONV = '[data-testid="conversation-view"]';
  const BOX = '[data-testid="agent-input-box"]';
  const CE = '[contenteditable="true"]';
  const SIDE = '[data-side-panel-focus-scope="true"],[data-testid="side-question-panel"]';
  const SIDE_IN = '[data-side-panel-focus-scope="true"] ' + CE + ',[data-testid="side-question-panel"] ' + CE;
  const SLASH = '[id^="typeahead-item-"][role="option"],[role="listbox"] [role="option"],[data-testid="slash-command-menu"] [role="option"]';
  const SEND = '[data-testid="input-send-button"],[data-testid="send-button"],' + BOX + ' button[type="submit"]';
  const FB_ICONS = {
    copy: ['M9 9h11v11H9z', 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'],
    sparkle: ['M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z'],
    chev: ['M9 18l6-6-6-6'],
  };
  const ICON_RULES = [
    [/paste/i, 'clipboard'], [/copy/i, 'copy'], [/fork/i, 'git-fork'], [/diff/i, 'diff'],
    [/quote/i, 'quote'], [/btw/i, 'btw'], [/source/i, 'togglePreviewSource'], [/external|openlink/i, 'openExternal'],
    [/toc/i, 'toc'], [/width/i, 'widthToggle'], [/exitfull/i, 'exitFullscreen'], [/export/i, 'exportMd'],
    [/markdown/i, 'markdown'], [/save/i, 'save'], [/share/i, 'share'], [/lightbox/i, 'eye'], [/link/i, 'link'],
    [/slash|compact|learn|grill/i, 'slash'], [/plan/i, 'plan'], [/delete|clear|close/i, 'trash'],
    [/fullscreen|maximize/i, 'maximize'], [/new/i, 'plus'],
  ];

  const safe = (f) => { try { return f(); } catch {} };
  const stop = (e) => { e?.preventDefault?.(); e?.stopPropagation?.(); };
  const isFld = (e) => /^(INPUT|TEXTAREA)$/i.test(e?.tagName || '');
  const sa = (el, o) => { if (el?.setAttribute) for (const k in o) el.setAttribute(k, o[k]); return el; };
  const noTr = (el) => { if (el?.setAttribute) for (let i = 0; i < NO_TR.length; i++) el.setAttribute(NO_TR[i][0], NO_TR[i][1]); return el; };
  const clip = (r, m = 8000, q) => { let t = String(r ?? '').replace(/\r\n?/g, '\n').trim(); if (q) t = t.replace(/\n{3,}/g, '\n\n'); return t.length > m ? t.slice(0, q ? m - 3 : m) + (q ? '...' : '') : t; };
  const toEl = (n) => (n?.nodeType === 1 || typeof n?.tagName === 'string' ? n : n?.parentElement || null);
  const isEditable = (n) => { const e = toEl(n); return !!(e && (isFld(e) || e.isContentEditable === true || e.closest?.('[contenteditable="true"],input,textarea'))); };
  const inferIcon = (id, ex, map) => (ex && map?.[ex] ? ex : ICON_RULES.find(([r]) => r.test(id))?.[1] || 'sparkle');

  function createContextMenuController(env = {}) {
    const doc = env.doc || G.document || null;
    const win = env.win || G.window || null;
    const nav = env.nav || win?.navigator || G.navigator || null;
    const W = win || G, de = doc?.documentElement;
    const qs = (s, r = doc) => r?.querySelector?.(s) || null;
    const qa = (s, r = doc) => r?.querySelectorAll?.(s) || [];
    const getSel = () => win?.getSelection?.() || doc?.getSelection?.();
    const stepMs = env.stepDelayMs >= 0 ? +env.stepDelayMs : 40;
    const toastMs = env.toastDurationMs >= 100 ? +env.toastDurationMs : 2600;
    const setT = env.setTimeout || ((f, m) => W.setTimeout(f, m)), clrT = env.clearTimeout || ((i) => W.clearTimeout(i));
    const reqRaf = env.requestAnimationFrame || (win?.requestAnimationFrame && ((f) => win.requestAnimationFrame(f)));
    const cxlRaf = env.cancelAnimationFrame || (win?.cancelAnimationFrame && ((i) => win.cancelAnimationFrame(i)));
    const mod = (k, ek) => env[ek] || win?.[k] || G[k] || null;
    const i18nMod = () => mod('__agPrismContextMenuI18n', 'i18n'), zonesMod = () => mod('__agPrismContextMenuZones', 'zones');
    const resolveLang = (raw) => { const m = i18nMod(); return raw && raw !== 'auto' ? (m?.normalizeLang ? m.normalizeLang(raw, win) : String(raw)) : (m?.resolveLang ? m.resolveLang(doc, win, { language: raw }) : 'en'); };
    const tr = (k, v, fb) => i18nMod()?.t?.(lang, k, v) ?? fb ?? k;

    let enabled = env.enabled !== false, destroyed = false, bound = false, openBound = false, slashBusy = false;
    let lang = resolveLang(env.lang || 'auto');
    let motionLevel = String(env.motionLevel || de?.getAttribute?.('data-ag-cs-motion') || 'ultra');
    let menuEl = null, submenuEl = null, toastEl = null, toastTid = null, styleEl = null, turnBarCtl = null;
    let curSel = '', items = [], activeIdx = -1, lastPos = null, rawPos = null, activeZone = null;
    const clean = new Set();

    const fail = (reason, ex) => ({ ok: false, reason, ...ex });
    const inSide = (el) => !!el?.closest?.(SIDE);
    const vp = () => [+(win?.innerWidth || de?.clientWidth || 1280), +(win?.innerHeight || de?.clientHeight || 800)];
    const defer = (fn, ms) => {
      let c; const isRaf = ms < 0 && reqRaf;
      const run = () => { clean.delete(c); if (!destroyed) fn(); };
      const id = isRaf ? reqRaf(run) : setT(run, ms < 0 ? Math.min(16, stepMs) : ms);
      clean.add(c = () => (isRaf ? cxlRaf?.(id) : clrT(id)));
      return c;
    };
    const waitStep = () => new Promise((r) => { let c; const id = setT(() => { clean.delete(c); r(); }, stepMs); clean.add(c = () => { clrT(id); r(); }); });
    const mk = (t, txt) => { const n = doc.createElement(t); if (txt != null) n.textContent = String(txt); return n; };
    const iconMap = () => mod('__agPrismContextMenuIcons', 'icons') || FB_ICONS;
    const mkSvg = (name, sz = 15) => {
      if (!doc?.createElementNS) return mk('span');
      const map = iconMap(), svg = sa(doc.createElementNS(NS, 'svg'), { width: String(sz), height: String(sz), viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
      for (const d of map[name] || FB_ICONS[name] || FB_ICONS.sparkle) svg.appendChild(sa(doc.createElementNS(NS, 'path'), { d }));
      return svg;
    };

    const ensureStyle = () => {
      const css = mod('__agPrismContextMenuCss', 'css') || '', sid = mod('__agPrismContextMenuStyleId', 'styleId') || 'ag-prism-ctx-menu-css';
      if (!css || !doc?.createElement) return null;
      let st = doc.getElementById?.(sid);
      if (!st) { st = noTr(mk('style')); st.id = sid; st.textContent = css; (doc.head || de || doc.body)?.appendChild?.(st); }
      else if (st.textContent !== css) st.textContent = css;
      return (styleEl = st);
    };

    const getPortal = () => {
      const b = doc?.body; if (!b) return null;
      let p = doc.getElementById?.(PO_ID) || qs('#' + PO_ID, b);
      if (!p && doc.createElement) { p = sa(noTr(mk('div')), { id: PO_ID }); if (p.style) p.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9990;contain:layout style'; b.appendChild(p); }
      return p || b;
    };
    const clearToast = () => { if (toastTid) { safe(toastTid); clean.delete(toastTid); toastTid = null; } safe(() => toastEl?.remove()); toastEl = null; };
    const showToast = (msg, tone = 'info') => {
      const host = getPortal(); if (destroyed || !host || !msg) return;
      clearToast();
      const el = sa(noTr(mk('div', msg)), { class: 'ag-cs-ctx-toast', role: 'status', 'aria-live': 'polite', 'data-tone': tone });
      host.appendChild(el); toastEl = el;
      toastTid = defer(() => { toastTid = null; if (toastEl === el) { safe(() => el.remove()); toastEl = null; } }, toastMs);
    };

    const findStore = () => safe(() => {
      if (!doc) return null;
      const pick = (f) => [f?.memoizedProps?.value?.store, f?.pendingProps?.value?.store, f?.memoizedProps?.store].find((s) => s?.dispatch && s?.getState);
      const seen = new WeakSet(), q = [], add = (x) => { if (x && typeof x === 'object' && !seen.has(x)) { seen.add(x); q.push(x); } };
      for (const r of [qs(CONV), doc.getElementById?.('root'), doc.body?.firstElementChild, doc.body]) {
        if (!r) continue;
        for (const k of Object.keys(r)) {
          if (!/^__react(?:Fiber|Container)\$/.test(k)) continue;
          const v = r[k];
          for (const s0 of [v?.current, v?.stateNode?.current, v]) {
            if (!s0 || typeof s0 !== 'object') continue;
            for (let c = s0, d = 0; c && d < 512 && !seen.has(c); c = c.return, d++) {
              seen.add(c); const st = pick(c); if (st) return st;
              if (c === s0) { add(c.child); add(c.sibling); }
            }
          }
        }
      }
      for (let i = 0; i < q.length && i < 6000; i++) { const f = q[i], st = pick(f); if (st) return st; add(f.child); add(f.sibling); }
      return null;
    }) || null;

    const getCascadeId = () => {
      const bCid = safe(() => (win?.__agPrismHostLsBridge || G.__agPrismHostLsBridge)?.readCascadeId?.());
      if (bCid) return bCid;
      const m = String((env.loc || win?.location || G.location)?.pathname || '').match(/\/c\/([^/?#]+)/);
      if (m?.[1]) return safe(() => decodeURIComponent(m[1])) || m[1];
      const row = qs('[data-testid="conversation-row-sidebar"][data-selected="true"]');
      return String(row?.getAttribute?.('data-cascade-id') || row?.dataset?.cascadeId || '').trim();
    };

    const edTxt = (ed) => String(isFld(ed) ? (ed.value ?? '') : (ed.textContent ?? '')).replace(/\u200B/g, '').trim();
    const findEmptyComposer = (ex) => {
      const ed = [qs(BOX + ' ' + CE + ',' + BOX + ' textarea'), qs(CE, doc?.getElementById?.('antigravity.agentSidePanelInputBox')), safe(() => qs('#antigravity\\.agentSidePanelInputBox ' + CE))].find((el) => el && !inSide(el));
      if (!ed) { showToast(tr('noComposer', null, 'Composer not found'), 'warn'); return { err: fail('no-composer', ex) }; }
      if (edTxt(ed)) { showToast(tr('draftBusy', null, 'Draft in composer; send or clear first'), 'warn'); return { err: fail('draft-not-empty', ex) }; }
      return { ed };
    };
    const fireEvt = (ed, ctor, type, init) => {
      if (!ed?.dispatchEvent) return;
      const C = win?.[ctor] || G[ctor], E = win?.Event || G.Event;
      let ev = (C && safe(() => new C(type, init))) || (E && safe(() => new E(type, init))) || { type };
      for (const k in init) if (!(k in ev)) safe(() => (ev[k] = init[k]));
      safe(() => ed.dispatchEvent(ev));
    };
    const insertText = (ed, text) => {
      if (!ed || !text) return;
      safe(() => (win?.__agPrismStrictInputFocus || G.__agPrismStrictInputFocus)?.allowReturnFocus?.(doc, ed, 280));
      safe(() => ed.focus?.());
      let emit = 0;
      if (isFld(ed)) {
        const v = String(ed.value || '') + text, p = W['HTML' + (/^I/i.test(ed.tagName) ? 'Input' : 'TextArea') + 'Element']?.prototype;
        if (!safe(() => (Object.getOwnPropertyDescriptor(p, 'value').set.call(ed, v), 1))) ed.value = v;
        emit = 1;
      } else {
        safe(() => { const s = getSel(); if (s?.removeAllRanges && doc?.createRange) { const r = doc.createRange(); r.selectNodeContents(ed); r.collapse(false); s.removeAllRanges(); s.addRange(r); } });
        if (safe(() => doc?.execCommand?.('insertText', false, text)) !== true) { ed.textContent = String(ed.textContent || '') + text; emit = 1; }
      }
      if (emit) fireEvt(ed, 'InputEvent', 'input', { bubbles: true, inputType: 'insertText', data: text });
    };

    const triggerBtw = (selectedText = '') => {
      if (destroyed) return fail('destroyed');
      const text = clip(selectedText), store = findStore();
      const tryBtn = () => { const b = text && qs('[data-testid="selection-btw-button"]'); return b?.click && safe(() => (b.click(), 1)) ? { ok: true, mode: 'native-button', quoted: true } : null; };
      if (store) {
        const cascadeId = getCascadeId();
        if (!cascadeId) return tryBtn() || (showToast(tr('noConv', null, 'Open a conversation first'), 'warn'), fail('no-cascade-id', { mode: 'no-conversation' }));
        const ps = { kind: 'cascadeId', cascadeId }, pl = { panelScope: ps, content: { type: 'sideQuestionView', sideQuestionView: {} }, tabId: 'side_question__draft' };
        const hasGet = typeof store.getState === 'function', s0 = hasGet ? safe(() => store.getState()) : null;
        let n = 0;
        for (const [type, payload] of [['sidePanelV2/setContent', pl], ['sidePanel/setContent', pl], ['sidePanel/setSidePanelOpen', { panelScope: ps, isOpen: true }], ...(text ? [['sideQuestion/enqueueDraftSideQuestionQuote', { parentCascadeId: cascadeId, text }]] : [])]) {
          if (safe(() => (store.dispatch({ type, payload }), 1))) n++;
        }
        if (n > 0 && (!hasGet || safe(() => store.getState()) !== s0 || qs(SIDE))) {
          const foc = () => { const el = qs(SIDE_IN); return !!(el?.focus && (safe(() => el.focus()), 1)); };
          defer(() => { if (!foc()) defer(foc, -1); }, -1);
          return { ok: true, mode: 'redux', cascadeId, quoted: !!text };
        }
      }
      const nb = tryBtn(); if (nb) return nb;
      const { ed, err } = findEmptyComposer({ mode: 'fallback-composer' }); if (err) return err;
      insertText(ed, text ? '/btw ' + clip(text, 1200, 1) : '/btw ');
      return { ok: true, mode: 'fallback-composer', quoted: !!text };
    };

    const triggerSlashCommand = async (cmd, selectedText = '') => {
      if (destroyed) return fail('destroyed');
      const raw = String(cmd || '').trim().toLowerCase(), norm = raw.startsWith('/') ? raw : '/' + raw;
      if (norm === '/btw') return triggerBtw(selectedText);
      const cx = { command: norm };
      if (!CMDS.has(norm)) return fail('unsupported-command', cx);
      if (slashBusy) return fail('busy', cx);
      slashBusy = true;
      try {
        const { ed, err } = findEmptyComposer(cx); if (err) return err;
        const startCid = getCascadeId();
        const guard = () => (destroyed ? fail('destroyed', cx) : ed.isConnected === false || (startCid && getCascadeId() !== startCid) ? fail('session-changed', cx) : null);
        const quote = norm === '/compact' ? '' : clip(selectedText, 1200, 1);
        insertText(ed, norm);
        const bare = norm.slice(1), re = new RegExp('(?:^|\\s)/?' + bare.replace('-', '\\-') + '(?:\\s|$)', 'i');
        let opt = null, pickEl = null;
        for (let t = 0; t < 10 && !opt; t++) {
          await waitStep(); const ab = guard(); if (ab) return ab;
          for (const o of qa(SLASH)) {
            if (o.getAttribute?.('aria-disabled') === 'true' || qs('[data-testid="menu-category-row"],[aria-disabled="true"]', o)) continue;
            const le = qs('[data-testid="menu-option-label"]', o);
            if (le) { const lv = String(le.textContent || '').trim().toLowerCase(); if (lv === bare || lv === norm) { opt = o; pickEl = le; break; } continue; }
            const lbl = String(o.textContent || o.getAttribute?.('data-value') || '').trim();
            if (re.test(lbl)) { opt = o; break; }
            if (!opt && lbl.toLowerCase().includes(norm)) opt = o;
          }
        }
        pickEl = pickEl || opt;
        const pickedFromMenu = !!pickEl?.click;
        if (pickedFromMenu) safe(() => pickEl.click());
        else { const cur = edTxt(ed).toLowerCase(); if (cur.startsWith(norm) && cur.slice(norm.length).trimStart().startsWith(norm)) return fail('duplicate-command', cx); }
        if (quote) { if (pickedFromMenu) { await waitStep(); const ab = guard(); if (ab) return ab; } insertText(ed, '\n' + quote); }
        await waitStep(); const ab = guard(); if (ab) return ab;
        let sendBtn = null;
        for (const sc of [ed.closest?.(BOX), doc]) {
          for (const b of qa(SEND, sc)) if (!inSide(b) && !b.disabled && b.getAttribute?.('aria-disabled') !== 'true' && !b.hasAttribute?.('disabled')) { sendBtn = b; break; }
          if (sendBtn) break;
        }
        let submitMethod = 'enter-key';
        if (sendBtn?.click) { safe(() => sendBtn.click()); submitMethod = 'click-send-button'; }
        else fireEvt(ed, 'KeyboardEvent', 'keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true });
        return { ok: true, command: norm, pickedFromMenu, hasQuote: !!quote, submitMethod };
      } finally { slashBusy = false; }
    };

    const copySelection = async (text) => {
      if (!text) return false;
      const fin = (ok) => (ok && showToast(tr('copied', null, 'Copied'), 'ok'), ok);
      if (env.copyText) return fin((await env.copyText(text)) !== false);
      if (nav?.clipboard?.writeText) { try { await nav.clipboard.writeText(text); return fin(true); } catch {} }
      const host = getPortal();
      if (!host || !doc.execCommand) return false;
      const ta = sa(mk('textarea'), { readonly: 'true' }); ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none'; host.appendChild(ta);
      try { ta.select?.(); return fin(!!doc.execCommand('copy')); } catch { return false; } finally { safe(() => ta.remove()); }
    };

    const closeSub = () => { safe(() => submenuEl?.remove()); submenuEl = null; };
    const setActive = (idx) => {
      if (!items.length) { activeIdx = -1; return; }
      activeIdx = ((idx % items.length) + items.length) % items.length;
      items.forEach((it, i) => { if (i === activeIdx) { it.el.setAttribute('data-active', '1'); safe(() => it.el.focus?.()); } else it.el.removeAttribute('data-active'); });
    };
    const onOtherOpen = (ev) => { safe(() => { if (ev?.detail?.source !== 'btw') close(); }); };
    const emitOpen = () => {
      safe(() => W.__agPrismInlineDiff?.closeMenuIfOpen?.());
      safe(() => { const CE = W.CustomEvent || (typeof CustomEvent === 'function' ? CustomEvent : null); win?.dispatchEvent?.(CE ? new CE('ag-prism:ctx-open', { detail: { source: 'btw' } }) : { type: 'ag-prism:ctx-open', detail: { source: 'btw' } }); });
    };
    const toggleOpen = (on) => {
      if (openBound === on) return;
      openBound = on;
      const m = on ? 'addEventListener' : 'removeEventListener';
      for (const [t, e, f, o] of [[doc, 'mousedown', onOutside, true], [doc, 'keydown', onKey, true], [doc, 'scroll', onScroll, { capture: true, passive: true }], [win, 'blur', close], [win, 'resize', close], [win, 'ag-prism:ctx-open', onOtherOpen]]) t?.[m]?.(e, f, o);
    };
    const close = () => {
      toggleOpen(false); closeSub(); safe(() => menuEl?.remove());
      menuEl = null; items = []; activeIdx = -1; curSel = ''; lastPos = null; rawPos = null; activeZone = null;
    };

    const runAct = (fn) => (e) => { stop(e); close(); const r = safe(() => fn?.()); if (typeof r?.catch === 'function') r.catch(() => {}); };
    const mkBox = (cls, extra) => {
      const b = sa(noTr(mk('div')), { class: cls, role: 'menu', 'data-ag-prism-ctx-menu': '1', 'data-ag-cs-prism-box': '1', 'data-ag-cs-prism-reflect': 'bottom', ...extra });
      b.addEventListener('mousedown', (e) => e.preventDefault?.());
      return b;
    };
    const mkRowBtn = (row, sz = 15) => {
      const b = sa(mk('button'), { class: 'ag-cs-ctx-item', role: 'menuitem', 'data-ctx-action': row.id, type: 'button' });
      if (row.disabled) b.disabled = true;
      b.appendChild(mkSvg(inferIcon(row.id, row.icon, iconMap()), sz));
      const lbl = mk('span', row.label || row.id); lbl.className = 'ag-cs-ctx-lbl'; b.appendChild(lbl);
      return b;
    };

    const openSub = (anchorBtn, subList) => {
      closeSub();
      if (!menuEl || !Array.isArray(subList) || !subList.length) return;
      const sub = mkBox('ag-cs-ctx-submenu');
      for (const s of subList) { const sb = mkRowBtn(s, 14); sb.addEventListener('click', runAct(s.run)); sub.appendChild(sb); }
      (getPortal() || doc.body).appendChild(sub);
      const [vw, vh] = vp(), mr = menuEl.getBoundingClientRect?.() || { left: 80, right: 320, top: 80 };
      const ar = anchorBtn.getBoundingClientRect?.() || { top: mr.top }, sr = sub.getBoundingClientRect?.();
      const sw = Math.round(sr?.width > 0 ? sr.width : 210), sh = Math.round(sr?.height > 0 ? sr.height : subList.length * 36 + 12);
      const mLeft = lastPos ? lastPos.left : mr.left, mRight = lastPos ? lastPos.left + lastPos.width : mr.right;
      const left = mRight + 6 + sw <= vw - 8 ? mRight + 6 : Math.max(8, mLeft - sw - 6);
      const top = Math.max(8, Math.min(ar.top - 4, vh - sh - 8));
      if (sub.style) Object.assign(sub.style, { left: Math.round(left) + 'px', top: Math.round(top) + 'px' });
      submenuEl = sub;
      safe(() => win?.__agPrismRim?.mountNewBoxes?.());
    };

    const fallbackSpec = (sel) => {
      const hs = !!sel;
      const qaList = [...(hs ? [{ id: 'copy', icon: 'copy', label: tr('copy', null, 'Copy'), run: () => copySelection(sel) }] : []), { id: 'btw', icon: 'sparkle', label: tr('railAskBtw', null, 'Ask /btw'), run: () => triggerBtw(sel) }];
      const list = [
        { id: 'btw', label: tr(hs ? 'btwSel' : 'btwPlain', null, hs ? 'Ask /btw on selection' : 'Open side chat'), run: () => triggerBtw(sel) },
        ...(hs ? [{ id: 'plan', label: tr('planSel', null, 'Plan selection'), run: () => triggerSlashCommand('/plan', sel) }] : []),
        { id: 'compact', label: tr('cmdCompact', null, '/compact'), run: () => triggerSlashCommand('/compact', '') },
        { id: 'learn', label: tr('cmdLearn', null, '/learn'), run: () => triggerSlashCommand('/learn', sel) },
        { id: 'grill-me', label: tr('cmdGrillMe', null, '/grill-me'), run: () => triggerSlashCommand('/grill-me', sel) },
      ].slice(0, 5);
      return { zone: 'conversation', kind: hs ? 'selection' : 'plain', lang, quickActions: qaList.slice(0, 4), items: list, totalRows: 1 + list.length, hasShiftFooter: false };
    };

    const openAt = (x, y, opts = {}) => {
      if (destroyed || !doc?.body) return null;
      close(); ensureStyle(); emitOpen();
      if (opts.lang) lang = resolveLang(opts.lang);
      const s = getSel(), autoSel = !s || s.isCollapsed === true || (s.anchorNode && isEditable(s.anchorNode)) ? '' : clip(s.toString?.());
      const sel = opts.selectedText !== undefined ? clip(opts.selectedText) : autoSel;
      curSel = sel; rawPos = [x, y];

      let spec = opts.spec || null;
      if (!spec) {
        const zm = zonesMod();
        const ctx = opts.ctx || (zm?.detectContextZone && opts.target ? zm.detectContextZone(opts.target, sel, { doc, win }) : null);
        spec = (ctx && zm?.buildMenuSpec)
          ? zm.buildMenuSpec(ctx, { doc, win, cfg: { language: lang }, triggerBtw, onToast: showToast, portal: getPortal(), onSidebarAction: env.onSidebarAction, onAuxAction: env.onAuxAction || win?.__agPrismOmni?.handleAuxAction })
          : fallbackSpec(sel);
      }
      if (!spec) return null;
      activeZone = spec.zone || 'conversation';

      const el = mkBox('ag-cs-ctx-menu', { tabindex: '-1', 'data-ag-cs-ctx-mode': sel ? 'selection' : 'plain', 'data-ag-cs-ctx-zone': activeZone, 'data-ag-cs-ctx-lang': lang });
      const qaList = Array.isArray(spec.quickActions) ? spec.quickActions.slice(0, 4) : [];
      const qaIds = new Set(qaList.map((q) => q.id));
      const rows = (Array.isArray(spec.items) ? spec.items : []).filter((r) => r && !qaIds.has(r.id)).slice(0, 5);
      items = [];
      if (qaList.length) {
        const rail = sa(mk('div'), { class: 'ag-cs-ctx-rail', role: 'group' });
        for (const q of qaList) {
          const qb = sa(mk('button'), { class: 'ag-cs-ctx-rail-btn', role: 'menuitem', 'data-ctx-action': q.id, type: 'button', title: q.label || q.id, 'aria-label': q.label || q.id });
          qb.appendChild(mkSvg(inferIcon(q.id, q.icon, iconMap()), 15));
          qb.addEventListener('click', runAct(q.run));
          rail.appendChild(qb);
        }
        el.appendChild(rail);
        if (rows.length) el.appendChild(sa(mk('div'), { role: 'separator' }));
      }
      for (const row of rows) {
        const btn = mkRowBtn(row, 15), idx = items.length;
        if (row.submenu?.length) {
          const ch = sa(mkSvg('chev', 13), { class: 'ag-cs-ctx-chev' }); btn.appendChild(ch);
          btn.setAttribute('aria-haspopup', 'menu');
          btn.onmouseenter = () => { setActive(idx); openSub(btn, row.submenu); };
          btn.addEventListener('click', (e) => { stop(e); openSub(btn, row.submenu); });
        } else {
          btn.onmouseenter = () => { setActive(idx); closeSub(); };
          btn.addEventListener('click', runAct(row.run));
        }
        items.push({ id: row.id, el: btn, row });
        el.appendChild(btn);
      }
      (getPortal() || doc.body).appendChild(el);
      menuEl = el;
      const [vw, vh] = vp(), rc = el.getBoundingClientRect?.();
      const w = Math.round((el.offsetWidth > 0 ? el.offsetWidth : rc?.width) || 248);
      const h = Math.round((el.offsetHeight > 0 ? el.offsetHeight : rc?.height) || (rows.length * 38 + (qaList.length ? 48 : 16)));
      const fit = (v, sz, lim) => { const n = +v || 0, f = n + sz + 8 > lim; return [Math.round(Math.max(8, Math.min(f ? n - sz : n, Math.max(8, lim - sz - 8)))), f]; };
      const [left, flipX] = fit(x, w, vw), [top, flipY] = fit(y, h, vh);
      if (flipY) el.setAttribute('data-ag-ctx-dir', 'up');
      Object.assign(el.style, { left: left + 'px', top: top + 'px', transformOrigin: (flipX ? '100%' : '0%') + ' ' + (flipY ? '100%' : '0%') });
      lastPos = { left, top, width: w, height: h, flipX, flipY };
      toggleOpen(true);
      safe(() => win?.__agPrismRim?.mountNewBoxes?.());
      return el;
    };

    const onCtx = (ev) => {
      try {
        if (destroyed || !enabled || !ev || ev.shiftKey === true || ev.defaultPrevented) return;
        const el = toEl(ev.target); if (!el) return;
        const zm = zonesMod(), ctx = zm?.detectContextZone ? zm.detectContextZone(el, getSel(), { doc, win }) : null;
        if (zm?.detectContextZone ? !ctx : (!el.closest?.(CONV) || el.isContentEditable === true)) return;
        ev.preventDefault?.(); ev.stopImmediatePropagation?.(); ev.stopPropagation?.();
        openAt(ev.clientX, ev.clientY, ctx ? { target: el, ctx, selectedText: ctx.selectedText } : { target: el });
      } catch {}
    };

    const onOutside = (ev) => { safe(() => { const t = ev?.target; if (menuEl && !(t && (menuEl.contains?.(t) || submenuEl?.contains?.(t)))) close(); }); };
    const onScroll = (ev) => { safe(() => { if (menuEl && ev?.target !== menuEl && ev?.target !== submenuEl) close(); }); };
    const onKey = (ev) => {
      safe(() => {
        if (!isOpen() || !ev) return;
        const k = ev.key, navMap = { Home: 0, End: items.length - 1, ArrowDown: activeIdx < 0 ? 0 : activeIdx + 1, ArrowUp: activeIdx < 0 ? items.length - 1 : activeIdx - 1 };
        if (k === 'Escape') { stop(ev); close(); }
        else if (k === 'ArrowLeft' && submenuEl) { stop(ev); closeSub(); }
        else if (k === 'ArrowRight' && items[activeIdx]?.row?.submenu) { stop(ev); openSub(items[activeIdx].el, items[activeIdx].row.submenu); }
        else if (k in navMap) { ev.preventDefault?.(); setActive(navMap[k]); }
        else if ((k === 'Enter' || k === ' ') && items[activeIdx]) { stop(ev); items[activeIdx].el.click(); }
      });
    };

    const ctxTarget = () => (win && typeof win.addEventListener === 'function' ? win : doc);
    const toggleCtx = (on) => { if (bound === on || (on && (destroyed || !ctxTarget()))) return; bound = on; ctxTarget()?.[on ? 'addEventListener' : 'removeEventListener']?.('contextmenu', onCtx, { capture: true }); };
    const syncTurnBar = () => {
      if (destroyed || !enabled) { safe(() => turnBarCtl?.destroy?.()); turnBarCtl = null; return; }
      const tbm = mod('__agPrismContextMenuTurnBar', 'turnBar');
      if (!tbm?.createTurnBarController || !doc?.body) return;
      if (!turnBarCtl) turnBarCtl = tbm.createTurnBarController({ win, doc, getLang: () => lang, onToast: showToast, triggerBtw, triggerSlash: triggerSlashCommand });
      else turnBarCtl.sync();
    };

    const isOpen = () => !!(menuEl && menuEl.isConnected !== false);
    const isActive = () => !destroyed && enabled;
    const getState = () => ({ enabled, destroyed, open: isOpen(), active: isActive(), zone: activeZone, lang, motionLevel, selectedText: curSel, position: lastPos ? { ...lastPos } : null, actions: items.map((it) => it.id), activeIndex: activeIdx, listenerBound: bound });
    const sync = (opts = {}) => {
      if (destroyed) return getState();
      const prev = lang;
      if (opts) {
        if ('enabled' in opts) enabled = opts.enabled !== false && opts.enabled !== 'off';
        if (opts.lang) lang = resolveLang(opts.lang);
        if (opts.motionLevel) motionLevel = String(opts.motionLevel);
      }
      if (enabled) { ensureStyle(); toggleCtx(true); syncTurnBar(); if (menuEl && rawPos && lang !== prev) openAt(rawPos[0], rawPos[1], { selectedText: curSel }); }
      else { close(); toggleCtx(false); syncTurnBar(); }
      return getState();
    };
    const destroy = () => {
      if (destroyed) return;
      destroyed = true; enabled = false; slashBusy = false;
      close(); clearToast(); toggleCtx(false); safe(() => turnBarCtl?.destroy?.()); turnBarCtl = null;
      clean.forEach((f) => safe(f)); clean.clear();
      qa('.ag-cs-ctx-menu,.ag-cs-ctx-submenu,.ag-cs-ctx-toast').forEach((n) => safe(() => n.remove()));
      safe(() => styleEl?.remove?.()); styleEl = null;
      const pr = doc?.getElementById?.(PO_ID) || qs('#' + PO_ID);
      if (pr && !pr.children?.length) safe(() => pr.remove());
    };

    if (doc && enabled) { ensureStyle(); toggleCtx(true); syncTurnBar(); }
    return { sync, destroy, isOpen, isActive, getState, openAt, close, triggerBtw, triggerSlashCommand };
  }

  safe(() => G.__agPrismContextMenu?.destroy?.());
  const api = Object.assign(createContextMenuController(), { createContextMenuController });
  G.__agPrismContextMenu = api;
  G.__agPrismContextMenuBtw = api;
  if (G.window && G.window !== G) { G.window.__agPrismContextMenu = api; G.window.__agPrismContextMenuBtw = api; }
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : typeof window !== 'undefined' ? window : null);
