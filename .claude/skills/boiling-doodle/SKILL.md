---
name: boiling-doodle
description: Make a vertical short in the hand-drawn "boiling line" style - thick wobbly marker outlines that re-draw 12 times a second, grass/paper textured fills, cute animal characters (cats, bears, crocodiles...), limited animation with held poses on twos, quiet italic text. Use when asked for a doodle, hand-drawn, sketchy or "paper animation" look, or a video "like @mingdooart".
---

# Boiling doodle (hand-drawn marker animation)

Reference look: two animal characters in a small everyday moment (ordering at a counter, a quick question). The
lines shimmer constantly like redrawn paper animation, fills look like crayon on rough grass paper, and the
characters barely move: eyes, brows and a few held poses carry it.

Read `../character-kit/CHARACTERS.md` first, then this file. Working example: `example.html` (9 s, 3 shots).

## The look

| Part | Spec |
|---|---|
| Lines | Marker ink `#151515`, width 10-11 at 1080 px, round caps and joins, slightly uneven. ALL line art (characters and the room) goes inside a group with `filter="url(#boil)"`. |
| The boil | `K.doodleDefs(svg)` creates the filter; `K.boil(tl, boilTurb, D, 12, 3)` steps its noise seed every 1/12 s through 3 drawings. Amplitude 6-8 px (`boilAmp`): visible shimmer, shapes never melt. |
| Fills | Flat muted colours with texture: `filter="url(#texGrass)"` (streaky fibre) or `url(#texPaper)` (speckle). The texture is on the fill only, never on the ink (edges stay black). Leave small gaps where a fill does not quite reach the line (no-outline patches: `{ w: 0 }`). |
| Palette | Grass green ground `#6f8c48`, olive/brown animals `#8a7a5c`, off-white `#f2efe6`, ONE acid accent (`#c9de3c` apron, a cup band, a light patch) and one small pure colour (a blue screen). |
| Characters | Simple silhouettes with personality: tall flat bear/crocodile with tiny vertical-line eyes, round cat with huge pale-blue eyes and a highlight dot. Faces small on big bodies. |
| Worlds | Rooms are a few marker lines in one-point perspective over the textured background; furniture as outlines with darker textured fills. Very little detail. |
| Text | Thin light italic sans (Helvetica Neue Light Italic, Avenir), cream `#f2efd8` with a soft shadow, a whole short phrase that fades in and out. Top for the setup, bottom for replies. |

## Build the characters

`doodle.js` gives the primitives and two example characters:
- `Doodle.shape(g, d, fill, { tex: 'grass' | 'paper' | null, w })`: textured fill + marker outline from one path.
- `Doodle.line(g, d, w)`: a marker stroke.
- `Doodle.Bear(parent, { x, y, scale })` → `{ headJ, eyes, brows, mouth, arm, fore }`; `Doodle.bearEyes(tl, b,
  'calm' | 'side' | 'wide' | 'closed', t)`.
- `Doodle.Cat(parent, { x, y, scale })` → `{ headJ, eyes, paw }`; `Doodle.catLids(tl, c, 0..1, t)`,
  `Doodle.catLook(tl, c, dx, dy, t)`.
New animals follow the same recipe: body path, head on a `K.joint`, ears/snout as `shape()`s, a `face` group with
eyes that are rewritten (`d`) per state, brows on small joints, one arm or paw on joints for the held poses.
Each character group carries `filter="url(#boil)"`.

## Direct the scene

1. **Limited animation.** Poses change on twos and then HOLD: every joint move uses
   `K.turn(tl, j, angle, dur, t, K.stepsEase(dur, 12))`. Moves are small (5-15 degrees) and short (0.1-0.25 s).
   Most of the time nothing moves except the boil.
2. Acting is eyes first: a glance away (`side`), a slow blink in three steps (lid 0.45 → 1 → 0.45 → 0, 0.1 s
   apart), half-lidded unimpressed eyes, brows tilting worried (inner ends up) or annoyed (inner ends down).
3. Shots: close-up of the one with the problem (text on top), close-up of the other reacting, then a wide shot of
   the place with the reply text at the bottom. Hard cuts.
4. One small repeated action can carry a wide shot (typing on a register, sipping through a straw): alternate two
   poses every 0.33 s.
5. Text phrases: fade in 0.25 s, hold, fade out 0.2 s; never word by word.

## Check

Preview the shots (`--times`) and a boil strip (`--strip 2.0:12`): neighbouring frames must differ slightly in
every line, while shapes stay put. Style-specific: no ink line carries the texture, the accent colour appears once
or twice per shot only, held poses really hold (no smooth drifting), text never sits on a face.
