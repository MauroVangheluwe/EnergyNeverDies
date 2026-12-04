import { MeasurementRecorder } from './measurement.mjs';
import { download } from '../test-page.js';
export function createMeasurementUI(getContext) {
  const $ = id => document.getElementById(id), recorder = new MeasurementRecorder();
  const timestamp = now => performance.timeOrigin + now;
  function refresh() {
    const { detector, settings } = getContext();
    const now = performance.now(), elapsed = recorder.recording ? now - recorder.startTime : recorder.elapsed;
    $('measurement-timer').textContent = `${Math.floor(elapsed / 60000).toString().padStart(2,'0')}:${Math.floor(elapsed / 1000 % 60).toString().padStart(2,'0')}`;
    $('measurement-start').disabled = recorder.recording || !settings.active || !settings.frameReady;
    $('measurement-stop').disabled = !recorder.recording;
    $('manual-touch').disabled = !recorder.recording;
    $('manual-touch').textContent = recorder.manual ? 'Aangeraakt' : 'Niet aangeraakt';
    $('manual-touch').setAttribute('aria-pressed', String(recorder.manual));
    $('measured-auto-status').textContent = detector.touched ? 'Aangeraakt' : 'Niet aangeraakt';
    $('measured-auto-status').classList.toggle('is-touched', detector.touched);
    $('measurement-csv').disabled = !recorder.rows.length;
    $('measurement-state').textContent = recorder.recording ? `Meting ${recorder.session} loopt` : recorder.session ? `Meting ${recorder.session} gestopt` : 'Nog geen meting';
  }
  function note(event) {
    const now = performance.now(); recorder.add(event, now, timestamp(now), getContext()); refresh();
  }
  function stop(reason = 'stop') {
    const now = performance.now(); recorder.stop(now, timestamp(now), getContext(), reason); refresh();
  }
  function toggle() {
    const now = performance.now(); recorder.toggle(now, timestamp(now), getContext()); refresh();
  }
  $('measurement-start').onclick = () => {
    const context = getContext();
    if (!context.settings.active || !context.settings.frameReady) return;
    const now = performance.now(); recorder.start(now, timestamp(now), context); refresh();
  };
  $('measurement-stop').onclick = () => stop();
  $('manual-touch').onclick = toggle;
  window.addEventListener('keydown', event => {
    if (!recorder.recording || event.code !== 'Space' || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
    event.preventDefault(); if (!event.repeat) toggle();
  });
  $('measurement-csv').onclick = () => {
    if (!recorder.rows.length) return;
    download(new Blob([recorder.csv()], { type:'text/csv;charset=utf-8' }), `test-05-metingen-${Date.now()}.csv`);
  };
  $('measurement-settings').onclick = () => {
    const { settings, detector } = getContext();
    const now = performance.now();
    const value = { test:'05', exportedAtMs:timestamp(now), settings,
      calibration: { phase:detector.phase, baseline:detector.baseline, startedAtAnalysisTimeMs:detector.calibrationStart, durationMs:settings.calibrationMs },
      detection: { concentrationWeight:0.8, brightnessWeight:0.2, brightnessCap:3,
        concentrationDeviationFloor:2, brightnessDeviationFloor:0.25, concentrationGateFactor:0.6, hysteresisFactor:settings.parameterMode === 'sensitivity' ? 0.55 : null,
        parameterMode:settings.parameterMode, activationThreshold:settings.activationThreshold, releaseThreshold:settings.releaseThreshold,
        concentrationActivationGate:settings.concentrationActivationGate, concentrationReleaseGate:settings.concentrationReleaseGate,
        calibrationMs:settings.calibrationMs, minimumCalibrationSamples:20, minimumValidCalibrationFraction:0.8, maximumSampleGapMs:500,
        sectorRotationsDegrees:[0,22.5], sectorsPerGrid:8, concentrationSelection:'maximum' } };
    download(new Blob([JSON.stringify(value,null,2)], {type:'application/json'}), `test-05-instellingen-${Date.now()}.json`);
  };
  const timer = setInterval(() => { if (recorder.recording) refresh(); }, 200);
  window.addEventListener('pagehide', () => { stop('page_hidden'); clearInterval(timer); });
  refresh();
  return { refresh, stop, note, sample(now, data) {
    if (recorder.recording) recorder.add('sample', now, timestamp(now), getContext(), data);
  } };
}
