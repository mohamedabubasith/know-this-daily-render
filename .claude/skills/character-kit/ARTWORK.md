# Artwork brief: what to draw so Claude can animate it

Claude animates; the artist (or you, with any drawing tool) draws each character and background ONCE. After
that, every new video reuses the same art: same faces, same lines, same quality, any script.

Send this file to the artist as it is.

## 1. One character = one canvas, many layers

- Draw the character on its own canvas, about **2000 x 3000 px**, transparent background, in its neutral pose
  (standing, or sitting if it always sits), filling most of the canvas. Draw at the largest size it will appear
  (a close-up), it is scaled down for wide shots.
- Put every movable part on its own layer, named exactly as below.
- **Export:** every layer as a **full-canvas transparent PNG** (do NOT trim/crop; all files the same size, so they
  line up). Procreate: Actions › Share › Share Layers › PNG Files. Photoshop: File › Export › Layers to Files
  (PNG-24, transparency on, trim off), or simply send the layered **.psd**. Krita / Clip Studio: export layers as PNG.
- Put eye, mouth and brow drawings in folders (or Photoshop groups) named `eyes`, `mouth`, `brows`.

### Layer names

| Layer | What | Notes |
|---|---|---|
| `torso` | body (shirt, chest, hips) | required; everything hangs from it |
| `head` | head WITHOUT eyes, brows or mouth (hair, ears, glasses, headset are part of it) | the face is empty skin where the features go |
| `arm_l_upper`, `arm_l_lower`, `arm_r_upper`, `arm_r_lower` | upper arm (with sleeve), forearm WITH hand | draw arms **hanging straight down**; `l` = character's left as seen on screen |
| `leg_l_upper`, `leg_l_lower`, `leg_r_upper`, `leg_r_lower` | thigh, shin WITH shoe | straight down. If the legs never move, one layer `legs` is enough |
| `neck` | optional | if the neck shows between head and body |
| `prop_<name>` | microphone, cup, phone, sunglasses... | drawn where it is held or worn |
| `eyes/open` `eyes/closed` `eyes/half` `eyes/wide` `eyes/happy` | both eyes together, in their exact place on the face | `open` and `closed` are required; the others make acting richer |
| `brows/neutral` `brows/up` `brows/angry` `brows/sad` | both brows | optional (skip if hair hides them) |
| `mouth/X` ... `mouth/H` | the 9 mouth shapes below, each in the exact same place | `X A B C D` at least; all 9 is best |
| `mouth/smile` `mouth/grin` `mouth/frown` `mouth/flat` | mood mouths for silent moments | optional |

### The 9 mouth shapes (standard cartoon set)

| Name | Sounds | Looks like |
|---|---|---|
| `X` | silence | relaxed, closed or nearly closed |
| `A` | M, B, P | lips pressed together |
| `B` | K, S, T, EE, most consonants | slightly open, teeth showing |
| `C` | EH, AE (as in "bed", "cat") | open |
| `D` | AA (as in "father") | wide open |
| `E` | AO, ER ("off", "bird") | slightly rounded |
| `F` | OO, W ("you", "we") | puckered, small round |
| `G` | F, V | upper teeth on the lower lip |
| `H` | L | open, tongue touching the top teeth |

## 2. Drawing rules that make the animation look right

1. **Joints overlap.** Each limb part has a round end at the joint (shoulder, elbow, hip, knee) and overlaps its
   neighbour a little, so when it rotates no gap opens. Draw sleeves/trousers over the round end.
2. **Limbs straight down, hands in a neutral pose.** Claude rotates them into every pose.
3. **Face parts in place.** Draw eyes and mouths exactly where they sit on the face, on the same canvas, so they
   swap without jumping. Keep every mouth the same width at rest.
4. **Same pen and colours on every layer.** One brush, one line width, one light direction for the whole character.
5. **Separate layers for anything in front of the character in a scene** (see backgrounds).
6. A character seen from the side is a different drawing: deliver it as a second character (`maya_side`) with its
   own `head`, `eyes` and `mouth` layers.

## 3. Backgrounds

- One image per shot, **1080 x 1920 px** (or 2160 x 3840 for extra sharpness), painted in the film's style.
- Split it into: `<shot>-bg` (everything BEHIND the characters) and `<shot>-fg` (things IN FRONT of them, e.g. the
  laptop keyboard, a desk edge, a counter), the `-fg` as a transparent PNG.
- Leave the space where the character stands; a rough pencil sketch of the character's position helps.

## 4. What each style needs

| Style skill | Characters | Backgrounds |
|---|---|---|
| `stickfigure-dialogue` (office call) | woman, front view, half body; man, side view, seated (one drawing, used close and wide) | call screen (`call-bg`, `call-fg` = bezel + call buttons + keyboard); room wide (`room-bg`, `room-fg` = desk + laptop); room medium |
| `stickman-interview` (farm interview) | host, front 3/4, full body, `prop_mic` in the right hand; guest (farmer), full body; `prop_shades` | farm two-shot (`farm-bg`; cows can be their own layers `cow1`, `cow2` with `head` and `tail` parts if they should move) |
| `boiling-doodle` (hand-drawn) | two animals, each with the parts above; textured fills drawn in the art itself | room / counter line art (`shop-bg`, `shop-fg` = counter) on textured paper; Claude adds the line boil on top |

## 5. Bringing the art in

```
python3 .claude/skills/character-kit/tools/parts2character.py  path/to/exported_layers  assets/characters/<name>  --name <name>
```
This crops every part, finds the joints (shoulder at the top round end of an upper arm, etc.) and writes
`character.json`. If a joint lands slightly off, put the exact point in `rig.json` next to the layers:
`{"pivots": {"arm_l_upper": [812, 1290]}, "angles": {"arm_l_upper": 20}}` (canvas pixels; angles = resting pose)
and run it again. Check with the demo: `character-kit/examples/cutout-demo.html` shows how a scene loads it.
