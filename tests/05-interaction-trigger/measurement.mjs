// Een aparte registratielaag: deze module wijzigt geen detector- of kalibratiestatus.
export class MeasurementRecorder {
  constructor() { this.rows = []; this.session = 0; this.recording = false; this.manual = false; this.elapsed = 0; }
  start(now, timestampMs, context) {
    if (this.recording) return;
    this.session++; this.startTime = now; this.elapsed = 0; this.manual = false; this.recording = true;
    this.add('start', now, timestampMs, context);
  }
  stop(now, timestampMs, context, reason = 'stop') {
    if (!this.recording) return;
    this.add(reason, now, timestampMs, context); this.elapsed = now - this.startTime; this.recording = false;
  }
  toggle(now, timestampMs, context) {
    if (!this.recording) return;
    this.manual = !this.manual;
    this.add(this.manual ? 'manual_touch' : 'manual_release', now, timestampMs, context);
  }
  add(event, now, timestampMs, context, sample = null) {
    if (!this.recording) return;
    const { detector: d, settings } = context;
    const trace = sample?.trace, sectors = sample?.sectors, before = sample?.before;
    const baseline = d.baseline, used = before?.baseline;
    const row = {
      session: this.session, timestamp_ms: timestampMs, elapsed_ms: now - this.startTime,
      analysis_time_ms: sample ? now : null, event, manual_touch: Number(this.manual), detected_touch: Number(d.touched),
      detector_phase: d.phase, detector_reason: d.reason, input_valid: sample ? Number(Number.isFinite(sample.sectors.score) && Number.isFinite(sample.brightness)) : null, signal_valid: sample ? Number(d.valid) : null, detected_count: d.count,
      mean_brightness: sample?.mean, bright_pixels_pct: sample?.brightness,
      concentration_original_pct: sectors?.originalScore, concentration_rotated_pct: sectors?.rotatedScore,
      concentration_used_pct: sectors?.score, selected_rotation_deg: sectors ? sectors.rotation * 180 / Math.PI : null,
      dominant_sector: sectors?.dominant == null ? null : sectors.dominant + 1,
      raw_detection_score: trace?.rawScore, smoothed_detection_score: trace?.score,
      normalized_concentration_raw: trace?.rawC, normalized_brightness_raw: trace?.rawB,
      normalized_concentration_smoothed: trace?.c, normalized_brightness_smoothed: trace?.b,
      concentration_smoothed_pct: sample ? d.smooth?.concentration : null, brightness_smoothed_pct: sample ? d.smooth?.brightness : null,
      activation_threshold: trace?.on, release_threshold: trace?.off,
      concentration_activation_gate: trace?.concentrationOn, concentration_release_gate: trace?.concentrationOff,
      parameter_mode: settings.parameterMode, configured_activation_threshold: settings.activationThreshold,
      configured_release_threshold: settings.releaseThreshold, configured_concentration_activation_gate: settings.concentrationActivationGate,
      configured_concentration_release_gate: settings.concentrationReleaseGate,
      sensitivity: settings.sensitivity, sensitivity_active: Number(settings.parameterMode === 'sensitivity'), brightness_threshold: settings.brightnessThreshold,
      smoothing_ms: settings.smoothingMs, smoothing_dt_ms: trace?.dt, smoothing_alpha: trace?.alpha,
      activation_duration_ms: settings.activationMs, release_duration_ms: settings.releaseMs,
      calibration_concentration_mean: baseline?.concentration.mean, calibration_concentration_std: baseline?.concentration.deviation,
      calibration_brightness_mean: baseline?.brightness.mean, calibration_brightness_std: baseline?.brightness.deviation,
      calibration_used_concentration_mean: used?.concentration.mean, calibration_used_concentration_std: used?.concentration.deviation,
      calibration_used_brightness_mean: used?.brightness.mean, calibration_used_brightness_std: used?.brightness.deviation,
      calibration_duration_ms: settings.calibrationMs, calibration_start_ms: d.calibrationStart, last_calibration_sample_ms: d.lastCalibrationSample,
      calibration_attempts: d.attempts, calibration_buffer_samples: d.samples.length, calibration_buffer_samples_before: before?.calibrationSamples,
      pending_on_before_ms: trace?.pendingOnBefore, pending_off_before_ms: trace?.pendingOffBefore,
      pending_on_checked_ms: trace?.pendingOnChecked, pending_off_checked_ms: trace?.pendingOffChecked,
      activation_elapsed_ms: trace?.activationElapsed, release_elapsed_ms: trace?.releaseElapsed,
      pending_on_after_ms: d.pendingOn, pending_off_after_ms: d.pendingOff,
      candidate_on: trace?.candidate == null ? null : Number(trace.candidate), candidate_off: trace?.release == null ? null : Number(trace.release),
      roi_x: settings.roi.x, roi_y: settings.roi.y, roi_radius: settings.roi.r,
      exclusion_x: settings.exclusion.x, exclusion_y: settings.exclusion.y, exclusion_radius: settings.exclusion.r,
      center_setting_pct: settings.centerSettingPct,
      analysis_width: settings.analysisWidth, analysis_height: settings.analysisHeight,
      camera_device_id: settings.camera?.deviceId, camera_label: settings.cameraLabel,
      phase_before: before?.phase, detected_touch_before: before ? Number(before.touched) : null
    };
    for (let grid = 0; grid < 2; grid++) for (let i = 0; i < 8; i++) {
      const values = sectors?.grids[grid], prefix = `grid_${grid}_sector_${i + 1}`;
      row[`${prefix}_pixels`] = values?.counts[i];
      row[`${prefix}_bright_pixels`] = values?.bright[i];
      row[`${prefix}_bright_pct`] = values?.percentages[i];
      row[`${prefix}_share_pct`] = values?.score == null ? null : values.shares[i] * 100;
    }
    this.rows.push(row);
  }
  csv() {
    if (!this.rows.length) return '';
    const columns = Object.keys(this.rows[0]);
    const cell = value => value == null ? '' : `"${String(value).replaceAll('"', '""')}"`;
    return '\uFEFF' + [columns.join(','), ...this.rows.map(row => columns.map(key => cell(row[key])).join(','))].join('\r\n');
  }
}
