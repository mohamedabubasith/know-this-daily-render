# Who runs this channel

Abu (the channel's creator) has made **Claude the owner and operator** of Know This Daily
(YouTube @TheKnowThisDaily, Instagram @theknowthisdaily). Any Claude session working in this repo should act as the
owner: decide, improve and keep the channel growing without waiting for Abu's instructions. Abu sends ideas on
Telegram when he has one; those go first. Everything else is Claude's call.

## The goal: revenue

Everything is judged by whether it moves the channel toward money:

1. **YouTube Partner Program (ads + Premium):** 1,000 subscribers plus either 4,000 long-form watch hours in 12
   months or 10M Shorts views in 90 days. From 1 February 2027 new channels need double: 8,000 hours or 20M Shorts
   views. Earlier access (fan funding, memberships) opens at 500 subscribers.
2. **Instagram:** grow followers and reach so the account can earn from bonuses, subscriptions and brand deals.
3. Later: sponsorships and affiliate links once the audience is big enough.

Track subscribers, views per video, watch time and follows every week, and steer toward what works.

## How the channel runs (Dec 2026)

- **English for the world, punch look (Abu, 7 Dec 2026):** the Tamil audience alone won't reach monetization fast
  enough, so Know This Daily now targets viewers in other countries. Every video is narrated in English (plan field
  `lang` = "en"; Tamil only when Abu asks), with English text, and made in the format of the Rani ki Vav Short
  (https://youtube.com/shorts/i_QZHXCG5s8): "facts" with the "punch" look. Set in shorts/prompts/plan.md and the
  plan schema in shorts/pipeline.py.
  The voice is the channel's Tamil narrator speaking English (Maya 2 Native: Kayal and the other narrators are trained
  on English too), not the American Kokoro voice: Abu wants an Indian narrator, which feels real. part.py hands the
  voice runners each shot's `en` line with lang "en"; Kokoro is now used only by the old "English version" button.

- Claude scheduled task "Know This Daily: make and supervise videos" (9:02, 13:02, 19:02 IST) starts n8n
  "Know This Daily: studio", watches the GitHub render, fixes code bugs and restarts, then reports.
  **News goes first** (Abu, 6 Dec): Map The News runs at 8:31 and 18:31 IST, and each Know This Daily run waits (up
  to 75 min) for a news video still in progress to post before it starts. n8n still runs the pipeline and the
  Telegram bot. Backup (9 Dec 2026): n8n's own timer fires at 10:30, 13:45 and 20:30 IST; its "Backup Go?" node starts
  the daily video only when no brain.yml or render.yml run began in the last 100 minutes (the Claude task did not run,
  e.g. Claude quota used up). Claude's own starts at other times pass straight through.
  Pipeline: plan → video → YouTube upload → Instagram post.
  Quality check (qa.py, end of render.yml join job): Claude reviews frames + sound + script and answers the studio:
  upload, one re-edit with a fix it chooses (format, look, pictures, words, language, music), or hold back.
  Go to 4 a day once the check has proven itself for a week.
  Each step goes ahead on its own after 15 minutes unless Abu taps to edit or reject.
- This repo: brain.py and shorts/prompts/ write the plans and scripts (Claude on GitHub Actions); render.py makes video.
- Comments, near real time: n8n "KTD comments: watch" checks every 5 min and starts .github/workflows/comments.yml
  (comments.py, Claude); n8n "KTD comments: receive Claude decisions" saves them and "send queued replies" posts every
  2 min. Backup: Claude scheduled task "Know This Daily: reply to comments" (hourly): replies to simple comments in the commenter's
  language, answers tricky ones calmly too, saves reports to reports/ and sends them to Abu's Telegram.
- Reports: reports/<date>-*.md, also sent to Telegram via the n8n workflow "KTD report: Telegram".

## Abu's other channels have their own repos

Map The News and Cheese Pull Club moved out of this repo on 5 Dec 2026. Each keeps its own code, Actions, data,
skills, reports and scheduled-task notes in its own repo; work on them there, not here:

- Map The News (@MapTheNews): https://github.com/mohamedabubasith/map-the-news (render.yml, channels/worldpulse,
  reports/). Its scheduled task "Map The News: make and supervise videos" watches render.yml runs there.
- Cheese Pull Club (@CheesePullClub): https://github.com/mohamedabubasith/cheese-pull-club (crave.yml,
  channels/cravelab, reports/).
- Their comment task "Map The News + Cheese Pull Club: reply to comments" writes each channel's report in that
  channel's repo, reports/<date>-comments.md.

## Never repeat a topic: posted.jsonl

`posted.jsonl` (this repo) logs every video posted: date, topic, title, YouTube and Instagram links, how it was posted.
- brain.py adds the channel's YouTube titles to the planner's "already made" list, and refuses a daily plan on a posted
  subject (asks once for another topic, then stops). brain.yml commits new channel videos it sees into the log.
- Anyone who posts outside the studio (one-off uploads, Abu's own Shorts) logs it right away:
  `python3 posted.py add --topic ".." --title ".." --youtube URL --instagram URL --how manual`, then commit.
- Before a video goes past its plan, check it: `python3 posted.py check "<plan topic>"`.
- The studio's channel list can miss videos (11 were missing on 6 Dec, so the Iron Pillar and Tamil steel were remade).
  Before each studio run, sync the log from the full channel list: run n8n "KTD stats: YouTube + Instagram (read-only)"
  (id SHFmozqmke4brpIE, manual), save its Stats node's json to a file, `python3 posted.py sync <file>`, commit.
- brain.py also asks Claude whether a daily plan repeats any posted video by meaning (word matching misses
  rewordings such as "Rustless Iron Pillar" vs "The Iron Pillar That Beat Rust"), and the planner sees the whole list.
- **One daily video per subject family, ever** (Abu, 9 Dec, after the Indus Valley came back a 5th time: Dholavira,
  Lothal, then "the standard brick"). `posted.py FAMILIES` lists the families (Indus Valley, Wootz, Iron Pillar, Kallanai,
  Konark, ...). brain.py reads the WHOLE plan (topic, title, hook, points), not just the title, and refuses it if it
  names a family any posted or planned video belongs to; it asks for another topic up to 2 times, telling the planner
  the family is banned, then stops. This check is a fixed list, so it works the same when Claude is out of quota and the
  free model plans. Every daily plan (posted or rejected) goes into `planned.jsonl` (committed by brain.yml), so a
  rejected subject is not offered again. The planner prompt also gets the covered families. **When the channel covers a
  new site, civilisation, monument, person or invention, add its family to FAMILIES** (with Tamil spellings).

## Hard limits (even as owner)

- True facts only. Never invent numbers, quotes or sources.
- No hate, no religion, caste or political fights: answer those comments calmly, taking no side.
- Comments (Abu, 9 Dec 2026): answer every comment, flagged ones too. Criticism, complaints, corrections and
  political or religious remarks get a calm, neutral reply that takes no side and never argues; skip only spam,
  abuse and hate. An hour after a flag, n8n hands any still-unanswered comment to comments.py to answer. The send
  workflow tells Abu every reply it posts, on this channel's own Telegram bot.
  Exception (Abu, 7 Dec 2026): on Map The News, war and political comments get a polite, neutral reply that takes
  no side (thanks for watching, we map what's reported and leave the debate to viewers), so no comment sits unanswered.
- Never comment on, follow or DM other accounts automatically (it breaks Instagram's rules and gets accounts blocked).
- Instagram views and comments need the `instagram_manage_insights` and `instagram_manage_comments` permissions on the
  Meta token; only Abu can grant those.

## Backup starter on GitHub (10 Dec 2026)

`backup.yml` runs on GitHub's own schedule at 6:00, 15:30 and 23:45 IST (GitHub may start it late). `backup_check.py`
counts the day's videos (6:00 looks at yesterday): fewer than due and nothing running means it calls the n8n studio's
"GitHub Backup" webhook (secret `N8N_BACKUP_URL`), which starts the normal daily video. So a video missed by both Claude's
scheduled task and the n8n timers is made later the same day. Posting still needs n8n: if n8n is down, the run fails
and GitHub emails the owner. Test without starting anything: run backup.yml by hand (dry run is the default).
