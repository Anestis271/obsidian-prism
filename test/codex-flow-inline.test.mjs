import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createSettingsMiniDom } from './helpers/mini-dom.mjs';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');

const i18nMod = require(path.join(ROOT, 'vendor', 'codex-flow', 'codex-flow-i18n.js'));
const galleryMod = require(path.join(ROOT, 'vendor', 'codex-flow', 'codex-flow-gallery.js'));
const inlineMod = require(path.join(ROOT, 'vendor', 'codex-flow', 'codex-flow-inline.js'));
const clientMod = require(path.join(ROOT, 'vendor', 'codex-flow', 'codex-flow-client.js'));

function createInlineEnv() {
  const { doc } = createSettingsMiniDom();
  const origCreate = doc.createElement.bind(doc);
  const ioInstances = [];
  const winListeners = new Map();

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
    if (!el.matches) el.matches = (sel) => el.closest(sel) === el;
    if (!el.style) el.style = {};
    const props = new Map();
    el.style.setProperty = (k, v) => props.set(k, String(v));
    el.style.removeProperty = (k) => props.delete(k);
    el.style.getPropertyValue = (k) => props.get(k) || '';
    if (!el.getBoundingClientRect) {
      el.getBoundingClientRect = () => ({ left: 40, top: 300, right: 160, bottom: 320, width: 120, height: 20 });
    }
    if (!('nextSibling' in el)) {
      Object.defineProperty(el, 'nextSibling', {
        get() {
          const p = el.parentElement;
          if (!p) return null;
          const idx = p.children.indexOf(el);
          return idx >= 0 && idx + 1 < p.children.length ? p.children[idx + 1] : null;
        },
        configurable: true,
      });
    }
    return el;
  };
  doc.createElement = (t) => enhance(origCreate(t));
  doc.createElementNS = (_ns, t) => enhance(origCreate(t));
  enhance(doc.documentElement);
  enhance(doc.head);
  enhance(doc.body);

  class MockIO {
    constructor(cb, opts) { this.cb = cb; this.opts = opts; this.targets = new Set(); ioInstances.push(this); }
    observe(el) { this.targets.add(el); }
    unobserve(el) { this.targets.delete(el); }
    disconnect() { this.targets.clear(); }
    trigger(target, isIntersecting) { this.cb([{ target, isIntersecting }]); }
  }

  const win = {
    document: doc,
    innerWidth: 1280,
    innerHeight: 800,
    navigator: { language: 'zh-CN' },
    IntersectionObserver: MockIO,
    addEventListener(type, fn) { if (!winListeners.has(type)) winListeners.set(type, []); winListeners.get(type).push(fn); },
    removeEventListener(type, fn) { const a = winListeners.get(type); if (a) winListeners.set(type, a.filter((f) => f !== fn)); },
    __agPrismCodexMediaRpc(raw) {
      const req = JSON.parse(raw);
      if (req.action === 'register') {
        const items = (req.paths || []).map((p, idx) => ({
          index: idx,
          ok: !String(p).includes('broken'),
          code: String(p).includes('broken') ? 'file-not-found' : undefined,
          mediaId: String(p).includes('broken') ? undefined : ('deadbeef00000000000000000000000' + idx).slice(0, 32),
          url: String(p).includes('broken') ? undefined : `http://127.0.0.1:49999/api/codex-media/${idx}?token=t`,
          mimeType: 'image/png',
          isSvg: false,
          size: 2048,
        }));
        win.__agPrismCodexMediaResolve?.(req.reqId, { ok: true, items });
      }
    },
  };

  return { doc, win, makeEl: (t) => doc.createElement(t), ioInstances };
}

test('Step 1-B file size cap & gallery budget guard (< 38KB inline, < 40.5KB gallery)', () => {
  const inlinePath = path.join(ROOT, 'vendor', 'codex-flow', 'codex-flow-inline.js');
  const galPath = path.join(ROOT, 'vendor', 'codex-flow', 'codex-flow-gallery.js');
  const inlineBuf = fs.readFileSync(inlinePath);
  const galBuf = fs.readFileSync(galPath);
  const inlineLines = inlineBuf.toString('utf8').split('\n').length;
  assert.ok(inlineLines <= 750, `codex-flow-inline.js lines ${inlineLines} > 750`);
  assert.ok(inlineBuf.length <= 38 * 1024, `codex-flow-inline.js bytes ${inlineBuf.length} > 38KB`);
  assert.ok(galBuf.length < 40500, `codex-flow-gallery.js bytes ${galBuf.length} >= 40500`);
  assert.equal(/\.\s*(?:innerHTML|outerHTML)\s*[+]?=(?!=)|\.\s*insertAdjacentHTML\s*\(|\bDOMParser\b/.test(inlineBuf.toString('utf8')), false);
});

test('Step 1-B React-safe settled vs streaming tail, <p>/<li> mounting, CSS-only mini-thumb & 160ms hover popover', async () => {
  const { doc, win, makeEl } = createInlineEnv();
  doc.documentElement.setAttribute('data-ag-cs-lang', 'zh-CN');

  const turn = makeEl('div');
  turn.setAttribute('data-testid', 'conversation-turn');
  turn.setAttribute('data-ag-turn-running', '1');
  const mdRoot = makeEl('div');
  mdRoot.setAttribute('data-markdown-root', '');

  const mkPill = (uri) => {
    const b = makeEl('button');
    b.className = 'inline-pill';
    b.setAttribute('data-uri', uri);
    b.textContent = uri.split('/').pop();
    return b;
  };

  const p1 = makeEl('p');
  p1.appendChild(mkPill('file:///C:/ws/p1_settled.png'));
  const p2Tail = makeEl('p');
  const tailPill = mkPill('file:///C:/ws/p2_streaming_tail.png');
  p2Tail.appendChild(tailPill);

  mdRoot.appendChild(p1);
  mdRoot.appendChild(p2Tail);
  turn.appendChild(mdRoot);
  doc.body.appendChild(turn);

  const client = clientMod.createCodexFlowClient({ win, doc });
  await new Promise((r) => setTimeout(r, 35));

  // Streaming state: p1 (followed by sibling p2Tail) HAS inline card; p2Tail MUST NOT have sibling card yet!
  assert.equal(p1.nextSibling?.getAttribute('data-ag-cf-inline'), '1');
  assert.equal(p1.parentElement, mdRoot); // never wrapped/moved!
  assert.equal(p2Tail.nextSibling, null);

  // Zero-intrusion pill mini-thumb: set attribute + CSS var on tailPill with 0 child DOM added
  assert.equal(tailPill.getAttribute('data-ag-cf-mini'), '1');
  assert.ok(tailPill.style.getPropertyValue('--ag-cf-mini-thumb').includes('http://127.0.0.1'));
  assert.equal(tailPill.children.length, 0);

  // 160ms Hover Intent popover on streaming tail pill
  tailPill.dispatchEvent({ type: 'mouseenter' });
  await new Promise((r) => setTimeout(r, 200));
  assert.ok(doc.querySelector('.ag-cf-hover-pop'), 'hover popover must open in portal after 160ms');
  tailPill.dispatchEvent({ type: 'mouseleave' });
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(doc.querySelector('.ag-cf-hover-pop'), null);

  // When turn settles, tail p2 gets its inline card safely!
  turn.removeAttribute('data-ag-turn-running');
  const ul = makeEl('ul');
  const li = makeEl('li');
  li.appendChild(mkPill('file:///C:/ws/li_item.png'));
  ul.appendChild(li);
  mdRoot.appendChild(ul);
  client.sync();
  await new Promise((r) => setTimeout(r, 35));

  assert.equal(p2Tail.nextSibling?.getAttribute('data-ag-cf-inline'), '1');
  assert.equal(li.children[li.children.length - 1]?.getAttribute('data-ag-cf-inline'), '1');

  client.destroy();
  assert.equal(doc.querySelectorAll('[data-ag-cf-inline="1"]').length, 0);
  assert.equal(tailPill.getAttribute('data-ag-cf-mini'), null);
});

test('Step 1-B Grid layouts (1/2/3/4+N), cross-paragraph dedup, process footer exclusion, 3-turn collapse & IO offload', async () => {
  const { doc, win, makeEl, ioInstances } = createInlineEnv();
  doc.documentElement.setAttribute('data-ag-cs-lang', 'zh-CN');

  const mkTurn = (idx, buildFn) => {
    const t = makeEl('div');
    t.setAttribute('data-testid', 'conversation-turn');
    t.setAttribute('data-turn-idx', String(idx));
    const md = makeEl('div');
    md.setAttribute('data-markdown-root', '');
    buildFn(t, md);
    t.appendChild(md);
    doc.body.appendChild(t);
    return t;
  };
  const mkPill = (name) => {
    const b = makeEl('button');
    b.className = 'inline-pill';
    b.setAttribute('data-uri', 'file:///C:/ws/' + name);
    return b;
  };

  // Turn 0 (3rd from end -> collapsed by default!)
  const t0 = mkTurn(0, (_t, md) => {
    const p = makeEl('p');
    p.appendChild(mkPill('old_shot.png'));
    md.appendChild(p);
  });
  // Turn 1 (2nd from end -> expanded 2-col & 3-col grids)
  const t1 = mkTurn(1, (_t, md) => {
    const p2 = makeEl('p');
    p2.appendChild(mkPill('pair_a.png'));
    p2.appendChild(mkPill('pair_b.png'));
    const p3 = makeEl('p');
    p3.appendChild(mkPill('tri_1.png'));
    p3.appendChild(mkPill('tri_2.png'));
    p3.appendChild(mkPill('tri_3.png'));
    md.appendChild(p2);
    md.appendChild(p3);
  });
  // Turn 2 (latest -> 5-up 2x2+1 grid, deduped repeat paragraph, and 1 unmentioned process image!)
  const t2 = mkTurn(2, (t, md) => {
    const step = makeEl('div');
    step.setAttribute('data-testid', 'view-file-step');
    step.setAttribute('data-uri', 'file:///C:/ws/proc_bg.png');
    t.appendChild(step);
    const p5 = makeEl('p');
    for (const f of ['g1.png', 'g2.png', 'g3.png', 'g4.png', 'g5.png']) p5.appendChild(mkPill(f));
    const pDup = makeEl('p');
    pDup.appendChild(mkPill('g1.png')); // already shown in p5 -> NO duplicate card!
    md.appendChild(p5);
    md.appendChild(pDup);
  });

  const client = clientMod.createCodexFlowClient({ win, doc });
  await new Promise((r) => setTimeout(r, 45));

  // Turn 0 collapsed -> click expands inline card (clean borderless card, 0 text caption / viewFull hint)
  const t0Collapsed = t0.querySelector('.ag-cf-inline-collapsed');
  assert.ok(t0Collapsed, '3rd-from-end turn inline card must start collapsed');
  t0Collapsed.click();
  await new Promise((r) => setTimeout(r, 25));
  assert.ok(t0.querySelector('.ag-cf-inline-single'));
  assert.equal(t0.querySelector('.ag-cf-inline-cap'), null);
  assert.equal(t0.querySelector('.ag-cf-inline-name'), null);
  assert.equal(t0.querySelector('.ag-cf-inline-hint'), null);

  // Turn 1 grids: is-2 & is-3 (with is-hero), zero .ag-cf-thumb-name text overlay
  assert.ok(t1.querySelector('.ag-cf-inline-grid.is-2'));
  assert.ok(t1.querySelector('.ag-cf-inline-grid.is-3'));
  assert.ok(t1.querySelector('.ag-cf-inline-cell.is-hero'));
  assert.equal(t1.querySelectorAll('.ag-cf-thumb-name').length, 0);

  // Turn 2: 2x2 +1 overlay, no duplicate card on pDup, footer ONLY has proc_bg.png ('过程图片 · 1 张')
  assert.ok(t2.querySelector('.ag-cf-inline-grid.is-4'));
  assert.equal(t2.querySelector('.ag-cf-inline-more')?.textContent, '+1');
  assert.equal(t2.querySelectorAll('.ag-cf-inline-card').length, 1);
  const procToggle = t2.querySelector('.ag-cf-gal-toggle');
  assert.ok(procToggle && procToggle.textContent.includes('过程图片 · 1 张'));
  assert.equal(t2.querySelector('.ag-cf-gal-body')?.hidden, true);

  // Step mini-thumbs: visible [data-testid="view-file-step"] renders 40px .ag-cf-step-thumbs even if prose also rendered it
  const stepWithPill = makeEl('div');
  stepWithPill.setAttribute('data-testid', 'view-file-step');
  const stepHdr = makeEl('div');
  stepHdr.appendChild(mkPill('g1.png'));
  stepWithPill.appendChild(stepHdr);
  t2.appendChild(stepWithPill);
  client.sync();
  await new Promise((r) => setTimeout(r, 35));
  assert.equal(stepWithPill.children[0], stepHdr, 'must never wrap/move native step header row');
  const stepStrip = stepWithPill.querySelector('[data-ag-cf-step-thumbs="1"]');
  assert.ok(stepStrip && stepStrip.querySelector('.ag-cf-step-thumb')?.querySelector('img'), 'step must render 40px mini thumb');

  // Bidirectional IO offloads src when out of view and restores when entering view
  const io = ioInstances.find((x) => x.targets.size > 0);
  const t2Card = t2.querySelector('.ag-cf-inline-card');
  const firstImg = t2Card?.querySelector('img');
  assert.ok(io && firstImg && firstImg.getAttribute('src'));
  io.trigger(t2Card, false);
  assert.equal(firstImg.getAttribute('src'), null);
  firstImg.dispatchEvent({ type: 'error' });
  assert.equal(t2Card.hidden, false);
  io.trigger(t2Card, true);
  assert.ok(firstImg.getAttribute('src')?.startsWith('http://127.0.0.1'));

  client.destroy();
});
