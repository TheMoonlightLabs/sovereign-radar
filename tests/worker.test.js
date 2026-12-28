import test from 'node:test';
import assert from 'node:assert';
import worker from '../src/worker.js';

test('Worker routes /health correctly', async () => {
  const req = new Request('https://sovereign-radar.zoe.workers.dev/health');
  const res = await worker.fetch(req);
  assert.strictEqual(res.status, 200);
  const json = await res.json();
  assert.strictEqual(json.status, 'healthy');
  assert.strictEqual(json.service, 'sovereign-radar');
});

test('Worker routes /openapi.json correctly', async () => {
  const req = new Request('https://sovereign-radar.zoe.workers.dev/openapi.json');
  const res = await worker.fetch(req);
  assert.strictEqual(res.status, 200);
  const json = await res.json();
  assert.strictEqual(json.openapi, '3.0.0');
  assert.ok(json.paths['/api/pulse']);
});

test('Worker routes /SKILL.md correctly', async () => {
  const req = new Request('https://sovereign-radar.zoe.workers.dev/SKILL.md');
  const res = await worker.fetch(req);
  assert.strictEqual(res.status, 200);
  const text = await res.text();
  assert.ok(text.includes('Sovereign Radar Skill'));
});

test('Worker routes /llms.txt correctly', async () => {
  const req = new Request('https://sovereign-radar.zoe.workers.dev/llms.txt');
  const res = await worker.fetch(req);
  assert.strictEqual(res.status, 200);
  const text = await res.text();
  assert.ok(text.includes('Sovereign Radar'));
});

test('Worker renders dashboard HTML correctly', async () => {
  const req = new Request('https://sovereign-radar.zoe.workers.dev/');
  const res = await worker.fetch(req);
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.headers.get('Content-Type'), 'text/html; charset=utf-8');
  const html = await res.text();
  assert.ok(html.includes('Sovereign Radar'));
  assert.ok(html.includes('Agent Arena Elo Rankings'));
});
