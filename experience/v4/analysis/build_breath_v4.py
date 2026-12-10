"""Bouwt breath-v4.json: compacte, genormaliseerde audiokenmerken per 50 ms + onsets + passages.
Gebruik: python3 build_breath_v4.py <breath.mp3> <uit.json>
"""
import json, sys
import numpy as np, librosa, scipy.ndimage as ndi

src, out = sys.argv[1], sys.argv[2]
SR, HOP, NFFT = 22050, 441, 4096          # 20 ms analyse, daarna naar 50 ms
y, sr = librosa.load(src, sr=SR, mono=True)
dur = len(y) / sr
S = np.abs(librosa.stft(y, n_fft=NFFT, hop_length=HOP)) ** 2
f = librosa.fft_frequencies(sr=sr, n_fft=NFFT)
t = librosa.frames_to_time(np.arange(S.shape[1]), sr=sr, hop_length=HOP)
band = lambda lo, hi: S[(f >= lo) & (f < hi)].sum(0) + 1e-12
db = lambda x: 10 * np.log10(x)
sub, bass, low, mid = band(20, 60), band(60, 250), band(250, 500), band(500, 2000)
total = sub + bass + low + mid + band(2000, 11000)
rms = librosa.feature.rms(y=y, frame_length=NFFT, hop_length=HOP)[0][:S.shape[1]]
mel = librosa.power_to_db(librosa.feature.melspectrogram(S=S, sr=sr, n_mels=64))
flux = np.r_[0, np.maximum(0, np.diff(mel, axis=1)).mean(0)]
onset_env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=HOP)[:S.shape[1]]
onsets = librosa.onset.onset_detect(onset_envelope=onset_env, sr=sr, hop_length=HOP, units='frames')

fps = sr / HOP                              # 50 analyseframes per seconde
smooth = lambda x, s: ndi.gaussian_filter1d(x, s * fps)
feat = {
    # Subbass-aanwezigheid: sub t.o.v. bass, traag (≈1,5 s) → massa en vervorming
    'sub': smooth(db(sub) - db(bass), 0.6),
    # Bass-envelope: snel → pulsatie
    'bass': smooth(db(bass), 0.06),
    # Middentonen-balans t.o.v. totaal, ≈1 s → stroming en samenhang
    'mid': smooth(db(low + mid) - db(total), 0.5),
    # Spectral flux → helderheid van sparkkernen
    'flux': smooth(flux, 0.08),
    # Luidheid → globale helderheid (zwak gekoppeld)
    'rms': smooth(20 * np.log10(rms + 1e-9), 0.25),
}
# Onsetdichtheid per seconde over een venster van 5 s → complexiteit
hist = np.zeros(S.shape[1]); hist[onsets] = 1
feat['dens'] = ndi.uniform_filter1d(hist, int(5 * fps)) * fps

# Naar een vast raster van 50 ms
grid = np.arange(0, dur, 0.05)
def norm(x, key):
    lo, hi = np.percentile(x, 5), np.percentile(x, 95)
    if key == 'dens': lo, hi = 0.0, 5.0      # absolute schaal: 0..5 onsets/s
    v = np.clip((np.interp(grid, t, x) - lo) / (hi - lo + 1e-9), 0, 1)
    return [int(round(a * 255)) for a in v]
frames = {k: norm(v, k) for k, v in feat.items()}

# Onsets met relatieve sterkte (0..1), voor sparkgeboortes
ot = librosa.frames_to_time(onsets, sr=sr, hop_length=HOP)
os_ = onset_env[onsets]; os_ = np.clip(os_ / np.percentile(os_, 95), 0, 1)

# Passages: gemeten grenzen (novelty-analyse) + artistieke ontwerpstaat
P = lambda start, name, **s: {'start': start, 'name': name, **s}
passages = [
    P(0,   'Sluimer',       temp=.05, ambient=.85, flow=.15, electric=.00, sparks=.10, speed=.30, turbulence=.30),
    P(57,  'Eerste adem',   temp=.30, ambient=.90, flow=.45, electric=.10, sparks=.35, speed=.45, turbulence=.45),
    P(136, 'Inhouden',      temp=.15, ambient=.75, flow=.25, electric=.00, sparks=.15, speed=.30, turbulence=.30),
    P(185, 'Tweede golf',   temp=.40, ambient=.85, flow=.55, electric=.20, sparks=.45, speed=.50, turbulence=.50),
    P(253, 'Zweven',        temp=.45, ambient=.60, flow=.75, electric=.35, sparks=.55, speed=.55, turbulence=.40),
    P(371, 'Motor',         temp=.70, ambient=.70, flow=.80, electric=.55, sparks=.75, speed=.70, turbulence=.60),
    P(507, 'Volle energie', temp=1.0, ambient=.85, flow=1.0, electric=.70, sparks=1.0, speed=.85, turbulence=.75),
    P(637, 'Uitademen',     temp=.20, ambient=.65, flow=.20, electric=.00, sparks=.10, speed=.30, turbulence=.25),
]
json.dump({
    'schema': 'energy-breath-v4', 'version': 1,
    'source': 'Bart Noels – Breath (originele mp3, SHA-256 574d591e…)',
    'duration': round(dur, 3), 'step': 0.05,
    'notes': 'Waarden 0–255 = genormaliseerd op het eigen p5–p95-bereik van Breath (dens: 0–5 onsets/s). '
             'Passagegrenzen gemeten; namen en ontwerpstaten zijn artistieke keuzes.',
    'frames': frames,
    'onsets': [[round(float(a), 3), round(float(b), 2)] for a, b in zip(ot, os_)],
    'passages': passages,
}, open(out, 'w'), separators=(',', ':'))
print('frames', len(grid), 'onsets', len(ot))
