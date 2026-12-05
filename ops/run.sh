#!/usr/bin/env bash
# Run one owner task unattended: Claude Code first, OpenCode's free model if Claude fails
# (usage limit, outage, crash). Started by Codeman cron jobs as shell sessions, so the
# output shows live in the job's tab.
#
# Usage: ops/run.sh <task> [claude-model]     task = file name in ops/tasks/ without .md
set -uo pipefail
export PATH="/opt/codeman-cli/bin:$HOME/.local/bin:$PATH"  # Codeman keeps the agent CLIs here
# n8n MCP access: Coolify env, or the files the owner's setup popup wrote on the server.
for v in N8N_MCP_URL N8N_MCP_TOKEN; do
  f="$HOME/.config/$(echo "$v" | tr 'A-Z_' 'a-z-')"
  if [ -z "${!v:-}" ] && [ -f "$f" ]; then export "$v=$(cat "$f")"; fi
done
cd "$(dirname "$0")/.."
task="${1:?usage: ops/run.sh <task> [claude-model]}"
model="${2:-sonnet}"
file="ops/tasks/$task.md"
[ -f "$file" ] || { echo "No task file $file"; exit 2; }

git pull -q --rebase --autostash || echo "git pull failed; working on the local copy"

mkdir -p "$HOME/ops-logs"
find "$HOME/ops-logs" -name '*.log' -mtime +14 -delete 2>/dev/null
log="$HOME/ops-logs/$(basename "$PWD")-$task-$(date +%F-%H%M).log"
prompt="Read $file and do it now. You run unattended from a scheduler: never wait for an answer, decide yourself."

# Print Claude's stream as readable lines: its text, each tool it calls, and the result.
show() {
  node -e '
    const rl = require("readline").createInterface({ input: process.stdin });
    rl.on("line", (l) => {
      let m; try { m = JSON.parse(l); } catch { return console.log(l); }
      if (m.type === "assistant") for (const c of m.message.content || []) {
        if (c.type === "text") console.log(c.text);
        if (c.type === "tool_use") console.log("-> " + c.name + " " + JSON.stringify(c.input).slice(0, 200));
      }
      if (m.type === "result") console.log("== result: " + (m.is_error ? "error " : "ok ") + String(m.result || "").slice(0, 500));
    });'
}

echo "== $(date '+%F %T') $task with Claude ($model)" | tee -a "$log"
claude -p "$prompt" --model "$model" --dangerously-skip-permissions \
  --output-format stream-json --verbose 2>&1 | show | tee -a "$log"
rc=${PIPESTATUS[0]}
if [ "$rc" -eq 0 ] && ! tail -n 5 "$log" | grep -qiE 'usage limit|limit reached|rate limit|result: error'; then
  exit 0
fi

oc_model="${OPENCODE_MODEL:-opencode/deepseek-v4.1-flash-free}"
echo "== Claude did not finish (exit $rc); falling back to OpenCode ($oc_model)" | tee -a "$log"
opencode run -m "$oc_model" "$prompt" 2>&1 | tee -a "$log"
exit "${PIPESTATUS[0]}"
