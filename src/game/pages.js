// Menu pages that can be opened from anywhere and go back to where they came from.
import { play, startAudio } from '../shell/audio.js';
import { forgetAll, setSetting, settings, usualSettings } from '../shell/settings.js';
import { hud } from '../ui/hud.js';
import * as pages from '../ui/menus.js';

const tap = () => {
  startAudio();
  play('click');
};
export const page = (html, actions, kind) => hud.menu(html, { tap, ...actions }, kind);

const toggleFullScreen = async () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();

// `back` is wherever the player came from.
export const howPage = (back, tutorial, id) =>
  page(pages.how(id), { back, tab: (el) => howPage(back, tutorial, el.dataset.id), tutorial }, 'page');

export function optionsPage(back, sure) {
  const again = () => optionsPage(back);
  page(
    pages.options(sure),
    {
      back,
      flip: (el) => {
        setSetting(el.dataset.id, !settings[el.dataset.id]);
        again();
      },
      quality: (el) => {
        setSetting('quality', el.dataset.id);
        again();
      },
      usual: () => {
        usualSettings();
        again();
      },
      input: (el) => {
        setSetting(el.dataset.key, Number(el.value));
        el.nextElementSibling.textContent = `${Math.round(el.value * 100)}%`;
      },
      sure: () => optionsPage(back, true),
      forget: () => {
        forgetAll();
        again();
      },
      full: () => toggleFullScreen().then(again, () => {}),
    },
    'page',
  );
}

export const deedsPage = (back) => page(pages.deeds(), { back }, 'page');
export const recordsPage = (back) => page(pages.board(), { back }, 'page');
