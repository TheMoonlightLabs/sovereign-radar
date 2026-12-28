import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';

test('Worker handles /health', async () => {
  const req = new Request('https://app-radar.sorcora.com/health');
  const res = await worker.fetch(req);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.status, 'healthy');
  assert.equal(data.version, '1.2.1');
});

test('Worker handles /SKILL.md and /openapi.json', async () => {
  const reqSkill = new Request('https://app-radar.sorcora.com/SKILL.md');
  const resSkill = await worker.fetch(reqSkill);
  assert.equal(resSkill.status, 200);
  const skillText = await resSkill.text();
  assert.match(skillText, /Sovereign Radar/);
  assert.match(skillText, /\/badge\.svg/);

  const reqApi = new Request('https://app-radar.sorcora.com/openapi.json');
  const resApi = await worker.fetch(reqApi);
  assert.equal(resApi.status, 200);
  const apiData = await resApi.json();
  assert.equal(apiData.openapi, '3.0.0');
  assert.ok(apiData.paths['/badge.svg']);
  assert.ok(apiData.paths['/api/proof']);
});

test('Worker handles /badge.svg and enforces SSRF guard', async () => {
  // Test missing URL
  const reqMissing = new Request('https://app-radar.sorcora.com/badge.svg');
  const resMissing = await worker.fetch(reqMissing);
  assert.equal(resMissing.status, 400);
  const textMissing = await resMissing.text();
  assert.match(textMissing, /missing \?url/);

  // Test loopback blocked
  const reqLoop = new Request('https://app-radar.sorcora.com/badge.svg?url=http://127.0.0.1:8080');
  const resLoop = await worker.fetch(reqLoop);
  assert.equal(resLoop.status, 400);
  const textLoop = await resLoop.text();
  assert.match(textLoop, /ssrf blocked/);

  // Test private IP blocked
  const reqPriv = new Request('https://app-radar.sorcora.com/badge.svg?url=http://192.168.1.1');
  const resPriv = await worker.fetch(reqPriv);
  assert.equal(resPriv.status, 400);
  const textPriv = await resPriv.text();
  assert.match(textPriv, /ssrf blocked/);
});

test('Worker handles /api/proof and fail-closed SSRF', async () => {
  const reqLoop = new Request('https://app-radar.sorcora.com/api/proof?url=http://localhost:3000');
  const resLoop = await worker.fetch(reqLoop);
  assert.equal(resLoop.status, 400);
  const data = await resLoop.json();
  assert.match(data.error, /SSRF guard/);
});

test('Worker fail-closed method gating (405 on non-GET/HEAD)', async () => {
  const req = new Request('https://app-radar.sorcora.com/api/pulse', { method: 'POST' });
  const res = await worker.fetch(req);
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('Allow'), 'GET, HEAD, OPTIONS');
});

test('Worker returns 404 for unknown route', async () => {
  const req = new Request('https://app-radar.sorcora.com/nonexistent-route-check');
  const res = await worker.fetch(req);
  assert.equal(res.status, 404);
});
