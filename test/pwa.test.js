// Test della parte "app installabile": service worker, manifest, versione.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSIONE_APP } from '../js/versione.js';

const RADICE = fileURLToPath(new URL('..', import.meta.url));
const SW = readFileSync(join(RADICE, 'sw.js'), 'utf8');

/** L'elenco FILE_APP scritto in sw.js. */
function fileNelServiceWorker() {
  const blocco = SW.match(/const FILE_APP = \[([\s\S]*?)\];/)[1];
  return [...blocco.matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

/** Tutti i file di una cartella (anche nelle sottocartelle). */
function tuttiIFile(cartella) {
  return readdirSync(cartella).flatMap((nome) => {
    const percorso = join(cartella, nome);
    return statSync(percorso).isDirectory() ? tuttiIFile(percorso) : [percorso];
  });
}

test('la versione di sw.js è uguale a quella di js/versione.js', () => {
  assert.equal(SW.match(/const VERSIONE = '([\d.]+)'/)[1], VERSIONE_APP);
});

test('il service worker salva TUTTI i file dell\'app (e solo file che esistono)', () => {
  const elenco = fileNelServiceWorker();
  const attesi = [
    './', './index.html', './guida.html', './manifest.webmanifest',
    ...['css', 'js', 'icone'].flatMap((c) => tuttiIFile(join(RADICE, c)))
      .filter((p) => !p.endsWith('.DS_Store'))
      .map((p) => `./${relative(RADICE, p).split('\\').join('/')}`),
  ];
  const mancanti = attesi.filter((f) => !elenco.includes(f));
  const inesistenti = elenco.filter((f) => f !== './' && !existsSync(join(RADICE, f)));
  assert.deepEqual(mancanti, [], `Aggiungi a FILE_APP in sw.js: ${mancanti.join(', ')}`);
  assert.deepEqual(inesistenti, [], `Questi file in FILE_APP non esistono: ${inesistenti.join(', ')}`);
  assert.equal(new Set(elenco).size, elenco.length, 'FILE_APP contiene doppioni');
});

test('il manifest è valido e le icone esistono', () => {
  const manifest = JSON.parse(readFileSync(join(RADICE, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.name, 'Turni negozio');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));
  for (const icona of manifest.icons) {
    assert.ok(existsSync(join(RADICE, icona.src)), `manca ${icona.src}`);
  }
});

test('index.html collega manifest e icone', () => {
  const html = readFileSync(join(RADICE, 'index.html'), 'utf8');
  assert.match(html, /rel="manifest" href="manifest.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon"/);
});
