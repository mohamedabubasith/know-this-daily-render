---
name: stickman-interview
description: Make a vertical short in the "dressed stickman" comedy style - big beige round heads with dot eyes, clothes over stick bodies, black mitten hands and shoes, a locked two-shot (street interview, two people talking), a microphone or prop gag, and one bold italic caps word on screen at a time. Use when asked for a stickman interview or two-character gag video, or one "like @mrstickman_1".
---

# Dressed stickman interview (locked two-shot, prop gags)

Reference look: an interviewer with a microphone and an interviewee standing side by side in a soft painted place
(farm, street, office). The camera never moves. The comedy is the dialogue rhythm, the mic going back and forth,
deadpan faces and one prop gag (pixel sunglasses dropping in).

Read `../character-kit/CHARACTERS.md` first, then this file. Working example: `example.html` (13 s farm interview).

## The look

| Part | Spec |
|---|---|
| Heads | Big circles (r 100 in character units, about 10% of frame width on screen), beige skin `#ece4c6`, ink outline 7. |
| Faces | Small black oval dot eyes, short thin brows, small mouth shapes. Expressions are tiny changes: one brow up, half-closed eyes, a flat mouth. |
| Bodies | Stick neck; clothes are flat shapes with an ink edge: a T-shirt trapezoid with short sleeves, overalls with bib, pocket and straps, trousers covering the whole leg. Bare forearms are ink sticks. |
| Hands / feet | Black mitten hands (palm + thumb on the inner side), black rounded shoes pointing outward. |
| Props | Handheld mic (dark grey head, ink outline) inside the hand group; gag props like pixel sunglasses (`StickmanProps.pixelShades`). |
| World | Soft painted, low contrast, slight blur: pale sky, hills, a barn or buildings, a fence, simple animals or extras with idle loops. Grass tufts as light strokes on the ground. |
| Framing | Locked wide two-shot: both full body, feet at y ~ 1500-1520, heads at y ~ 700-760, characters at x ~ 290 and ~ 800, a mid-ground subject (cows, a car, a shop) between and behind them. Lots of calm sky on top is part of the style. |
| Text | One word at a time, UPPERCASE, heavy italic (Montserrat 800 italic or similar), white with a thick dark edge, centred around y 1200-1250, a small pop on each word. |

## Build the characters

```js
const host = Stickman(group, { x: 290, ground: 1520, scale: 1.08, shirt: "#86bde0", pants: "#283141", look: 0.45 });
const guest = Stickman(group, { x: 800, ground: 1520, scale: 1.08, shirt: "#8a5a3a", overalls: "#4d6684", look: -0.45 });
const mic = StickmanProps.microphone(host.hand("r"), 0);
```
`Stickman(parent, o)` (in `person.js`) returns `{ root, body, headJ, hc, face, arms, legs, hand(side), local(X, Y),
shoulder(side) }`. The two face each other with `look` ±0.45. Give each character one clear colour story (blue tee,
brown shirt + denim overalls) so they read apart at a glance.

## Direct the scene

1. Script as alternating lines with word timings. Interview rhythm: question 1-1.5 s, 0.4-0.5 s gap, short answer,
   repeat; the joke lands on a repeated answer pattern that breaks (or repeats one time too many).
2. **The mic follows the speaker.** 0.4 s before each line, move the interviewer's mic hand with IK:
   `K.reach(shoulder, L1 120, L2 118, target, bend -1)` to a point beside the speaker's mouth (example `micTo`).
   Own mouth: hand just below and in front of the chin; guest: hand between them at chest height.
3. Lip-sync every line with `K.talk`; the speaker gives a small head nod (2-3 degrees) on their last word.
4. The guest's attitude is the brows: `skeptic` from the first answer, a flat mouth before the punchline.
5. Prop gag before the punchline word: the sunglasses fall into place in steps
   (`tl.to(shades, { y: 0, duration: 0.6, ease: "steps(6)" }, t)`) and stay. A self-referencing gesture (hand to
   chest) uses IK to the chest point, never a guessed angle.
6. End on the interviewer's deadpan: `angry` brows, `flat` mouth, half-closed eyes, one slow blink, held 0.8 s+.
7. Idle life: blinks on both, 1 degree body sway, background animals graze/swish on finite loops.
8. Captions: `K.wordCaptions(tl, box, allWords, { upper: true, pop: true })`.

## Check

Preview one frame per line plus the gag (`--times`) and read the sheet. Style-specific: the mic head points at the
speaker's mouth, the mitten wraps the mic, the gag prop sits exactly on the eyes, neither character's head moves out
of its place (camera locked), caption word never sits on a face.
