"""Volledige analyse van Breath (11:12). Schrijft breath-analysis.json + samenvattingen."""
import json, sys
import numpy as np, librosa, scipy.ndimage as ndi

src = sys.argv[1]
out = sys.argv[2]
SR = 22050
y, sr = librosa.load(src, sr=SR, mono=True)
dur = len(y) / sr
HOP = 1024  # ~46 ms
N_FFT = 4096
S = np.abs(librosa.stft(y, n_fft=N_FFT, hop_length=HOP)) ** 2
freqs = librosa.fft_frequencies(sr=sr, n_fft=N_FFT)
t = librosa.frames_to_time(np.arange(S.shape[1]), sr=sr, hop_length=HOP)

bands = {"sub": (20, 60), "bass": (60, 250), "lowmid": (250, 500),
         "mid": (500, 2000), "highmid": (2000, 6000), "high": (6000, 11000)}
band_db = {}
for k, (lo, hi) in bands.items():
    m = (freqs >= lo) & (freqs < hi)
    band_db[k] = 10 * np.log10(S[m].sum(0) + 1e-12)
rms = librosa.feature.rms(y=y, frame_length=N_FFT, hop_length=HOP)[0]
rms_db = 20 * np.log10(rms + 1e-9)
centroid = librosa.feature.spectral_centroid(S=np.sqrt(S), sr=sr)[0]
flatness = librosa.feature.spectral_flatness(S=np.sqrt(S))[0]
onset_env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=HOP)
onsets = librosa.onset.onset_detect(onset_envelope=onset_env, sr=sr, hop_length=HOP, units="time", backtrack=False)
# spectral flux (positive, log-mel)
mel = librosa.power_to_db(librosa.feature.melspectrogram(S=S, sr=sr, n_mels=64))
flux = np.r_[0, np.maximum(0, np.diff(mel, axis=1)).mean(0)]

# ---- 1 s summary grid
def per_window(x, win):
    n = int(np.ceil(dur / win))
    idx = np.minimum((t // win).astype(int), n - 1)
    return np.array([x[idx == i].mean() if np.any(idx == i) else np.nan for i in range(n)])
W = 1.0
grid = {k: per_window(v, W) for k, v in band_db.items()}
grid["rms_db"] = per_window(rms_db, W)
grid["centroid"] = per_window(centroid, W)
grid["flatness"] = per_window(flatness, W)
grid["flux"] = per_window(flux, W)
n1 = len(grid["rms_db"])
onset_hist, _ = np.histogram(onsets, bins=n1, range=(0, n1 * W))
grid["onsets_per_s"] = ndi.uniform_filter1d(onset_hist.astype(float), 5)  # 5s rolling
# band balance relative to total (removes loudness)
tot = 10 * np.log10(sum(10 ** (grid[k] / 10) for k in bands))
for k in bands:
    grid[k + "_rel"] = grid[k] - tot

# ---- segmentation: novelty on smoothed, standardised feature matrix
feat_names = ["rms_db", "sub_rel", "bass_rel", "lowmid_rel", "mid_rel", "highmid_rel", "high_rel",
              "centroid", "flatness", "flux", "onsets_per_s"]
F = np.vstack([grid[k] for k in feat_names])
F = np.nan_to_num(F)
F = ndi.uniform_filter1d(F, 5, axis=1)
F = (F - F.mean(1, keepdims=True)) / (F.std(1, keepdims=True) + 1e-9)
SSM = np.nan_to_num(np.corrcoef(F.T))
L = 16  # checkerboard half-width in s
g = np.outer(np.r_[-np.ones(L), np.ones(L)], np.r_[-np.ones(L), np.ones(L)])
g *= np.outer(np.hanning(2 * L), np.hanning(2 * L))
nov = np.zeros(n1)
pad = np.pad(SSM, L, mode="edge")
for i in range(n1):
    nov[i] = (pad[i:i + 2 * L, i:i + 2 * L] * g).sum()
nov = np.maximum(nov, 0); nov /= nov.max()
peaks = [i for i in range(1, n1 - 1) if nov[i] >= nov[i - 1] and nov[i] > nov[i + 1] and nov[i] > 0.25]
# enforce min segment length 25 s, keep strongest
peaks = sorted(peaks, key=lambda i: -nov[i])
kept = []
for p in peaks:
    if all(abs(p - k) >= 25 for k in kept) and 15 < p < n1 - 15:
        kept.append(p)
bounds = sorted(kept)

def fmt(s): return f"{int(s//60)}:{int(s%60):02d}"
segs = []
edges = [0] + bounds + [n1]
for a, b in zip(edges[:-1], edges[1:]):
    sl = slice(a, b)
    segs.append({
        "start": a, "end": b, "start_tc": fmt(a), "end_tc": fmt(b),
        "rms_db": round(float(np.nanmean(grid["rms_db"][sl])), 1),
        **{k + "_db": round(float(np.nanmean(grid[k][sl])), 1) for k in bands},
        **{k + "_rel": round(float(np.nanmean(grid[k + "_rel"][sl])), 1) for k in bands},
        "centroid_hz": int(np.nanmean(grid["centroid"][sl])),
        "flatness": round(float(np.nanmean(grid["flatness"][sl])), 3),
        "flux": round(float(np.nanmean(grid["flux"][sl])), 3),
        "onsets_per_s": round(float(np.nanmean(onset_hist[sl])), 2),
        "novelty_at_start": round(float(nov[a]) if a else 0, 2),
    })

# tempo / pulse check per segment
pulse = []
for s in segs:
    a, b = int(s["start"] * sr / HOP), int(s["end"] * sr / HOP)
    tempo = librosa.feature.tempo(onset_envelope=onset_env[a:b], sr=sr, hop_length=HOP, aggregate=None)
    ac = librosa.autocorrelate(onset_env[a:b] - onset_env[a:b].mean())
    ac = ac / (ac[0] + 1e-9)
    lagmin, lagmax = int(0.25 * sr / HOP), int(2.0 * sr / HOP)
    s["pulse_clarity"] = round(float(ac[lagmin:lagmax].max()), 2)
    s["tempo_bpm_est"] = round(float(np.median(tempo)), 1)

# silences / quiet: rms below p10
q = np.nanpercentile(grid["rms_db"], 10)
quiet = np.where(grid["rms_db"] < q)[0]

result = {
    "source": src.split("/")[-1], "duration_s": round(dur, 2), "sr_analysis": SR,
    "bands_hz": bands, "global": {
        "rms_db_p5_p50_p95": [round(float(np.nanpercentile(grid["rms_db"], p)), 1) for p in (5, 50, 95)],
        "onsets_total": int(len(onsets)),
        "quiet_threshold_db": round(float(q), 1),
    },
    "segments": segs,
    "novelty_1s": [round(float(x), 3) for x in nov],
    "grid_1s": {k: [None if np.isnan(x) else round(float(x), 3) for x in v] for k, v in grid.items()},
    "onsets_s": [round(float(x), 3) for x in onsets],
}
json.dump(result, open(out, "w"))
print("duration", fmt(dur), "segments", len(segs))
for s in segs:
    print(f'{s["start_tc"]}-{s["end_tc"]}  rms {s["rms_db"]:6.1f}  sub {s["sub_rel"]:6.1f} bass {s["bass_rel"]:6.1f} lm {s["lowmid_rel"]:6.1f} mid {s["mid_rel"]:6.1f} hm {s["highmid_rel"]:6.1f} hi {s["high_rel"]:6.1f}  cen {s["centroid_hz"]:5d}  flat {s["flatness"]:.3f} flux {s["flux"]:.3f} ons/s {s["onsets_per_s"]:.2f} pulse {s["pulse_clarity"]:.2f} bpm {s["tempo_bpm_est"]} nov {s["novelty_at_start"]}')
