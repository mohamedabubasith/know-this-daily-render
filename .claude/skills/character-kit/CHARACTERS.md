# Character craft: the rules every character skill follows

The three character skills (`stickfigure-dialogue`, `stickman-interview`, `boiling-doodle`) share this kit:

| File | What |
|---|---|
| `cutout.js`, `ARTWORK.md`, `tools/` | ARTWORK characters (preferred): load drawn parts from `character.json`, swap eyes/mouths, rotate parts on their pivots. `ARTWORK.md` is the brief for the artist; `tools/parts2character.py` imports exported layers; `tools/render_layers.cjs` / `tools/export_bg.cjs` make placeholder art from SVG |
| `rig.js` | `window.CharacterKit` (call it `K`): joints, two-bone limbs, IK (`reach`), faces with mouth shapes, eyes, brows, lip-sync (`talk`), blinks, idle loops, the hand-drawn boil and textures, word captions |
| `preview.cjs` | renders frames of a composition so you can look at them: `node preview.cjs scene.html outdir [--times a,b] [--frames N] [--strip START:N]` |
| this file | how to draw and move characters so they look made by an animator, not generated |

Read the skill for the style first; come here for the craft rules and the kit API.

## 1. Edges (what makes a character look clean)

1. **One pen per style.** Each style has a measured line width and it never varies within a shot. For the two
   stick-figure styles the pen is the same ON SCREEN in every shot (close-up and wide alike: ~10 px limbs, ~7 px
   outlines at 1080 px): build the character at any scale, then call `K.screenStrokes(group)`. For the hand-drawn
   doodle style the lines scale with the drawing (thick on close-ups, thin in wide shots), so no screenStrokes.
2. **Round caps and round joins on every stroke** (`stroke-linecap="round" stroke-linejoin="round"`). Square ends
   and mitred corners are the first thing that looks wrong on a cartoon.
3. **Outline on top of fill.** Draw the fill shape, then the same path again as a stroke (or one path with both):
   the ink edge must never be covered by its own fill or by the next part's fill. Clothes over a stick limb: thick
   ink line underneath, slightly thinner colour line on top (`limb(..., { cover })` does this), so the sleeve has a
   crisp edge all round.
4. **Overlap order is the body's depth.** Back leg/arm first, then body, then front limbs, then head, then hair/
   hat/headset, then face features. Head always covers the neck end. A part that crosses the body (arm across the
   chest) is drawn after the body.
5. **Joints never show seams.** A limb is two bones that meet at a round cap (the kit puts a filled circle the size
   of the line at every elbow/knee), so any bend angle looks like one continuous line.
6. **Faces live inside the head.** Features stay inside about 70% of the head radius; turning the face (`look`)
   slides eyes, brows and mouth together by at most 0.6 x the eye spacing. Eyes and mouth are ink, not outlined
   shapes with a second stroke.
7. **Characters are sharper than the world.** The background is softer: thinner, browner outlines, a little blur or
   lower contrast, fewer details. The eye goes to the characters because they have the blackest, cleanest lines.

8. **Finish, not flat fills** (from the bundled `cartoon-motion` skill's finish recipe): `K.shaded(parent, d, { fill,
   shade, light, depth, soft, hi, grain })` gives every surface a soft cel shadow away from the light and a
   highlight; `K.brush(parent, d, { w, taper })` draws outlines as ink ribbons (thicker in the middle, tapered
   ends) instead of one-width strokes; inner detail lines (folds, seams, strands) are a darker tint of the surface
   colour, never full black. Limbs and bodies follow the bundled `character-body-animation` skill (continuous
   tapered limbs, elbows out and down, shoulders blended into the sleeve).

## 2. Joints and rigs (why nothing comes apart)

- Every movable part is `K.joint(parent, x, y, angle)`: a group translated to the pivot, with an inner group that
  rotates about its own (0, 0). Children of a joint are drawn in the joint's frame (a bone hangs along +y).
- Animate joints only with `K.turn` / `K.pose` / `K.setTurn` (they write `rotate(a)` into the transform attribute).
  Never animate a joint with GSAP `rotation` + `svgOrigin`: inside nested groups or a moving camera the pivot drifts
  and arms detach. GSAP `x/y/scale` is fine on plain groups that are not joints (props, cameras, whole characters).
- Angles are degrees, clockwise on screen; 0 = hanging straight down. `limb()` returns `{ upper, lower, endEl }`.
- To put a hand somewhere, do not guess angles: `K.reach(shoulderX, shoulderY, L1, L2, targetX, targetY, bend)` in
  the limb's parent coordinates gives `[a1, a2]`. Characters built by the skills expose `local(X, Y)` to convert a
  screen point, and `shoulder(side)`.
- Props held in a hand go inside the hand group (`limb.endEl.parentNode`), so they follow every pose.

## 3. Acting (why it feels alive)

1. **The face carries the joke.** Most beats are a mouth shape, a blink, a brow, or a glance. Bodies move less.
2. **Lip-sync from word timings.** `K.talk(tl, face, [{w, s, e}, ...], restShape)` turns letters into mouth
   shapes (`open`, `O`, `E`, `closed`, ...) at no more than 12 changes a second, and goes back to the rest shape in
   pauses. Mouth shapes are swapped, not morphed: that is how drawn cartoons do it.
3. **Blink like a person:** `K.blinks(tl, face, t0, t1, seed, skip)`, every 2.5-4.5 s, three frames closed, never
   during an acting beat with the eyes (pass those spans as `skip`).
4. **Anticipate, move, hold.** A gesture has a small move the other way (or a pause), the move itself (0.2-0.4 s,
   `power2/3` or `back.out`), then a HOLD of at least half a second. Never keep everything moving all the time.
5. **Listeners react too.** The one not speaking glances at the speaker, blinks, shifts brows. A dead listener
   makes a dialogue look like a slideshow.
6. **Comic timing is pauses.** Leave 0.3-0.6 s of silence before a punchline and 1-1.5 s of held reaction after it.
   End on a held deadpan or reaction, not on a cut mid-motion.
7. **Idle life on a loop that ends:** `K.sway` on a body or head joint (1-2 degrees), `K.amb` for background
   things. Never `repeat: -1`.

## 4. Timing and determinism (so every render is identical)

- One paused GSAP timeline per composition, registered as `window.__timelines["<id>"]`. Every tween is placed at an
  absolute time on it. Times come from the dialogue's word timings, never sprinkled by feel.
- No `Math.random` (use `K.rng(seed)`), no `setTimeout`/`setInterval`, no `onUpdate`, no `repeat: -1`.
- The state on frame 0 is set directly on the DOM (attributes when building, or `gsap.set`), not with a
  `tl.set(..., 0)`, which some renderers do not apply to frame 0.
- Cuts between shots: `tl.set(oldShot, {opacity: 0}, t); tl.set(newShot, {opacity: 1}, t)` at the exact time.

## 5. Composition contract (HyperFrames-ready)

```html
<div id="root" data-composition-id="myscene" data-width="1080" data-height="1920" data-duration="12">
  <svg width="1080" height="1920" viewBox="0 0 1080 1920"> ...world and characters... </svg>
  ...HTML text layers (titles, captions)...
</div>
<script> const tl = gsap.timeline({ paused: true }); ...; window.__timelines = window.__timelines || {};
  window.__timelines["myscene"] = tl; </script>
```

Scripts: GSAP 3 (`https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js`), then `rig.js`, then the skill's
character file. In a HyperFrames project, copy `rig.js` and the skill's character file into the project's
`assets/` and point the `<script src>` at them.

## 6. Match the reference (when the user gives one)

Accuracy comes from measuring, not from memory. When there is a reference video:
1. Pull stills: `ffmpeg -ss <t> -i ref.mp4 -frames:v 1 ref-<t>.png` for every shot type (close-up, medium, wide).
2. Measure in the 1080x1920 frame: head centre and radius, line widths, where shoulders/hips/feet land, feature
   positions in head units, colours (sample them), caption size and position. Write the numbers into the scene.
3. Render the same moment and put them side by side:
   `ffmpeg -i ref.png -i snaps/frame-<t>.png -filter_complex "[0]scale=540:960[a];[1]scale=540:960[b];[a][b]hstack" cmp.png`
4. Read `cmp.png`, list every difference (size, proportion, colour, line weight, missing detail), fix, repeat until
   the two read as the same show. Each skill's SKILL.md lists the numbers already measured for its style.

## 7. Look at your frames (always)

```
node .claude/skills/character-kit/preview.cjs path/to/scene.html snaps/scene            # 8 frames + sheet.png
node .claude/skills/character-kit/preview.cjs path/to/scene.html snaps/scene --times 1.2,3.4
node .claude/skills/character-kit/preview.cjs path/to/scene.html snaps/strip --strip 2.0:12   # 12 frames at 24 fps
```
Read `sheet.png`. Offline, set `GSAP_FILE=/path/to/gsap.min.js` (web fonts are skipped in previews; fallback fonts
show instead). Fix and look again until none of these is true:

- a limb detached, a gap or notch at an elbow/knee, a hand not touching what it holds
- an outline hidden under a fill, square line ends, two different line widths on one character
- a face feature outside the head, a mouth hidden by a prop (headset mic, cup, hand)
- the speaker's mouth closed while their word is on screen, or moving in silence
- a character too small for the shot (a close-up head should be about a third of the frame width or more)
- text over a face, or text cut by the frame edge
- a whole second where nothing at all changes (no blink, no sway, no boil)
