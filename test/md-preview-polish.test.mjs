import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

const artPolish = require(path.join(ROOT, 'vendor', 'omni-viewer', 'omni-artifact-polish.js'));

const CANONICAL_11_LOCALES = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'tr', 'vi', 'pt-BR'];
const NON_CJK_8_LOCALES = ['en', 'ko', 'es', 'fr', 'de', 'tr', 'vi', 'pt-BR'];
const CJK_RE = /[\u3400-\u9FFF\uF900-\uFAFF]/;
const SVG_NS = 'http://www.w3.org/2000/svg';

function createMiniDom() {
  const listenersByNode = new WeakMap();
  const matchesSingle = (el, sel) => {
    const s = sel.trim();
    if (!s) return false;
    if (s.startsWith('#')) return el.id === s.slice(1);
    let rest = s;
    const tm = rest.match(/^[a-zA-Z0-9-]+/);
    if (tm) {
      if (el.tagName !== tm[0].toUpperCase()) return false;
      rest = rest.slice(tm[0].length);
    }
    for (const m of rest.matchAll(/\.([a-zA-Z0-9_-]+)/g)) {
      if (!el.classList.contains(m[1])) return false;
    }
    for (const m of rest.matchAll(/\[([^\]=]+)(?:="([^"]*)")?\]/g)) {
      if (!el.hasAttribute(m[1])) return false;
      if (m[2] !== undefined && el.getAttribute(m[1]) !== m[2]) return false;
    }
    return true;
  };
  const matchesSelector = (el, selector) => {
    if (!el || !selector) return false;
    for (const part of String(selector).split(',')) {
      const tokens = part.trim().split(/\s+/).filter(Boolean);
      if (!tokens.length) continue;
      if (!matchesSingle(el, tokens[tokens.length - 1])) continue;
      let ok = true, cur = el.parentElement;
      for (let i = tokens.length - 2; i >= 0; i--) {
        let found = false;
        while (cur) {
          if (matchesSingle(cur, tokens[i])) { found = true; cur = cur.parentElement; break; }
          cur = cur.parentElement;
        }
        if (!found) { ok = false; break; }
      }
      if (ok) return true;
    }
    return false;
  };

  class MiniText {
    constructor(val) { this.nodeType = 3; this.nodeValue = String(val ?? ''); this.parentNode = null; }
    get textContent() { return this.nodeValue; }
  }

  class MiniNode {
    constructor(tag, ns = null) {
      this.tagName = String(tag).toUpperCase();
      this.nodeType = 1;
      this.namespaceURI = ns;
      this.attrs = new Map();
      this.childNodes = [];
      this.parentNode = null;
      this.style = {};
      this.hidden = false;
      this.checked = false;
      this.clientWidth = 0;
      this._rect = { left: 0, top: 0, width: 720, height: 600, right: 720, bottom: 600 };
      this.scrolled = 0;
      this.classList = {
        add: (...cls) => {
          const cur = new Set(String(this.attrs.get('class') || '').split(/\s+/).filter(Boolean));
          for (const c of cls) if (c) cur.add(c);
          this.attrs.set('class', [...cur].join(' '));
        },
        remove: (...cls) => {
          const cur = new Set(String(this.attrs.get('class') || '').split(/\s+/).filter(Boolean));
          for (const c of cls) cur.delete(c);
          this.attrs.set('class', [...cur].join(' '));
        },
        contains: (c) => String(this.attrs.get('class') || '').split(/\s+/).includes(c),
      };
      if (ns === SVG_NS) {
        Object.defineProperty(this, 'className', {
          configurable: true,
          get() { return { baseVal: String(this.attrs.get('class') || '') }; },
        });
      }
    }
    get children() { return this.childNodes.filter((c) => c.nodeType === 1); }
    get parentElement() { return this.parentNode; }
    get firstChild() { return this.childNodes[0] || null; }
    get isConnected() {
      let cur = this;
      while (cur) { if (cur === doc.documentElement) return true; cur = cur.parentNode; }
      return false;
    }
    get id() { return this.attrs.get('id') || ''; }
    set id(v) { this.attrs.set('id', String(v)); }
    get className() { return this.attrs.get('class') || ''; }
    set className(v) { this.attrs.set('class', String(v)); }
    get textContent() { return this.childNodes.map((c) => c.textContent).join(''); }
    set textContent(v) { this.childNodes = v === '' || v == null ? [] : [new MiniText(v)]; }
    setAttribute(k, v) { this.attrs.set(k, String(v)); }
    getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
    hasAttribute(k) { return this.attrs.has(k); }
    removeAttribute(k) { this.attrs.delete(k); }
    getBoundingClientRect() { return { ...this._rect }; }
    scrollIntoView() { this.scrolled += 1; }
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.childNodes.push(child);
      return child;
    }
    insertBefore(child, ref) {
      if (!ref) return this.appendChild(child);
      if (child.parentNode) child.parentNode.removeChild(child);
      const idx = this.childNodes.indexOf(ref);
      child.parentNode = this;
      if (idx < 0) this.childNodes.push(child);
      else this.childNodes.splice(idx, 0, child);
      return child;
    }
    removeChild(child) {
      const idx = this.childNodes.indexOf(child);
      if (idx >= 0) { this.childNodes.splice(idx, 1); child.parentNode = null; }
      return child;
    }
    remove() { if (this.parentNode) this.parentNode.removeChild(this); }
    contains(other) {
      let cur = other;
      while (cur) { if (cur === this) return true; cur = cur.parentNode; }
      return false;
    }
    matches(sel) { return matchesSelector(this, sel); }
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => {
        for (const ch of n.children) {
          if (ch.matches(sel)) out.push(ch);
          walk(ch);
        }
      };
      walk(this);
      return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    addEventListener(type, fn, cap = false) {
      const list = listenersByNode.get(this) || [];
      list.push({ type, fn, cap: Boolean(cap) });
      listenersByNode.set(this, list);
    }
    removeEventListener(type, fn, cap = false) {
      const list = listenersByNode.get(this) || [];
      listenersByNode.set(this, list.filter((e) => !(e.type === type && e.fn === fn && e.cap === Boolean(cap))));
    }
    dispatchEvent(ev) {
      const event = Object.assign({ target: this, preventDefault() {}, stopPropagation() {} }, ev);
      const list = [...(listenersByNode.get(this) || [])];
      for (const e of list) if (e.type === event.type) e.fn(event);
      return true;
    }
    click() { this.dispatchEvent({ type: 'click', target: this }); }
  }

  const roCallbacks = [];
  class MockRO {
    constructor(cb) { this.cb = cb; this.disconnected = false; roCallbacks.push(this); }
    observe() {}
    disconnect() { this.disconnected = true; }
  }

  const store = new Map();
  const doc = {
    documentElement: new MiniNode('html'),
    head: new MiniNode('head'),
    body: new MiniNode('body'),
    createElement: (tag) => new MiniNode(tag),
    createElementNS: (ns, tag) => new MiniNode(tag, ns),
    createTextNode: (t) => new MiniText(t),
    getElementById: (id) => doc.documentElement.querySelector('#' + id),
    querySelector: (sel) => doc.documentElement.querySelector(sel),
    querySelectorAll: (sel) => doc.documentElement.querySelectorAll(sel),
    addEventListener(type, fn, cap = false) { doc.documentElement.addEventListener(type, fn, cap); },
    removeEventListener(type, fn, cap = false) { doc.documentElement.removeEventListener(type, fn, cap); },
    dispatchEvent(ev) { return doc.documentElement.dispatchEvent(ev); },
  };
  doc.documentElement.setAttribute('data-ag-cs-lang', 'zh-CN');
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);

  const win = {
    document: doc,
    navigator: { language: 'zh-CN' },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    },
    ResizeObserver: MockRO,
    requestAnimationFrame: (fn) => { fn(); return 1; },
    cancelAnimationFrame: () => {},
  };

  return {
    win, doc, store,
    triggerResize: () => { for (const r of roCallbacks) if (!r.disconnected) r.cb(); },
  };
}

test('M5 Artifact Polish static hygiene: <=780 lines / 39KB, 0 BOM/CRLF, 0 HTML sinks, pure ASCII CSS, 0 :has(, 11 locales (0 CJK in 8 non-CJK)', () => {
  const filePath = path.join(ROOT, 'vendor', 'omni-viewer', 'omni-artifact-polish.js');
  const buf = fs.readFileSync(filePath);
  const src = buf.toString('utf8');

  assert.equal(buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf, false, '0 BOM');
  assert.equal(/\r\n/.test(src), false, 'LF only');
  assert.ok(src.split('\n').length <= 780, `lines ${src.split('\n').length} must be <= 780`);
  assert.ok(buf.length <= 39936, `bytes ${buf.length} must be <= 39936`);

  const bannedSink = new RegExp(['inner' + 'HTML', 'outer' + 'HTML', 'insertAdjacent' + 'HTML', 'DOM' + 'Parser', 'foreign' + 'Object'].join('|'));
  assert.equal(bannedSink.test(src), false, '0 banned HTML sinks');

  const css = artPolish.ARTIFACT_POLISH_CSS;
  assert.equal(/[^\x09\x0A\x0D\x20-\x7E]/.test(css), false, 'CSS must be 100% pure ASCII');
  assert.equal(/:has\(/i.test(css), false, 'CSS must have 0 :has(');
  assert.equal(/#B6CEFF|#DCE6FF|rgba\(\s*164\s*,\s*196\s*,\s*255/i.test(css), false, '0 hardcoded cold blue');
  assert.ok(css.includes('--max-artifact-width:56rem') && css.includes('--max-artifact-width:100%'), 'must drive native --max-artifact-width');
  assert.ok(css.includes('--ag-prism-border-strong') && css.includes('--ag-prism-status-success'), 'must style high-contrast checkboxes with --ag-prism-* tokens');
  assert.equal(/float:\s*right/i.test(css), false, 'must NOT use legacy float:right flex-broken TOC');

  assert.deepEqual([...artPolish.SUPPORTED_LOCALES], CANONICAL_11_LOCALES);
  assert.equal('yue' in artPolish.LABELS, false);
  const enKeys = Object.keys(artPolish.LABELS.en);
  for (const loc of CANONICAL_11_LOCALES) {
    assert.ok(artPolish.LABELS[loc], `missing locale ${loc}`);
    for (const k of enKeys) {
      const val = artPolish.LABELS[loc][k];
      assert.equal(typeof val, 'string');
      assert.ok(val.trim().length > 0);
      if (NON_CJK_8_LOCALES.includes(loc)) assert.equal(CJK_RE.test(val), false, `${loc}.${k} leaked CJK`);
    }
  }
});

test('M5 A1 + A2 Option 1: real 2.39.0 DOM header TOC (never firstChild), ScrollSpy, width toggle (>960px), and fullscreen outer-edge minimap (>=1280px & gutter>=260px)', () => {
  const { win, doc, store, triggerResize } = createMiniDom();

  const view = doc.createElement('div');
  view.setAttribute('data-testid', 'artifact-view');
  view._rect = { left: 0, top: 0, width: 720, height: 800, right: 720, bottom: 800 };

  const header = doc.createElement('div');
  header.setAttribute('data-testid', 'artifact-editor-header');
  const titleSpan = doc.createElement('span');
  titleSpan.textContent = 'MD Preview Redesign Plan';
  header.appendChild(titleSpan);

  const scroller = doc.createElement('div');
  scroller.className = 'jetski-scrollable-element';
  scroller._rect = { left: 0, top: 44, width: 720, height: 756, right: 720, bottom: 800 };

  const content = doc.createElement('div');
  content.setAttribute('data-testid', 'commentable-content');
  content._rect = { left: 20, top: 44, width: 680, height: 1400, right: 700, bottom: 1444 };

  const mdRoot = doc.createElement('div');
  mdRoot.setAttribute('data-markdown-root', '1');
  const h1 = doc.createElement('h1'); h1.textContent = '1. Overview'; h1._rect = { left: 20, top: 60, width: 600, height: 32, right: 620, bottom: 92 };
  const h2 = doc.createElement('h2'); h2.textContent = '2. TOC Design'; h2._rect = { left: 20, top: 340, width: 600, height: 28, right: 620, bottom: 368 };
  const h3 = doc.createElement('h3'); h3.textContent = '2.1 Minimap Safety'; h3._rect = { left: 20, top: 720, width: 600, height: 24, right: 620, bottom: 744 };
  const h4 = doc.createElement('h4'); h4.textContent = '2.1.1 Gutter Math'; h4._rect = { left: 20, top: 1080, width: 600, height: 22, right: 620, bottom: 1102 };
  const gutterBtn = doc.createElement('button');
  gutterBtn.setAttribute('data-testid', 'gutter-comment-button');
  gutterBtn.textContent = '+';

  mdRoot.appendChild(h1); mdRoot.appendChild(h2); mdRoot.appendChild(h3); mdRoot.appendChild(h4);
  content.appendChild(mdRoot); content.appendChild(gutterBtn);
  scroller.appendChild(content);
  view.appendChild(header); view.appendChild(scroller);
  doc.body.appendChild(view);

  const ctl = artPolish.createArtifactPolishController({ win, doc });
  assert.equal(ctl.sync(doc), 1);

  // Header controls mounted inside artifact-editor-header (NOT artifact-view.firstChild!)
  const controls = header.querySelector('.ag-art-controls');
  assert.ok(controls, 'controls must mount inside artifact-editor-header');
  assert.notEqual(view.children[0].getAttribute('data-ag-artifact-toc'), '1', 'TOC must NEVER be artifact-view firstChild');

  // Window contract exposed cleanly
  assert.ok(win.__agPrismArtifactPolish);
  assert.equal(win.__agPrismArtifactPolish.getWidthMode(), 'centered');
  assert.equal(win.__agPrismArtifactPolish.getTitle(), 'MD Preview Redesign Plan');

  // Narrow dual-pane (720px <= 960px): width toggle hidden & minimap hidden
  assert.equal(win.__agPrismArtifactPolish.canToggleWidth(), false);
  assert.equal(controls.querySelector('.ag-art-width-btn').getAttribute('data-hidden'), '1');
  assert.equal(view.querySelector('.ag-art-minimap').getAttribute('data-visible'), '0');

  // TOC starts collapsed (data-open="0"), SVG icons rendered under read-only SVGElement.className trap
  const tocPop = view.querySelector('[data-ag-artifact-toc="1"]');
  assert.equal(tocPop.getAttribute('data-open'), '0');
  assert.equal(tocPop.getAttribute('data-ag-cs-prism-box'), '1');
  assert.equal(tocPop.getAttribute('data-ag-cs-prism-reflect'), 'bottom');
  assert.equal(tocPop.querySelectorAll('.ag-art-toc-item').length, 4);

  // Toggle TOC via contract & close via Escape
  assert.equal(win.__agPrismArtifactPolish.toggleToc(), true);
  assert.equal(tocPop.getAttribute('data-open'), '1');
  doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
  assert.equal(tocPop.getAttribute('data-open'), '0');

  // ScrollSpy on real .jetski-scrollable-element updates active heading & current label
  h1._rect.top = -220; h2._rect.top = 70; h3._rect.top = 420;
  scroller.dispatchEvent({ type: 'scroll' });
  assert.equal(tocPop.querySelectorAll('.ag-art-toc-item')[1].getAttribute('data-active'), '1');
  assert.equal(controls.querySelector('.ag-art-toc-cur').textContent, '2. TOC Design');

  // Clicking item jumps smoothly and closes popover
  win.__agPrismArtifactPolish.toggleToc();
  tocPop.querySelectorAll('.ag-art-toc-item')[2].click();
  assert.equal(h3.scrolled, 1);
  assert.equal(tocPop.getAttribute('data-open'), '0');

  // Fullscreen centered (1480px, content right=1188 -> rightGutter=292 >= 260): width btn & minimap BOTH show!
  view._rect = { left: 0, top: 0, width: 1480, height: 900, right: 1480, bottom: 900 };
  content._rect = { left: 292, top: 44, width: 896, height: 1400, right: 1188, bottom: 1444 };
  triggerResize();
  assert.equal(win.__agPrismArtifactPolish.canToggleWidth(), true);
  assert.equal(controls.querySelector('.ag-art-width-btn').getAttribute('data-hidden'), '0');
  const mm = view.querySelector('.ag-art-minimap');
  assert.equal(mm.getAttribute('data-visible'), '1');
  assert.equal(mm.querySelectorAll('.ag-art-mm-tick').length, 4);
  mm.dispatchEvent({ type: 'pointerenter' });
  assert.equal(mm.querySelector('.ag-art-mm-flyout').getAttribute('data-open'), '1');

  // Toggle to full width -> persists to localStorage & hides minimap immediately
  assert.equal(win.__agPrismArtifactPolish.toggleWidth(), 'full');
  assert.equal(store.get(artPolish.WIDTH_STORE_KEY), 'full');
  assert.equal(view.getAttribute('data-ag-art-width'), 'full');
  assert.equal(mm.getAttribute('data-visible'), '0');

  // Toggle back to centered -> minimap returns
  assert.equal(win.__agPrismArtifactPolish.toggleWidth(), 'centered');
  assert.equal(mm.getAttribute('data-visible'), '1');

  ctl.destroy();
  assert.equal(win.__agPrismArtifactPolish, undefined);
  assert.equal(view.querySelector('[data-ag-artifact-owned="1"]'), null);
  assert.equal(doc.getElementById(artPolish.STYLE_ID), null);
});

test('M5 strict YAML frontmatter anti-false-positive: never folds body quotes or mid-doc pre blocks; folds valid opening fenced YAML', () => {
  const { win, doc } = createMiniDom();

  // Case 1: Article starts with h1, followed by blockquote & code block containing key: value -> MUST NOT fold
  const v1 = doc.createElement('div');
  v1.setAttribute('data-testid', 'artifact-view');
  const r1 = doc.createElement('div');
  r1.setAttribute('data-markdown-root', '1');
  const title = doc.createElement('h1'); title.textContent = 'Config Guide';
  const quote = doc.createElement('blockquote'); quote.textContent = 'host: 127.0.0.1\nport: 11500';
  const codePre = doc.createElement('pre'); codePre.textContent = '---\nmode: auto\nlevel: high\n---';
  r1.appendChild(title); r1.appendChild(quote); r1.appendChild(codePre);
  v1.appendChild(r1);
  doc.body.appendChild(v1);

  // Case 2: Article starts with opening blockquote containing key: value -> MUST NOT fold
  const v2 = doc.createElement('div');
  v2.setAttribute('data-testid', 'artifact-view');
  const r2 = doc.createElement('div');
  r2.setAttribute('data-markdown-root', '1');
  const openQuote = doc.createElement('blockquote'); openQuote.textContent = '---\nauthor: Alice\nstatus: open\n---';
  r2.appendChild(openQuote);
  v2.appendChild(r2);
  doc.body.appendChild(v2);

  // Case 3: Valid opening fenced YAML <pre> as first non-empty child -> MUST fold & restore on destroy
  const v3 = doc.createElement('div');
  v3.setAttribute('data-testid', 'artifact-view');
  const r3 = doc.createElement('div');
  r3.setAttribute('data-markdown-root', '1');
  const validFm = doc.createElement('pre'); validFm.textContent = '---\ntitle: Release Spec\nversion: 1.1.0\n---';
  const bodyP = doc.createElement('p'); bodyP.textContent = 'Real body paragraph.';
  r3.appendChild(validFm); r3.appendChild(bodyP);
  v3.appendChild(r3);
  doc.body.appendChild(v3);

  const ctl = artPolish.createArtifactPolishController({ win, doc });
  ctl.sync(doc);

  assert.equal(v1.querySelector('[data-ag-artifact-fm="1"]'), null, 'mid-doc pre/blockquote must NOT be folded');
  assert.equal(quote.hidden, false);
  assert.equal(codePre.hidden, false);
  assert.equal(v2.querySelector('[data-ag-artifact-fm="1"]'), null, 'opening blockquote must NOT be folded');
  assert.equal(openQuote.hidden, false);
  assert.ok(v3.querySelector('[data-ag-artifact-fm="1"]'), 'valid opening fenced YAML must fold');
  assert.equal(validFm.hidden, true);

  ctl.destroy();
  assert.equal(validFm.hidden, false);
});

test('M5 extractMarkdown DOM->MD serializer: headings, inline marks, code fences, quotes, task checkboxes (classic + ZUb), tables, and skips owned UI', () => {
  const { win, doc } = createMiniDom();
  const view = doc.createElement('div');
  view.setAttribute('data-testid', 'artifact-view');
  const md = doc.createElement('div');
  md.setAttribute('data-markdown-root', '1');

  const h1 = doc.createElement('h1'); h1.textContent = 'Release Plan';
  const p = doc.createElement('p');
  p.appendChild(doc.createTextNode('Read '));
  const strong = doc.createElement('strong'); strong.textContent = 'strict';
  p.appendChild(strong);
  p.appendChild(doc.createTextNode(' '));
  const inlineCode = doc.createElement('code'); inlineCode.textContent = 'foo_bar';
  p.appendChild(inlineCode);
  p.appendChild(doc.createTextNode(' via '));
  const link = doc.createElement('a'); link.setAttribute('href', 'https://example.com'); link.textContent = 'docs';
  p.appendChild(link);

  const ul = doc.createElement('ul');
  const li1 = doc.createElement('li');
  const cb1 = doc.createElement('input'); cb1.setAttribute('type', 'checkbox'); cb1.checked = true;
  li1.appendChild(cb1); li1.appendChild(doc.createTextNode('Fix TOC overlap'));
  const li2 = doc.createElement('li');
  const cb2 = doc.createElement('div'); cb2.setAttribute('role', 'checkbox'); cb2.setAttribute('aria-checked', 'false');
  li2.appendChild(cb2); li2.appendChild(doc.createTextNode('Polish dark checkboxes'));
  ul.appendChild(li1); ul.appendChild(li2);

  const pre = doc.createElement('pre');
  const code = doc.createElement('code'); code.className = 'language-js'; code.textContent = 'const x = 1;\n';
  pre.appendChild(code);

  const bq = doc.createElement('blockquote');
  const bqp = doc.createElement('p'); bqp.textContent = 'Keep it minimal.';
  bq.appendChild(bqp);

  const tbl = doc.createElement('table');
  const tr1 = doc.createElement('tr');
  const th1 = doc.createElement('th'); th1.textContent = 'Key';
  const th2 = doc.createElement('th'); th2.textContent = 'Val';
  tr1.appendChild(th1); tr1.appendChild(th2);
  const tr2 = doc.createElement('tr');
  const td1 = doc.createElement('td'); td1.textContent = 'Width';
  const td2 = doc.createElement('td'); td2.textContent = '56rem';
  tr2.appendChild(td1); tr2.appendChild(td2);
  tbl.appendChild(tr1); tbl.appendChild(tr2);

  const gutterBtn = doc.createElement('button');
  gutterBtn.setAttribute('data-testid', 'gutter-comment-button');
  gutterBtn.textContent = '+';

  md.appendChild(h1); md.appendChild(p); md.appendChild(ul); md.appendChild(pre); md.appendChild(bq); md.appendChild(tbl); md.appendChild(gutterBtn);
  view.appendChild(md);
  doc.body.appendChild(view);

  const ctl = artPolish.createArtifactPolishController({ win, doc });
  ctl.sync(doc);
  const out = win.__agPrismArtifactPolish.extractMarkdown();
  assert.ok(out.includes('# Release Plan'));
  assert.ok(out.includes('Read **strict** `foo_bar` via [docs](https://example.com)'));
  assert.ok(out.includes('- [x] Fix TOC overlap'));
  assert.ok(out.includes('- [ ] Polish dark checkboxes'));
  assert.ok(out.includes('```js\nconst x = 1;\n```'));
  assert.ok(out.includes('> Keep it minimal.'));
  assert.ok(out.includes('| Key | Val |\n| --- | --- |\n| Width | 56rem |'));
  assert.equal(out.includes('+'), false, 'must skip gutter-comment-button and owned UI');

  ctl.destroy();
});

test('M5 P1-2: headerless Artifact inserts controls BEFORE native right actions (0 collision with native buttons) and detects ZUb checked SVG/bg-primary', () => {
  const { win, doc } = createMiniDom();
  const view = doc.createElement('div');
  view.setAttribute('data-testid', 'artifact-view');

  // Top bar WITHOUT [data-testid="artifact-editor-header"], matching 2.39.0 native title + trailing action group
  const topBar = doc.createElement('div');
  topBar._rect = { left: 0, top: 0, width: 700, height: 42, right: 700, bottom: 42 };
  const titleEl = doc.createElement('span'); titleEl.textContent = 'Walkthrough';
  const nativeActions = doc.createElement('div');
  const btnMore = doc.createElement('button'); btnMore.textContent = '...';
  const btnRefresh = doc.createElement('button'); btnRefresh.textContent = 'R';
  nativeActions.appendChild(btnMore); nativeActions.appendChild(btnRefresh);
  topBar.appendChild(titleEl); topBar.appendChild(nativeActions);

  const scroller = doc.createElement('div');
  scroller.className = 'jetski-scrollable-element';
  const md = doc.createElement('div');
  md.setAttribute('data-markdown-root', '1');
  const h1 = doc.createElement('h1'); h1.textContent = 'Section A';
  const h2 = doc.createElement('h2'); h2.textContent = 'Section B';
  const ul = doc.createElement('ul');
  const li = doc.createElement('li');
  const zubBox = doc.createElement('div');
  zubBox.className = 'rounded-full border border-primary bg-primary';
  const checkSvg = doc.createElementNS(SVG_NS, 'svg');
  zubBox.appendChild(checkSvg);
  li.appendChild(zubBox);
  li.appendChild(doc.createTextNode('ZUb checked item'));
  ul.appendChild(li);
  md.appendChild(h1); md.appendChild(h2); md.appendChild(ul);
  scroller.appendChild(md);
  view.appendChild(topBar);
  view.appendChild(scroller);
  doc.body.appendChild(view);

  const ctl = artPolish.createArtifactPolishController({ win, doc });
  ctl.sync(doc);

  const controls = topBar.querySelector('.ag-art-controls');
  assert.ok(controls, 'controls must anchor inside top bar when no artifact-editor-header exists');
  assert.equal(controls.classList.contains('is-floating'), false);
  assert.equal(topBar.children.indexOf(controls) < topBar.children.indexOf(nativeActions), true, 'controls must sit BEFORE native trailing action group');
  assert.equal(zubBox.getAttribute('data-ag-task-checked'), '1', 'ZUb checked box must be marked data-ag-task-checked=1');
  assert.ok(win.__agPrismArtifactPolish.extractMarkdown().includes('- [x] ZUb checked item'));

  // Floating fallback CSS reserves right:112px clearance for native top-right buttons
  assert.ok(artPolish.ARTIFACT_POLISH_CSS.includes('right:112px'), 'is-floating fallback must reserve 112px right clearance');

  ctl.destroy();
  assert.equal(zubBox.getAttribute('data-ag-task-checked'), null);
});

