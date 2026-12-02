# Character video skills

Three Claude Code skills for vertical (1080x1920) cartoon shorts: Claude directs and animates (lip-sync from word
timings, blinks, poses on joints, cuts, captions) on deterministic timelines that HyperFrames (or any renderer that
seeks a GSAP timeline) renders frame-exactly. The characters and backgrounds are artwork drawn once (see below); the
same character looks identical in every video.

| Skill | Style | Example |
|---|---|---|
| `stickfigure-dialogue` | White-head stick figures, face-only acting, office / video-call skits, title pill + word captions | `stickfigure-dialogue/example.html` |
| `stickman-interview` | Dressed stickmen with mitten hands, locked two-shot interview, mic back-and-forth, prop gag, bold caps word captions | `stickman-interview/example.html` |
| `boiling-doodle` | Hand-drawn marker lines that boil on twos, grass/paper textured fills, animal characters, held poses, italic phrases | `boiling-doodle/example.html` |

**Characters are artwork, animated by Claude.** Code-drawn characters cannot reach the drawing quality of the
reference reels (they are made with AI image models), so the skills animate artwork drawn once by an artist or the
user: `character-kit/ARTWORK.md` is the brief to send them, `character-kit/tools/parts2character.py` imports the
exported layers, `character-kit/cutout.js` animates them (lip-sync with the standard 9 mouth shapes, blinks, poses on
pivots), and `character-kit/examples/cutout-demo.html` shows a full scene. The code-drawn characters in each skill
remain as placeholders for drafts.

Shared kit in `character-kit/`: `rig.js` (the character API), `CHARACTERS.md` (the craft rules every skill
follows) and `preview.cjs` (renders frames to look at: `node .claude/skills/character-kit/preview.cjs <html> <outdir>`).

The three styles were studied from reference reels (an office video-call skit, a farm street-interview gag, a
crocodile-and-cat counter scene); the examples use their own drawings, characters and lines.

## Bundled third-party skills (MIT)

- `cartoon-shorts/` from [Matteoikarieth96/cartoon-shorts-skill](https://github.com/Matteoikarieth96/cartoon-shorts-skill):
  complete code-drawn cartoon shorts (5 styles, voice, music, captions, MP4). Its optional OpenAI voice needs your key.
  Used by the Shorts "cartoon" format (shorts/cartoon.py). Local change: engine/render.mjs takes FRAMES=a:b, NOAUDIO=1,
  CRF and PRESET, so one film renders in stretches on several machines.
- `cartoon-motion/` from [Griff2325/cartoon-motion](https://github.com/Griff2325/cartoon-motion): character design,
  the finish recipe for code-drawn characters (cel shadow, rim light, tapered brows, grain), rigging and review.
- `character-body-animation/` from [PuranThapa/character-body-animation-skill](https://github.com/PuranThapa/character-body-animation-skill):
  natural joints, limbs and body language for code-drawn characters.
- `yt-*` (11 skills) from [Jakeschincariol/youtube-agent-skill](https://github.com/Jakeschincariol/youtube-agent-skill)
  (commit a2feb21): YouTube scripts with scored hooks (`/yt-script`), title and thumbnail linting, edit lists, retention,
  Shorts, chapters, SEO, comments, plans, audits and niche outliers. Standard-library Python tools only, no network.
  They read a voice profile at `~/.claude/youtube/voice.md` (template: `yt-script/templates/voice.md`).
Each folder keeps its licence. The character kit's `K.shaded` / `K.brush` apply their techniques to our styles.

## Prior art looked at

The kit is written from scratch, but these open projects shaped it:
- [tinhthanh/character-skill-build](https://github.com/tinhthanh/character-skill-build): agent skill for 2D SVG
  characters on a shared GSAP rig for HyperFrames (the "one skeleton, many characters" idea).
- [OpenMontage svg-character-animation](https://www.skills.sh/calesthio/openmontage/svg-character-animation):
  stable pivots for SVG rigs; here solved by animating `rotate()` on nested joint groups instead of `svgOrigin`.
- [riponcm/CharAI](https://github.com/riponcm/CharAI): character described as data, directed with a short script,
  lip-sync from text.
- [deenukhan/story-animator](https://github.com/deenukhan/story-animator) and
  [mromidev/claude-animated-shorts](https://github.com/mromidev/claude-animated-shorts): Claude skills that draw
  every frame in code (Remotion).
- [msujoy149/consistency-frame](https://github.com/msujoy149/consistency-frame): character registry with reference
  sheets for AI video tools (useful if these characters are later used as references for an AI video model).
