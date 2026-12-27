"""The 3 AM Radio Station: the episode's sound, around lastauto/series/engine/audio.py.

  python3 radio/sound.py ep01 radio/voiced/ep01 [path/to/audio.py]

1. build_ep.py joins the voiced sentences into rec/line_NN.wav; the announcer's lines go through an old valve-radio
   filter (band-limited, warm overdrive, a little room).
2. audio.py times the lines (timeline.json), scores music and ambience and mixes voice.wav, music.wav, fx.wav.
3. This adds the story's own sounds, all synthesized: the radio switching on and off, valve hum and static, a faint
   1970s-style tune on the radio, the pendulum clock ticking and chiming three, footsteps on the floorboards, the pen,
   the plug dropping, the key; plus the hook (the announcer's first words over static). Writes audio/final.wav.
It also writes the story marks (when the radio comes on, when Arun walks...) and the sentence starts into
timeline.json, so the pictures use the same times as the sound."""
import json, subprocess, sys, wave
from pathlib import Path
import numpy as np

HERE = Path(__file__).parent
ep, voiced = sys.argv[1], Path(sys.argv[2])
AUDIO_PY = Path(sys.argv[3]) if len(sys.argv) > 3 else Path('/home/user/ktd-t/lastauto/series/engine/audio.py')
epd = HERE / ep
script = json.loads((HERE / 'voice' / f'{ep}.json').read_text())
ANN = [i for i, ln in enumerate(script['lines']) if ln['who'] == 'ann']
RADIO_AF = 'highpass=f=430,lowpass=f=2700,equalizer=f=1500:t=q:w=1:g=7,asoftclip=type=tanh:threshold=0.5,vibrato=f=0.7:d=0.04,aecho=0.8:0.45:24:0.22,volume=1.5'  # a thin, crackly old valve set: unmistakably the radio, not a person in the room

subprocess.run([sys.executable, str(HERE / 'build_ep.py'), ep, str(voiced)], check=True)
dry = epd / 'rec_dry'; dry.mkdir(exist_ok=True)
for i in ANN:
    src = epd / 'rec' / f'line_{i:02d}.wav'; keep = dry / src.name
    subprocess.run(['cp', str(src), str(keep)], check=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(keep), '-af', RADIO_AF, '-ar', '24000', '-ac', '1', str(src)], check=True)
subprocess.run([sys.executable, str(AUDIO_PY), str(epd)], check=True)

tl = json.loads((epd / 'timeline.json').read_text()); L = tl['lines']; S = {s['id']: s for s in tl['scenes']}
Lt = lambda i, f=0: L[i]['t'] + L[i]['d'] * f
Le = lambda i: L[i]['t'] + L[i]['d']
sent = json.loads((epd / 'sent.json').read_text())
M = {}
M['hook_on'] = .35
M['tick'] = Lt(2, .15)
M['on'] = L[3]['t'] + min(.9, L[3]['d'] * .3)
M['look'] = M['on'] + .3
M['walk0'] = max(M['on'] + 1.4, L[4]['t'] + .4)
M['arrive'] = max(M['walk0'] + 2.6, S['plug']['start'] - .2)
M['grab'] = M['arrive'] + .55
M['up'] = L[5]['t'] - .1
M['drop'] = Le(7) + .35
M['pocket'] = S['key']['start'] + .3
M['keyup'] = M['pocket'] + .9
M['off'] = Le(10) + .9
tl['marks'] = {k: round(v, 3) for k, v in M.items()}; tl['sent'] = sent
(epd / 'timeline.json').write_text(json.dumps(tl, indent=1, ensure_ascii=False))
total = tl['total']

SR = 44100; N = int(total * SR) + SR; rng = np.random.default_rng(3)
bed = np.zeros(N); fx = np.zeros(N)
def put(buf, at, x, g=1.0):
    i = int(round(at * SR)); j = min(len(buf), i + len(x))
    if i < 0 or i >= len(buf): return
    buf[i:j] += x[:j - i] * g
def band(x, lo, hi):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X[(f < lo) | (f > hi)] = 0; return np.fft.irfft(X, len(x))
def envd(n, a, d):
    t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)
def noise(sec): return rng.uniform(-1, 1, int(sec * SR))

def click(g=1.0):                                 # a bakelite rotary switch: a sharp snap and a body thump
    n = int(.12 * SR); t = np.arange(n) / SR
    return (band(noise(.12), 1500, 9000) * np.exp(-t / .006) * .9 + np.sin(2 * np.pi * 120 * t) * np.exp(-t / .03) * .5) * g
def hum_static(sec, g=1.0, crackle=1.0):          # valve hum (100 Hz + harmonics) and band-limited static with crackles
    n = int(sec * SR); t = np.arange(n) / SR
    h = sum(np.sin(2 * np.pi * f * t) * a for f, a in [(100, .5), (200, .25), (300, .12)]) * .12
    s = band(noise(sec), 400, 4500) * (.55 + .45 * np.sin(2 * np.pi * .7 * t + 1) * np.sin(2 * np.pi * .23 * t))
    c = np.zeros(n); k = int(sec * 9 * crackle)
    for at in rng.uniform(0, sec, k): i = int(at * SR); m = min(n - i, int(.004 * SR)); c[i:i + m] += rng.uniform(-1, 1, m) * rng.uniform(.3, 1)
    x = h + s * .5 + c * .6; fade = np.minimum(1, np.minimum(t / .05, (sec - t) / .1)); return x * fade * g
def burst(g=1.0):                                  # the rush of static as the radio warms up
    n = int(.9 * SR); t = np.arange(n) / SR
    return band(noise(.9), 300, 6000) * np.exp(-t / .35) * np.minimum(1, t / .01) * g
def radio_tune(sec, g=1.0):                        # a faint 1970s-style tune heard through the radio: plucked veena-like notes over a harmonium drone, with tape wobble
    n = int(sec * SR); t = np.arange(n) / SR; x = np.zeros(n)
    wob = 1 + .004 * np.sin(2 * np.pi * .9 * t) + .002 * np.sin(2 * np.pi * 5.1 * t)
    ph = np.cumsum(wob) / SR
    for f, a in [(146.8, .35), (220, .25), (293.7, .15)]: x += (np.sin(2 * np.pi * f * ph) + .4 * np.sin(4 * np.pi * f * ph)) * a * .25
    scale = [293.7, 329.6, 349.2, 392, 440, 466.2, 523.3]; mel = [0, 2, 3, 4, 3, 2, 1, 0, 4, 5, 4, 3, 2, 3, 1, 0]
    beat = .42; k = 0
    while k * beat < sec - .3:
        f0 = scale[mel[k % len(mel)]]; m = int(min(1.2, sec - k * beat) * SR); tt = np.arange(m) / SR
        note = sum(np.sin(2 * np.pi * f0 * h * tt) / h for h in (1, 2, 3, 4)) * np.exp(-tt / .35)
        put(x, k * beat, note, .3); k += 1
    y = band(x, 350, 3000); y = np.tanh(y * 2.2) / 2.2; return y * g
def tick(g=1.0, hi=True):                         # pendulum clock escapement
    n = int(.05 * SR); t = np.arange(n) / SR
    return band(noise(.05), 2000 if hi else 1300, 7000 if hi else 5000) * np.exp(-t / .004) * g
def gong(g=1.0):                                  # the clock's chime: an inharmonic coiled gong
    sec = 3.2; n = int(sec * SR); t = np.arange(n) / SR; f = 196.0
    x = sum(np.sin(2 * np.pi * f * r * t) * a * np.exp(-t / d) for r, a, d in [(1, 1, 1.6), (2.76, .5, .9), (5.4, .25, .4), (8.93, .12, .25)])
    return x * np.minimum(1, t / .003) * .5 * g
def step(g=1.0):                                  # a shoe on old floorboards
    n = int(.14 * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 85 * t) * np.exp(-t / .03) * .7 + band(noise(.14), 400, 2500) * np.exp(-t / .02) * .4) * g
def thud(g=1.0):                                  # a small bakelite plug landing on wood, a bounce
    n = int(.4 * SR); t = np.arange(n) / SR; x = band(noise(.4), 600, 5000) * np.exp(-t / .012); x2 = np.zeros(n); i = int(.11 * SR); x2[i:] = x[:n - i] * .35
    return (x + x2 + np.sin(2 * np.pi * 140 * t) * np.exp(-t / .025) * .5) * g
def keys(g=1.0):                                  # a key and its brass tag
    n = int(.5 * SR); x = np.zeros(n)
    for k in range(5):
        i = int(rng.uniform(0, .3) * SR); m = int(.18 * SR); tt = np.arange(m) / SR; f = rng.uniform(2600, 5200)
        x[i:i + m] += np.sin(2 * np.pi * f * tt) * np.exp(-tt / .04) * rng.uniform(.3, .7)
    return x * g
def boom(g=1.0):                                  # a low hit for the cut out of the hook
    n = int(2.0 * SR); t = np.arange(n) / SR; f = 55 * np.exp(-t * 1.2) + 28
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .6) + band(noise(2.0), 30, 300) * np.exp(-t / .25) * .4) * g

# the hook: radio snaps on in the dark, static, the announcer's first words
put(fx, M['hook_on'], click(.8)); put(fx, M['hook_on'] + .02, burst(.55))
put(bed, M['hook_on'], hum_static(L[0]['t'] - M['hook_on'] - .1, .55))
ann4 = epd / 'rec' / f'line_{ANN[0]:02d}.wav'
with wave.open(str(ann4)) as w: a = np.frombuffer(w.readframes(w.getnframes()), dtype='<i2').astype(np.float32) / 32768; sr0 = w.getframerate()
a = np.interp(np.arange(int(len(a) * SR / sr0)) * sr0 / SR, np.arange(len(a)), a)
env = np.convolve(np.abs(a), np.ones(int(.03 * SR)) / int(.03 * SR), 'same'); quiet = env < .02
first_end = next((i for i in range(int(1.0 * SR), len(a) - int(.2 * SR)) if quiet[i:i + int(.2 * SR)].all()), int(1.4 * SR))
frag = a[:first_end]; fl = min(len(frag), int((L[0]['t'] - .55 - .2) * SR)); frag = frag[:fl] * np.minimum(1, (fl - np.arange(fl)) / (.08 * SR))
hook_voice = np.zeros(N); put(hook_voice, .55, frag, .9)
put(fx, L[0]['t'] - .12, boom(.5))
# the lobby: the clock ticking until the radio goes quiet at the end (then it stops), the clock striking three
t0 = S['desk']['start'] if 'desk' in S else L[0]['t'] + 5; t0 = Lt(0) + sent[0][1] - .15 if len(sent[0]) > 1 else t0
t = t0; k = 0
while t < M['off'] + .6:
    put(bed, t, tick(.16 if k % 2 else .2, k % 2 == 0)); t += 1.0; k += 1
put(fx, M['tick'], tick(.5, False))
for j in range(3): put(fx, Le(2) + .15 + j * .62, gong(.55))
# the radio comes on: click, burst, hum and static all through the broadcast, a faint tune under the voice; click off at the end
put(fx, M['on'], click(1.0)); put(fx, M['on'] + .02, burst(.7))
put(bed, M['on'], hum_static(M['off'] - M['on'], .5))
put(bed, M['on'] + .4, radio_tune(L[4]['t'] - M['on'] - .3, .5))
put(bed, Le(4) + .3, radio_tune(M['off'] - Le(4) - .5, .22))
put(fx, M['off'], click(1.0)); put(fx, M['off'] - .5, burst(.25))
for i in ANN: put(bed, L[i]['t'] - .1, hum_static(L[i]['d'] + .2, .18, 2.5))   # extra crackle under every radio line
# Arun: pen dropped, footsteps across the boards, the plug dropped, the key out of his pocket
put(fx, M['look'] + .05, tick(.35, True))
t = M['walk0'] + .3
while t < M['arrive'] - .1: put(fx, t, step(.5 + .1 * rng.uniform())); t += .6
put(fx, M['drop'] + .45, thud(.6)); put(fx, M['pocket'], keys(.5))

def wav(p, x):
    x = np.clip(x, -1, 1)
    with wave.open(str(p), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
n_total = int(total * SR)
au = epd / 'audio'
wav(au / 'bed.wav', bed[:n_total]); wav(au / 'fx2.wav', fx[:n_total] * .7); wav(au / 'hookvoice.wav', hook_voice[:n_total])
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(au / 'voice.wav'), '-i', str(au / 'hookvoice.wav'), '-i', str(au / 'music.wav'), '-i', str(au / 'bed.wav'), '-i', str(au / 'fx.wav'), '-i', str(au / 'fx2.wav'), '-filter_complex',
                '[0][1]amix=inputs=2:normalize=0,highpass=f=70,acompressor=threshold=0.1:ratio=3:attack=5:release=120,equalizer=f=3000:t=q:w=1:g=2,asplit[v1][v2];'
                '[2][3]amix=inputs=2:normalize=0[mb];[mb][v1]sidechaincompress=threshold=0.02:ratio=6:attack=15:release=380[m];'
                '[v2][m][4][5]amix=inputs=4:normalize=0,alimiter=limit=0.9,loudnorm=I=-14:TP=-1.5:LRA=11[o]',
                '-map', '[o]', '-ar', '48000', '-ac', '2', str(au / 'final.wav')], check=True)
print('marks', tl['marks']); print('final', au / 'final.wav', f'{total:.2f} s')
