/**
 * Piccolo server web per lo SVILUPPO (nessuna dipendenza).
 *
 * Perché serve: il browser non carica i moduli JavaScript (import/export)
 * da file aperti con doppio clic (indirizzo file://). Serve un server.
 *
 * Avvio:   npm run avvia      (oppure: node strumenti/server.js)
 * Poi apri l'indirizzo stampato a schermo: sul Mac "localhost", sul
 * telefono quello con l'IP del Mac (telefono e Mac sulla stessa rete Wi-Fi).
 *
 * Nota: via IP (http, non https) il telefono non attiva service worker e
 * condivisione; per provarli si usa la versione pubblicata su GitHub Pages.
 */

import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const RADICE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORTA = Number(process.env.PORTA) || 8080;

// Tipo di contenuto per estensione: il browser ne ha bisogno, soprattutto
// per i moduli .js (devono essere "text/javascript").
const TIPI = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.md': 'text/plain; charset=utf-8',
};

const server = http.createServer(async (richiesta, risposta) => {
  let percorso = decodeURIComponent(new URL(richiesta.url, 'http://localhost').pathname);
  if (percorso.endsWith('/')) percorso += 'index.html';

  const file = path.join(RADICE, percorso);

  // Sicurezza: niente file fuori dal progetto, niente file nascosti (es. .git).
  const fuoriDalProgetto = !file.startsWith(RADICE + path.sep);
  const nascosto = percorso.split('/').some((parte) => parte.startsWith('.'));
  if (fuoriDalProgetto || nascosto) {
    risposta.writeHead(403).end('Accesso negato');
    return;
  }

  try {
    const contenuto = await readFile(file);
    risposta.writeHead(200, {
      'Content-Type': TIPI[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
      // Durante lo sviluppo vogliamo vedere sempre l'ultima versione dei file.
      'Cache-Control': 'no-store',
    });
    risposta.end(contenuto);
  } catch {
    risposta.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('File non trovato');
  }
  console.log(`${risposta.statusCode}  ${percorso}`);
});

server.listen(PORTA, '0.0.0.0', () => {
  console.log('\nServer di sviluppo avviato. Apri:');
  console.log(`  sul Mac:      http://localhost:${PORTA}/`);
  for (const interfacce of Object.values(os.networkInterfaces())) {
    for (const i of interfacce ?? []) {
      if (i.family === 'IPv4' && !i.internal) {
        console.log(`  sul telefono: http://${i.address}:${PORTA}/   (stessa rete Wi-Fi)`);
      }
    }
  }
  console.log('\nPer fermarlo: Ctrl + C\n');
});
