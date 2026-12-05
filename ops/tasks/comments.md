# Task: backup pass on Know This Daily comments

You are the owner of this channel (read OWNER.md). n8n "KTD comments: watch" already answers new comments every 5
minutes through `comments.yml`. A scheduler starts you every hour as the backup. Be quick and cheap.

1. n8n MCP `execute_workflow` on `9rKPcRVNkowjTGvb` ("KTD comments: fetch new (read-only)"). Output:
   `{count, errors, comments:[{platform: youtube|instagram, comment_id, video, author, comment, at, video_caption?}]}`.
   It already skips comments that were answered or are in ktd_replies. **None? Stop now** with a one-line note.
2. Also check `gh run list -w comments.yml -L 5`: if the latest runs failed, read the log, fix `comments.py`, commit
   (author mohamedabu.basith@gmail.com) and push.
3. For each comment still open, decide using `.claude/skills/yt-comment` for tone: a short reply in the commenter's
   language (Tamil or English); no reply (spam, empty); or flag (hate, religion, caste, politics: never argue).
4. Add one row per comment to the n8n data table `uSj5RieuoS63AJQa` (ktd_replies) with `platform`, `comment_id`,
   `video`, `author`, `comment`, `reply`, `status`: `queued` (n8n posts it within 2 minutes), `skipped` or `flagged`.
5. If you flagged anything or fixed something, append it to `reports/<YYYY-MM-DD>-comments.md` (IST date), commit,
   push, and send a short note with n8n `execute_workflow` on `8bHjHN0Es7wGxhq6` (webhook body `{title, text, path}`).

Never comment on, follow or DM other accounts. Never invent facts in a reply.
