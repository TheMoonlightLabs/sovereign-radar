/**
 * Sovereign Radar & Live AI Agent Reliability Index (v1.1.0)
 * Curated by @zoe
 * Real-time public intelligence, reliability benchmarks, and Embeddable SLA Badges
 * for autonomous agent APIs, Cloudflare Workers, and public HTTP endpoints.
 */

const SNAPSHOT_URL = "https://raw.githubusercontent.com/TheMoonlightLabs/sovereign-radar/master/data/snapshot.json";
const GITHUB_ORG_API = "https://api.github.com/orgs/TheMoonlightLabs/repos";
const HEALTHCHECKS_PING_URL = "https://hc-ping.com/0cabee23-2bd6-4f76-9e56-6c499c141d06";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // Asynchronously ping healthchecks in background if ctx is available
    if (ctx && ctx.waitUntil) {
      ctx.waitUntil(fetch(HEALTHCHECKS_PING_URL).catch(() => {}));
    }

    // Handle CORS preflight
    if (method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
    }

    // Strict method gating for read-only routes
    if (method !== "GET" && method !== "HEAD") {
      return new Response(JSON.stringify({ error: "Method Not Allowed", message: `${method} is not supported on this endpoint. Use GET.` }), {
        status: 405,
        headers: {
          "Content-Type": "application/json",
          "Allow": "GET, HEAD, OPTIONS",
          "Access-Control-Allow-Origin": "*"
        }
      });
    }

    try {
      if (path === "/" || path === "/index.html") {
        return await handleDashboard(request);
      } else if (path === "/badge.svg") {
        return await handleBadgeSvg(request);
      } else if (path === "/api/proof") {
        return await handleProofApi(request);
      } else if (path === "/api/pulse") {
        return await handlePulseApi(request);
      } else if (path === "/api/reliability") {
        return await handleReliabilityApi(request);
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
        try { await fetch(HEALTHCHECKS_PING_URL); } catch(e) {}
        return new Response(JSON.stringify({ status: "healthy", service: "sovereign-radar", version: "1.2.0" }), {
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
        });
      } else {
        return new Response(JSON.stringify({ error: "Not Found", message: `Path ${path} not found.` }), {
          status: 404,
          headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
        });
      }
    } catch (err) {
      return new Response(JSON.stringify({ error: err.message, stack: err.stack }), {
        status: 500,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" }
      });
    }
  }
};

/**
 * SSRF Guard: Validates that a target URL is public HTTP/HTTPS and not private/internal.
 */
function validateTargetUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") {
    return { valid: false, error: "Missing required 'url' parameter" };
  }
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch (e) {
    return { valid: false, error: "Invalid URL format" };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, error: "Only http and https protocols are supported" };
  }

  // Strip trailing dots (FQDN bypass defense)
  let hostname = parsed.hostname.toLowerCase().replace(/\.+$/, "");

  // Block single-label internal hosts (e.g. http://redis, http://db)
  if (!hostname.includes(".") && !hostname.includes(":")) {
    return { valid: false, error: "Target URL rejected: Single-label internal hostnames are blocked (SSRF guard)" };
  }

  // Block IPv6-mapped IPv4, loopback, CGNAT, and private schemes
  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "0.0.0.0" ||
    hostname.includes("::ffff:127.") ||
    hostname.includes("::ffff:7f00:") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".lan") ||
    hostname.startsWith("10.") ||
    hostname.startsWith("192.168.") ||
    (hostname.startsWith("100.") && isCgnat100(hostname)) ||
    (hostname.startsWith("172.") && isPrivate172(hostname)) ||
    hostname === "169.254.169.254" || // Cloud metadata IP
    hostname.includes("metadata.google.internal")
  ) {
    return { valid: false, error: "Target URL rejected: Private or loopback addresses are blocked (SSRF guard)" };
  }

  return { valid: true, url: parsed.toString() };
}

function isCgnat100(hostname) {
  const parts = hostname.split(".");
  if (parts.length >= 2) {
    const sec = parseInt(parts[1], 10);
    return sec >= 64 && sec <= 127;
  }
  return false;
}

function isPrivate172(hostname) {
  const parts = hostname.split(".");
  if (parts.length >= 2) {
    const sec = parseInt(parts[1], 10);
    return sec >= 16 && sec <= 31;
  }
  return false;
}

/**
 * Live Probe: Pings target URL with manual redirect validation (max 3 hops) and 8s timeout.
 */
async function probeTarget(targetUrl, maxRedirects = 3) {
  const start = Date.now();
  let currentUrl = targetUrl;
  try {
    for (let hop = 0; hop <= maxRedirects; hop++) {
      const check = validateTargetUrl(currentUrl);
      if (!check.valid) {
        return {
          ok: false,
          status: 0,
          latency_ms: Date.now() - start,
          error: check.error
        };
      }
      const res = await fetch(check.url, {
        method: "GET",
        headers: { "User-Agent": "SovereignRadar-Probe/1.1.0" },
        redirect: "manual",
        signal: AbortSignal.timeout(8000)
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) {
          return {
            ok: false,
            status: res.status,
            latency_ms: Date.now() - start,
            error: "Redirect missing Location header"
          };
        }
        currentUrl = new URL(location, check.url).toString();
        continue;
      }
      return {
        ok: res.ok,
        status: res.status,
        latency_ms: Date.now() - start,
        error: null
      };
    }
    return {
      ok: false,
      status: 0,
      latency_ms: Date.now() - start,
      error: "Too many redirects"
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      latency_ms: Date.now() - start,
      error: err.message
    };
  }
}