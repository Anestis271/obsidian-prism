import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

import { CodexMediaService } from '../src/daemon/codex-media-service.mjs';
import { RpcDispatcher } from '../src/daemon/rpc-dispatcher.mjs';
import { CODEX_MEDIA_BINDING } from '../src/daemon/constants.mjs';

const require = createRequire(import.meta.url);
const cdp = require('../cdp.js');

const ROOT = path.resolve(import.meta.dirname, '..');
const VALID_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89,
]);

function makeTmpDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function httpRequest(urlStr, { method = 'GET', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const req = http.request(
      {
        hostname: u.hostname,
        port: Number(u.port),
        path: `${u.pathname}${u.search}`,
        method,
        headers: { Host: `${u.hostname}:${u.port}`, ...headers },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
      }
    );
    req.on('error', reject);
    req.end();
  });
}

test('1. CodexMediaService allowlist: permits workspace & brain images, blocks traversal/sensitive/db/logs/magic mismatch', async (t) => {
  const root = makeTmpDir('prism-codex-media-');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const homeDir = path.join(root, 'home');
  const wsDir = path.join(root, 'workspace');
  const outsideDir = path.join(root, 'outside');
  const cascadeId = '11111111-2222-3333-4444-555555555555';
  const brainDir = path.join(homeDir, '.gemini', 'antigravity', 'brain', cascadeId);
  const logsDir = path.join(brainDir, '.system_generated', 'logs');
  const convDir = path.join(homeDir, '.gemini', 'antigravity', 'conversations');

  fs.mkdirSync(wsDir, { recursive: true });
  fs.mkdirSync(outsideDir, { recursive: true });
  fs.mkdirSync(logsDir, { recursive: true });
  fs.mkdirSync(convDir, { recursive: true });
  fs.mkdirSync(path.join(wsDir, '.ssh'), { recursive: true });

  const wsPng = path.join(wsDir, 'shot.png');
  const brainPng = path.join(brainDir, 'gen.png');
  const outsidePng = path.join(outsideDir, 'leak.png');
  const logPng = path.join(logsDir, 'secret.png');
  const fakePng = path.join(wsDir, 'fake.png');
  const sshPng = path.join(wsDir, '.ssh', 'id_rsa.png');
  const dbFile = path.join(convDir, 'host.db');

  fs.writeFileSync(wsPng, VALID_PNG);
  fs.writeFileSync(brainPng, VALID_PNG);
  fs.writeFileSync(outsidePng, VALID_PNG);
  fs.writeFileSync(logPng, VALID_PNG);
  fs.writeFileSync(fakePng, Buffer.from('not-a-png-header', 'utf8'));
  fs.writeFileSync(sshPng, VALID_PNG);
  fs.writeFileSync(dbFile, Buffer.from('SQLite format 3\0', 'utf8'));

  const svc = new CodexMediaService({ homeDir });
  t.after(() => svc.close());

  const res = await svc.registerPaths({
    workspaceRoot: wsDir,
    cascadeId,
    paths: [
      wsPng,
      brainPng,
      outsidePng,
      path.join(wsDir, '..', 'outside', 'leak.png'),
      logPng,
      fakePng,
      sshPng,
      dbFile,
      '\\\\evil-server\\share\\x.png',
      'file:///C:/Windows/win.ini',
      'C:\\Users\\admin\\AppData\\Roaming\\Antigravity\\state.vscdb',
    ],
  });

  assert.equal(res.ok, true);
  assert.equal(res.items.length, 11);
  assert.equal(res.items[0].ok, true);
  assert.match(res.items[0].mediaId, /^[0-9a-f]{32}$/);
  assert.equal(res.items[0].url.includes(wsDir), false);
  assert.equal(res.items[0].url.includes('shot.png'), false);

  assert.equal(res.items[1].ok, true);
  assert.match(res.items[1].mediaId, /^[0-9a-f]{32}$/);
  assert.equal(res.items[1].url.includes(cascadeId), false);

  for (let i = 2; i < res.items.length; i += 1) {
    assert.equal(res.items[i].ok, false, `item ${i} must be rejected`);
  }
});

test('2. CodexMediaService blocks symlinks on registration and on serve', async (t) => {
  const root = makeTmpDir('prism-codex-symlink-');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const wsDir = path.join(root, 'ws');
  const outsideFile = path.join(root, 'outside.png');
  fs.mkdirSync(wsDir, { recursive: true });
  fs.writeFileSync(outsideFile, VALID_PNG);

  const linkPath = path.join(wsDir, 'sym.png');
  let symlinkCreated = false;
  try {
    fs.symlinkSync(outsideFile, linkPath);
    symlinkCreated = true;
  } catch {
    // Windows without Developer Mode / SeCreateSymbolicLinkPrivilege may skip symlink creation
  }
  if (!symlinkCreated) {
    t.skip('Symlink creation requires privilege on this host');
    return;
  }

  const svc = new CodexMediaService({ homeDir: root });
  t.after(() => svc.close());
  const res = await svc.registerPaths({ workspaceRoot: wsDir, paths: [linkPath] });
  assert.equal(res.items[0].ok, false);
  assert.equal(res.items[0].code, 'symlink-not-allowed');
});

test('3. CodexMediaService SVG validation, CSP sandbox headers, FetchSite/Token checks, and LRU eviction', async (t) => {
  const root = makeTmpDir('prism-codex-svg-');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const wsDir = path.join(root, 'ws');
  fs.mkdirSync(wsDir, { recursive: true });

  const safeSvg = path.join(wsDir, 'diagram.svg');
  const scriptSvg = path.join(wsDir, 'xss.svg');
  const foSvg = path.join(wsDir, 'fo.svg');
  const onloadSvg = path.join(wsDir, 'onload.svg');

  fs.writeFileSync(safeSvg, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>');
  fs.writeFileSync(scriptSvg, '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  fs.writeFileSync(foSvg, '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div>hi</div></foreignObject></svg>');
  fs.writeFileSync(onloadSvg, '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>');

  const svc = new CodexMediaService({ homeDir: root, maxEntries: 8 });
  t.after(() => svc.close());

  const reg = await svc.registerPaths({
    workspaceRoot: wsDir,
    paths: [safeSvg, scriptSvg, foSvg, onloadSvg],
  });
  assert.equal(reg.items[0].ok, true);
  assert.equal(reg.items[0].isSvg, true);
  assert.equal(reg.items[0].mimeType, 'image/svg+xml');
  assert.equal(reg.items[1].ok, false);
  assert.equal(reg.items[1].code, 'unsafe-svg-content');
  assert.equal(reg.items[2].ok, false);
  assert.equal(reg.items[3].ok, false);

  const svgUrl = reg.items[0].url;
  // Valid desktop renderer fetch (vscode-file:// + sec-fetch-site: cross-site + sec-fetch-dest: empty)
  const okRes = await httpRequest(svgUrl, {
    headers: {
      Origin: 'vscode-file://vscode-app',
      'Sec-Fetch-Site': 'cross-site',
      'Sec-Fetch-Dest': 'empty',
    },
  });
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers['x-content-type-options'], 'nosniff');
  assert.equal(okRes.headers['content-security-policy'], "default-src 'none'; sandbox");

  // Missing token -> 403
  const uNoTok = new URL(svgUrl);
  uNoTok.searchParams.delete('token');
  const badTok = await httpRequest(uNoTok.toString());
  assert.equal(badTok.status, 403);

  // Untrusted Origin -> 403
  const badOrigin = await httpRequest(svgUrl, { headers: { Origin: 'https://evil.example' } });
  assert.equal(badOrigin.status, 403);

  // Cross-site document navigation without trusted origin -> 403
  const badSite = await httpRequest(svgUrl, {
    headers: { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Dest': 'document' },
  });
  assert.equal(badSite.status, 403);

  // LRU eviction when > maxEntries (8)
  const extraPngs = [];
  for (let i = 0; i < 9; i += 1) {
    const p = path.join(wsDir, `p${i}.png`);
    fs.writeFileSync(p, VALID_PNG);
    extraPngs.push(p);
  }
  const extraReg = await svc.registerPaths({ workspaceRoot: wsDir, paths: extraPngs });
  assert.equal(extraReg.items.every((it) => it.ok), true);

  const evictedSvg = await httpRequest(svgUrl);
  assert.equal(evictedSvg.status, 404);

  const lastUrl = extraReg.items[8].url;
  const revokeRes = svc.revokeMediaIds([extraReg.items[8].mediaId]);
  assert.equal(revokeRes.revokedCount, 1);
  const afterRevoke = await httpRequest(lastUrl);
  assert.equal(afterRevoke.status, 404);
});

test('4. RpcDispatcher handles __agPrismCodexMediaRpc with trusted host guard and codexFlow config gate', async (t) => {
  const root = makeTmpDir('prism-codex-rpc-');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const wsDir = path.join(root, 'ws');
  fs.mkdirSync(wsDir, { recursive: true });
  const shot = path.join(wsDir, 'a.png');
  fs.writeFileSync(shot, VALID_PNG);

  const svc = new CodexMediaService({ homeDir: root });
  t.after(() => svc.close());

  const evals = [];
  let cfg = { codexFlow: 'on' };
  const dispatcher = new RpcDispatcher({
    getCdp: () => ({ readConfig: () => cfg, shouldEnableCodexFlow: (c) => c?.codexFlow !== 'off' }),
    channelOrchestrator: {
      services: { _codexMediaStopped: false },
      ensureCodexMediaService: async () => svc,
    },
  });

  const trustedEntry = {
    sidebarHostVerified: true,
    hasFrameTree: true,
    mainFrameId: 'frame-1',
    sidebarDocument: 1,
    sidebarVerifiedDocument: 1,
    sidebarHostContextId: 10,
    contextFrames: new Map([[10, { frameId: 'frame-1', isDefault: true, type: 'default', docGen: 1 }]]),
    session: {
      closed: false,
      send: async (_m, params) => {
        evals.push(params.expression);
        return {};
      },
    },
  };

  // Untrusted frame context -> dropped
  const untrustedRes = await dispatcher.handleBindingCall(trustedEntry, {
    name: CODEX_MEDIA_BINDING,
    payload: JSON.stringify({ reqId: 1, action: 'register', paths: [shot], workspaceRoot: wsDir }),
    executionContextId: 99,
  });
  assert.equal(untrustedRes, undefined);
  assert.equal(evals.length, 0);

  // Trusted context -> resolves
  const okRes = await dispatcher.handleBindingCall(trustedEntry, {
    name: CODEX_MEDIA_BINDING,
    payload: JSON.stringify({ reqId: 7, action: 'register', paths: [shot], workspaceRoot: wsDir }),
    executionContextId: 10,
  });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.items[0].ok, true);
  assert.equal(evals.length, 1);
  assert.ok(evals[0].includes('window.__agPrismCodexMediaResolve?.(7,'));

  // Disabled config -> codex_flow_disabled
  cfg = { codexFlow: 'off' };
  const offRes = await dispatcher.handleBindingCall(trustedEntry, {
    name: CODEX_MEDIA_BINDING,
    payload: JSON.stringify({ reqId: 8, action: 'register', paths: [shot], workspaceRoot: wsDir }),
    executionContextId: 10,
  });
  assert.deepEqual(offRes, { ok: false, error: 'codex_flow_disabled' });
});

test('5. Ch27 off-state is 0 B and host-ls-bridge.js enforces allowlist and non-throwing Fiber extraction', async () => {
  const offCfg = { ...cdp.DEFAULT_CONFIG, codexFlow: 'off' };
  assert.equal(cdp.shouldEnableCodexFlow(offCfg), false);
  assert.equal(cdp.buildCodexFlowChannel(offCfg), '');

  const src = fs.readFileSync(path.join(ROOT, 'src', 'runtime', 'host-ls-bridge.js'), 'utf8');
  const fakeLs = {
    getCascadeTrajectory: async (p) => ({ ok: true, id: p?.cascadeId }),
    getCodeActionDiff: async () => ({ diff: 'ok' }),
    secretMethod: () => 'should-never-call',
  };
  const fiberNode = {
    memoizedProps: {
      cascadeId: 'cid-abc',
      workspaceRoot: 'C:\\proj',
      stepIndex: 4,
      step: { value: { absolutePathUri: 'file:///C:/proj/a.png' } },
      value: fakeLs,
    },
    return: null,
  };
  const fakeEl = {
    __reactFiber$test: fiberNode,
    getAttribute: () => null,
    closest: () => null,
  };
  const sandbox = {
    window: null,
    globalThis: null,
    document: {
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [fakeEl],
    },
    location: { pathname: '' },
    WeakRef,
    Set,
    Object,
    Array,
    Number,
    String,
    Date,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(src, sandbox);

  const bridge = sandbox.window.__agPrismHostLsBridge;
  assert.ok(bridge && bridge.version === 1);
  assert.equal(await bridge.callLs('secretMethod', {}), null);
  assert.deepEqual(await bridge.callLs('getCodeActionDiff', {}), { diff: 'ok' });

  const meta = bridge.readStepMeta(fakeEl);
  assert.equal(meta.uri, 'file:///C:/proj/a.png');
  assert.equal(meta.stepIndex, 4);
  assert.equal(meta.cascadeId, 'cid-abc');
  assert.equal(meta.workspaceRoot, 'C:\\proj');

  assert.equal(bridge.readStepMeta(null), null);
  assert.equal(bridge.readTurnMeta(null), null);
});

test('codex-media-service: workspaceRoots array fallback + valid .bmp magic-byte allow vs spoofed .bmp/outsideDir block', async (t) => {
  const root = makeTmpDir('prism-codex-bmp-');
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const homeDir = path.join(root, 'home');
  const insideDir = path.join(root, 'ws-a');
  const extraRoot = path.join(root, 'extra-ws');
  const outsideDir = path.join(root, 'outside');
  fs.mkdirSync(homeDir, { recursive: true });
  fs.mkdirSync(insideDir, { recursive: true });
  fs.mkdirSync(extraRoot, { recursive: true });
  fs.mkdirSync(outsideDir, { recursive: true });

  const bmpPath = path.join(extraRoot, 'shot.bmp');
  const fakeBmpPath = path.join(extraRoot, 'fake.bmp');
  const outsideBmp = path.join(outsideDir, 'leak.bmp');

  // Minimal valid BM header ('BM' + 22 zero bytes)
  const validBmp = Buffer.alloc(24, 0);
  validBmp[0] = 0x42;
  validBmp[1] = 0x4d;
  fs.writeFileSync(bmpPath, validBmp);
  fs.writeFileSync(fakeBmpPath, Buffer.from('NOT_A_BMP_HEADER', 'utf8'));
  fs.writeFileSync(outsideBmp, validBmp);

  const svc = new CodexMediaService({ homeDir });
  t.after(() => svc.close());
  const reg = await svc.registerPaths({
    workspaceRoot: '',
    workspaceRoots: [insideDir, extraRoot],
    paths: [bmpPath, fakeBmpPath, outsideBmp],
  });

  assert.equal(reg.ok, true);
  assert.equal(reg.items.length, 3);
  assert.equal(reg.items[0].ok, true);
  assert.equal(reg.items[0].mimeType, 'image/bmp');
  assert.equal(reg.items[0].isSvg, false);
  assert.equal(reg.items[1].ok, false);
  assert.equal(reg.items[2].ok, false);
});
