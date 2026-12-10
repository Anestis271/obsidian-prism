import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createSettingsMiniDom, assertCssHygiene, assertFileHygiene } from './helpers/mini-dom.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');

const SS_I18N_PATH = path.join(ROOT, 'vendor', 'side-stage', 'side-stage-i18n.js');
const SS_STYLES_PATH = path.join(ROOT, 'vendor', 'side-stage', 'side-stage-styles.js');
const SS_CAPTURE_PATH = path.join(ROOT, 'vendor', 'side-stage', 'side-stage-capture.js');
const SS_CLIENT_PATH = path.join(ROOT, 'vendor', 'side-stage', 'side-stage-client.js');
const NS_STYLES_PATH = path.join(ROOT, 'vendor', 'native-skin', 'native-skin-styles.js');
const NS_CLIENT_PATH = path.join(ROOT, 'vendor', 'native-skin', 'native-skin-client.js');
const ART_POLISH_PATH = path.join(ROOT, 'vendor', 'omni-viewer', 'omni-artifact-polish.js');
const AUX_OVERLAY_PATH = path.join(ROOT, 'vendor', 'omni-viewer', 'omni-aux-overlay.js');
const OMNI_CLIENT_PATH = path.join(ROOT, 'vendor', 'omni-viewer', 'omni-client.js');
const BASKET_PATH = path.join(ROOT, 'src', 'runtime', 'annotation-basket.js');

const ssI18n = require(SS_I18N_PATH);
const ssStyles = require(SS_STYLES_PATH);
const ssCapture = require(SS_CAPTURE_PATH);
const ssClient = require(SS_CLIENT_PATH);
const nsStyles = require(NS_STYLES_PATH);
const nsClient = require(NS_CLIENT_PATH);
const artPolish = require(ART_POLISH_PATH);
const basketMod = require(BASKET_PATH);

const CANONICAL_11_LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'tr', 'vi', 'pt-BR'];
const NON_CJK_8_LOCALES = ['en', 'ko', 'es', 'fr', 'de', 'tr', 'vi', 'pt-BR'];
const CJK_RE = /[\u3400-\u9FFF\uF900-\uFAFF]/;

function createWave2Env(lang = 'zh-CN') {
  const { doc } = createSettingsMiniDom();
  doc.documentElement.lang = lang;
  doc.documentElement.setAttribute('lang', lang);
  doc.documentElement.setAttribute('data-ag-cs-style', 'dark');

  const winListeners = new Map();
  const origCreate = doc.createElement.bind(doc);

  const enhance = (el) => {
    const origSetAttr = el.setAttribute.bind(el);
    el.setAttribute = (k, v) => {
      origSetAttr(k, v);
      if (k === 'class' && !el._isSvg) el.className = String(v);
    };
    if (!el.insertBefore) {
      el.insertBefore = (node, ref) => {
        if (!ref) return el.appendChild(node);
        const idx = el.children.indexOf(ref);
        if (idx < 0) return el.appendChild(node);
        node.parentElement = el;
        node.parentNode = el;
        el.children.splice(idx, 0, node);
        return node;
      };
    }
    if (!el.matches) el.matches = (sel) => el.closest(sel) === el;
    if (!el.contains) {
      el.contains = (other) => {
        for (let cur = other; cur; cur = cur.parentElement || cur.parentNode) {
          if (cur === el) return true;
        }
        return false;
      };
    }
    if (!el.getBoundingClientRect) {
      el.getBoundingClientRect = () => ({ left: 0, top: 0, right: 1280, bottom: 800, width: 1280, height: 800 });
    }
    el.ownerDocument = doc;
    return el;
  };

  doc.createElement = (tag) => enhance(origCreate(tag));
  doc.createElementNS = (ns, tag) => {
    const el = enhance(origCreate(tag));
    if (ns === 'http://www.w3.org/2000/svg') {
      el._isSvg = true;
      // Real Chromium trap: SVGElement.prototype.className is a read-only getter
      Object.defineProperty(el, 'className', { get() { return el.getAttribute('class') || ''; }, configurable: true });
    }
    return el;
  };
  enhance(doc.documentElement);
  enhance(doc.head);
  enhance(doc.body);

  const win = {
    document: doc,
    innerWidth: 1280,
    innerHeight: 800,
    navigator: { language: lang },
    CustomEvent: class CustomEvent { constructor(type, init = {}) { this.type = type; this.detail = init.detail; } },
    Event: class Event { constructor(type, init = {}) { this.type = type; Object.assign(this, init); } },
    addEventListener(type, fn) { if (!winListeners.has(type)) winListeners.set(type, []); winListeners.get(type).push(fn); },
    removeEventListener(type, fn) { const arr = winListeners.get(type); if (arr) winListeners.set(type, arr.filter((f) => f !== fn)); },
    dispatchEvent(ev) { for (const fn of [...(winListeners.get(ev.type) || [])]) fn(ev); },
  };
  doc.defaultView = win;
  return { doc, win, mk: (t) => doc.createElement(t) };
}

test('1. M2/M6/M5 hygiene: 11-locale completeness (0 CJK in non-CJK, 0 yue), CSS pure ASCII/0 :has/0 cold-blue, <=800 lines / 40KB, 0 innerHTML/browser-occluder', () => {
  assert.deepEqual([...ssI18n.SUPPORTED_LOCALES], CANONICAL_11_LOCALES);
  assert.equal(ssI18n.DICT.yue, undefined);
  assert.equal(ssI18n.normalizeLang('yue'), 'zh-CN');
  const keys = Object.keys(ssI18n.DICT['zh-CN']);
  for (const loc of CANONICAL_11_LOCALES) {
    assert.ok(ssI18n.DICT[loc], `side-stage-i18n missing ${loc}`);
    for (const k of keys) {
      const val = ssI18n.DICT[loc][k];
      assert.ok(typeof val === 'string' && val.length > 0, `side-stage-i18n[${loc}].${k} empty`);
      if (NON_CJK_8_LOCALES.includes(loc)) {
        assert.equal(CJK_RE.test(val), false, `side-stage-i18n[${loc}].${k} leaked CJK: "${val}"`);
      }
    }
  }

  assertCssHygiene(ssStyles.SIDE_STAGE_CSS, 'SIDE_STAGE_CSS');
  assertCssHygiene(nsStyles.NATIVE_SKIN_CSS, 'NATIVE_SKIN_CSS');
  assertCssHygiene(artPolish.ARTIFACT_POLISH_CSS, 'ARTIFACT_POLISH_CSS');

  // Hard invariant: NEVER paint [data-side-panel-body] background (preserves Browser Hole)
  assert.equal(/\[data-side-panel-body\][^}]*background/i.test(ssStyles.SIDE_STAGE_CSS), false);
  assert.equal(/\[data-side-panel-body\][^}]*background/i.test(nsStyles.NATIVE_SKIN_CSS), false);
  // Hard invariant: zero cold-blue hardcoded rgba or hex
  for (const css of [ssStyles.SIDE_STAGE_CSS, nsStyles.NATIVE_SKIN_CSS, artPolish.ARTIFACT_POLISH_CSS]) {
    assert.equal(/rgba\(\s*164\s*,\s*196\s*,\s*255/i.test(css), false);
    assert.equal(/#b6ceff|#dce6ff/i.test(css), false);
  }

  const newFiles = [SS_I18N_PATH, SS_STYLES_PATH, SS_CAPTURE_PATH, SS_CLIENT_PATH, NS_STYLES_PATH, NS_CLIENT_PATH, ART_POLISH_PATH];
  assertFileHygiene(newFiles);
  for (const abs of newFiles) {
    const buf = fs.readFileSync(abs);
    const src = buf.toString('utf8');
    const lines = src.split('\n').length - 1;
    assert.ok(lines <= 800, `${path.basename(abs)} exceeds 800 lines (${lines})`);
    assert.ok(buf.length <= 40960, `${path.basename(abs)} exceeds 40,960 B (${buf.length})`);
    assert.equal(/\.\s*(?:innerHTML|outerHTML)\s*[+]?=(?!=)|\.\s*insertAdjacentHTML\s*\(|\bDOMParser\b|foreignObject/.test(src), false, `${path.basename(abs)} has forbidden HTML sink`);
    assert.equal(src.includes('data-browser-occluder'), false, `${path.basename(abs)} must NEVER touch data-browser-occluder`);
  }
});

test('2. M2 Side Stage: dual-pane zero-intrusion, fullscreen equal-tab & floating pod, Browser Hole 72px/28px sibling slot (0 occluder), and visual capture -> shared basket', async () => {
  const { doc, win, mk } = createWave2Env('zh-CN');
  const basket = basketMod.createAnnotationBasket({ win, doc });
  win.__agPrismAnnotationBasket = basket;
  win.__agPrismSideStageI18n = ssI18n;
  win.__agPrismSideStageCss = ssStyles.SIDE_STAGE_CSS;
  win.__agPrismSideStageIcons = ssStyles.ICONS;
  win.__agPrismSideStageCapture = ssCapture;

  const composerCalls = [];
  let sendClicks = 0;
  let exitClicks = 0;
  const fakeEditor = mk('div');
  fakeEditor.setAttribute('contenteditable', 'true');
  const fakeSend = mk('button');
  fakeSend.setAttribute('data-testid', 'input-send-button');
  fakeSend.click = () => { sendClicks++; };
  const inputBox = mk('div');
  inputBox.setAttribute('data-testid', 'agent-input-box');
  inputBox.appendChild(fakeEditor);
  inputBox.appendChild(fakeSend);
  doc.body.appendChild(inputBox);

  win.__agPrismComposerDraftsDom = {
    findComposer: () => ({ rootEl: inputBox, editor: fakeEditor }),
    writeEditorPlainText: (w, d, ed, txt) => {
      assert.equal(w, win, 'writeEditorPlainText 1st arg must be win');
      assert.equal(d, doc, 'writeEditorPlainText 2nd arg must be doc');
      assert.equal(ed, fakeEditor, 'writeEditorPlainText 3rd arg must be editor');
      composerCalls.push(txt);
      return true;
    },
  };

  const sheet = mk('div');
  sheet.className = 'agy-sheet';
  const sidebarRow = mk('div');
  sidebarRow.setAttribute('data-testid', 'conversation-row-sidebar');
  sidebarRow.setAttribute('data-selected', 'true');
  sidebarRow.textContent = '生成视觉设计提示词Ctrl+4';
  doc.body.appendChild(sidebarRow);
  const focusScope = mk('div');
  focusScope.setAttribute('data-side-panel-focus-scope', 'true');
  const strip = mk('div');
  strip.setAttribute('data-side-panel-strip', '1');
  const hostTab = mk('button');
  hostTab.textContent = 'Preview Tab';
  const exitTrigger = mk('button');
  exitTrigger.setAttribute('data-testid', 'toggle-maximize-pane');
  exitTrigger.click = () => { exitClicks++; };
  strip.appendChild(hostTab);
  strip.appendChild(exitTrigger);
  const panelBody = mk('div');
  panelBody.setAttribute('data-side-panel-body', '1');
  focusScope.appendChild(strip);
  focusScope.appendChild(panelBody);
  sheet.appendChild(focusScope);
  doc.body.appendChild(sheet);

  const ctl = ssClient.createSideStageController({ win, doc, basket });
  try {
    // Normal dual-pane mode -> strictly 0 injected controls
    assert.equal(ctl.isMaximized(), false);
    assert.equal(strip.querySelector('[data-ag-ss-act="main-tab"]'), null);
    assert.equal(doc.querySelector('[data-ag-ss-pod="1"]'), null);

    // Enter pure DOM fullscreen
    sheet.setAttribute('data-side-panel-maximized', 'true');
    ctl.syncStageNow();
    assert.equal(ctl.isMaximized(), true);
    assert.equal(basket.getOwnerCount(), 1);

    const mainTab = strip.querySelector('[data-ag-ss-act="main-tab"]');
    const exitBtn = strip.querySelector('[data-ag-ss-act="exit-fullscreen"]');
    assert.ok(mainTab && exitBtn, 'Fullscreen strip must mount main-tab and exit button');
    assert.equal(mainTab.querySelector('.ag-ss-main-lbl')?.textContent, '生成视觉设计提示词', 'Main chat title must strip trailing Ctrl+4 shortcut text');
    assert.equal(strip.children[0], mainTab, 'Main chat tab capsule must sit leftmost');
    mainTab.click();
    assert.equal(exitClicks, 1, 'Clicking main chat capsule must trigger toggle-maximize-pane');

    // Mini pod default off -> toggle on floats in portal with prism-reflect bottom
    assert.equal(doc.querySelector('[data-ag-ss-pod="1"]'), null);
    strip.querySelector('[data-ag-ss-act="toggle-pod"]').click();
    const floatPod = doc.querySelector('.ag-ss-pod.is-float');
    assert.ok(floatPod, 'Pure DOM fullscreen must float mini pod in portal');
    assert.equal(floatPod.getAttribute('data-ag-cs-prism-box'), '1');
    assert.equal(floatPod.getAttribute('data-ag-cs-prism-reflect'), 'bottom');

    // Idle pod follow-up submission
    const inp = floatPod.querySelector('[data-ag-ss-input="1"]');
    inp.value = '把导航栏间距再收紧 4px';
    floatPod.querySelector('[data-ag-ss-act="send-followup"]').click();
    await new Promise((r) => setTimeout(r, 30));
    assert.deepEqual(composerCalls, ['把导航栏间距再收紧 4px']);
    assert.equal(sendClicks, 1);

    // Browser Hole mode -> flex-sibling 72px slot at end of focus-scope (0 data-browser-occluder!)
    doc.body.setAttribute('data-has-browser-hole', 'true');
    ctl.syncStageNow();
    assert.equal(doc.querySelector('.ag-ss-pod.is-float'), null, 'Floating pod must unmount under Browser Hole');
    const slot = focusScope.querySelector('[data-ag-ss-hole-slot="1"]');
    assert.ok(slot, 'Browser Hole mode must mount flex-sibling .ag-ss-hole-slot');
    assert.equal(slot.parentNode, focusScope, 'Slot must be direct child of [data-side-panel-focus-scope="true"]');
    assert.equal(focusScope.children[focusScope.children.length - 1], slot, 'Slot must be flex sibling after [data-side-panel-body]');
    assert.equal(doc.querySelector('[data-browser-occluder]'), null, 'MUST NEVER stamp data-browser-occluder');

    // Collapse to 28px bar & re-expand
    slot.querySelector('[data-ag-ss-act="collapse-slot"]').click();
    assert.equal(slot.classList.contains('is-collapsed'), true);
    slot.querySelector('[data-ag-ss-act="expand-slot"]').click();
    assert.equal(slot.classList.contains('is-collapsed'), false);

    // Visual box annotation -> drag box -> save note -> shared annotation basket receives visual-box ①
    strip.querySelector('[data-ag-ss-act="annotate"]').click();
    const capLayer = doc.querySelector('[data-ag-ss-capture="1"]');
    assert.ok(capLayer, 'Capture overlay must open');
    capLayer.dispatchEvent(new win.Event('pointerdown', { button: 0, clientX: 120, clientY: 140 }));
    win.dispatchEvent(new win.Event('pointermove', { clientX: 320, clientY: 260 }));
    win.dispatchEvent(new win.Event('pointerup', { clientX: 320, clientY: 260 }));
    const ta = capLayer.querySelector('.ag-ss-cap-ta');
    assert.ok(ta, 'Dragging a box must open inline note editor');
    ta.value = '按钮对比度偏低';
    capLayer.querySelector('[data-ag-ss-cap-save="1"]').click();

    const items = basket.list();
    assert.equal(items.length, 1);
    assert.equal(items[0].kind, 'visual-box');
    assert.equal(items[0].badge, '①');
    assert.equal(items[0].note, '按钮对比度偏低');
    assert.ok(doc.querySelector('.ag-ab-dock'), 'Shared M2/M3 basket dock must render for visual-box annotation');

    // P1-1 regression: hot-disabling sideStage must unmount <style> & release basket ownership, and re-enabling with boolean true restores miniPod
    ctl.sync({ sideStage: 'off' });
    assert.equal(doc.getElementById(ssStyles.STYLE_ID), null, 'sync({ sideStage: "off" }) must remove #ag-prism-side-stage-css');
    assert.equal(basket.getOwnerCount(), 0, 'sync({ sideStage: "off" }) must release side-stage basket ref');
    ctl.sync({ sideStage: 'on', sideStageMiniPod: true });
    assert.ok(doc.getElementById(ssStyles.STYLE_ID), 'Re-enabling sideStage must remount style');
    assert.equal(basket.getOwnerCount(), 1, 'Re-enabling sideStage must re-acquire basket ref');
    assert.ok(focusScope.querySelector('[data-ag-ss-hole-slot="1"]'), 'sideStageMiniPod: true must activate slot');
  } finally {
    ctl.destroy();
  }
  assert.equal(basket.getOwnerCount(), 0, 'destroy() must release side-stage basket ref');
  assert.equal(doc.querySelector('[data-ag-ss-hole-slot="1"]'), null);
});

test('3. M6 Native Skin covers all 3 Tier-A native areas via --ag-prism-* tokens with clean lifecycle and 0 style.css bloat', () => {
  const { doc, win } = createWave2Env('zh-CN');
  const css = nsStyles.NATIVE_SKIN_CSS;

  for (const sel of [
    'settings-sidebar', 'settings-nav-item-', 'settings-search-input', 'settings-search-results',
    'settings-search-empty', 'settings-main-scroller', 'settings-app-version-card', 'api-keys-section', 'voice-settings-',
    'diff-view-mode-trigger', 'diff-view-mode-option', 'diff-gutter-strip', 'file-diff-accordion-toggle',
    'vcs-commit-message', 'vcs-commit-submit', 'vcs-primary-action', 'file-tree-vcs-dot',
    'inline-permission-card', 'computer-confirmation-card', 'computer-permissions-card',
    'input-box-notification-card', 'workspace-trust-modal', 'workspace-trust-banner',
    'fork-banner-deleted-parent', 'archived-chat-banner',
  ]) {
    assert.ok(css.includes(sel), `NATIVE_SKIN_CSS missing required 2.39.0 selector: ${sel}`);
  }
  assert.ok(css.includes('var(--ag-prism-bg-card)') && css.includes('var(--ag-prism-bg-popover)'));

  const ctl = nsClient.createNativeSkinController({ win, doc, css });
  assert.equal(ctl.isMounted(), true);
  assert.ok(doc.getElementById(nsStyles.STYLE_ID));
  assert.equal(doc.documentElement.getAttribute('data-ag-prism-native-skin'), '1');

  ctl.sync({ nativeSkin: 'off' });
  assert.equal(ctl.isMounted(), false);
  assert.equal(doc.getElementById(nsStyles.STYLE_ID), null);

  ctl.sync({ nativeSkin: 'on' });
  assert.equal(ctl.isMounted(), true);
  ctl.destroy();
  assert.equal(doc.getElementById(nsStyles.STYLE_ID), null);
  assert.equal(doc.documentElement.getAttribute('data-ag-prism-native-skin'), null);
});

test('4. M5 Native Artifact non-invasive polish (74ch + YAML Frontmatter pill + collapsible TOC, preserving Proceed) & Aux ?embed=aux contract', () => {
  const { doc, win, mk } = createWave2Env('zh-CN');
  const art = mk('div');
  art.setAttribute('data-testid', 'artifact-view');
  const body = mk('div');
  body.className = 'prose';
  const fmPre = mk('pre');
  fmPre.textContent = '---\ntitle: Wave 2 Plan\nowner: fe-lead\nstatus: active\n---';
  const h1 = mk('h1'); h1.textContent = 'Architecture';
  const h2 = mk('h2'); h2.textContent = 'Optics Contract';
  const h3 = mk('h3'); h3.textContent = 'Browser Hole Safety';
  let scrolled = 0;
  h2.scrollIntoView = () => { scrolled++; };
  const proceedBtn = mk('button');
  proceedBtn.setAttribute('data-testid', 'artifact-proceed-button');
  let proceedClicked = 0;
  proceedBtn.click = () => { proceedClicked++; };

  body.appendChild(fmPre);
  body.appendChild(h1);
  body.appendChild(h2);
  body.appendChild(h3);
  art.appendChild(body);
  art.appendChild(proceedBtn);
  doc.body.appendChild(art);

  const ctl = artPolish.createArtifactPolishController({ win, doc });
  try {
    assert.equal(ctl.sync(doc), 1);
    assert.equal(art.getAttribute('data-ag-artifact-polished'), '1');

    // YAML frontmatter collapsed into pill without deleting raw block
    const fmPill = art.querySelector('[data-ag-artifact-fm="1"]');
    assert.ok(fmPill, 'Frontmatter pill must mount');
    assert.equal(fmPre.hidden, true, 'Frontmatter block must be hidden initially');
    assert.equal(fmPre.parentNode, body, 'Original frontmatter node must remain intact in DOM');
    fmPill.click();
    assert.equal(fmPre.hidden, false, 'Clicking pill must expand frontmatter');

    // Collapsible right TOC jumps smoothly and carries prism-reflect="bottom"
    const toc = art.querySelector('[data-ag-artifact-toc="1"]');
    assert.ok(toc, 'TOC must mount when >= 2 headings exist');
    assert.equal(toc.getAttribute('data-ag-cs-prism-box'), '1');
    assert.equal(toc.getAttribute('data-ag-cs-prism-reflect'), 'bottom');
    const items = toc.querySelectorAll('.ag-art-toc-item');
    assert.equal(items.length, 3);
    items[1].click();
    assert.equal(scrolled, 1);

    // Proceed approval button remains 100% intact & clickable
    proceedBtn.click();
    assert.equal(proceedClicked, 1);
  } finally {
    ctl.destroy();
  }
  assert.equal(fmPre.hidden, false, 'destroy() must restore hidden frontmatter block');
  assert.equal(art.querySelector('[data-ag-artifact-toc="1"]'), null);
  assert.equal(doc.getElementById(artPolish.STYLE_ID), null);

  // Verify omni-client & omni-aux-overlay M5 contract
  const omniClientSrc = fs.readFileSync(OMNI_CLIENT_PATH, 'utf8');
  const auxOverlaySrc = fs.readFileSync(AUX_OVERLAY_PATH, 'utf8');
  assert.ok(/md:\s*'markdown'/.test(omniClientSrc) && /yaml:\s*'data'/.test(omniClientSrc), 'omni-client must register md/json/yaml preview kinds');
  assert.ok(omniClientSrc.includes('data-split-transition'), 'omni-client must watch data-split-transition');
  assert.ok(auxOverlaySrc.includes("embed: 'aux'"), 'omni-aux-overlay must pass embed=aux to viewer URL');
  assert.ok(auxOverlaySrc.includes('[data-side-panel-body]') && auxOverlaySrc.includes('[data-side-panel-maximized]'), 'omni-aux-overlay must expand anchor to side-panel-body / maximized');
});
