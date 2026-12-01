---
name: boiling-doodle
description: Make a vertical short in the hand-drawn "boiling line" style - thick wobbly marker outlines that re-draw 12 times a second, grass/paper textured fills, cute animal characters (cats, bears, crocodiles...), limited animation with held poses on twos, quiet italic text. Use when asked for a doodle, hand-drawn, sketchy or "paper animation" look, or a video "like @mingdooart".
---

# Boiling doodle (hand-drawn marker animation)

Reference look: two animal characters in a small everyday moment (ordering at a counter, a quick question). The
lines shimmer constantly like redrawn paper animation, fills look like crayon on rough grass paper, and the
characters barely move: eyes, brows and a few held poses carry it.

Read `../character-kit/CHARACTERS.md` first, then this file. Working example: `example.html` (9 s, 3 shots).

## Characters come from artwork (use this first)

The characters and backgrounds are ARTWORK drawn once (by an artist or the user), animated by you. Look for
`assets/characters/<name>/character.json` and `assets/backgrounds/` in the project:
- load a character with `Cutout.load(group, json, "assets/characters/<name>/", { x, y, scale })` (script
  `../character-kit/cutout.js` after `rig.js`); animate joints with `K.turn(tl, ch.joints.<part>, deg, dur, t)`,
  faces with `Cutout.talk / eyes / brows / mouth / blinks`. Full example: `../character-kit/examples/cutout-demo.html`.
- backgrounds: `<image href="assets/backgrounds/<shot>-bg...">` behind the cast group, `<shot>-fg.png` in front.
- if the art is missing or incomplete, tell the user exactly which layers are needed (`../character-kit/ARTWORK.md`
  is the brief to send their artist) and use the code-drawn character below only as a labelled placeholder draft.
- new art arrives as exported layers: `python3 ../character-kit/tools/parts2character.py <layers> assets/characters/<name>`.

Everything below (look, framing, timing, acting) applies to artwork characters too: it is the direction of the style.

## The look (measured from the reference, 1080x1920)

| Part | Spec |
|---|---|
| Lines | Near-black marker `#0f0f0f`, ~19 px on a close-up and ~8 px in a wide shot (lines scale with the drawing), round caps and joins, rough inked edges. ALL line art (characters and the room) sits in a group with `filter="url(#boil)"`. |
| The boil | `K.doodleDefs(svg, { boilAmp: 6, boilFreq: "0.02", roughAmp: 3.5 })` builds the filter (slow wobble + fine static roughness); `K.boil(tl, boilTurb, D, 12, 3)` steps the wobble every 1/12 s through 3 drawings. |
| Ground | Muted olive `#7a8a52` with the `#texGrass` streak filter, then a straw-fibre overlay (`fill="url(#straw)"`, 600+ short light `#b9c28f` and dark `#43502c` strokes, mostly near-vertical). Everything sits on this "grass paper". |
| Fills | Flat muted colour + the finer straw overlay (`url(#strawFine)`): greyish olive-brown animals `#8e896c`, darker counters `#55623a`, brown `#5c5446`. White fur uses the speckle texture (`#texPaper`) instead. ONE acid accent `#c5d93f` (strap/apron, window light) and one small pure colour (a blue screen). |
| Faces | Small solid ink ovals for eyes with a short lower-lid tick, thick brow strokes that tilt to act, dot nostrils, small outlined teeth. Cats: big pale-blue eyes with black pupils and a white highlight, pink nose, thin whiskers, lids for blinks. |
| Worlds | A room is a few marker lines in one-point perspective over the grass paper, a brighter accent patch for window light, furniture as outlines with darker textured fills. |
| Text | Thin light italic sans (Helvetica Neue Light Italic / Avenir), cream `#f2efd8`, soft shadow, whole short phrases that fade in and out; top for the setup, bottom for replies. |

## Placeholder characters (code-drawn, for drafts only)

`doodle.js` gives the primitives and two example characters:
- `Doodle.shape(g, d, fill, { tex: 'straw' (default) | 'paper' | null, w })`: fill + texture + marker outline from one path.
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
