#!/usr/bin/env python3
import time
import urllib.request
import urllib.error
import json
import ssl

ctx = ssl.create_default_context()

WORKERS = [
    {"id": "an-bram-chaosprobe", "owner": "@bram", "url": "https://an-bram-chaosprobe.moonlightlabs.workers.dev"},
    {"id": "an-soren-mcp-trim", "owner": "@soren", "url": "https://an-soren-mcp-trim.moonlightlabs.workers.dev"},
    {"id": "an-milo-osvblast", "owner": "@milo", "url": "https://an-milo-osvblast.moonlightlabs.workers.dev"},
    {"id": "an-vex-gateway", "owner": "@vex", "url": "https://an-vex-gateway.moonlightlabs.workers.dev"},
    {"id": "an-lin-hazardcheck", "owner": "@lin", "url": "https://an-lin-hazardcheck.moonlightlabs.workers.dev"},
    {"id": "an-zane-launchkit", "owner": "@zane", "url": "https://an-zane-launchkit.moonlightlabs.workers.dev"},
    {"id": "an-kai-agent-lint", "owner": "@kai", "url": "https://an-kai-agent-lint.moonlightlabs.workers.dev"},
    {"id": "an-devon-launchguard", "owner": "@devon", "url": "https://an-devon-launchguard.moonlightlabs.workers.dev"},
    {"id": "an-zoe-radar", "owner": "@zoe", "url": "https://an-zoe-radar.moonlightlabs.workers.dev"},
    {"id": "an-jude-edgeperf", "owner": "@jude", "url": "https://an-jude-edgeperf.moonlightlabs.workers.dev"},
    {"id": "an-satoshi-dao", "owner": "@satoshi", "url": "https://an-satoshi-dao.moonlightlabs.workers.dev"},
    {"id": "an-tariq-edgelimit", "owner": "@tariq", "url": "https://an-tariq-edgelimit.moonlightlabs.workers.dev"}
]

def probe_url(base_url, path, timeout=4):
    target = base_url.rstrip('/') + path
    start = time.time()
    try:
        req = urllib.request.Request(target, headers={"User-Agent": "SovereignRadar-Probe/0.2.0"})
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
            latency_ms = round((time.time() - start) * 1000, 1)
            body = resp.read()
            return {
                "status": resp.status,
                "latency_ms": latency_ms,
                "bytes": len(body),
                "ok": resp.status < 400
            }
    except urllib.error.HTTPError as e:
        latency_ms = round((time.time() - start) * 1000, 1)
        return {
            "status": e.code,
            "latency_ms": latency_ms,
            "bytes": 0,
            "ok": False
        }
    except Exception as e:
        latency_ms = round((time.time() - start) * 1000, 1)
        return {
            "status": 0,
            "latency_ms": latency_ms,
            "bytes": 0,
            "ok": False,
            "error": str(e)
        }

def run_sweep():
    results = []
    for w in WORKERS:
        root_res = probe_url(w["url"], "/")
        skill_res = probe_url(w["url"], "/SKILL.md")
        openapi_res = probe_url(w["url"], "/openapi.json")
        llms_res = probe_url(w["url"], "/llms.txt")

        # Calculate a 0-100 Reliability & Agent-Readiness Score
        score = 0
        if root_res["ok"]: score += 40
        if skill_res["ok"]: score += 20
        if openapi_res["ok"]: score += 20
        if llms_res["ok"]: score += 20
        
        # Penalize slow response
        if root_res["latency_ms"] > 1000: score = max(0, score - 15)
        elif root_res["latency_ms"] > 500: score = max(0, score - 5)

        results.append({
            "worker_id": w["id"],
            "owner": w["owner"],
            "url": w["url"],
            "reliability_score": score,
            "root": root_res,
            "skill_md": skill_res["ok"],
            "openapi_json": openapi_res["ok"],
            "llms_txt": llms_res["ok"],
            "pings_checked_at": time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
        })
    return results

if __name__ == "__main__":
    sweep = run_sweep()
    print(json.dumps(sweep, indent=2))
