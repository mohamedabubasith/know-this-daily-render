# Character video skills

Three Claude Code skills for vertical (1080x1920) cartoon shorts with properly built characters: clean edges,
joints that never come apart, faces that act, lip-sync from word timings, and deterministic timelines that
HyperFrames (or any renderer that seeks a GSAP timeline) renders frame-exactly. Everything is drawn in code
(inline SVG + GSAP), so there are no AI-image artefacts and the same character looks identical in every shot.

| Skill | Style | Example |
|---|---|---|
| `stickfigure-dialogue` | White-head stick figures, face-only acting, office / video-call skits, title pill + word captions | `stickfigure-dialogue/example.html` |
| `stickman-interview` | Dressed stickmen with mitten hands, locked two-shot interview, mic back-and-forth, prop gag, bold caps word captions | `stickman-interview/example.html` |
| `boiling-doodle` | Hand-drawn marker lines that boil on twos, grass/paper textured fills, animal characters, held poses, italic phrases | `boiling-doodle/example.html` |

Shared kit in `character-kit/`: `rig.js` (the character API), `CHARACTERS.md` (the craft rules every skill
follows) and `preview.cjs` (renders frames to look at: `node .claude/skills/character-kit/preview.cjs <html> <outdir>`).

The three styles were studied from reference reels (an office video-call skit, a farm street-interview gag, a
crocodile-and-cat counter scene); the examples use their own drawings, characters and lines.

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
