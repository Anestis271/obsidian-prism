import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createSettingsMiniDom, assertCssHygiene, assertFileHygiene } from './helpers/mini-dom.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');

const i18nMod = require(path.join(ROOT, 'vendor', 'codex-flow', 'codex-flow-i18n.js'));
const stylesMod = require(path.join(ROOT, 'vendor', 'codex-flow', 'codex-flow-styles.js'));
const galleryMod = require(path.join(ROOT, 'vendor', 'codex-flow', 'codex-flow-gallery.js'));
const clientMod = require(path.join(ROOT, 'vendor', 'codex-flow', 'codex-flow-client.js'));
const basketMod = require(path.join(ROOT, 'src', 'runtime', 'annotation-basket.js'));

const CANONICAL_11_LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'tr', 'vi', 'pt-BR'];
const NON_CJK_8_LOCALES = ['en', 'ko', 'es', 'fr', 'de', 'tr', 'vi', 'pt-BR'];
const CJK_RE = /[\u3400-\u9FFF\uF900-\uFAFF]/;

const OWNED_SOURCE_FILES = [
  'vendor/codex-flow/codex-flow-i18n.js',
  'vendor/codex-flow/codex-flow-styles.js',
  'vendor/codex-flow/codex-flow-gallery.js',
  'vendor/codex-flow/codex-flow-client.js',
  'src/runtime/annotation-basket.js',
];

function createTestEnv() {
  const { doc, makeEl } = createSettingsMiniDom();
  const winListeners = new Map();
  const blobs = new Map();
  let blobSeq = 1;
  const dispatchedEvents = [];
  const rpcCalls = [];

  // Patch MiniDOM element factory with insertBefore, matches, createElementNS for flow tests
  const origCreate = doc.createElement.bind(doc);
  const enhance = (el) => {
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
    if (!el.matches) {
      el.matches = (sel) => el.closest(sel) === el;
    }
    return el;
  };
  doc.createElement = (tag) => enhance(origCreate(tag));
  doc.createElementNS = (ns, tag) => {
    const el = enhance(origCreate(tag));
    if (ns === 'http://www.w3.org/2000/svg') {
      Object.defineProperty(el, 'className', { get() { return el.getAttribute('class') || ''; }, configurable: true });
    }
    return el;
  };
  enhance(doc.documentElement);
  enhance(doc.head);
  enhance(doc.body);

  const win = {
    document: doc,
    navigator: { language: 'zh-CN' },
    URL: {
      createObjectURL: (b) => {
        const u = 'blob:http://127.0.0.1/test-' + (blobSeq++);
        blobs.set(u, b);
        return u;
      },
      revokeObjectURL: (u) => { blobs.delete(u); },
    },
    Blob: globalThis.Blob,
    CustomEvent: class CustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    },
    Event: class Event {
      constructor(type) { this.type = type; }
    },
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const arr = winListeners.get(type);
      if (arr) winListeners.set(type, arr.filter((f) => f !== fn));
    },
    dispatchEvent(ev) {
      dispatchedEvents.push(ev);
      for (const fn of winListeners.get(ev.type) || []) fn(ev);
    },
    __agPrismCodexMediaRpc(raw) {
      const req = JSON.parse(raw);
      rpcCalls.push(req);
      if (req.action === 'register') {
        const items = (req.paths || []).map((p, idx) => ({
          index: idx,
          mediaId: '0123456789abcdef0123456789abcdef' + idx,
          url: `http://127.0.0.1:49999/api/codex-media/0123456789abcdef0123456789abcdef${idx}?token=tok`,
          mimeType: /\.svg$/i.test(p) ? 'image/svg+xml' : 'image/png',
          isSvg: /\.svg$/i.test(p),
          size: 1024,
        }));
        win.__agPrismCodexMediaResolve?.(req.reqId, { ok: true, items });
      }
    },
  };

  return { doc, win, makeEl: (t) => doc.createElement(t), blobs, dispatchedEvents, rpcCalls };
}

test('M1 + Basket 11-locale completeness, 0 standalone yue, and 0 CJK in all 8 non-CJK locales', () => {
  assert.deepEqual([...i18nMod.SUPPORTED_LOCALES], CANONICAL_11_LOCALES);
  assert.deepEqual([...basketMod.BASKET_LOCALES], CANONICAL_11_LOCALES);
  assert.equal(i18nMod.DICT.yue, undefined);
  assert.equal(basketMod.BASKET_I18N.yue, undefined);

  assert.equal(i18nMod.normalizeLang('yue'), 'zh-CN');
  assert.equal(i18nMod.normalizeLang('zh-yue'), 'zh-CN');
  assert.equal(i18nMod.normalizeLang('pt-PT'), 'pt-BR');
  assert.equal(i18nMod.normalizeLang('vi-VN'), 'vi');
  assert.equal(i18nMod.normalizeLang('tr-TR'), 'tr');

  const baseFlowKeys = Object.keys(i18nMod.DICT['zh-CN']);
  for (const loc of CANONICAL_11_LOCALES) {
    const tbl = i18nMod.DICT[loc];
    assert.ok(tbl, `codex-flow-i18n missing locale ${loc}`);
    for (const k of baseFlowKeys) {
      const val = tbl[k];
      assert.ok(typeof val === 'string' && val.length > 0, `codex-flow-i18n[${loc}].${k} empty`);
      if (NON_CJK_8_LOCALES.includes(loc)) {
        assert.equal(CJK_RE.test(val), false, `codex-flow-i18n[${loc}].${k} leaked CJK: "${val}"`);
      }
    }
  }

  const baseBasketKeys = Object.keys(basketMod.BASKET_I18N['zh-CN']);
  for (const loc of CANONICAL_11_LOCALES) {
    const tbl = basketMod.BASKET_I18N[loc];
    assert.ok(tbl, `annotation-basket missing locale ${loc}`);
    for (const k of baseBasketKeys) {
      const val = tbl[k];
      assert.ok(typeof val === 'string' && val.length > 0, `annotation-basket[${loc}].${k} empty`);
      if (NON_CJK_8_LOCALES.includes(loc)) {
        assert.equal(CJK_RE.test(val), false, `annotation-basket[${loc}].${k} leaked CJK: "${val}"`);
      }
    }
  }
});

test('CSS hygiene (ASCII, 0 :has, 0 short vars), 0 innerHTML/DOMParser, file <=800 lines / 40KB, 0 BOM/CRLF', () => {
  assertCssHygiene(stylesMod.CODEX_FLOW_CSS, 'CODEX_FLOW_CSS');
  assertCssHygiene(basketMod.ANNOTATION_BASKET_CSS, 'ANNOTATION_BASKET_CSS');
  assertFileHygiene(OWNED_SOURCE_FILES.map((rel) => path.join(ROOT, rel)));

  for (const css of [stylesMod.CODEX_FLOW_CSS, basketMod.ANNOTATION_BASKET_CSS]) {
    const declared = [...css.matchAll(/(--[A-Za-z0-9_-]+)\s*:/g)].map((m) => m[1]);
    assert.deepEqual(declared.filter((v) => v.startsWith('--_') || v.length - 2 <= 4), []);
  }

  for (const rel of OWNED_SOURCE_FILES) {
    const abs = path.join(ROOT, rel);
    const buf = fs.readFileSync(abs);
    const src = buf.toString('utf8');
    const lines = src.split('\n').length;
    assert.ok(lines <= 800, `${rel} has ${lines} lines (> 800)`);
    assert.ok(buf.length <= 40960, `${rel} has ${buf.length} bytes (> 40960)`);
    assert.equal(/\.\s*(?:innerHTML|outerHTML)\s*[+]?=(?!=)|\.\s*insertAdjacentHTML\s*\(|\bDOMParser\b/.test(src), false, `${rel} must have 0 HTML sink / DOMParser`);
  }
});

test('M1 Dynamic Aggregation: folds completed tool runs, keeps live tail while running, NEVER folds errors or approval cards', () => {
  const { doc, win, makeEl } = createTestEnv();
  doc.documentElement.setAttribute('data-ag-cs-lang', 'zh-CN');

  const conv = makeEl('div');
  conv.setAttribute('data-testid', 'conversation-view');
  doc.body.appendChild(conv);

  // Turn 1: Completed turn with 3 normal steps + 1 permission card + 1 error step + 2 normal steps + prose
  const turn1 = makeEl('div');
  turn1.setAttribute('data-testid', 'conversation-turn');

  const mkStep = (tid, txt, extra = {}) => {
    const el = makeEl('div');
    el.setAttribute('data-testid', tid);
    el.textContent = txt;
    for (const [k, v] of Object.entries(extra)) el.setAttribute(k, v);
    return el;
  };

  const s1 = mkStep('view-file-step', 'Read a.js');
  const s2 = mkStep('view-file-step', 'Read b.js');
  const s3 = mkStep('run-command-step', 'Ran npm test');
  const permStep = mkStep('tool-call-row', 'Need approval');
  const permCard = makeEl('div');
  permCard.setAttribute('data-testid', 'inline-permission-card');
  permStep.appendChild(permCard);

  const errStep = mkStep('run-command-step', 'Command failed', { 'data-status': 'error' });
  const trustStep = mkStep('tool-call-row', 'Workspace trust');
  const trustBanner = makeEl('div');
  trustBanner.setAttribute('data-testid', 'workspace-trust-banner');
  trustStep.appendChild(trustBanner);

  const s4 = mkStep('grep-search-step', 'Searched foo');
  const s5 = mkStep('code-action-step', 'Edited c.js');
  const prose = makeEl('div');
  prose.setAttribute('data-testid', 'planner-response-text');
  prose.textContent = 'Done refactoring.';

  for (const n of [s1, s2, s3, permStep, errStep, trustStep, s4, s5, prose]) turn1.appendChild(n);
  conv.appendChild(turn1);

  // Turn 2: Running turn with 3 steps and NO prose yet -> last step MUST remain exposed live!
  const turn2 = makeEl('div');
  turn2.setAttribute('data-testid', 'conversation-turn');
  turn2.setAttribute('data-ag-turn-running', '1');
  const r1 = mkStep('view-file-step', 'Read x.js');
  const r2 = mkStep('view-file-step', 'Read y.js');
  const r3 = mkStep('run-command-step', 'Running build...');
  for (const n of [r1, r2, r3]) turn2.appendChild(n);
  conv.appendChild(turn2);

  const client = clientMod.createCodexFlowClient({ win, doc });

  // Verify Turn 1 first run (s1,s2,s3) folded into summary bar
  assert.equal(s1.getAttribute('data-ag-cf-hidden'), '1');
  assert.equal(s2.getAttribute('data-ag-cf-hidden'), '1');
  assert.equal(s3.getAttribute('data-ag-cf-hidden'), '1');
  const bars = turn1.querySelectorAll('.ag-cf-group-bar');
  assert.equal(bars.length, 2);
  assert.ok(bars[0].textContent.includes('已读取 2 个文件') && bars[0].textContent.includes('运行了 1 条命令'));

  // Hard Safety Invariant: permission card, error step, and trust banner MUST NEVER be hidden!
  assert.equal(permStep.getAttribute('data-ag-cf-hidden'), null);
  assert.equal(errStep.getAttribute('data-ag-cf-hidden'), null);
  assert.equal(trustStep.getAttribute('data-ag-cf-hidden'), null);
  assert.equal(clientMod.isProtectedStep(permStep), true);
  assert.equal(clientMod.isProtectedStep(errStep), true);
  assert.equal(clientMod.isProtectedStep(trustStep), true);

  // Clicking bar expands in-place
  bars[0].click();
  assert.equal(s1.getAttribute('data-ag-cf-hidden'), null);
  assert.equal(bars[0].getAttribute('aria-expanded'), 'true');

  // Verify Turn 2 (running): r1 & r2 folded, live tail r3 EXPOSED!
  assert.equal(r1.getAttribute('data-ag-cf-hidden'), '1');
  assert.equal(r2.getAttribute('data-ag-cf-hidden'), '1');
  assert.equal(r3.getAttribute('data-ag-cf-hidden'), null);

  // Destroy cleans up all bars & restores hidden attributes
  client.destroy();
  assert.equal(s4.getAttribute('data-ag-cf-hidden'), null);
  assert.equal(conv.querySelectorAll('.ag-cf-group-bar').length, 0);
  assert.equal(doc.documentElement.getAttribute('data-ag-cs-codex-flow'), null);
});

test('M1 Inline Gallery: recent 2 turns auto-expand first 6 thumbs + overflow pill, older collapsed, 0 path leak in DOM', async () => {
  const { doc, win, makeEl, rpcCalls } = createTestEnv();
  const turns = [];
  win.__agPrismHostLsBridge = {
    readCascadeId: () => '11111111-2222-3333-4444-555555555555',
    readStepMeta: (el) => {
      const uri = el.getAttribute('data-bridge-uri');
      if (!uri) return null;
      return { uri, uris: [uri], media: [{ uri, mimeType: 'image/png', data: null }], workspaceRoot: 'C:/secret-proj' };
    },
  };
  for (let t = 0; t < 3; t++) {
    const turn = makeEl('div');
    turn.setAttribute('data-testid', 'conversation-turn');
    const count = t === 2 ? 8 : 2;
    for (let k = 0; k < count; k++) {
      const step = makeEl('div');
      step.setAttribute('data-testid', 'view-file-step');
      if (t === 2 && k === 1) step.setAttribute('data-bridge-uri', 'file:///C:/secret-proj/from_bridge.png');
      else step.setAttribute('data-uri', `file:///C:/secret-proj/img_${t}_${k}.${k === 0 ? 'svg' : 'png'}`);
      turn.appendChild(step);
    }
    doc.body.appendChild(turn);
    turns.push(turn);
  }

  const gal = galleryMod.createCodexFlowGallery({ win, doc });
  gal.syncTurns(turns);
  for (let w = 0; w < 30; w += 1) {
    await new Promise((r) => setTimeout(r, 10));
    const list = turns[2].querySelectorAll('.ag-cf-thumb');
    if (list.length === 6 && list.every((th) => Boolean(th.getAttribute('data-ag-cf-media-id')))) break;
  }

  // Turn 0 (3rd from end) collapsed by default
  const g0Body = turns[0].querySelector('.ag-cf-gal-body');
  assert.equal(g0Body.hidden, true);

  // Turn 2 (latest) expanded with 6 thumbs + overflow pill '... +2'
  const g2Thumbs = turns[2].querySelectorAll('.ag-cf-thumb');
  assert.equal(g2Thumbs.length, 6);
  const moreBtn = turns[2].querySelector('[data-ag-cf-gal-more="1"]');
  assert.ok(moreBtn && moreBtn.textContent.includes('+2'));

  // Zero disk path leakage in DOM attributes (only opaque mediaId)
  for (const th of g2Thumbs) {
    assert.ok(th.getAttribute('data-ag-cf-media-id'), 'thumb must hold opaque mediaId');
    assert.equal(String(th.getAttribute('title') || '').includes('secret-proj'), false, 'DOM must never expose disk path');
  }

  // Click overflow expands to 8 thumbs & verify workspaceRoot passed from host-ls-bridge
  moreBtn.click();
  assert.equal(turns[2].querySelectorAll('.ag-cf-thumb').length, 8);
  assert.ok(rpcCalls.some((c) => c.action === 'register' && c.workspaceRoot === 'C:/secret-proj'));

  gal.destroy();
  assert.ok(rpcCalls.some((c) => c.action === 'revoke'));
  assert.equal(gal.getStats().trackedBlobs, 0);
});

test('M2/M3 Shared Annotation Basket: ref-counted lifecycle, mixed kinds, scope isolation, renumbering & composer dispatch', async () => {
  const { doc, win, makeEl, dispatchedEvents } = createTestEnv();
  doc.documentElement.setAttribute('data-ag-cs-lang', 'zh-CN');

  // Mock composer & strict-input-focus
  const inputBox = makeEl('div');
  inputBox.setAttribute('data-testid', 'agent-input-box');
  const editor = makeEl('div');
  editor.setAttribute('data-lexical-editor', 'true');
  let sentClicks = 0;
  const sendBtn = makeEl('button');
  sendBtn.setAttribute('data-testid', 'input-send-button');
  sendBtn.addEventListener('click', () => { sentClicks += 1; });
  inputBox.appendChild(editor);
  inputBox.appendChild(sendBtn);
  doc.body.appendChild(inputBox);

  let focusGranted = 0;
  win.__agPrismStrictInputFocus = { allowReturnFocus: () => { focusGranted += 1; return true; } };
  let writtenText = '';
  win.__agPrismComposerDraftsDom = {
    findComposer: () => ({ rootEl: inputBox, editor }),
    readEditorPlainText: () => writtenText,
    writeEditorPlainText: (_w, _d, _e, txt) => { writtenText = txt; return true; },
  };

  const basket = basketMod.createAnnotationBasket({ win, doc });
  basket.acquire('inline-diff');
  basket.acquire('side-stage');
  assert.equal(basket.getOwnerCount(), 2);

  // Add mixed M3 diff-line + M2 visual-box items under conv A and 1 item under conv B
  const a1 = basket.add({ kind: 'diff-line', scopeKey: 'c:convA', sourceLabel: 'src/app.js:42', note: '避免空指针', meta: { snippet: 'foo.bar()' } });
  const a2 = basket.add({ kind: 'visual-box', scopeKey: 'c:convA', sourceLabel: 'Preview Header', note: '按钮右对齐', meta: { rect: { x: 10, y: 20, w: 100, h: 40 } } });
  const a3 = basket.add({ kind: 'diff-line', scopeKey: 'c:convA', sourceLabel: 'src/util.js:8', note: '补上超时' });
  basket.add({ kind: 'diff-line', scopeKey: 'c:convB', sourceLabel: 'other.js:1', note: '另一会话批注' });

  assert.equal(a1.badge, '①');
  assert.equal(a2.badge, '②');
  assert.equal(a3.badge, '③');
  assert.equal(basket.list('c:convA').length, 3);
  assert.equal(basket.list('c:convB').length, 1);
  assert.ok(dispatchedEvents.some((e) => e.type === basketMod.EVENT_NAME && e.detail.scopeKey === 'c:convA'));

  // Remove item #2 -> item #3 renumbers cleanly to ②
  assert.equal(basket.remove(a2.id), true);
  const afterRm = basket.list('c:convA');
  assert.equal(afterRm.length, 2);
  assert.equal(afterRm[1].badge, '②');

  // Format prompt & fill mode (keeps basket intact)
  const fillRes = await basket.dispatchToComposer({ mode: 'fill', scopeKey: 'c:convA' });
  assert.equal(fillRes.ok, true);
  assert.ok(writtenText.includes('① [src/app.js:42] 避免空指针'));
  assert.ok(writtenText.includes('② [src/util.js:8] 补上超时'));
  assert.equal(basket.list('c:convA').length, 2);
  assert.ok(focusGranted >= 1);

  // Send mode clicks send and clears scope A while keeping scope B untouched
  const sendRes = await basket.dispatchToComposer({ mode: 'send', scopeKey: 'c:convA' });
  assert.equal(sendRes.ok, true);
  assert.equal(sentClicks, 1);
  assert.equal(basket.list('c:convA').length, 0);
  assert.equal(basket.list('c:convB').length, 1);

  // Ref-counted release: releasing inline-diff keeps dock style alive for side-stage
  assert.equal(basket.release('inline-diff'), 1);
  assert.ok(doc.getElementById(basketMod.STYLE_ID), 'style stays mounted while second owner holds ref');
  assert.equal(basket.release('side-stage'), 0);
  assert.equal(doc.getElementById(basketMod.STYLE_ID), null, 'style removed cleanly once ref-count reaches 0');
});

test('P2-4: codex-flow-gallery re-renders localized header/more copy immediately on live lang switch', () => {
  const { doc, win, makeEl } = createTestEnv();
  let curLang = 'zh-CN';
  const turn = makeEl('div');
  turn.setAttribute('data-testid', 'conversation-turn');
  for (let i = 0; i < 7; i++) {
    const step = makeEl('div');
    step.setAttribute('data-testid', 'view-file-step');
    step.setAttribute('data-uri', `file:///C:/proj/p${i}.png`);
    turn.appendChild(step);
  }
  doc.body.appendChild(turn);

  const gal = galleryMod.createCodexFlowGallery({ win, doc, getLang: () => curLang });
  try {
    gal.syncTurns([turn]);
    const headZh = turn.querySelector('.ag-cf-gal-toggle')?.textContent || '';
    const moreZh = turn.querySelector('[data-ag-cf-gal-more="1"]')?.getAttribute('title') || '';
    assert.ok(headZh.includes('7') && /图片/.test(headZh), `Expected zh-CN gallery label, got: ${headZh}`);
    assert.ok(/剩余/.test(moreZh), `Expected zh-CN more tooltip, got: ${moreZh}`);

    curLang = 'en';
    gal.syncTurns([turn]);
    const headEn = turn.querySelector('.ag-cf-gal-toggle')?.textContent || '';
    const moreEn = turn.querySelector('[data-ag-cf-gal-more="1"]')?.getAttribute('title') || '';
    assert.ok(/image/i.test(headEn), `Expected en gallery label after lang switch, got: ${headEn}`);
    assert.equal(/图片/.test(headEn), false);
    assert.ok(/more/i.test(moreEn), `Expected en more tooltip after lang switch, got: ${moreEn}`);
  } finally {
    gal.destroy();
  }
});
