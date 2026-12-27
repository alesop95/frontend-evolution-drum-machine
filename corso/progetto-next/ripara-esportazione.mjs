/*
 * Next 16.5.3 su Windows esporta i dati anticipati in out/<ritmo>/__next.$d$ritmo/__PAGE__.txt, ma il
 * router li chiede con il punto al posto della barra: senza questo passo l'anticipo riceve 404.
 * Altrove quelle cartelle non nascono, e il passo non fa nulla. Da togliere quando Next lo corregge.
 */
import { readdir, rename, rmdir } from 'node:fs/promises';
import { join } from 'node:path';

const OUT = join(import.meta.dirname, 'out');
const cartelle = (await readdir(OUT, { recursive: true, withFileTypes: true }))
  .filter((v) => v.isDirectory() && v.name.startsWith('__next.'));
for (const { parentPath, name } of cartelle) {
  const cartella = join(parentPath, name);
  // Dal basso in alto non serve: qui le cartelle hanno un livello solo, e rmdir fallisce se ne resta uno.
  for (const file of await readdir(cartella)) await rename(join(cartella, file), `${cartella}.${file}`);
  await rmdir(cartella);
}
