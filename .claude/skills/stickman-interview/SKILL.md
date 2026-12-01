---
name: stickman-interview
description: Make a vertical short in the "dressed stickman" comedy style - big beige round heads with dot eyes, clothes over stick bodies, black mitten hands and shoes, a locked two-shot (street interview, two people talking), a microphone or prop gag, and one bold italic caps word on screen at a time. Use when asked for a stickman interview or two-character gag video, or one "like @mrstickman_1".
---

# Dressed stickman interview (locked two-shot, prop gags)

Reference look: an interviewer with a microphone and an interviewee standing side by side in a soft painted place
(farm, street, office). The camera never moves. The comedy is the dialogue rhythm, the mic going back and forth,
deadpan faces and one prop gag (pixel sunglasses dropping in).

Read `../character-kit/CHARACTERS.md` first, then this file. Working example: `example.html` (13 s farm interview).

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
| Pen | Screen-constant ink `#1b1b1b`: head 6.7 px, arm sticks 7.5 px, clothes outlines 5 px. |
| Heads | Big circles: host R 142 px at (277, 705), guest R 128 px at (817, 695). Beige `#ece4c6` with a soft darker-beige shade toward the lower right. Faces turned to each other (`shiftX` +49 / -40). Small oval dot eyes (rx 6.3 / ry 8.4 units), thin brows (3.6 px), small mouth; teeth when talking. |
| Bodies | In head units: neck 100-123, shirt 123-290, trouser legs 290-532, shoes below. A taller guest gets longer `bot`/`leg` so both stand on the same ground line (y ~ 1480). Legs splay 4 degrees (stance). |
| Clothes | Boxy T-shirt with short flared sleeves that rotate with the arm; or a long-sleeve shirt rolled to the elbow with a cuff, under denim overalls (bib, pocket, straps with brass buttons, collar points). Trousers are rounded tubes with a hairline gap. |
| Hands / feet | Black mittens (palm + thumb), arms drawn IN FRONT of the clothes so a hand at the chest stays visible. Wide rounded black shoes pointing outward. |
| Props | Mic: black grip, grey band, dark ball, held so it continues the forearm toward the speaker's mouth. Gag props like pixel sunglasses centred on the eyes. |
| World | Pale hazy sky, layered soft green hills with distant trees, a muted red barn with a grey roof, bush line, wooden fence going away in perspective, grazing cows (head down, udder, tail swish), grey-yellow-green ground with small tufts. Background slightly blurred with thin grey-green outlines. |
| Text | One word at a time, UPPERCASE heavy italic 58 px, white with a dark 10 px edge, centred at y ~ 1220, small pop. |

## Placeholder characters (code-drawn, for drafts only)

```js
const host = Stickman(group, { x: 277, y: 705, R: 142, shirt: "#8cc4e8", pants: "#273246", face: { shiftX: 49, eyeDX: 27, mouthW: 60 } });
const guest = Stickman(group, { x: 817, y: 695, R: 128, bot: 312, leg: 296, shirt: "#8b5e3c", sleeves: "rolled",
  overalls: "#4c6584", face: { shiftX: -40, eyeDX: 26, mouthW: 50 } });
const mic = StickmanProps.microphone(host.hand("r"), 0);
```
`Stickman(parent, o)` (in `person.js`): `x, y` = HEAD CENTRE, `R` = head radius px. Returns `{ root, body, headJ,
hc, face, arms, hand(side), local(X, Y), shoulder(side) }`.

## Direct the scene

1. Script as alternating lines with word timings. Interview rhythm: question 1-1.5 s, 0.4-0.5 s gap, short answer,
   repeat; the joke lands on a repeated answer pattern that breaks (or repeats one time too many).
2. **The mic follows the speaker.** 0.4 s before each line, move the interviewer's mic hand with IK:
   `K.reach(shoulder, L1 100, L2 98, target, bend -1)` to a point beside the speaker's mouth (example `micTo`).
   Own mouth: hand in front of the chest, mic angled up to the mouth; guest: hand between them at chest height.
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
