import { DETECTION_PRESETS } from './detector.mjs';
export function createParametersUI(detector, onChange) {
  const $ = id => document.getElementById(id);
  const fields = { 'activation-threshold':'activationThreshold', 'release-threshold':'releaseThreshold',
    'smoothing-ms':'smoothingMs', 'activation-ms':'activationMs', 'release-ms':'releaseMs' };
  const labels = { sensitivity:'Gevoeligheidsslider actief', original:'Preset Origineel actief', experimental:'Preset Experimenteel actief', stable:'Preset Stabiel actief', manual:'Handmatige instellingen actief' };
  function sync() {
    const parameters = detector.parameters();
    for (const [id,key] of Object.entries(fields)) $(id).value = parameters[key];
    $('parameter-preset').value = parameters.parameterMode;
    $('sensitivity').disabled = parameters.parameterMode !== 'sensitivity';
    $('sensitivity').value = detector.sensitivity; $('sensitivity-value').textContent = detector.sensitivity;
    $('parameter-state').textContent = labels[parameters.parameterMode] + ` · kalibratie ${parameters.calibrationMs / 1000} s` + (parameters.parameterMode === 'sensitivity' ? '' : ' · gevoeligheidsslider uitgeschakeld');
  }
  $('parameter-preset').onchange = () => {
    const mode = $('parameter-preset').value;
    const parameters = mode === 'manual' ? detector.parameters() : mode === 'sensitivity' ? DETECTION_PRESETS.original : DETECTION_PRESETS[mode];
    if (parameters && detector.setParameters(parameters,mode)) onChange('detection_parameters_changed');
    sync();
  };
  for (const id of Object.keys(fields)) $(id).onchange = () => {
    const parameters = { calibrationMs:detector.calibrationMs };
    for (const [field,key] of Object.entries(fields)) {
      if ($(field).value.trim() === '') { sync(); return; }
      parameters[key] = Number($(field).value);
    }
    if (detector.setParameters(parameters,'manual')) onChange('detection_parameters_changed');
    sync();
  };
  sync();
  return { sync };
}
