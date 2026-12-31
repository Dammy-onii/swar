// The first thing to run: small on purpose, so the loading screen is alive while the game itself comes down the wire.
import '@fontsource/grenze-gotisch/latin-600.css';
import '@fontsource/grenze/latin-400.css';
import '@fontsource/grenze/latin-500.css';
import '@fontsource/grenze/latin-600.css';
import { arriving, failed, note } from './loader.js';

function canDraw() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext(); // browsers only allow so many at once
    return !!gl;
  } catch {
    return false;
  }
}
// The newest things the game leans on: Chrome and Edge 105, Firefox 121 and Safari 16 have them all.
const isCurrent = () => typeof structuredClone === 'function' && CSS.supports('selector(:has(a))');

function boot() {
  if (!isCurrent()) return failed('This browser is too old', 'Update it, or open Swar in another one, then try again.');
  if (!canDraw())
    return failed(
      'This browser cannot draw the game',
      'Swar needs WebGL 2. Update your browser, or turn on hardware acceleration in its settings, then try again.',
    );
  arriving();
  if (!matchMedia('(any-pointer: fine)').matches) note('Swar is played with a keyboard and a mouse.');
  import('../game/main.js').catch((error) => {
    console.error(error);
    if (navigator.onLine)
      failed('The game did not load', 'Something went wrong on the way. Trying again usually fixes it.');
    else failed('You are offline', 'Check your connection, then try again.');
  });
}

boot();
