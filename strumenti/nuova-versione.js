/**
 * Aumenta il numero di versione dell'app, in js/versione.js e in sw.js insieme.
 * Va fatto prima di ogni pubblicazione: è il cambio di sw.js che fa capire
 * ai telefoni che c'è una versione nuova (vedi docs/PUBBLICAZIONE.md).
 *
 * Avvio:  npm run nuova-versione            1.0.0 → 1.0.1  (correzioni)
 *         npm run nuova-versione -- minore  1.0.1 → 1.1.0  (funzioni nuove)
 *         npm run nuova-versione -- maggiore 1.1.0 → 2.0.0 (grandi cambiamenti)
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const radice = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE = [
  [join(radice, 'js', 'versione.js'), /VERSIONE_APP = '(\d+)\.(\d+)\.(\d+)'/],
  [join(radice, 'sw.js'), /const VERSIONE = '(\d+)\.(\d+)\.(\d+)'/],
];

const tipo = process.argv[2] ?? 'correzione';
const [, testoVersione] = readFileSync(FILE[0][0], 'utf8').match(/VERSIONE_APP = '([\d.]+)'/);
let [maggiore, minore, correzione] = testoVersione.split('.').map(Number);

if (tipo === 'maggiore') { maggiore += 1; minore = 0; correzione = 0; }
else if (tipo === 'minore') { minore += 1; correzione = 0; }
else correzione += 1;
const nuova = `${maggiore}.${minore}.${correzione}`;

for (const [percorso, modello] of FILE) {
  const testo = readFileSync(percorso, 'utf8');
  if (!modello.test(testo)) throw new Error(`Versione non trovata in ${percorso}`);
  writeFileSync(percorso, testo.replace(modello, (intero) => intero.replace(/[\d.]+(?=')/, nuova)));
}
console.log(`Versione: ${testoVersione} → ${nuova}`);
