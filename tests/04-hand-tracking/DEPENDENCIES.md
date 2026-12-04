# Lokale handherkenning

- MediaPipe Tasks Vision 0.10.21: https://registry.npmjs.org/@mediapipe/tasks-vision/-/tasks-vision-0.10.21.tgz
- Documentatie: https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker/web_js
- Model: https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
- Library en model: Apache-2.0; zie `vendor/LICENSE`.
- `assets-manifest.json` bevat bestandsgroottes en SHA-256-controlesommen.

De browser laadt alleen lokale bestanden. Beide WASM-varianten blijven beschikbaar voor browsers met en zonder SIMD. Start via localhost; openen via file:// werkt niet. Geen npm-installatie nodig. GPU wordt geprobeerd, met CPU als terugval.
