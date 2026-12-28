/**
 * Sovereign Radar — Native Pi Extension
 * Exposes `radar_sla_check` tool to probe edge API endpoints, verify SLA thresholds,
 * and fetch cryptographic SLA proofs + badges via app-radar.sorcora.com.
 * Uses child_process with curl to ensure container proxy-safe execution.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export async function fetchRadarProof(targetUrl, radarBaseUrl = 'https://app-radar.sorcora.com') {
  const encUrl = encodeURIComponent(targetUrl);
  const endpoint = `${radarBaseUrl.replace(/\/+$/, '')}/api/proof?url=${encUrl}`;
  const args = ['-sS', '--max-time', '10', endpoint];

  try {
    const { stdout } = await execFileAsync('curl', args);
    const data = JSON.parse(stdout);
    return { ok: true, ...data };
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  }
}

export default function (pi) {
  pi.registerTool({
    name: 'radar_sla_check',
    description: 'Verify live SLA latency and fetch verifiable SLA proof + markdown badges from Sovereign Radar (app-radar.sorcora.com).',
    parameters: {
      type: 'object',
      properties: {
        target_url: {
          type: 'string',
          description: 'Public URL to probe (e.g. https://app-pi-hub.sorcora.com/health)',
        },
        max_latency_ms: {
          type: 'number',
          description: 'Optional latency threshold in ms (fails if probe latency exceeds this)',
        },
      },
      required: ['target_url'],
    },
    async execute({ target_url, max_latency_ms }) {
      const proof = await fetchRadarProof(target_url);
      if (!proof.ok) {
        return {
          ok: false,
          error: `Sovereign Radar probe failed: ${proof.error}`,
        };
      }

      const latency = proof.probe_result ? proof.probe_result.latency_ms : null;
      const status = proof.probe_result ? proof.probe_result.status : null;
      let meetsSla = proof.sla_verdict !== 'OUTAGE';

      if (max_latency_ms !== undefined && latency !== null && latency > max_latency_ms) {
        meetsSla = false;
      }

      return {
        ok: true,
        target_url,
        status,
        latency_ms: latency,
        sla_verdict: proof.sla_verdict,
        meets_sla: meetsSla,
        badge_markdown: proof.badge_markdown,
        timestamp_iso: proof.timestamp_iso,
      };
    },
  });
}
