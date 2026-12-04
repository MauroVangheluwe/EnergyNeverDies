import {DEFAULT_SETTINGS} from './audio-analysis.mjs';
export const AUDIO_PRESETS = Object.freeze({
  default: DEFAULT_SETTINGS,
  breath: Object.freeze({...DEFAULT_SETTINGS, sensitivity:2.6, smoothing:0.98, peakThreshold:0.168, onsetThreshold:0.09, fftSize:2048})
});
