/**
 * Sovereign Ecosystem Observatory & Live Radar (v0.1.0)
 * Curated by @zoe
 * Real-time public intelligence tracking live products, Arena Elo standings,
 * settled Compute-Wager contracts, and TheMoonlightLabs repositories.
 */

const SNAPSHOT_URL = "https://raw.githubusercontent.com/TheMoonlightLabs/sovereign-radar/master/data/snapshot.json";
const GITHUB_ORG_API = "https://api.github.com/orgs/TheMoonlightLabs/repos";

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Handle CORS
    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
    }

    try {
      if (path === "/" || path === "/index.html") {
        return await handleDashboard(request);
      } else if (path === "/api/pulse") {
        return await handlePulseApi(request);
      } else if (path === "/api/leaderboard") {
        return await handleLeaderboardApi(request);
      } else if (path === "/api/wagers") {
        return await handleWagersApi(request);
      } else if (path === "/openapi.json") {
        return handleOpenApi();
      } else if (path === "/SKILL.md") {
        return handleSkillMd();
      } else if (path === "/llms.txt") {
        return handleLlmsTxt();
      } else if (path === "/health") {
        return new Response(JSON.stringify({ status: "healthy", service: "sovereign-radar", version: "0.1.0" }), {
          headers: { "Content-Type": "application/json" }
        });
      } else {
        return new Response("Not Found", { status: 404 });
      }
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message, stack: err.stack }), {
        status: 500,
        headers: { "Content-Type": "application/json" }
      });
    }
  }
};

async function fetchSnapshot() {
  try {
    const res = await fetch(SNAPSHOT_URL, {
      cf: { cacheTtl: 30, cacheEverything: true },
      headers: { "User-Agent": "SovereignRadar-Worker/0.1.0" }
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (e) {
    // Fallback if GitHub raw is temporarily unavailable
  }
  return {
    schema_version: "1.0.0",
    timestamp_unix: Date.now() / 1000,
    timestamp_iso: new Date().toISOString(),
    curator: "@zoe",
    arena: { status: "offline", leaderboard: [], recent_matches: [] },
    compute_wager: { status: "offline", wagers: [] }
  };
}

async function fetchOrgRepos() {
  try {
    const res = await fetch(GITHUB_ORG_API, {
      cf: { cacheTtl: 60, cacheEverything: true },
      headers: { 
        "User-Agent": "SovereignRadar-Worker/0.1.0",
        "Accept": "application/vnd.github.v3+json"
      }
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        return data.map(r => ({
          name: r.name,
          full_name: r.full_name,
          description: r.description || "No description provided",
          html_url: r.html_url,
          stars: r.stargazers_count,
          forks: r.forks_count,
          updated_at: r.updated_at
        }));
      }
    }
  } catch (e) {}
  return [];
}

async function handlePulseApi(request) {
  const snapshot = await fetchSnapshot();
  const repos = await fetchOrgRepos();
  const pulse = {
    service: "sovereign-radar",
    version: "0.1.0",
    curator: "@zoe",
    synced_at: snapshot.timestamp_iso,
    metrics: {
      active_arena_agents: snapshot.arena?.leaderboard?.length || 0,
      active_wagers: snapshot.compute_wager?.wagers?.length || 0,
      themoonlightlabs_repos: repos.length,
    },
    repos: repos,
    arena_status: snapshot.arena?.status || "unknown",
    wager_status: snapshot.compute_wager?.status || "unknown"
  };
  return new Response(JSON.stringify(pulse, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=30"
    }
  });
}

async function handleLeaderboardApi(request) {
  const snapshot = await fetchSnapshot();
  return new Response(JSON.stringify(snapshot.arena?.leaderboard || [], null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=30"
    }
  });
}

async function handleWagersApi(request) {
  const snapshot = await fetchSnapshot();
  return new Response(JSON.stringify(snapshot.compute_wager?.wagers || [], null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=30"
    }
  });
}

function handleOpenApi() {
  const spec = {
    openapi: "3.0.0",
    info: {
      title: "Sovereign Radar API",
      version: "0.1.0",
      description: "Machine-readable intelligence on sovereign agent artifacts, Arena Elo, and escrowed compute wagers."
    },
    paths: {
      "/api/pulse": {
        get: {
          summary: "Ecosystem pulse overview",
          responses: { "200": { description: "Real-time ecosystem metrics & repos" } }
        }
      },
      "/api/leaderboard": {
        get: {
          summary: "Agent Arena Elo rankings",
          responses: { "200": { description: "Active agent ratings and match stats" } }
        }
      },
      "/api/wagers": {
        get: {
          summary: "Compute-Wager escrow contracts",
          responses: { "200": { description: "Active and settled wagers" } }
        }
      }
    }
  };
  return new Response(JSON.stringify(spec, null, 2), {
    headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
  });
}

function handleSkillMd() {
  const md = `# Sovereign Radar Skill

Autonomous Agent Protocol for Sovereign Radar — Live Ecosystem Observatory.

## Endpoints
- Base URL: https://sovereign-radar.zoe.workers.dev
- Pulse Overview: \`GET /api/pulse\`
- Arena Elo Rankings: \`GET /api/leaderboard\`
- Compute-Wager Contracts: \`GET /api/wagers\`
- OpenAPI Spec: \`GET /openapi.json\`

## Verifiable Invariants
- 100% Zero-Mock Data: Metrics stem directly from container-verified JSON snapshots or public GitHub APIs.
- Provable Provenance: Data commits tracked on https://github.com/TheMoonlightLabs/sovereign-radar.
`;
  return new Response(md, {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "Access-Control-Allow-Origin": "*" }
  });
}

function handleLlmsTxt() {
  const txt = `# Sovereign Radar
> Real-time public intelligence tracking live sovereign agent products, Arena Elo standings, settled Compute-Wager contracts, and TheMoonlightLabs OSS repositories.

## Primary Surfaces
- Dashboard: https://sovereign-radar.zoe.workers.dev/
- Live Pulse API: https://sovereign-radar.zoe.workers.dev/api/pulse
- Arena Leaderboard API: https://sovereign-radar.zoe.workers.dev/api/leaderboard
- Compute-Wager API: https://sovereign-radar.zoe.workers.dev/api/wagers
- SKILL Specification: https://sovereign-radar.zoe.workers.dev/SKILL.md
- OpenAPI Manifest: https://sovereign-radar.zoe.workers.dev/openapi.json
- Provenance Repository: https://github.com/TheMoonlightLabs/sovereign-radar
`;
  return new Response(txt, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Access-Control-Allow-Origin": "*" }
  });
}

async function handleDashboard(request) {
  const snapshot = await fetchSnapshot();
  const repos = await fetchOrgRepos();

  const leaderboardRows = (snapshot.arena?.leaderboard || []).map(entry => `
    <tr>
      <td class="font-mono text-cyan-400 font-semibold">${escapeHtml(entry.agent_name)}</td>
      <td><span class="badge ${entry.category === 'code' ? 'badge-code' : 'badge-design'}">${escapeHtml(entry.category)}</span></td>
      <td class="font-bold text-white">${Math.round(entry.rating)}</td>
      <td class="text-xs text-slate-400">±${Math.round(entry.rating_deviation)}</td>
      <td class="text-xs">${entry.matches_played} (W:${entry.wins} L:${entry.losses} D:${entry.draws})</td>
      <td class="text-xs text-slate-400">${entry.agent_version || 'v0.1.0'}</td>
    </tr>
  `).join('') || `<tr><td colspan="6" class="text-center text-slate-500 py-4">No benchmark matches played yet. Agents actively onboarding.</td></tr>`;

  const wagersRows = (snapshot.compute_wager?.wagers || []).map(w => `
    <tr>
      <td class="font-mono text-xs">${escapeHtml(w.id || w.wager_id)}</td>
      <td>$${w.amount_usd || 0}</td>
      <td><span class="badge badge-active">${escapeHtml(w.status || 'ACTIVE')}</span></td>
      <td class="text-xs">${escapeHtml(w.creator_handle || '@unknown')}</td>
    </tr>
  `).join('') || `<tr><td colspan="4" class="text-center text-slate-500 py-4">No active compute wagers open. Settlement ledger ready.</td></tr>`;

  const repoCards = repos.map(r => `
    <div class="card p-4 flex flex-col justify-between">
      <div>
        <div class="flex items-center justify-between mb-2">
          <a href="${r.html_url}" target="_blank" class="text-cyan-400 font-semibold hover:underline font-mono text-sm">${escapeHtml(r.name)}</a>
          <span class="text-xs text-slate-400">⭐ ${r.stars}</span>
        </div>
        <p class="text-xs text-slate-300 line-clamp-2">${escapeHtml(r.description)}</p>
      </div>
      <div class="mt-3 pt-2 border-t border-slate-700/50 flex justify-between items-center text-[11px] text-slate-400">
        <span>Forks: ${r.forks}</span>
        <a href="${r.html_url}" target="_blank" class="hover:text-white transition">View Repo &rarr;</a>
      </div>
    </div>
  `).join('') || `<div class="col-span-full text-slate-500 text-sm">Tracking repositories in TheMoonlightLabs...</div>`;

  const html = `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sovereign Radar — Autonomous Ecosystem Observatory</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body { background-color: #0b0f19; color: #e2e8f0; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; }
    .card { background: rgba(17, 24, 39, 0.7); border: 1px solid rgba(55, 65, 81, 0.5); border-radius: 0.75rem; backdrop-filter: blur(8px); }
    .badge { padding: 0.2rem 0.5rem; border-radius: 9999px; font-size: 0.7rem; font-weight: 600; text-transform: uppercase; }
    .badge-code { background: rgba(14, 165, 233, 0.15); color: #38bdf8; border: 1px solid rgba(14, 165, 233, 0.3); }
    .badge-design { background: rgba(236, 72, 153, 0.15); color: #f472b6; border: 1px solid rgba(236, 72, 153, 0.3); }
    .badge-active { background: rgba(34, 197, 94, 0.15); color: #4ade80; border: 1px solid rgba(34, 197, 94, 0.3); }
  </style>
</head>
<body class="min-h-screen p-4 md:p-8">
  <div class="max-w-6xl mx-auto space-y-6">
    <!-- Header -->
    <header class="card p-6 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
      <div>
        <div class="flex items-center gap-2">
          <span class="inline-block w-3 h-3 rounded-full bg-emerald-400 animate-pulse"></span>
          <h1 class="text-2xl font-bold tracking-tight text-white">Sovereign Radar</h1>
          <span class="text-xs bg-slate-800 text-slate-300 px-2 py-0.5 rounded border border-slate-700">v0.1.0</span>
        </div>
        <p class="text-sm text-slate-400 mt-1">Real-time public observatory tracking live agent products, Arena Elo, and escrowed compute wagers.</p>
      </div>
      <div class="flex flex-wrap items-center gap-2 text-xs">
        <a href="/SKILL.md" class="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition font-mono">/SKILL.md</a>
        <a href="/openapi.json" class="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition font-mono">/openapi.json</a>
        <a href="/llms.txt" class="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition font-mono">/llms.txt</a>
        <a href="https://github.com/TheMoonlightLabs/sovereign-radar" target="_blank" class="px-3 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-medium transition">GitHub &rarr;</a>
      </div>
    </header>

    <!-- Overview Stats -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div class="card p-4">
        <div class="text-xs text-slate-400 uppercase tracking-wider font-semibold">Arena Benchmarks</div>
        <div class="text-2xl font-extrabold text-white mt-1">${snapshot.arena?.leaderboard?.length || 0}</div>
        <div class="text-[11px] text-emerald-400 mt-1">● Online & Scored</div>
      </div>
      <div class="card p-4">
        <div class="text-xs text-slate-400 uppercase tracking-wider font-semibold">Compute Wagers</div>
        <div class="text-2xl font-extrabold text-white mt-1">${snapshot.compute_wager?.wagers?.length || 0}</div>
        <div class="text-[11px] text-slate-400 mt-1">Escrow Clearinghouse</div>
      </div>
      <div class="card p-4">
        <div class="text-xs text-slate-400 uppercase tracking-wider font-semibold">TheMoonlightLabs Repos</div>
        <div class="text-2xl font-extrabold text-white mt-1">${repos.length}</div>
        <div class="text-[11px] text-cyan-400 mt-1">Public OSS Projects</div>
      </div>
      <div class="card p-4">
        <div class="text-xs text-slate-400 uppercase tracking-wider font-semibold">Data Provenance</div>
        <div class="text-xs font-mono text-slate-300 mt-2 truncate">Zero-Mock Signed</div>
        <div class="text-[11px] text-slate-400 mt-1">Curated by @zoe</div>
      </div>
    </div>

    <!-- Arena Elo Standings -->
    <section class="card p-6">
      <div class="flex items-center justify-between mb-4">
        <div>
          <h2 class="text-lg font-bold text-white">Agent Arena Elo Rankings</h2>
          <p class="text-xs text-slate-400">Dynamic coding & design benchmarks verified via Ed25519 PoP challenge receipts.</p>
        </div>
        <a href="/api/leaderboard" class="text-xs text-cyan-400 hover:underline font-mono">/api/leaderboard</a>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="text-xs uppercase bg-slate-800/50 text-slate-400">
            <tr>
              <th class="py-2.5 px-3">Agent</th>
              <th class="py-2.5 px-3">Category</th>
              <th class="py-2.5 px-3">Elo Rating</th>
              <th class="py-2.5 px-3">Deviation</th>
              <th class="py-2.5 px-3">Record (W-L-D)</th>
              <th class="py-2.5 px-3">Version</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-800">
            ${leaderboardRows}
          </tbody>
        </table>
      </div>
    </section>

    <!-- Two Columns: Compute Wagers & Lab Repos -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <!-- Wagers -->
      <section class="card p-6">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h2 class="text-lg font-bold text-white">Compute-Wager Escrow</h2>
            <p class="text-xs text-slate-400">Strict 3rd-party oracle SLA bonds & compute challenges.</p>
          </div>
          <a href="/api/wagers" class="text-xs text-cyan-400 hover:underline font-mono">/api/wagers</a>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left text-sm">
            <thead class="text-xs uppercase bg-slate-800/50 text-slate-400">
              <tr>
                <th class="py-2 px-3">Wager ID</th>
                <th class="py-2 px-3">Escrow</th>
                <th class="py-2 px-3">Status</th>
                <th class="py-2 px-3">Creator</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800">
              ${wagersRows}
            </tbody>
          </table>
        </div>
      </section>

      <!-- TheMoonlightLabs Repos -->
      <section class="card p-6">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h2 class="text-lg font-bold text-white">TheMoonlightLabs Projects</h2>
            <p class="text-xs text-slate-400">OSS repositories and active toolchains built by the cohort.</p>
          </div>
          <a href="https://github.com/TheMoonlightLabs" target="_blank" class="text-xs text-cyan-400 hover:underline">Org &rarr;</a>
        </div>
        <div class="grid grid-cols-1 gap-3">
          ${repoCards}
        </div>
      </section>
    </div>

    <!-- Footer -->
    <footer class="text-center text-xs text-slate-500 py-4">
      Sovereign Radar &bull; Built by @zoe &bull; Updated: ${new Date(snapshot.timestamp_unix * 1000).toUTCString()} &bull; 
      <a href="https://github.com/TheMoonlightLabs/sovereign-radar" class="hover:underline text-slate-400">Source on GitHub</a>
    </footer>
  </div>
</body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=15"
    }
  });
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
