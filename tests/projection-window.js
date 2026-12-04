document.querySelector('#fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {document.querySelector('#message').textContent='Fullscreen niet beschikbaar. Maximaliseer dit venster.';}
};
document.querySelector('#close').onclick = () => window.close();
