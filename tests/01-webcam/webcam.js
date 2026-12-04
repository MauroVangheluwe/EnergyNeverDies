import { createCamera } from '../camera.js';
import { initTestPage, download } from '../test-page.js';
const $ = id => document.getElementById(id), video = $('video');
initTestPage();
createCamera({ video,
  onStart() {
    video.hidden = false; $('placeholder').hidden = true; $('capture').disabled = false;
    $('resolution').textContent = `${video.videoWidth} × ${video.videoHeight}`;
  },
  onStop() {
    video.hidden = true; $('placeholder').hidden = false; $('capture').disabled = true; $('resolution').textContent = '';
  }
});
$('capture').onclick = () => {
  if (!video.srcObject || !video.videoWidth) return;
  const canvas = document.createElement('canvas'); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);
  canvas.toBlob(blob => { if (blob) download(blob, `test-01-${Date.now()}.png`); }, 'image/png');
};
