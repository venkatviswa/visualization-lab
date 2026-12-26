// Where the Lab keeps things on this computer. A checkout keeps them in the checkout, as it always has (.work/, .cdn/).
// An installed package must not write into its own folder: an update would delete it, and it may not be writable. So it uses
// ~/.visualization-lab/. VISLAB_HOME names another folder for either, and VISLAB_GALLERY a folder a team shares.
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const checkout = existsSync(join(root, 'src/vislab.html'));   // the page's source is never in the package

export function places(env = process.env, isCheckout = checkout) {
  const home = env.VISLAB_HOME ? resolve(env.VISLAB_HOME) : isCheckout ? null : join(homedir(), '.visualization-lab');
  return {
    gallery: env.VISLAB_GALLERY ? resolve(env.VISLAB_GALLERY) : home ? join(home, 'gallery') : join(root, '.work/gallery'),   // the shared gallery (studio/gallery.mjs)
    projects: home ? join(home, 'studio') : join(root, '.work/studio'),   // one folder per Studio project
    libraries: home ? join(home, 'lib') : join(root, '.cdn')              // the pinned library files, laid out like the CDN
  };
}
// The command that starts a part of the Lab, as this copy's user would type it.
export const command = (name, isCheckout = checkout) => isCheckout ? 'npm run ' + name : 'visualization-lab ' + name;
