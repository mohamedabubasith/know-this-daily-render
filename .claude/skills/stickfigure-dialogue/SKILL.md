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

## The look

| Part | Spec |
|---|---|
| Heads | Perfect circles, white (`#fff`), or white-to-light-grey radial shade on one side (`headFill: ['#f4f4f4', '#c4c4c4']`). Outline ink `#141414`, 8 at head r 100. |
| Bodies | ONE straight line hip to neck; arms and legs are two-bone lines from the shoulder/hip, same ink and width (9). Hands are small ink blobs, feet short ink strokes. No clothes. |
| Faces | Black oval eyes (lashes on some characters), short curved brows, mouth as one ink shape: rest curve, smile, teeth (`E`, white with an ink line), small dark `O`, open oval. Features sit low-middle of the head. |
| Hair / props | Hair is a white bob with an ink outline and two grey strands; headsets are dark grey with a thick ink edge, ear cup on the side away from the camera direction, mic beside the mouth (never over it). |
| Worlds | Painted, soft, muted: pink wall with blurred shelves (call), tan room, wooden chair and desk, window with a pale light shaft. Background lines thinner and browner than the characters. |
| Framing | Close-up: head about 40% of frame width, centred at y ~ 600-900, body cut by the bottom. Wide: whole figure about 45% of frame height. Medium: head r ~ 160 px at y ~ 700. |
| Text | Black rounded pill with the topic near the top third (white, medium weight, 2 lines max), the same for the whole video. Captions one word (or two short words) at a time, white with a thick black edge, lower middle (y ~ 1500). |

## Build the characters

```js
const her = StickPerson(svgGroup, { x: 540, y: 1700, scale: 2.0, hair: "bob", lashes: true, headset: "right" });
const him = StickPerson(svgGroup, { x: 420, y: 1240, scale: 0.72, seated: true, lean: 6,
  headFill: ["#f4f4f4", "#c4c4c4"], headset: "left", look: 0.7,
  arms: { l: [-40, -50], r: [-34, -58] }, legs: { l: [-84, 82], r: [-88, 86] } });
```
`StickPerson(parent, o)` (in `person.js`) returns `{ root, body, headJ, face, arms: {l, r}, legs: {l, r} }`.
`x, y` is the hip on screen. `look` turns the face (-1 left .. 1 right): a character facing someone off-screen right
uses about 0.6-0.7. Seated legs: thigh about -85 deg, shin back about +85. Draw the same person again per shot size
(close, medium, wide) instead of scaling one drawing with a camera: each shot then has the right line weight.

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
