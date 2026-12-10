// Toont alleen de camera-instellingen die de browser voor deze camera werkelijk rapporteert.
const KEYS = ['exposureMode', 'exposureTime', 'exposureCompensation', 'iso', 'whiteBalanceMode', 'colorTemperature',
  'focusMode', 'focusDistance', 'brightness', 'contrast', 'saturation', 'sharpness', 'backgroundBlur', 'zoom', 'frameRate'];

export function cameraInfo(track) {
  if (!track) return null;
  return {
    label: track.label,
    capabilities: track.getCapabilities?.() ?? 'getCapabilities niet ondersteund',
    settings: track.getSettings?.() ?? {},
    constraints: track.getConstraints?.() ?? {}
  };
}

export function renderCameraControls(container, track, onChange = () => {}) {
  container.textContent = '';
  if (!track?.getCapabilities) { container.textContent = 'Deze browser rapporteert geen camera-instellingen.'; return; }
  const caps = track.getCapabilities(), settings = track.getSettings();
  const present = KEYS.filter(k => k in caps);
  if (!present.length) { container.textContent = 'Geen instelbare beeldparameters gerapporteerd door Chrome voor deze camera.'; return; }
  for (const key of present) {
    const cap = caps[key], label = document.createElement('label');
    label.append(key);
    let input;
    if (Array.isArray(cap)) {
      input = document.createElement('select');
      for (const v of cap) input.add(new Option(String(v), String(v)));
      input.value = String(settings[key] ?? cap[0]);
    } else if (cap && typeof cap === 'object' && 'min' in cap) {
      input = document.createElement('input'); input.type = 'range';
      input.min = cap.min; input.max = cap.max; input.step = cap.step || (cap.max - cap.min) / 100;
      input.value = settings[key] ?? cap.min;
      const out = document.createElement('output'); out.textContent = Number(input.value).toFixed(2);
      input.addEventListener('input', () => { out.textContent = Number(input.value).toFixed(2); });
      label.append(input, out);
    } else continue;
    if (!input.parentNode) label.append(input);
    input.addEventListener('change', async () => {
      const value = input.tagName === 'SELECT' ? input.value : Number(input.value);
      try {
        // Een numerieke belichting werkt meestal pas met exposureMode 'manual'.
        const extra = key === 'exposureTime' && caps.exposureMode?.includes?.('manual') ? { exposureMode: 'manual' } : {};
        const wb = key === 'colorTemperature' && caps.whiteBalanceMode?.includes?.('manual') ? { whiteBalanceMode: 'manual' } : {};
        const focus = key === 'focusDistance' && caps.focusMode?.includes?.('manual') ? { focusMode: 'manual' } : {};
        await track.applyConstraints({ advanced: [{ ...extra, ...wb, ...focus, [key]: value }] });
        onChange(key, value, null);
      } catch (e) { onChange(key, value, e); }
    });
    container.append(label);
  }
}
