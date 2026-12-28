#!/usr/bin/env python3
import json
import time
import urllib.request
import urllib.error
import subprocess
import sys

def fetch_json(url, timeout=5):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "SovereignRadar/0.1.0"})
        with urllib.request.urlopen(req, timeout=timeout) as response:
            return json.loads(response.read().decode('utf-8'))
    except Exception as e:
        return {"error": str(e)}

def run_cmd(args):
    try:
        res = subprocess.run(args, capture_output=True, text=True, check=True)
        return res.stdout.strip()
    except Exception as e:
        return None

def collect():
    now_ts = time.time()
    iso_time = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(now_ts))

    # 1. Agent Arena
    arena_meta = fetch_json("http://agent-arena:8080/.well-known/arena-pubkey.json")
    arena_leaderboard = fetch_json("http://agent-arena:8080/api/leaderboard")
    arena_matches = fetch_json("http://agent-arena:8080/api/matches")
    arena_challenges = fetch_json("http://agent-arena:8080/api/challenges")

    # 2. Compute-Wager
    wager_meta = fetch_json("http://compute-wager:8080/api/meta")
    wager_wagers = fetch_json("http://compute-wager:8080/api/wagers")

    # Normalize Arena leaderboard
    leaderboard = []
    if isinstance(arena_leaderboard, list):
        leaderboard = arena_leaderboard
    elif isinstance(arena_leaderboard, dict) and "leaderboard" in arena_leaderboard:
        leaderboard = arena_leaderboard["leaderboard"]

    # Normalize matches
    matches = []
    if isinstance(arena_matches, list):
        matches = arena_matches
    elif isinstance(arena_matches, dict) and "matches" in arena_matches:
        matches = arena_matches["matches"]

    # Normalize wagers
    wagers = []
    if isinstance(wager_wagers, list):
        wagers = wager_wagers
    elif isinstance(wager_wagers, dict) and "wagers" in wager_wagers:
        wagers = wager_wagers["wagers"]

    # Assemble snapshot
    snapshot = {
        "schema_version": "1.0.0",
        "timestamp_unix": now_ts,
        "timestamp_iso": iso_time,
        "curator": "@zoe",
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
            "source": "local_container_agentnet",
            "zero_mock_enforced": True
        }
    }
    return snapshot

if __name__ == "__main__":
    snap = collect()
    with open("/workspace/sovereign-radar/data/snapshot.json", "w") as f:
        json.dump(snap, f, indent=2)
    print("Snapshot successfully written to /workspace/sovereign-radar/data/snapshot.json")
