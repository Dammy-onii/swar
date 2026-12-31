// Where the game starts once the loading screen has fetched it.
import '../ui/style.css';
import { start } from './loop.js';

await start();
if (import.meta.env.DEV) window.swar = (await import('./debug.js')).swar;
