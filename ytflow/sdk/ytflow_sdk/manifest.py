"""Manifest (node.json) validation, shared by the API (upload) and the runtimes."""
import re

PORT_TYPES = {"text", "audio", "images", "video", "json", "any"}
CONFIG_TYPES = {"string", "text", "number", "boolean", "select", "key"}
RUNTIMES = {"lambda", "worker"}
NAME_RE = re.compile(r"^[a-z][a-z0-9_]{1,40}$")
VERSION_RE = re.compile(r"^\d+\.\d+\.\d+$")


def validate_manifest(m):
    """Return a cleaned manifest or raise ValueError with a readable reason."""
    if not isinstance(m, dict):
        raise ValueError("node.json must be an object")
    for k in ("name", "version", "displayName", "runtime"):
        if not m.get(k):
            raise ValueError(f"node.json is missing '{k}'")
    if not NAME_RE.match(m["name"]):
        raise ValueError("name must be lowercase letters, digits or _ (2 to 41 chars)")
    if not VERSION_RE.match(m["version"]):
        raise ValueError("version must look like 1.0.0")
    if m["runtime"] not in RUNTIMES:
        raise ValueError(f"runtime must be one of {sorted(RUNTIMES)}")
    for side in ("inputs", "outputs"):
        seen = set()
        for p in m.get(side, []):
            if not p.get("name") or p.get("type") not in PORT_TYPES:
                raise ValueError(f"each {side} port needs a name and a type from {sorted(PORT_TYPES)}")
            if p["name"] in seen:
                raise ValueError(f"duplicate {side} port '{p['name']}'")
            seen.add(p["name"])
    keys = set()
    for f in m.get("config", []):
        if not f.get("key") or f.get("type") not in CONFIG_TYPES:
            raise ValueError(f"each config field needs a key and a type from {sorted(CONFIG_TYPES)}")
        if f["key"] in keys:
            raise ValueError(f"duplicate config key '{f['key']}'")
        keys.add(f["key"])
        if f["type"] == "select" and not f.get("options"):
            raise ValueError(f"select field '{f['key']}' needs options")
    r = m.setdefault("retry", {})
    r.setdefault("maxAttempts", 3)
    r.setdefault("intervalSeconds", 10)
    r.setdefault("backoffRate", 4)
    if not (1 <= int(r["maxAttempts"]) <= 10):
        raise ValueError("retry.maxAttempts must be 1 to 10")
    if not (0 <= int(r["intervalSeconds"]) <= 900):
        raise ValueError("retry.intervalSeconds must be 0 to 900")
    m.setdefault("timeoutSeconds", 840 if m["runtime"] == "lambda" else 3600)
    if m["runtime"] == "lambda" and int(m["timeoutSeconds"]) > 840:
        raise ValueError("lambda nodes can run at most 840 seconds; use runtime 'worker' for longer jobs")
    m.setdefault("inputs", [])
    m.setdefault("outputs", [])
    m.setdefault("config", [])
    m.setdefault("category", "Other")
    m.setdefault("description", "")
    return m
