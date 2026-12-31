// Draws docs/images/pip.webp, the picture that stands in for Pip until (or unless) the 3D one is ready.
// Bundle it (esbuild poster.js --bundle) and run it in the page; the result is in window.posterDone.
import { Pip } from './pip.js';

window.posterDone = Pip.load(document.createElement('canvas'), new URL('pip/pip.bin.gz', document.baseURI)).then((pip) => {
  pip.size(1400);
  pip.mood(0);
  pip.point = [-0.6, 0.1];
  pip.state = 'idle';
  pip.update(1, 0.016, true);
  pip.draw();
  const small = Object.assign(document.createElement('canvas'), { width: 700, height: 700 }), c = small.getContext('2d');
  c.imageSmoothingQuality = 'high';
  c.drawImage(pip.renderer.domElement, 0, 0, 700, 700);
  return { floor: pip.floor, data: small.toDataURL('image/webp', 0.9) };
});
