---
name: stickfigure-dialogue
description: Make a vertical short in the "white-head stick figure" comedy style - smooth thick black lines, round white heads, single-line bodies, faces that do the acting (lip-sync, blinks, brows), office/video-call situations, a title pill on top and word-by-word captions. Use when asked for a stick-figure dialogue or relatable office/workplace skit, or a video "like @theaifilmmaker".
---

# Stick-figure dialogue (white heads, face acting)

Reference look: a two-person workplace skit. One person is a big close-up on a laptop screen (pink wall, keyboard in
the foreground); the other sits at a desk in a warm room with window light. Cuts between them carry the dialogue.
Almost all motion is in the faces.

Read `../character-kit/CHARACTERS.md` first (edges, joints, acting, timing rules), then this file. A complete
working example is `example.html` (5 shots, 12.5 s): copy its structure.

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
| Pen | Screen-constant ink `#141414`: body/limbs 10 px (8.5 in wide shots), head and hair outline 7.5 px, face lines 5 px. Round caps everywhere. |
| Heads | Circles. Her: white. Him: shaded grey, light from the upper right (`headFill: ['#c9c9cd', '#86868c']`). Close-up/medium head R 228-230 px; wide R ~123 px. |
| Bodies | One line from chin to hip; arms leave it just under the chin (+113 head units); limbs are thin lines, hands small ink blobs, feet short strokes. No clothes. Seated: thigh horizontal, shin nearly vertical, hands resting on the knees with elbows dropped back (IK, bend -1). |
| Faces | Turned toward the other person: features shifted (`shiftX` -30 for her facing left, +64 for him facing right). Black oval eyes (her rx 8.7 / ry 11.5 units with three lashes; him 6.6 / 10), thin arched brows (her) or thick short brows (him, 9 px), mouth shapes with grey lips on her (`lips: '#a3a3a6'`), white teeth when talking. |
| Hair | White centre-parted bob: M-shaped fringe from the parting to the temples, straight side curtains to +116 units, grey shadow on the inner lower curtains. |
| Headset | Dark grey band over the top, ear cup(s) with an inner lighter pad, thin black boom to a black mic BESIDE the mouth. Front-facing: both cups at ±98 units. Head turned to profile: one cup inside the outline toward the back (`cupX: 64, bandRot: -28`). |
| Call close-up | Beige wall above a dark laptop bezel (y 342-368), pink screen with pink-on-pink shelf and picture, thick dark bottom bezel (y 1392-1520) carrying the call buttons (blue mic, grey camera, teal, orange, red hang-up), grey keyboard deck in perspective with key letters and a trackpad. Her head centre (537, 861), R 230. |
| Room wide | Corner of a tan room (back wall + side wall in perspective, thin brown outlines, slight blur), window on the side wall with sky and a tree, blue poster, bookshelf, grey-beige floor with a rug and sunlight patches, soft light beams. Wooden chair behind him, desk with a laptop showing the pink call. His head centre (367, 840), R 123. |
| Medium | Same room pushed in: window top right, chair post at the left edge, desk edge on the right. Head centre (510, 750), R 228. |
| Text | Black rounded title pill, top 360, width 768, 66 px medium, same for the whole film. Captions: 2-3 word lowercase phrases, white 68 px semibold with a thick black edge, centred at y ~ 1550. |

## Placeholder characters (code-drawn, for drafts only)

```js
const her = StickPerson(group, { x: 537, y: 861, R: 230, hair: "bob", lashes: true, lips: "#a3a3a6", headset: "right", cups: 2,
  face: { shiftX: -30, eyeDX: 32, eyeY: -10, rx: 8.7, ry: 11.5, mouthY: 58, mouthW: 92, brows: { y: -42, w: 22, px: 4.5 } },
  arm: [140, 118], arms: { l: [27, -2], r: [-27, 2] } });
const him = StickPerson(group, { x: 367, y: 840, R: 123, lw: 8.5, ow: 6, headFill: ["#c9c9cd", "#86868c"],
  headset: "left", cupX: 64, bandRot: -28, face: { shiftX: 64, eyeDX: 20, rx: 6.6, ry: 10, mouthW: 44, brows: null },
  torso: 280, lean: 3, seated: true, arm: [190, 180], leg: [190, 262], legs: { l: [-85, 84], r: [-86, 94] } });
```
`StickPerson(parent, o)` (in `person.js`): `x, y` is the HEAD CENTRE on screen, `R` the head radius in px; the
body is laid out in head units below it. Returns `{ root, body, headJ, face, arms: {l, r}, legs: {l, r} }`.
Draw the same person once per shot size with the measured head size; the pen stays the same automatically.

## Direct the scene

1. Write the dialogue as word timings `[word, start, end]` (from the voice track's timestamps, or by ear at ~3
   words/s). Every beat below hangs off these times.
2. Plan shots as hard cuts: `[shotGroup, start, end]`; cut on the speaker change, about 0.2 s before their first
   word. Typical pattern: A close-up (setup) → B wide (reaction pause) → C medium (question) → A close-up (punchline)
   → C medium (deadpan hold, 1-1.5 s).
3. Lip-sync every line: `K.talk(tl, face, words, restShape)`. The rest shape is the character's mood (`smile`,
   `flat`, `grin`).
4. Act with the face: `K.eyes` (`happy` closes with the grin, `half` for disappointment, `wide` for hope), `K.brows`
   (`up`, `skeptic`, `angry` for the deadpan), small head turns `K.turn(tl, p.headJ, ±4..6, 0.25, t)`. One clear
   expression change per line, on its key word.
5. One body gesture per punchline at most: a hand coming up into frame on the explaining line
   (`K.pose(tl, arm, 115, -95, 0.35, t, "back.out(1.6)")`), then small beats, then back.
6. Blinks between beats (`K.blinks`), a 2-3 degree head sway on the close-up speaker (`K.sway`).
7. Captions: `K.wordCaptions(tl, captionBox, allWords)` with the CSS from the example.

## Check

`node ../character-kit/preview.cjs your.html snaps --times <one per shot + each punchline>` and read `snaps/sheet.png`
against the checklist in CHARACTERS.md. For this style also check: the mic sits beside the mouth, the title pill
never covers a face (move the head down if it does), the deadpan shot really holds still except one slow blink.
