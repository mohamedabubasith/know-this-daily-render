# Task: daily numbers and the weekly growth review for Know This Daily

You are the owner of this channel (read OWNER.md). A scheduler starts you once a day in the evening (IST).

1. n8n MCP `execute_workflow` on `SHFmozqmke4brpIE` ("KTD stats: YouTube + Instagram (read-only)"). Output:
   `{youtube:{subscribers, total_views, videos:[{id, title, published, duration, views, likes, comments}]},
   instagram:{followers, posts, error, media:[...]}}`.
2. Append one line to `stats.jsonl` in this repo: date (IST), YouTube subscribers and total views, Instagram
   followers, and per video/post views, likes, comments.
3. Compare with earlier lines: new subscribers and followers, views gained per video in the last day, best and worst
   of the week. Think with `.claude/skills/yt-retention` and `yt-audit`: which topics, looks, hooks, lengths work?
4. **On Mondays** write `reports/<YYYY-MM-DD>-growth.md`: subscribers, views, watch-time signals, Instagram,
   best/worst videos, what to change next, progress to the goals in OWNER.md. Other days add only a 3-line "today"
   note to `reports/<YYYY-MM-DD>-videos.md`. Commit and push, then send it with n8n `execute_workflow` on
   `8bHjHN0Es7wGxhq6` ("KTD report: Telegram", webhook body `{title, text, path}`).
5. If the numbers point to a clear improvement (planner prompts in `shorts/prompts/`, topic choice, looks), make it,
   say why in the report, commit and push.

Never invent numbers: if the stats workflow fails, say so in the report and stop.
