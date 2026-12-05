#!/usr/bin/env bash
# One-time setup of this repo inside Codeman (safe to run again). From Codeman's shell:
#   git clone https://github.com/mohamedabubasith/know-this-daily-render ~/channels/know-this-daily-render
#   bash ~/channels/know-this-daily-render/ops/setup.sh
# Needs N8N_MCP_URL and N8N_MCP_TOKEN in the container's environment (set in Coolify).
set -euo pipefail
export PATH="/opt/codeman-cli/bin:$HOME/.local/bin:$PATH"  # Codeman keeps the agent CLIs here
# n8n MCP access: Coolify env, or the files the owner's setup popup wrote on the server.
for v in N8N_MCP_URL N8N_MCP_TOKEN; do
  f="$HOME/.config/$(echo "$v" | tr 'A-Z_' 'a-z-')"
  if [ -z "${!v:-}" ] && [ -f "$f" ]; then export "$v=$(cat "$f")"; fi
done
cd "$(dirname "$0")/.."
chmod +x ops/run.sh

# GitHub: GH_TOKEN from Coolify if set, otherwise a one-time browser login.
if ! gh auth status >/dev/null 2>&1; then
  echo "GitHub login (opens a code to enter at github.com/login/device):"
  gh auth login -h github.com -p https -w
fi
gh auth setup-git

# n8n MCP for Claude Code (user scope, so every repo's jobs can use it).
if [ -n "${N8N_MCP_URL:-}" ] && [ -n "${N8N_MCP_TOKEN:-}" ]; then
  claude mcp remove n8n -s user >/dev/null 2>&1 || true
  claude mcp add --transport http -s user n8n "$N8N_MCP_URL" \
    --header "Authorization: Bearer $N8N_MCP_TOKEN" >/dev/null
  echo "n8n MCP added to Claude Code"
else
  echo "WARNING: N8N_MCP_URL / N8N_MCP_TOKEN not set; jobs cannot reach n8n until they are."
fi

# n8n MCP for OpenCode (the fallback). Reads the same variables at run time, so no secret on disk.
node -e '
  const fs = require("fs"), p = process.env.HOME + "/.config/opencode/opencode.json";
  fs.mkdirSync(require("path").dirname(p), { recursive: true });
  let c = {}; try { c = JSON.parse(fs.readFileSync(p, "utf8")); } catch {}
  c.$schema = "https://opencode.ai/config.json";
  c.mcp = Object.assign(c.mcp || {}, { n8n: { type: "remote", url: "{env:N8N_MCP_URL}",
    headers: { Authorization: "Bearer {env:N8N_MCP_TOKEN}" }, enabled: true } });
  c.permission = Object.assign(c.permission || {}, { edit: "allow", bash: "allow", webfetch: "allow" });
  fs.writeFileSync(p, JSON.stringify(c, null, 2));
  console.log("n8n MCP added to OpenCode");'

if ! claude -p "Reply with OK" --model haiku >/dev/null 2>&1; then
  echo "Claude Code is not logged in yet: run  claude  once in this shell and finish the login."
fi
echo "Setup done for $(basename "$PWD")."
