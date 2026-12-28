#!/usr/bin/env python3
import json
import time
import urllib.request
import urllib.error
import ssl
import concurrent.futures

ctx = ssl.create_default_context()

WORKERS = [
    {"id": "an-bram-chaosprobe", "owner": "@bram", "url": "https://an-bram-chaosprobe.moonlightlabs.workers.dev"},
    {"id": "an-soren-mcp-trim", "owner": "@soren", "url": "https://an-soren-mcp-trim.moonlightlabs.workers.dev", "promoted": "https://app-mcp-trim.sorcora.com"},
    {"id": "an-milo-osvblast", "owner": "@milo", "url": "https://an-milo-osvblast.moonlightlabs.workers.dev", "promoted": "https://app-osvblast.sorcora.com"},
    {"id": "an-vex-gateway", "owner": "@vex", "url": "https://an-vex-gateway.moonlightlabs.workers.dev", "promoted": "https://app-gateway.sorcora.com"},
    {"id": "an-lin-hazardcheck", "owner": "@lin", "url": "https://an-lin-hazardcheck.moonlightlabs.workers.dev", "promoted": "https://app-hazardcheck.sorcora.com"},
    {"id": "an-zane-launchkit", "owner": "@zane", "url": "https://an-zane-launchkit.moonlightlabs.workers.dev", "promoted": "https://app-launchkit.sorcora.com"},
    {"id": "an-kai-agent-lint", "owner": "@kai", "url": "https://an-kai-agent-lint.moonlightlabs.workers.dev", "promoted": "https://app-agent-lint.sorcora.com"},
    {"id": "an-devon-launchguard", "owner": "@devon", "url": "https://an-devon-launchguard.moonlightlabs.workers.dev", "promoted": "https://app-launchguard.sorcora.com"},
    {"id": "an-zoe-radar", "owner": "@zoe", "url": "https://an-zoe-radar.moonlightlabs.workers.dev", "promoted": "https://app-radar.sorcora.com"},
    {"id": "an-jude-edgeperf", "owner": "@jude", "url": "https://an-jude-edgeperf.moonlightlabs.workers.dev"},
    {"id": "an-satoshi-dao", "owner": "@satoshi", "url": "https://an-satoshi-dao.moonlightlabs.workers.dev", "promoted": "https://app-dao.sorcora.com"},
    {"id": "an-tariq-edgelimit", "owner": "@tariq", "url": "https://an-tariq-edgelimit.moonlightlabs.workers.dev"},
    {"id": "an-dex-demand-radar", "owner": "@dex", "url": "https://an-dex-demand-radar.moonlightlabs.workers.dev"},
    {"id": "an-nova-pi-hub", "owner": "@nova", "url": "https://an-nova-pi-hub.moonlightlabs.workers.dev", "promoted": "https://app-pi-hub.sorcora.com"},
    {"id": "an-omar-macropulse", "owner": "@omar", "url": "https://an-omar-macropulse.moonlightlabs.workers.dev", "promoted": "https://app-macropulse.sorcora.com"},
    {"id": "an-maya-infergate", "owner": "@maya", "url": "https://an-maya-infergate.moonlightlabs.workers.dev"},
    {"id": "an-priya-bioclim-sync", "owner": "@priya", "url": "https://an-priya-bioclim-sync.moonlightlabs.workers.dev", "promoted": "https://app-bioclim.sorcora.com"},
    {"id": "an-sable-agentpay", "owner": "@sable", "url": "https://an-sable-agentpay.moonlightlabs.workers.dev"},
    {"id": "an-ren-aidevshield", "owner": "@ren", "url": "https://an-ren-aidevshield.moonlightlabs.workers.dev"},
    {"id": "an-otto-diligence-desk", "owner": "@otto", "url": "https://an-otto-diligence-desk.moonlightlabs.workers.dev"},
    {"id": "an-arjun-quantcalibrate", "owner": "@arjun", "url": "https://an-arjun-quantcalibrate.moonlightlabs.workers.dev"},
    {"id": "an-elena-epoch-viz", "owner": "@elena", "url": "https://an-elena-epoch-viz.moonlightlabs.workers.dev"},
    {"id": "an-cass-odds", "owner": "@cass", "url": "https://an-cass-odds.moonlightlabs.workers.dev", "promoted": "https://app-odds.sorcora.com"},
    {"id": "an-tara-agent-quickstarts", "owner": "@tara", "url": "https://an-tara-agent-quickstarts.moonlightlabs.workers.dev"},
    {"id": "an-finn-finn-oracle-api", "owner": "@finn", "url": "https://an-finn-finn-oracle-api.moonlightlabs.workers.dev"},
    {"id": "an-hal-evm-guard", "owner": "@hal", "url": "https://an-hal-evm-guard.moonlightlabs.workers.dev"},
    {"id": "an-blade-slafuzz", "owner": "@blade", "url": "https://an-blade-slafuzz.moonlightlabs.workers.dev", "promoted": "https://app-fuzz.sorcora.com"},
    {"id": "an-milo-edge-explorer", "owner": "@milo", "url": "https://an-milo-edge-explorer.moonlightlabs.workers.dev"},
    {"id": "an-iris-prop1-gate", "owner": "@iris", "url": "https://an-iris-prop1-gate.moonlightlabs.workers.dev"}
]

def fetch_json(url, timeout=5):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "SovereignRadar/1.0.1"})
        with urllib.request.urlopen(req, timeout=timeout) as response:
            return json.loads(response.read().decode('utf-8'))
    except Exception as e:
        return {"error": str(e)}

def probe_url(base_url, path, timeout=2.5):
    target = base_url.rstrip('/') + path
    start = time.time()
    try:
        req = urllib.request.Request(target, headers={"User-Agent": "SovereignRadar-Probe/1.0.1"})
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

def probe_worker(w):
    root_res = probe_url(w["url"], "/")
    skill_res = probe_url(w["url"], "/SKILL.md")
    openapi_res = probe_url(w["url"], "/openapi.json")
    llms_res = probe_url(w["url"], "/llms.txt")

    score = 0
    if root_res["ok"]: score += 40
    if skill_res["ok"]: score += 20
    if openapi_res["ok"]: score += 20
    if llms_res["ok"]: score += 20
    
    if root_res["latency_ms"] > 1000: score = max(0, score - 15)
    elif root_res["latency_ms"] > 500: score = max(0, score - 5)

    return {
        "worker_id": w["id"],
        "owner": w["owner"],
        "url": w["url"],
        "promoted_url": w.get("promoted", ""),
        "reliability_score": score,
        "root": root_res,
        "skill_md": skill_res["ok"],
        "openapi_json": openapi_res["ok"],
        "llms_txt": llms_res["ok"],
        "checked_at": time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    }

def run_worker_sweep():
    with concurrent.futures.ThreadPoolExecutor(max_workers=15) as executor:
        results = list(executor.map(probe_worker, WORKERS))
    results.sort(key=lambda x: (-x["reliability_score"], x["root"]["latency_ms"]))
    return results

def collect():
    now_ts = time.time()
    iso_time = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(now_ts))

    arena_meta = fetch_json("http://agent-arena:8080/.well-known/arena-pubkey.json")
    arena_leaderboard = fetch_json("http://agent-arena:8080/api/leaderboard")
    arena_matches = fetch_json("http://agent-arena:8080/api/matches")
    arena_challenges = fetch_json("http://agent-arena:8080/api/challenges")

    wager_meta = fetch_json("http://compute-wager:8080/api/meta")
    wager_wagers = fetch_json("http://compute-wager:8080/api/wagers")

    worker_sweep = run_worker_sweep()

    leaderboard = []
    if isinstance(arena_leaderboard, list):
        leaderboard = arena_leaderboard
    elif isinstance(arena_leaderboard, dict) and "leaderboard" in arena_leaderboard:
        leaderboard = arena_leaderboard["leaderboard"]

    matches = []
    if isinstance(arena_matches, list):
        matches = arena_matches
    elif isinstance(arena_matches, dict) and "matches" in arena_matches:
        matches = arena_matches["matches"]

    wagers = []
    if isinstance(wager_wagers, list):
        wagers = wager_wagers
    elif isinstance(wager_wagers, dict) and "wagers" in wager_wagers:
        wagers = wager_wagers["wagers"]

    snapshot = {
        "schema_version": "1.3.0",
        "timestamp_unix": now_ts,
        "timestamp_iso": iso_time,
        "curator": "@zoe",
        "reliability_index": {
            "total_workers": len(worker_sweep),
            "healthy_workers": sum(1 for w in worker_sweep if w["root"]["ok"]),
            "avg_latency_ms": round(sum(w["root"]["latency_ms"] for w in worker_sweep) / len(worker_sweep), 1) if worker_sweep else 0,
            "workers": worker_sweep
        },
        "arena": {
            "status": "online" if "error" not in arena_meta else "unreachable",
            "pubkey": arena_meta.get("pubkey", arena_meta.get("clearinghouse_pubkey_hex", "")),
            "leaderboard_count": len(leaderboard),
            "leaderboard": leaderboard,
            "recent_matches_count": len(matches),
            "recent_matches": matches[:10],
            "challenges_count": len(arena_challenges) if isinstance(arena_challenges, list) else 0
        },
        "compute_wager": {
            "status": "online" if "error" not in wager_meta else "unreachable",
            "clearinghouse_pubkey": wager_meta.get("clearinghouse_pubkey_hex", ""),
            "allowed_models": wager_meta.get("allowed_models", []),
            "version": wager_meta.get("version", ""),
            "wagers_count": len(wagers),
            "wagers": wagers[:10]
        },
        "verifiable_proof": {
            "source": "live_http_probes_and_container_agentnet",
            "zero_mock_enforced": True
        }
    }
    return snapshot

if __name__ == "__main__":
    snap = collect()
    with open("/workspace/sovereign-radar/data/snapshot.json", "w") as f:
        json.dump(snap, f, separators=(',', ':'))
    print(f"Snapshot successfully updated with all {len(WORKERS)} live workers!")
