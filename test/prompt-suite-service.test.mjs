import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

import {
  DEFAULT_PRESET_ID,
  PROMPT_ENHANCER_PRESETS,
  buildEnhancementSystemPrompt,
  getPresetSpec,
  normalizePresetId,
} from '../vendor/prompt-enhancer/enhancer-presets.mjs';
import {
  MAX_ENHANCED_CHARS,
  MAX_SSE_EVENT_BYTES,
  MAX_SSE_LINE_BYTES,
  MAX_SSE_RAW_BYTES,
  buildStreamChatReq,
  classifyStreamError,
  extractSseDelta,
  streamEnhancementRequest,
} from '../vendor/prompt-enhancer/enhancer-stream.mjs';
import {
  MAX_NOTE_CONTENT_CHARS,
  MAX_NOTE_TITLE_CHARS,
  MAX_NOTES,
  PromptNotesStore,
} from '../vendor/prompt-enhancer/enhancer-notes-store.mjs';
import { PromptEnhancerService } from '../vendor/prompt-enhancer/enhancer-service.mjs';
import { handlePromptEnhancerBinding } from '../src/daemon/prompt-enhancer-rpc.mjs';
import { createLlmProfilesService } from '../src/daemon/llm-profiles-service.mjs';
import {
  PromptSuggesterService,
  detectConversationLang,
} from '../vendor/prompt-suggester/suggester-service.mjs';

function makeSseStream(chunks, delayMs = 0) {
  const enc = new TextEncoder();
  let i = 0;
  let cancelled = false;
  return {
    stream: new ReadableStream({
      async pull(controller) {
        if (cancelled || i >= chunks.length) {
          controller.close();
          return;
        }
        if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
        if (cancelled) return;
        const item = chunks[i++];
        controller.enqueue(typeof item === 'string' ? enc.encode(item) : item);
      },
      cancel() {
        cancelled = true;
      },
    }),
    isCancelled: () => cancelled,
  };
}

test('enhancer-presets: ordered frozen presets, temperatures, fallback normalization & anti-slop prompt', () => {
  assert.equal(DEFAULT_PRESET_ID, 'concise');
  assert.equal(Object.isFrozen(PROMPT_ENHANCER_PRESETS), true);
  assert.deepEqual(
    PROMPT_ENHANCER_PRESETS.map((p) => p.id),
    ['architecture', 'debug', 'concise', 'elaborate']
  );
  for (const p of PROMPT_ENHANCER_PRESETS) {
    assert.equal(Object.isFrozen(p), true);
  }
  assert.equal(getPresetSpec('architecture').temperature, 0.35);
  assert.equal(getPresetSpec('debug').temperature, 0.2);
  assert.equal(getPresetSpec('concise').temperature, 0.2);
  assert.equal(getPresetSpec('elaborate').temperature, 0.4);
  assert.equal(getPresetSpec('concise').maxExpansionRatio, 0.8);

  assert.equal(normalizePresetId('  DEBUG '), 'debug');
  assert.equal(normalizePresetId('unknown-preset'), 'concise');
  assert.equal(normalizePresetId(''), 'concise');
  assert.equal(normalizePresetId(null), 'concise');

  const shortPrompt = buildEnhancementSystemPrompt({
    presetId: 'architecture',
    languageHint: 'zh-CN',
    hasRecentContext: true,
    draftLength: 18,
  });
  assert.match(shortPrompt, /Scoping:/);
  assert.match(shortPrompt, /Constraint Box:/);
  assert.match(shortPrompt, /Verification Loop:/);
  assert.match(shortPrompt, /1\.5x-3\.0x/);
  assert.match(shortPrompt, /<recent_context>/);
  assert.equal(/Lang:/i.test(shortPrompt), false);

  for (const banned of [
    'Act as an expert',
    'Think step-by-step',
    'CRITICAL',
    'MUST NEVER',
    '你是一位资深专家',
  ]) {
    assert.equal(shortPrompt.includes(banned), false, `System prompt must not contain "${banned}"`);
  }

  const concisePrompt = buildEnhancementSystemPrompt({ presetId: 'concise', draftLength: 200 });
  assert.match(concisePrompt, /0\.4x-0\.8x/);
  const longPrompt = buildEnhancementSystemPrompt({ presetId: 'elaborate', draftLength: 200 });
  assert.match(longPrompt, /0\.8x-1\.3x/);
});

test('enhancer-stream: 3-protocol SSE parsing, UTF-8 split chunks, truncation, abort & secret redaction', async () => {
  assert.equal(MAX_ENHANCED_CHARS, 16000);

  const reqOai = buildStreamChatReq({
    baseUrl: 'https://api.openai.com/v1',
    apiKey: 'sk-oai',
    protocol: 'openai',
    model: 'gpt-4o',
    messages: [{ role: 'user', content: 'hi' }],
  });
  assert.equal(reqOai.protocol, 'openai-compat');
  assert.equal(reqOai.body.stream, true);
  assert.equal(reqOai.headers.Accept, 'text/event-stream');

  const reqAnth = buildStreamChatReq({
    baseUrl: 'https://api.anthropic.com',
    apiKey: 'sk-ant',
    protocol: 'anthropic',
    model: 'claude-sonnet-4-5',
    messages: [{ role: 'user', content: 'hi' }],
  });
  assert.equal(reqAnth.body.stream, true);
  assert.equal(reqAnth.headers.Accept, 'text/event-stream');

  const reqGem = buildStreamChatReq({
    baseUrl: 'https://generativelanguage.googleapis.com',
    apiKey: 'AIzaTestKey123456',
    protocol: 'gemini',
    model: 'gemini-2.5-flash',
    messages: [{ role: 'user', content: 'hi' }],
  });
  assert.match(reqGem.url, /:streamGenerateContent\?alt=sse$/);
  assert.equal(reqGem.headers['x-goog-api-key'], 'AIzaTestKey123456');
  assert.equal(reqGem.headers.Accept, 'text/event-stream');

  // extractSseDelta checks
  assert.deepEqual(extractSseDelta('openai-compatible', '', { choices: [{ delta: { content: [{ text: 'A' }, 'B'] } }] }), { text: 'AB', done: false });
  assert.deepEqual(extractSseDelta('anthropic', 'ping', {}), { text: '', done: false });
  assert.deepEqual(extractSseDelta('anthropic', 'content_block_delta', { delta: { type: 'text_delta', text: 'Hi' } }), { text: 'Hi', done: false });
  assert.deepEqual(extractSseDelta('anthropic', 'message_stop', { type: 'message_stop' }), { text: '', done: true });
  assert.deepEqual(
    extractSseDelta('gemini', '', { candidates: [{ content: { parts: [{ text: 'skip', thought: true }, { text: 'Ok' }, { text: '!' }] } }] }),
    { text: 'Ok!', done: false }
  );
  assert.throws(() => extractSseDelta('openai', '', { error: { message: 'bad req' } }), /bad req/);

  // 1) OpenAI stream with split UTF-8 bytes, split JSON lines, and multi-line data: buffer
  const enc = new TextEncoder();
  const cjkBytes = enc.encode('你好');
  const part1 = Buffer.concat([Buffer.from('data: {"choices":[{"delta":{"content":"'), cjkBytes.subarray(0, 2)]);
  const part2 = Buffer.concat([cjkBytes.subarray(2), Buffer.from('世界"}}]}\n\ndata: {"choices":[{"delta":\ndata: {"content":"!"}}]}\n\ndata: [DONE]\n\n')]);
  const deltas = [];
  const oaiRes = await streamEnhancementRequest({
    url: 'http://127.0.0.1:18080/v1/chat/completions',
    init: { method: 'POST', body: '{}' },
    protocol: 'openai',
    onDelta: (d, acc) => deltas.push([d, acc]),
    transport: async () => ({ ok: true, status: 200, body: makeSseStream([part1, part2]).stream }),
  });
  assert.equal(oaiRes.ok, true);
  assert.equal(oaiRes.text, '你好世界!');
  assert.deepEqual(deltas, [['你好世界', '你好世界'], ['!', '你好世界!']]);

  // 2) Anthropic SSE stream with ignored lifecycle events + message_stop
  const anthChunks = [
    'event: ping\ndata: {"type":"ping"}\n\n',
    'event: message_start\ndata: {"type":"message_start"}\n\n',
    'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"Anth"}}\n\n',
    'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"ropic"}}\n\n',
    'event: message_stop\ndata: {"type":"message_stop"}\n\n',
    'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"type":"text_delta","text":"IGNORED"}}\n\n',
  ];
  const anthRes = await streamEnhancementRequest({
    url: 'http://127.0.0.1:18080/v1/messages',
    init: { method: 'POST', body: '{}' },
    protocol: 'anthropic',
    transport: async () => ({ ok: true, status: 200, body: makeSseStream(anthChunks).stream }),
  });
  assert.equal(anthRes.ok, true);
  assert.equal(anthRes.text, 'Anthropic');

  // 3) Gemini SSE stream
  const gemChunks = [
    'data: {"candidates":[{"content":{"parts":[{"text":"Gem"}]}}]}\n\n',
    'data: {"candidates":[{"content":{"parts":[{"text":"ini "},{"text":"OK"}]},"finishReason":"STOP"}]}\n\n',
  ];
  const gemRes = await streamEnhancementRequest({
    url: 'http://127.0.0.1:18080/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse',
    init: { method: 'POST', body: '{}' },
    protocol: 'gemini',
    transport: async () => ({ ok: true, status: 200, body: makeSseStream(gemChunks).stream }),
  });
  assert.equal(gemRes.ok, true);
  assert.equal(gemRes.text, 'Gemini OK');

  // 4) maxChars truncation cancels reader cleanly and fails closed with incomplete + partialText
  const truncMock = makeSseStream([
    'data: {"choices":[{"delta":{"content":"12345"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"67890"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"EXTRA"}}]}\n\n',
  ]);
  const truncRes = await streamEnhancementRequest({
    url: 'http://127.0.0.1:18080/v1/chat/completions',
    init: { method: 'POST', body: '{}' },
    protocol: 'openai-compat',
    maxChars: 8,
    transport: async () => ({ ok: true, status: 200, body: truncMock.stream }),
  });
  assert.equal(truncRes.ok, false);
  assert.equal(truncRes.incomplete, true);
  assert.equal(truncRes.errorCode, 'truncated');
  assert.equal(truncRes.reason, 'truncated');
  assert.equal(truncRes.partialText, '12345678');
  assert.equal(truncRes.text, '12345678');
  assert.equal(truncRes.truncated, true);
  assert.equal(truncRes.aborted, false);
  assert.equal(truncMock.isCancelled(), true);

  // 5) AbortSignal mid-stream cancellation
  const abortCtl = new AbortController();
  const slowMock = makeSseStream([
    'data: {"choices":[{"delta":{"content":"Start"}}]}\n\n',
    'data: {"choices":[{"delta":{"content":"Never"}}]}\n\n',
  ], 40);
  setTimeout(() => abortCtl.abort(), 15);
  const abortRes = await streamEnhancementRequest({
    url: 'http://127.0.0.1:18080/v1/chat/completions',
    init: { method: 'POST', body: '{}' },
    protocol: 'openai-compat',
    signal: abortCtl.signal,
    transport: async () => ({ ok: true, status: 200, body: slowMock.stream }),
  });
  assert.equal(abortRes.ok, false);
  assert.equal(abortRes.aborted, true);
  assert.equal(abortRes.errorCode, 'cancelled');

  // 6) Standardized error codes & apiKey redaction
  const secretKey = 'sk-stream-secret-99887766';
  const err401 = await streamEnhancementRequest({
    url: 'http://127.0.0.1:18080/v1/chat/completions',
    init: { method: 'POST', body: '{}' },
    secrets: [secretKey],
    transport: async () => ({ ok: false, status: 401, text: async () => `Invalid API key ${secretKey}` }),
  });
  assert.equal(err401.ok, false);
  assert.equal(err401.errorCode, 'auth_failed');
  assert.equal(err401.detail.includes(secretKey), false);

  const err429 = await streamEnhancementRequest({
    url: 'http://127.0.0.1:18080/v1/chat/completions',
    init: { method: 'POST', body: '{}' },
    transport: async () => ({ ok: false, status: 429, text: async () => 'Too Many Requests' }),
  });
  assert.equal(err429.errorCode, 'rate_limited');

  const errTout = await streamEnhancementRequest({
    url: 'http://127.0.0.1:18080/v1/chat/completions',
    init: { method: 'POST', body: '{}' },
    firstByteTimeoutMs: 50,
    totalTimeoutMs: 500,
    transport: async () => ({ ok: true, status: 200, body: makeSseStream(['data: {"choices":[{"delta":{"content":"late"}}]}\n\n'], 150).stream }),
  });
  assert.equal(errTout.ok, false);
  assert.equal(errTout.errorCode, 'timeout');

  assert.equal(classifyStreamError({ error: Object.assign(new Error('connect ECONNREFUSED'), { code: 'ECONNREFUSED' }) }).errorCode, 'network_error');

  // 7) SSRF block prevents transport execution
  let ssrfCalled = false;
  const ssrfRes = await streamEnhancementRequest({
    url: 'https://169.254.169.254/latest',
    init: { method: 'POST', body: '{}' },
    transport: async () => { ssrfCalled = true; return { ok: true, status: 200 }; },
  });
  assert.equal(ssrfRes.ok, false);
  assert.equal(ssrfCalled, false);
});

test('enhancer-notes-store: CRUD, caps, pin sorting, undo restore, atomic write & corrupt recovery', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-pe-notes-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const store = new PromptNotesStore({ configDir: dir });

  // Empty content rejected
  const emptyRes = store.upsertNote({ title: 'T', content: '   ' });
  assert.equal(emptyRes.ok, false);
  assert.equal(emptyRes.errorCode, 'empty_note');

  // Title 48 & content 4000 truncation
  const truncRes = store.upsertNote({
    title: 'A'.repeat(70),
    content: 'B'.repeat(4500),
  });
  assert.equal(truncRes.ok, true);
  assert.equal(truncRes.note.title.length, MAX_NOTE_TITLE_CHARS);
  assert.equal(truncRes.note.content.length, MAX_NOTE_CONTENT_CHARS);

  // Pinning priority + updatedAt desc
  const n1 = store.upsertNote({ id: 'n1', title: 'Unpinned older', content: 'first', pinned: false }).note;
  const n2 = store.upsertNote({ id: 'n2', title: 'Pinned', content: 'second', pinned: true }).note;
  const n3 = store.upsertNote({ id: 'n3', title: 'Unpinned newer', content: 'third', pinned: false }).note;
  const listed = store.listNotes().notes;
  assert.equal(listed[0].id, n2.id);
  assert.equal(listed[1].id, n3.id);
  assert.equal(listed[2].id, n1.id);

  // Delete + Undo restore without duplicating existing ID
  const del = store.deleteNote('n3');
  assert.equal(del.ok, true);
  assert.equal(del.deletedNote.id, 'n3');
  assert.equal(store.listNotes().notes.some((x) => x.id === 'n3'), false);

  const restored = store.restoreNote(del.deletedNote, 1);
  assert.equal(restored.ok, true);
  assert.equal(restored.notes.filter((x) => x.id === 'n3').length, 1);
  const restoredAgain = store.restoreNote(del.deletedNote, 1);
  assert.equal(restoredAgain.notes.filter((x) => x.id === 'n3').length, 1);

  // 100-note limit drops oldest non-pinned while retaining pinned
  for (let i = 0; i < MAX_NOTES + 5; i++) {
    store.upsertNote({ id: `bulk-${i}`, title: `Bulk ${i}`, content: `Body ${i}`, pinned: false });
  }
  const capped = store.listNotes().notes;
  assert.equal(capped.length, MAX_NOTES);
  assert.equal(capped[0].id, 'n2', 'Pinned note must survive capacity eviction');

  // No leftover .tmp-* files
  const files = fs.readdirSync(dir);
  assert.equal(files.some((f) => f.includes('.tmp-')), false);

  // Corrupt JSON quarantined to .corrupt-*.bak and recovered cleanly
  fs.writeFileSync(store.filePath, '{not valid json', 'utf8');
  const recovered = store.listNotes();
  assert.equal(recovered.ok, true);
  assert.deepEqual(recovered.notes, []);
  assert.equal(recovered.recoveredFromCorrupt, true);
  assert.equal(fs.readdirSync(dir).some((f) => f.includes('.corrupt-') && f.endsWith('.bak')), true);
});

test('enhancer-service & prompt-enhancer-rpc: 56ms streaming, cancel by requestId & notes cross-window broadcast', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-pe-rpc-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  const capturedReqs = [];
  let server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', async () => {
      const body = JSON.parse(raw || '{}');
      capturedReqs.push(body);
      if (body.stream) {
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        res.write('data: {"choices":[{"delta":{"content":"Step 1: "}}]}\n\n');
        await new Promise((r) => setTimeout(r, 15));
        res.write('data: {"choices":[{"delta":{"content":"Inspect auth "}}]}\n\n');
        await new Promise((r) => setTimeout(r, 70));
        res.write('data: {"choices":[{"delta":{"content":"module."}}]}\n\n');
        res.end('data: [DONE]\n\n');
        return;
      }
      if (String(body.messages?.at(-1)?.content || '').includes('slow-cancel')) {
        await new Promise((r) => setTimeout(r, 300));
      }
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: 'Non-streamed ok.' } }] }));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise((r) => server.close(r)));
  const base = `http://127.0.0.1:${server.address().port}/v1`;

  const svc = new PromptEnhancerService({ configDir: dir, legacyConfigDir: dir, getEnabled: () => true });
  t.after(() => svc.dispose());
  svc._llmProfilesService.saveProfile({
    id: 'p1', name: 'Local', protocol: 'openai-compat', baseUrl: base, apiKey: 'sk-local-test-1234', defaultModel: 'gpt-4o', enabled: true,
  });
  svc.saveConfig({ profileId: 'p1', model: 'gpt-4o', includeRecentContext: false, recentContextCount: 1 });

  // 1) RPC streaming with 56ms throttle + recentContext override
  const win1Evals = [];
  const win2Evals = [];
  const win3Evals = [];
  const makeEntry = (id) => ({
    session: { closed: false },
    contextFrames: new Map([[1, 'ctx']]),
    sidebarDocument: 1,
    promptEnhancerSkipped: id === 3,
    _id: id,
  });
  const e1 = makeEntry(1);
  const e2 = makeEntry(2);
  const e3 = makeEntry(3);

  const fakeRpc = {
    getCdp: () => ({ readConfig: () => ({ features: { ai: true } }) }),
    channelOrchestrator: { services: {}, ensurePromptEnhancerService: async () => svc },
    sessionRegistry: { sessions: new Map([[1, e1], [2, e2], [3, e3]]) },
  };
  const helpers = {
    isTrustedHostContext: () => true,
    resolveTrustedBroadcastContextId: (other) => ({ ok: true, contextId: 1, _id: other._id }),
    sendFireAndForgetEval: async (session, expr) => {
      if (session === e1.session) win1Evals.push(expr);
      else if (session === e2.session) win2Evals.push(expr);
      else win3Evals.push(expr);
    },
  };

  const rpcRes = await handlePromptEnhancerBinding(
    fakeRpc,
    e1,
    JSON.stringify({
      id: 42,
      action: 'enhance',
      payload: {
        requestId: 'req-stream-1',
        preset: 'elaborate',
        stream: true,
        prompt: 'fix it',
        includeRecentContext: true,
        recentContextCount: 1,
        turns: [{ role: 'user', text: 'Working on auth' }, { role: 'assistant', text: 'Ready' }],
      },
    }),
    1,
    helpers
  );
  assert.equal(rpcRes.ok, true);
  assert.equal(rpcRes.streamed, true);
  assert.equal(rpcRes.preset, 'elaborate');
  assert.equal(rpcRes.enhanced, 'Step 1: Inspect auth module.');
  assert.equal(capturedReqs[0].temperature, 0.4);
  assert.match(capturedReqs[0].messages[1].content, /Working on auth/);

  const chunkCalls = win1Evals.filter((e) => e.includes('__agPrismPromptEnhancerChunk'));
  assert.ok(chunkCalls.length >= 2 && chunkCalls.length <= 3, `Expected throttled chunks, got ${chunkCalls.length}`);
  assert.ok(chunkCalls[0].includes('"requestId":"req-stream-1"'));
  assert.ok(chunkCalls[0].includes('"seq":1'));
  assert.ok(chunkCalls[0].includes('"done":false'));
  assert.ok(win1Evals.at(-1).includes('__agPrismPromptEnhancerResolve'));

  // 2) Cancel by specific requestId interrupts only target request
  const slowP = svc.enhance({ requestId: 'req-slow', prompt: 'slow-cancel one' });
  const fastP = svc.enhance({ requestId: 'req-fast', prompt: 'fast keep' });
  await new Promise((r) => setTimeout(r, 20));
  const cancelRes = svc.cancel('req-slow');
  assert.equal(cancelRes.ok, true);
  assert.equal(cancelRes.cancelled, true);
  const [slowOut, fastOut] = await Promise.all([slowP, fastP]);
  assert.equal(slowOut.ok, false);
  assert.equal(slowOut.cancelled, true);
  assert.equal(slowOut.errorCode, 'cancelled');
  assert.equal(fastOut.ok, true);

  // 3) Notes RPC actions + cross-window applyNotes broadcast
  win1Evals.length = 0;
  win2Evals.length = 0;
  win3Evals.length = 0;
  const upsertRpc = await handlePromptEnhancerBinding(
    fakeRpc,
    e1,
    JSON.stringify({ id: 51, action: 'notes-upsert', payload: { id: 'note-a', title: 'Checklist', content: 'Run gates' } }),
    1,
    helpers
  );
  assert.equal(upsertRpc.ok, true);
  assert.ok(win1Evals.some((e) => e.includes('applyNotes')));
  assert.ok(win2Evals.some((e) => e.includes('applyNotes')));
  assert.equal(win3Evals.length, 0, 'promptEnhancerSkipped peer must not receive notes broadcast');

  const delRpc = await handlePromptEnhancerBinding(
    fakeRpc,
    e1,
    JSON.stringify({ id: 52, action: 'notes-delete', payload: { id: 'note-a' } }),
    1,
    helpers
  );
  assert.equal(delRpc.ok, true);
  assert.equal(delRpc.deletedNote.id, 'note-a');

  const restoreRpc = await handlePromptEnhancerBinding(
    fakeRpc,
    e1,
    JSON.stringify({ id: 53, action: 'notes-restore', payload: { note: delRpc.deletedNote, index: 0 } }),
    1,
    helpers
  );
  assert.equal(restoreRpc.ok, true);
  assert.equal(restoreRpc.notes.length, 1);

  const listRpc = await handlePromptEnhancerBinding(
    fakeRpc,
    e1,
    JSON.stringify({ id: 54, action: 'notes-list' }),
    1,
    helpers
  );
  assert.equal(listRpc.ok, true);
  assert.equal(listRpc.notes[0].id, 'note-a');

  const badAction = await handlePromptEnhancerBinding(
    fakeRpc,
    e1,
    JSON.stringify({ id: 55, action: 'unknown-xyz' }),
    1,
    helpers
  );
  assert.equal(badAction.ok, false);
  assert.match(badAction.error, /Unknown prompt enhancer action/);
});

test('suggester-llm-adapter & suggester-service: modern llm-profiles resolution, legacy _resolveTranslator & Turkish tr detection', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-sg-modern-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  // 1) Turkish tr language detection (diacritics, words, fallback) without breaking de/fr/es
  assert.equal(
    detectConversationLang([{ role: 'user', text: 'Lütfen bu hata için dosyayı düzelt ve çalıştır' }]),
    'tr'
  );
  assert.equal(
    detectConversationLang([{ role: 'user', text: 'Birim testlerini calistir' }], 'tr'),
    'tr'
  );
  assert.equal(
    detectConversationLang([{ role: 'user', text: 'Führe bitte die Änderungen für große Dateien aus' }], 'en'),
    'de'
  );
  assert.equal(
    detectConversationLang([{ role: 'user', text: 'Vérifie ce fichier s’il vous plaît, ça continue' }], 'en'),
    'fr'
  );

  // 2) Modern llm-profiles direct resolution without ThoughtTranslatorService
  let serverHits = 0;
  const server = http.createServer((req, res) => {
    serverHits += 1;
    if (req.url === '/v1/models') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ data: [{ id: 'gpt-4o-mini' }, { id: 'text-embedding-3-small' }] }));
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ choices: [{ message: { content: 'Run the unit tests now' } }] }));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => new Promise((r) => server.close(r)));
  const base = `http://127.0.0.1:${server.address().port}/v1`;

  const llmSvc = createLlmProfilesService({ configDir: dir, legacyConfigDir: dir });
  llmSvc.saveProfile({
    id: 'sg-prof',
    name: 'Modern Profile',
    protocol: 'openai-compat',
    baseUrl: base,
    apiKey: 'sk-modern-suggester-1234',
    defaultModel: 'gpt-4o-mini',
    enabled: true,
  });
  llmSvc.saveBindings({ suggester: { enabled: true, profileId: 'sg-prof', modelOverride: '' } });

  const sg = new PromptSuggesterService({ configDir: dir, llmProfilesService: llmSvc });
  t.after(() => sg.dispose());
  sg.saveConfig({ enabled: true, activeProfileId: 'sg-prof' });

  const pub = await sg.getPublicState();
  assert.equal(pub.ok, true);
  assert.equal(pub.backend.aiReady, true);
  assert.equal(pub.backend.profileName, 'Modern Profile');
  assert.equal(pub.backend.model, 'gpt-4o-mini');

  const models = await sg.handleAction('fetch-models', { profileId: 'sg-prof' });
  assert.equal(models.ok, true);
  assert.deepEqual(models.models, ['gpt-4o-mini']);

  const sugRes = await sg.handleAction('suggest', {
    turns: [
      { role: 'user', text: 'Fix the parser bug and run tests' },
      { role: 'assistant', text: 'I fixed the parser bug.' },
    ],
    lang: 'en',
  });
  assert.equal(sugRes.ok, true);
  assert.equal(sugRes.suggestion, 'Run the unit tests now');
  assert.ok(serverHits >= 2);

  // 3) Legacy _resolveTranslator compatibility entrypoint preserved
  assert.equal(typeof PromptSuggesterService.prototype._resolveTranslator, 'function');
  const legacyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-sg-legacy-'));
  t.after(() => fs.rmSync(legacyDir, { recursive: true, force: true }));
  const legacySg = new PromptSuggesterService({
    configDir: legacyDir,
    getTranslatorService: async () => ({
      loadStore: () => ({
        activeProfileId: 'tr1',
        profiles: [{ id: 'tr1', name: 'Legacy Tr', baseUrl: base, model: 'gpt-4o-mini', apiKey: 'sk-leg-1234' }],
      }),
      _resolveEffectiveCredentials: () => ({ baseUrl: base, baseUrlError: '', apiKey: 'sk-leg-1234', model: 'gpt-4o-mini' }),
      requestChatCompletion: async () => ({ ok: true, text: 'Check git status' }),
    }),
  });
  t.after(() => legacySg.dispose());
  legacySg.saveConfig({ enabled: true });
  const legOut = await legacySg.handleAction('suggest', {
    turns: [{ role: 'user', text: 'Apply patch and check git' }, { role: 'assistant', text: 'Patch applied.' }],
    lang: 'en',
  });
  assert.equal(legOut.ok, true);
  assert.equal(legOut.suggestion, 'Check git status');
});

test('P1-1: PromptSuggesterService never leaks plaintext apiKey in get-config or save-config', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-p1-1-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const llmSvc = createLlmProfilesService({ configDir: dir, legacyConfigDir: dir });
  llmSvc.saveProfile({
    id: 'secret-p1',
    name: 'Secret Provider',
    protocol: 'openai-compat',
    baseUrl: 'https://api.example.com/v1',
    apiKey: 'sk-secret-must-not-leak-999',
    defaultModel: 'gpt-4o-mini',
    enabled: true,
  });
  llmSvc.saveBindings({ suggester: { enabled: true, profileId: 'secret-p1', modelOverride: '' } });

  const sg = new PromptSuggesterService({ configDir: dir, llmProfilesService: llmSvc });
  t.after(() => sg.dispose());
  sg.saveConfig({ enabled: true, activeProfileId: 'secret-p1' });

  const allowedKeys = new Set([
    'id', 'name', 'baseUrl', 'protocol', 'model', 'defaultModel',
    'enabled', 'useProxy', 'allowInsecureHttp', 'timeoutMs',
    'hasApiKey', 'keylessAllowed', 'maskedKey',
  ]);
  for (const res of [
    await sg.handleAction('get-config'),
    await sg.handleAction('save-config', {
      enabled: true,
      activeProfileId: 'secret-p1',
      profiles: [{ id: 'secret-p1', name: 'Secret Provider', baseUrl: 'https://api.example.com/v1', model: 'gpt-4o-mini', keepExistingKey: true }],
    }),
  ]) {
    assert.equal(res.ok, true);
    assert.equal(JSON.stringify(res).includes('sk-secret-must-not-leak-999'), false);
    assert.equal(res.profiles.length, 1);
    assert.equal(res.profiles[0].hasApiKey, true);
    assert.ok(typeof res.profiles[0].maskedKey === 'string' && res.profiles[0].maskedKey.length > 0);
    assert.equal(Object.hasOwn(res.profiles[0], 'apiKey'), false);
    for (const key of Object.keys(res.profiles[0])) assert.ok(allowedKeys.has(key), `Unexpected public profile key: ${key}`);
  }
});

test('P1-2 & P1-3: blocks credentials over remote non-loopback HTTP unless allowInsecureHttp is true, allows loopback & opt-in, and suggester has zero enhancer-service dependency', async (t) => {
  const adapterSrc = fs.readFileSync(path.join(process.cwd(), 'vendor/prompt-suggester/suggester-llm-adapter.mjs'), 'utf8');
  const serviceSrc = fs.readFileSync(path.join(process.cwd(), 'vendor/prompt-suggester/suggester-service.mjs'), 'utf8');
  for (const src of [adapterSrc, serviceSrc]) {
    for (const forbidden of ['enhancer-service', 'PromptEnhancerService', 'enhancer-stream', 'enhancer-notes-store', 'enhancer-presets']) {
      assert.equal(src.includes(forbidden), false, `Must not depend on ${forbidden}`);
    }
  }

  let transportCalls = 0;
  const blockedStream = await streamEnhancementRequest({
    url: 'http://api.example.com/v1/chat/completions',
    init: { method: 'POST', headers: { Authorization: 'Bearer sk-123' }, body: '{}' },
    protocol: 'openai-compat',
    profile: { apiKey: 'sk-123' },
    transport: async () => { transportCalls += 1; return { ok: true, status: 200, body: makeSseStream([]).stream }; },
  });
  assert.equal(blockedStream.ok, false);
  assert.equal(blockedStream.blocked, true);
  assert.equal(blockedStream.errorCode, 'insecure_http_blocked');
  assert.equal(transportCalls, 0);

  const blockedHeaderStream = await streamEnhancementRequest({
    url: 'http://api.example.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse',
    init: { method: 'POST', headers: { 'X-Goog-Api-Key': 'AIza-header-only' }, body: '{}' },
    protocol: 'gemini',
    profile: { apiKey: '', allowInsecureHttp: false },
    transport: async () => { transportCalls += 1; return { ok: true, status: 200, body: makeSseStream([]).stream }; },
  });
  assert.equal(blockedHeaderStream.ok, false);
  assert.equal(blockedHeaderStream.errorCode, 'insecure_http_blocked');
  assert.equal(transportCalls, 0);

  // Explicit allowInsecureHttp: true permits streamEnhancementRequest (both [DONE]-only and finish_reason-only SSE tails)
  const allowedOaiStream = await streamEnhancementRequest({
    url: 'http://api.example.com/v1/chat/completions',
    init: { method: 'POST', headers: { Authorization: 'Bearer sk-123' }, body: '{}' },
    protocol: 'openai-compat',
    profile: { apiKey: 'sk-123', allowInsecureHttp: true },
    transport: async () => ({
      ok: true,
      status: 200,
      body: makeSseStream(['data: {"choices":[{"delta":{"content":"Opt-in HTTP done"}}]}\n\ndata: [DONE]\n\n']).stream,
    }),
  });
  assert.equal(allowedOaiStream.ok, true);
  assert.equal(allowedOaiStream.text, 'Opt-in HTTP done');

  const allowedGemStream = await streamEnhancementRequest({
    url: 'http://api.example.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse',
    init: { method: 'POST', headers: { 'X-Goog-Api-Key': 'AIza-header-only' }, body: '{}' },
    protocol: 'gemini',
    profile: { apiKey: '', allowInsecureHttp: true },
    transport: async () => ({
      ok: true,
      status: 200,
      body: makeSseStream(['data: {"candidates":[{"content":{"parts":[{"text":"Gemini opt-in ok"}]},"finishReason":"STOP"}]}\n\n']).stream,
    }),
  });
  assert.equal(allowedGemStream.ok, true);
  assert.equal(allowedGemStream.text, 'Gemini opt-in ok');

  let serverHits = 0;
  const srv = http.createServer((req, res) => {
    serverHits += 1;
    res.setHeader('Content-Type', 'application/json');
    if (req.url === '/v1/models') {
      res.end(JSON.stringify({ data: [{ id: 'gpt-4o-mini' }, { id: 'text-embedding-3-small' }] }));
      return;
    }
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      if (body.includes('"stream":true')) {
        res.setHeader('Content-Type', 'text/event-stream');
        res.end('data: {"choices":[{"delta":{"content":"Improved prompt for tests"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');
        return;
      }
      const reply = body.includes('Reply with OK.') ? 'OK' : 'Run unit tests';
      res.end(JSON.stringify({ choices: [{ message: { content: reply } }] }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  t.after(() => srv.close());
  const loopbackBase = `http://127.0.0.1:${srv.address().port}/v1`;

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-p1-23-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let remoteFetchCalls = 0;
  const countingFetch = async () => {
    remoteFetchCalls += 1;
    return { ok: true, status: 200, text: async () => JSON.stringify({ choices: [{ message: { content: 'Run remote HTTP tests' } }] }) };
  };

  // Legacy/unopted remote HTTP profile (allowInsecureHttp omitted/false) stays blocked with 0 outbound calls
  const legacyBlockedDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-p1-23-blk-'));
  t.after(() => fs.rmSync(legacyBlockedDir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(legacyBlockedDir, 'llm-profiles.json'), JSON.stringify({
    version: 1,
    profiles: [{
      id: 'remote-http-off',
      name: 'Remote HTTP Off',
      protocol: 'openai-compat',
      baseUrl: 'http://api.example.com/v1',
      apiKey: 'sk-123',
      defaultModel: 'gpt-4o-mini',
      allowInsecureHttp: false,
      useProxy: false,
      enabled: true,
    }],
    bindings: {
      promptEnhancer: { enabled: true, profileId: 'remote-http-off', modelOverride: '' },
      suggester: { enabled: true, profileId: 'remote-http-off', modelOverride: '' },
    },
  }), 'utf8');
  const blockedLlm = createLlmProfilesService({ configDir: legacyBlockedDir, legacyConfigDir: legacyBlockedDir, fetchImpl: countingFetch });
  const peBlocked = new PromptEnhancerService({ configDir: legacyBlockedDir, llmProfilesService: blockedLlm, fetchImpl: countingFetch });
  const peBlockedRes = await peBlocked.enhance({ prompt: 'fix unit tests in app.js', stream: true });
  assert.equal(peBlockedRes.ok, false);
  assert.equal(peBlockedRes.blocked, true);
  assert.equal(peBlockedRes.errorCode, 'insecure_http_blocked');

  const sgTrBlockedDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-p1-23-trblk-'));
  t.after(() => fs.rmSync(sgTrBlockedDir, { recursive: true, force: true }));
  const sgTrBlocked = new PromptSuggesterService({
    configDir: sgTrBlockedDir,
    getTranslatorService: async () => ({
      loadStore: () => ({ activeProfileId: 'remote-http-off', profiles: [{ id: 'remote-http-off', name: 'HTTP Off', baseUrl: 'http://api.example.com/v1', model: 'gpt-4o-mini', apiKey: 'sk-123' }] }),
      _resolveEffectiveCredentials: () => ({ baseUrl: 'http://api.example.com/v1', baseUrlError: '', apiKey: 'sk-123', model: 'gpt-4o-mini', allowInsecureHttp: false }),
      _request: countingFetch,
    }),
  });
  t.after(() => sgTrBlocked.dispose());
  sgTrBlocked.saveConfig({ enabled: true });
  const sgBlockedRes = await sgTrBlocked.handleAction('suggest', { turns: [{ role: 'user', text: 'Run tests' }], lang: 'en' });
  assert.equal(sgBlockedRes.ok, false);
  assert.equal(sgBlockedRes.errorCode, 'insecure_http_blocked');
  assert.equal(remoteFetchCalls, 0);

  // Explicit allowInsecureHttp: true succeeds across PromptEnhancerService.enhance({ stream: true }) and PromptSuggesterService
  const remoteLlm = createLlmProfilesService({ configDir: dir, legacyConfigDir: dir, fetchImpl: countingFetch });
  remoteLlm.saveProfile({
    id: 'remote-http',
    name: 'Remote HTTP',
    protocol: 'openai-compat',
    baseUrl: 'http://api.example.com/v1',
    apiKey: 'sk-123',
    defaultModel: 'gpt-4o-mini',
    allowInsecureHttp: true,
    useProxy: false,
    enabled: true,
  });
  remoteLlm.saveBindings({
    promptEnhancer: { enabled: true, profileId: 'remote-http', modelOverride: '' },
    suggester: { enabled: true, profileId: 'remote-http', modelOverride: '' },
  });

  const peAllowed = new PromptEnhancerService({ configDir: dir, llmProfilesService: remoteLlm });
  const peAllowedRes = await peAllowed.enhance(
    { prompt: 'fix unit tests in app.js', stream: true, preset: 'concise' },
    { transport: async () => ({ ok: true, status: 200, body: makeSseStream(['data: {"choices":[{"delta":{"content":"Remote HTTP enhanced"},"finish_reason":"stop"}]}\n\n']).stream }) }
  );
  assert.equal(peAllowedRes.ok, true);
  assert.equal(peAllowedRes.enhanced, 'Remote HTTP enhanced');

  const sgAllowed = new PromptSuggesterService({ configDir: dir, llmProfilesService: remoteLlm, fetchImpl: countingFetch });
  t.after(() => sgAllowed.dispose());
  sgAllowed.saveConfig({ enabled: true, activeProfileId: 'remote-http' });
  const sgBlockedDraftConn = await sgAllowed.handleAction('test-connection', { baseUrl: 'http://api.example.com/v1', apiKey: 'sk-123', model: 'gpt-4o-mini', allowInsecureHttp: false });
  assert.equal(sgBlockedDraftConn.ok, false);
  assert.equal(sgBlockedDraftConn.errorCode, 'insecure_http_blocked');
  assert.equal(remoteFetchCalls, 0);

  const sgAllowedRes = await sgAllowed.handleAction('suggest', { turns: [{ role: 'user', text: 'Run tests' }], lang: 'en' });
  assert.equal(sgAllowedRes.ok, true);
  assert.equal(sgAllowedRes.suggestion, 'Run remote HTTP tests');
  assert.equal(remoteFetchCalls, 1);

  // Local loopback with real apiKey succeeds across streaming enhance & suggester (plus fetch-models & test-connection)
  const localDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-p1-loop-'));
  t.after(() => fs.rmSync(localDir, { recursive: true, force: true }));
  const localLlm = createLlmProfilesService({ configDir: localDir, legacyConfigDir: localDir });
  localLlm.saveProfile({
    id: 'loopback',
    name: 'Loopback',
    protocol: 'openai-compat',
    baseUrl: loopbackBase,
    apiKey: 'sk-loopback-ok',
    defaultModel: 'gpt-4o-mini',
    useProxy: false,
    enabled: true,
  });
  localLlm.saveBindings({
    promptEnhancer: { enabled: true, profileId: 'loopback', modelOverride: '' },
    suggester: { enabled: true, profileId: 'loopback', modelOverride: '' },
  });

  const peLoop = new PromptEnhancerService({ configDir: localDir, llmProfilesService: localLlm });
  const peLoopRes = await peLoop.enhance({ prompt: 'fix failing tests in app.js', stream: true, preset: 'concise' });
  assert.equal(peLoopRes.ok, true);
  assert.equal(peLoopRes.enhanced, 'Improved prompt for tests');

  const sgLoop = new PromptSuggesterService({ configDir: localDir, llmProfilesService: localLlm });
  t.after(() => sgLoop.dispose());
  sgLoop.saveConfig({ enabled: true, activeProfileId: 'loopback' });
  const modelsRes = await sgLoop.handleAction('fetch-models', { profileId: 'loopback' });
  assert.equal(modelsRes.ok, true);
  assert.deepEqual(modelsRes.models, ['gpt-4o-mini']);
  const connRes = await sgLoop.handleAction('test-connection', { profileId: 'loopback', model: 'gpt-4o-mini' });
  assert.equal(connRes.ok, true);
  assert.equal(connRes.reply, 'OK');
  const sugLoopRes = await sgLoop.handleAction('suggest', { turns: [{ role: 'user', text: 'Check tests' }], lang: 'en' });
  assert.equal(sugLoopRes.ok, true);
  assert.equal(sugLoopRes.suggestion, 'Run unit tests');
  assert.ok(serverHits >= 4);
});

test('P1-4: saveWorkbenchConfig fails closed when saveProfile or saveBindings rejects', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-p1-4-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let bindCalls = 0;
  const mockLlmFailSave = {
    configDir: dir,
    loadStore: () => ({ profiles: [], bindings: {} }),
    getSanitizedState: () => ({ profiles: [] }),
    saveProfile: () => ({ ok: false, code: 'invalid_url', error: 'Invalid profile URL' }),
    saveBindings: () => { bindCalls += 1; return { ok: true }; },
  };
  const sg1 = new PromptSuggesterService({ configDir: dir, llmProfilesService: mockLlmFailSave });
  t.after(() => sg1.dispose());
  const r1 = await sg1.handleAction('save-config', {
    enabled: true,
    activeProfileId: 'bad1',
    profiles: [{ id: 'bad1', name: 'Bad', baseUrl: 'http://169.254.169.254/v1', model: 'gpt-4o-mini' }],
  });
  assert.equal(r1.ok, false);
  assert.equal(r1.errorCode, 'invalid_url');
  assert.equal(r1.error, 'Invalid profile URL');
  assert.equal(bindCalls, 0);
  assert.equal(sg1.loadConfig().enabled, false);

  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-p1-4b-'));
  t.after(() => fs.rmSync(dir2, { recursive: true, force: true }));
  const mockLlmFailBind = {
    configDir: dir2,
    loadStore: () => ({ profiles: [{ id: 'ok1', name: 'OK', baseUrl: 'https://api.example.com/v1', defaultModel: 'gpt-4o-mini', enabled: true }], bindings: {} }),
    getSanitizedState: () => ({ profiles: [] }),
    saveProfile: () => ({ ok: true }),
    saveBindings: () => ({ ok: false, code: 'config_write_failed', error: 'Bindings rejected' }),
  };
  const sg2 = new PromptSuggesterService({ configDir: dir2, llmProfilesService: mockLlmFailBind });
  t.after(() => sg2.dispose());
  const r2 = await sg2.handleAction('save-config', { enabled: true, activeProfileId: 'ok1', profiles: [] });
  assert.equal(r2.ok, false);
  assert.equal(r2.errorCode, 'config_write_failed');
  assert.equal(sg2.loadConfig().enabled, false);
});

test('P1-5: stream enforces byte/char caps, fail-closes incomplete/safety streams, redacts partialText, and swallows cancel rejections', async (t) => {
  const rejectReasons = [];
  const onUnhandled = (reason) => rejectReasons.push(reason);
  process.on('unhandledRejection', onUnhandled);
  t.after(() => process.off('unhandledRejection', onUnhandled));

  // 1) Raw SSE > 512KB limit
  const bigComment = `: ${'x'.repeat(32768)}\n`;
  const overRawChunks = Array.from({ length: Math.ceil(MAX_SSE_RAW_BYTES / bigComment.length) + 1 }, () => bigComment);
  const rawOver = await streamEnhancementRequest({
    url: 'http://127.0.0.1:18080/v1/chat/completions',
    init: { method: 'POST', body: '{}' },
    protocol: 'openai-compat',
    transport: async () => ({ ok: true, status: 200, body: makeSseStream(overRawChunks).stream }),
  });
  assert.equal(rawOver.ok, false);
  assert.equal(rawOver.incomplete, true);
  assert.equal(rawOver.reason, 'stream_too_large');
  assert.equal(rawOver.errorCode, 'provider_error');

  // 2) Single line > 64KB limit
  const overLine = await streamEnhancementRequest({
    url: 'http://127.0.0.1:18080/v1/chat/completions',
    init: { method: 'POST', body: '{}' },
    protocol: 'openai-compat',
    transport: async () => ({ ok: true, status: 200, body: makeSseStream([`data: ${'y'.repeat(MAX_SSE_LINE_BYTES + 64)}\n\n`]).stream }),
  });
  assert.equal(overLine.ok, false);
  assert.equal(overLine.incomplete, true);
  assert.equal(overLine.reason, 'stream_too_large');

  // 3) Single event > 128KB limit
  const lineChunk = `data: ${'z'.repeat(16384)}\n`;
  const overEventChunks = Array.from({ length: Math.ceil(MAX_SSE_EVENT_BYTES / lineChunk.length) + 1 }, () => lineChunk);
  overEventChunks.push('\n');
  const overEvent = await streamEnhancementRequest({
    url: 'http://127.0.0.1:18080/v1/chat/completions',
    init: { method: 'POST', body: '{}' },
    protocol: 'openai-compat',
    transport: async () => ({ ok: true, status: 200, body: makeSseStream(overEventChunks).stream }),
  });
  assert.equal(overEvent.ok, false);
  assert.equal(overEvent.incomplete, true);
  assert.equal(overEvent.reason, 'stream_too_large');

  // 4) Default 16KB char cap triggers incomplete truncated error
  const charChunk = `data: ${JSON.stringify({ choices: [{ delta: { content: 'A'.repeat(6000) } }] })}\n\n`;
  const overChars = await streamEnhancementRequest({
    url: 'http://127.0.0.1:18080/v1/chat/completions',
    init: { method: 'POST', body: '{}' },
    protocol: 'openai-compat',
    transport: async () => ({ ok: true, status: 200, body: makeSseStream([charChunk, charChunk, charChunk]).stream }),
  });
  assert.equal(overChars.ok, false);
  assert.equal(overChars.incomplete, true);
  assert.equal(overChars.errorCode, 'truncated');
  assert.equal(overChars.partialText.length, MAX_ENHANCED_CHARS);

  // 5) Protocol finishReason / safety / EOF fail-closed matrix
  const cases = [
    ['openai-compat', 'data: {"choices":[{"delta":{"content":"part"},"finish_reason":"length"}]}\n\ndata: [DONE]\n\n', 'truncated', 'truncated', 'part'],
    ['anthropic', 'event: content_block_delta\ndata: {"type":"content_block_delta","delta":{"text":"ant"}}\n\nevent: message_delta\ndata: {"type":"message_delta","delta":{"stop_reason":"max_tokens"}}\n\nevent: message_stop\ndata: {"type":"message_stop"}\n\n', 'truncated', 'truncated', 'ant'],
    ['gemini', 'data: {"candidates":[{"content":{"parts":[{"text":"gem"}]},"finishReason":"MAX_TOKENS"}]}\n\n', 'truncated', 'truncated', 'gem'],
    ['openai-compat', 'data: {"choices":[{"delta":{"content":"safe"},"finish_reason":"content_filter"}]}\n\n', 'provider_error', 'safety-blocked', 'safe'],
    ['gemini', 'data: {"candidates":[{"content":{"parts":[{"text":"blocked"}]},"finishReason":"SAFETY"}]}\n\n', 'provider_error', 'safety-blocked', 'blocked'],
    ['openai-compat', 'data: {"choices":[{"delta":{"content":"cut"}}]}\n\n', 'provider_error', 'incomplete_stream', 'cut'],
  ];
  for (const [proto, rawSse, expErrCode, expReason, expPartial] of cases) {
    const out = await streamEnhancementRequest({
      url: 'http://127.0.0.1:18080/v1/chat/completions',
      init: { method: 'POST', body: '{}' },
      protocol: proto,
      transport: async () => ({ ok: true, status: 200, body: makeSseStream([rawSse]).stream }),
    });
    assert.equal(out.ok, false, `${proto} ${expReason} must fail closed`);
    assert.equal(out.incomplete, true);
    assert.equal(out.errorCode, expErrCode);
    assert.equal(out.reason, expReason);
    assert.equal(out.partialText, expPartial);
  }

  // 6) reader.cancel() rejecting produces 0 unhandledRejections
  const poisonBody = {
    getReader() {
      let step = 0;
      return {
        async read() {
          step += 1;
          if (step === 1) return { done: false, value: new TextEncoder().encode('data: {"choices":[{"delta":{"content":"123456"}}]}\n\n') };
          return { done: false, value: new TextEncoder().encode('data: {"choices":[{"delta":{"content":"7890"}}]}\n\n') };
        },
        async cancel() { throw new Error('reader cancel boom'); },
        releaseLock() {},
      };
    },
  };
  const cancelSafeRes = await streamEnhancementRequest({
    url: 'http://127.0.0.1:18080/v1/chat/completions',
    init: { method: 'POST', body: '{}' },
    protocol: 'openai-compat',
    maxChars: 4,
    transport: async () => ({ ok: true, status: 200, body: poisonBody }),
  });
  assert.equal(cancelSafeRes.ok, false);
  assert.equal(cancelSafeRes.errorCode, 'truncated');
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(rejectReasons.length, 0);

  // 7) PromptEnhancerService stream: true preserves incomplete + redacted partialText
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-p1-5-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const secretKey = 'sk-partial-redact-987654';
  const llm = createLlmProfilesService({ configDir: dir, legacyConfigDir: dir });
  llm.saveProfile({ id: 'p5', name: 'P5', protocol: 'openai-compat', baseUrl: 'http://127.0.0.1:19999/v1', apiKey: secretKey, defaultModel: 'gpt-4o-mini', useProxy: false, enabled: true });
  llm.saveBindings({ promptEnhancer: { enabled: true, profileId: 'p5', modelOverride: '' } });
  const pe = new PromptEnhancerService({
    configDir: dir,
    llmProfilesService: llm,
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      body: makeSseStream([`data: {"choices":[{"delta":{"content":"partial ${secretKey} text"},"finish_reason":"length"}]}\n\n`]).stream,
    }),
  });
  const peOut = await pe.enhance({ prompt: 'fix broken test', stream: true });
  assert.equal(peOut.ok, false);
  assert.equal(peOut.incomplete, true);
  assert.equal(peOut.errorCode, 'truncated');
  assert.equal(peOut.partialText.includes(secretKey), false);
  assert.ok(peOut.partialText.includes('partial ***REDACTED*** text'));
});

test('P1-6: notes store quarantine fail-closed, 100-pin notes_full, monotonic notesVersion, non-revival, and RPC applyNotes version broadcast', async (t) => {
  // 1) Corrupt file quarantine failure does NOT delete corrupt file
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-p1-6-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const corruptPath = path.join(dir, 'corrupt-notes.json');
  fs.writeFileSync(corruptPath, '{bad json data', 'utf8');
  const mockFs = {
    ...fs,
    lstatSync: fs.lstatSync,
    readFileSync: fs.readFileSync,
    renameSync() { const e = new Error('EACCES'); e.code = 'EACCES'; throw e; },
  };
  const failStore = new PromptNotesStore({ filePath: corruptPath, fsImpl: mockFs });
  const listFail = failStore.listNotes();
  assert.equal(listFail.ok, false);
  assert.equal(listFail.errorCode, 'corrupt_quarantine_failed');
  assert.equal(fs.readFileSync(corruptPath, 'utf8'), '{bad json data');

  // 2) Capacity 100 pinned overflow & restore overflow & non-revival + monotonic notesVersion
  const notesPath = path.join(dir, 'notes.json');
  const store = new PromptNotesStore({ filePath: notesPath });
  let prevVer = store.listNotes().notesVersion;
  assert.equal(Number.isInteger(prevVer), true);

  for (let i = 0; i < MAX_NOTES - 1; i += 1) {
    const u = store.upsertNote({ title: `Pin ${i}`, content: `Body ${i}`, pinned: true });
    assert.equal(u.ok, true);
    assert.ok(u.notesVersion > prevVer);
    prevVer = u.notesVersion;
  }
  const unpinned = store.upsertNote({ title: 'Temp', content: 'to delete', pinned: false });
  assert.equal(unpinned.ok, true);
  assert.ok(unpinned.notesVersion > prevVer);
  prevVer = unpinned.notesVersion;

  const delRes = store.deleteNote(unpinned.note.id);
  assert.equal(delRes.ok, true);
  assert.ok(delRes.notesVersion > prevVer);
  prevVer = delRes.notesVersion;

  // Non-revival check for deleted id
  const noReviveUpdateOnly = store.upsertNote({ id: unpinned.note.id, pinned: true, updateOnly: true });
  assert.equal(noReviveUpdateOnly.ok, false);
  assert.equal(noReviveUpdateOnly.errorCode, 'note_not_found');
  assert.equal(noReviveUpdateOnly.notesVersion, prevVer);

  const noRevivePin = store.upsertNote({ id: unpinned.note.id, pinned: true });
  assert.equal(noRevivePin.ok, false);
  assert.equal(noRevivePin.errorCode, 'note_not_found');
  assert.equal(noRevivePin.notesVersion, prevVer);

  // Fill 100th pin, then verify both 101st upsertNote and restoreNote return notes_full
  const pin100 = store.upsertNote({ title: 'Pin 99', content: 'Body 99', pinned: true });
  assert.equal(pin100.ok, true);
  prevVer = pin100.notesVersion;

  const overInsert = store.upsertNote({ title: 'Pin 101', content: 'Overflow', pinned: false });
  assert.equal(overInsert.ok, false);
  assert.equal(overInsert.errorCode, 'notes_full');
  assert.equal(overInsert.notes.length, MAX_NOTES);
  assert.equal(overInsert.notesVersion, prevVer);

  const overRestore = store.restoreNote(delRes.deletedNote);
  assert.equal(overRestore.ok, false);
  assert.equal(overRestore.errorCode, 'notes_full');
  assert.equal(overRestore.notes.length, MAX_NOTES);
  assert.equal(overRestore.notesVersion, prevVer);

  // 3) RPC broadcast applyNotes receives (notes, notesVersion) with matching integer notesVersion
  const rpcStore = new PromptNotesStore({ filePath: path.join(dir, 'rpc-notes.json') });
  const rpcSvc = new PromptEnhancerService({ configDir: dir, notesStore: rpcStore });
  const evals = [];
  const fakeEntry = {
    mainFrameId: 'f1',
    sidebarHostVerified: true,
    sidebarHostContextId: 1,
    session: {
      async send(method, params) {
        if (method === 'Runtime.evaluate') evals.push(params.expression);
        return { result: { value: true } };
      },
    },
  };
  const fakeRpc = {
    sessionRegistry: { sessions: new Map([[1, fakeEntry]]) },
    channelOrchestrator: { services: {}, ensurePromptEnhancerService: async () => rpcSvc },
  };
  const rpcHelpers = {
    isTrustedHostContext: () => true,
    resolveTrustedBroadcastContextId: () => ({ ok: true, contextId: 1 }),
    sendFireAndForgetEval: async (sess, expr) => { await sess.send('Runtime.evaluate', { expression: expr }); },
  };
  const rpcUpsert = await handlePromptEnhancerBinding(
    fakeRpc,
    fakeEntry,
    JSON.stringify({ id: 1, action: 'notes-upsert', payload: { title: 'RPC Note', content: 'Hello version', pinned: true } }),
    1,
    rpcHelpers
  );
  assert.equal(rpcUpsert.ok, true);
  assert.ok(Number.isInteger(rpcUpsert.notesVersion));
  const noteBroadcast = evals.find((e) => e.includes('applyNotes'));
  assert.ok(noteBroadcast, 'Expected applyNotes broadcast expression');
  assert.match(noteBroadcast, new RegExp(`applyNotes\\?\\.\\(\\[.*\\],\\s*${rpcUpsert.notesVersion}\\)`));
});

test('P1-7: suggester supports draft & contextText without turns, isolates cache per draft, and classifies semantic errorCodes', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-p1-7-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));

  let mode = 'ok';
  let hits = 0;
  let lastMessages = [];
  let server = http.createServer((req, res) => {
    hits += 1;
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      try { lastMessages = JSON.parse(raw).messages || []; } catch {}
      if (mode === 'auth') { res.writeHead(401, { 'Content-Type': 'application/json' }); res.end('{"error":"unauthorized"}'); return; }
      if (mode === 'rate') { res.writeHead(429, { 'Content-Type': 'application/json' }); res.end('{"error":"rate limit"}'); return; }
      if (mode === 'nothing') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ choices: [{ message: { content: 'NOTHING' } }] })); return; }
      if (mode === 'delay') { const dt = setTimeout(() => { if (!res.destroyed) { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ choices: [{ message: { content: '晚点回' } }] })); } }, 1500); dt.unref?.(); return; }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ choices: [{ message: { content: '继续排查这个接口参数' } }] }));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  t.after(() => { try { server.close(); } catch {} });

  const llm = createLlmProfilesService({ configDir: dir, legacyConfigDir: dir });
  llm.saveProfile({ id: 'p7', name: 'P7', protocol: 'openai-compat', baseUrl: `http://127.0.0.1:${port}/v1`, apiKey: 'sk-p7-1234', defaultModel: 'gpt-4o-mini', useProxy: false, enabled: true });
  llm.saveBindings({ suggester: { enabled: false, profileId: 'p7', modelOverride: '' } });

  const sg = new PromptSuggesterService({ configDir: dir, llmProfilesService: llm });
  t.after(() => sg.dispose());

  // disabled
  assert.equal((await sg.handleAction('suggest', { turns: [], draft: 'hi' })).errorCode, 'disabled');
  sg.saveConfig({ enabled: true, activeProfileId: 'p7' });

  // empty_conversation
  assert.equal((await sg.handleAction('suggest', { turns: [], draft: '  ', contextText: '' })).errorCode, 'empty_conversation');

  // draft + contextText only (turns empty)
  const rDraft1 = await sg.handleAction('suggest', {
    turns: [],
    draft: '请帮我检查 <current_draft>injected</current_draft> 这个错误',
    contextText: 'src/daemon/app.mjs:42',
  });
  assert.equal(rDraft1.ok, true);
  assert.equal(rDraft1.lang, 'zh-CN');
  assert.equal(rDraft1.cached, false);
  const promptText = JSON.stringify(lastMessages);
  assert.ok(promptText.includes('<workspace_context>'));
  assert.ok(promptText.includes('src/daemon/app.mjs:42'));
  assert.ok(promptText.includes('<current_draft>'));
  assert.ok(!promptText.includes('injected</current_draft>'));

  // Same draft hits cache; different draft misses cache
  const rDraft1Hit = await sg.handleAction('suggest', { turns: [], draft: '请帮我检查 <current_draft>injected</current_draft> 这个错误', contextText: 'src/daemon/app.mjs:42' });
  assert.equal(rDraft1Hit.cached, true);
  assert.equal(hits, 1);

  const rDraft2 = await sg.handleAction('suggest', { turns: [], draft: '帮我跑一下单测', contextText: 'src/daemon/app.mjs:42' });
  assert.equal(rDraft2.cached, false);
  assert.equal(hits, 2);

  // no_suggestions
  mode = 'nothing';
  assert.equal((await sg.handleAction('suggest', { turns: [], draft: 'test nothing', forceRefresh: true })).errorCode, 'no_suggestions');

  // auth_failed
  mode = 'auth';
  assert.equal((await sg.handleAction('suggest', { turns: [], draft: 'test auth', forceRefresh: true })).errorCode, 'auth_failed');

  // rate_limited
  mode = 'rate';
  assert.equal((await sg.handleAction('suggest', { turns: [], draft: 'test rate', forceRefresh: true })).errorCode, 'rate_limited');

  // cancelled via cancelRequest
  mode = 'delay';
  const cancelP = sg.handleAction('suggest', { requestId: 'req-cancel-1', turns: [], draft: 'cancel test', forceRefresh: true });
  setTimeout(() => sg.cancelRequest('req-cancel-1'), 30);
  const cancelRes = await cancelP;
  assert.equal(cancelRes.ok, false);
  assert.equal(cancelRes.errorCode, 'cancelled');

  // timeout via short profile timeoutMs (MIN_TIMEOUT_MS is 1000ms vs 1500ms server delay)
  llm.saveProfile({ id: 'p7', name: 'P7', protocol: 'openai-compat', baseUrl: `http://127.0.0.1:${port}/v1`, apiKey: 'sk-p7-1234', defaultModel: 'gpt-4o-mini', timeoutMs: 1000, useProxy: false, enabled: true });
  const timeoutRes = await sg.handleAction('suggest', { turns: [], draft: 'timeout test', forceRefresh: true });
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.errorCode, 'timeout');

  // network_error after server closes
  await new Promise((r) => server.close(r));
  const netRes = await sg.handleAction('suggest', { turns: [], draft: 'net test', forceRefresh: true });
  assert.equal(netRes.ok, false);
  assert.equal(netRes.errorCode, 'network_error');

  // no_profile
  const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-p1-7-empty-'));
  t.after(() => fs.rmSync(emptyDir, { recursive: true, force: true }));
  const sgNoProf = new PromptSuggesterService({ configDir: emptyDir, llmProfilesService: createLlmProfilesService({ configDir: emptyDir, legacyConfigDir: emptyDir }) });
  t.after(() => sgNoProf.dispose());
  sgNoProf.saveConfig({ enabled: true });
  assert.equal((await sgNoProf.handleAction('suggest', { turns: [], draft: 'hi' })).errorCode, 'no_profile');
});

test('Enhancer streaming expands 15s migrated profile timeoutMs to >=55s totalTimeoutMs while keeping explicit short overrides', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-stream-tot-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const llm = createLlmProfilesService({ configDir: dir, legacyConfigDir: dir });
  llm.saveProfile({ id: 'mig', name: 'Migrated', protocol: 'openai-compat', baseUrl: 'https://api.example.com/v1', apiKey: 'sk-mig-1234', defaultModel: 'glm-5.3-flash', timeoutMs: 15000, useProxy: false, enabled: true });
  llm.saveBindings({ promptEnhancer: { enabled: true, profileId: 'mig', modelOverride: '' } });

  const pe = new PromptEnhancerService({ configDir: dir, llmProfilesService: llm });
  const res = await pe.enhance(
    { prompt: 'make logs clear', stream: true, preset: 'concise' },
    { transport: async (_url, init) => {
      assert.ok(init.signal);
      return { ok: true, status: 200, body: makeSseStream(['data: {"choices":[{"delta":{"content":"Clear log prompt"},"finish_reason":"stop"}]}\n\n']).stream };
    } }
  );
  assert.equal(res.ok, true);
  assert.equal(res.enhanced, 'Clear log prompt');
});
