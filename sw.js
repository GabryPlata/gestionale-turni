/**
 * SERVICE WORKER: fa funzionare l'app anche SENZA INTERNET.
 *
 * Il browser lo tiene "installato" accanto all'app:
 * - alla prima visita salva nella cache tutti i file dell'app (FILE_APP);
 * - da quel momento risponde lui con i file salvati, anche offline;
 * - quando su GitHub Pages c'è una versione nuova di QUESTO file (cambia
 *   VERSIONE), il browser installa il nuovo service worker che scarica i
 *   file aggiornati. L'app mostra "È pronta una nuova versione — Aggiorna"
 *   e, al tocco, il nuovo service worker prende il posto del vecchio.
 *
 * Deve stare nella cartella principale: controlla solo i file della sua
 * cartella e delle sottocartelle.
 *
 * ⚠️ Ogni file nuovo dell'app va aggiunto a FILE_APP (un test lo controlla).
 * ⚠️ Per pubblicare un aggiornamento: `npm run nuova-versione` (vedi docs/PUBBLICAZIONE.md).
 */

const VERSIONE = '1.1.1';
const NOME_CACHE = `turni-negozio-${VERSIONE}`;

const FILE_APP = [
  './',
  './index.html',
  './guida.html',
  './manifest.webmanifest',
  './css/stile.css',
  './icone/apple-touch-icon.png',
  './icone/favicon-48.png',
  './icone/icona-192.png',
  './icone/icona-512.png',
  './icone/icona-maskable-512.png',
  './js/app.js',
  './js/versione.js',
  './js/dati-esempio.js',
  './js/config/vincoli.js',
  './js/modello/controlli.js',
  './js/modello/migrazioni.js',
  './js/modello/schema.js',
  './js/modello/tempo.js',
  './js/storage/indexeddb.js',
  './js/storage/memoria.js',
  './js/storage/storage.js',
  './js/motore/avvisi.js',
  './js/motore/casuale.js',
  './js/motore/contesto.js',
  './js/motore/greedy.js',
  './js/motore/lavoratore.js',
  './js/motore/motore.js',
  './js/motore/ricerca-locale.js',
  './js/motore/valutazione.js',
  './js/condivisione/backup.js',
  './js/condivisione/condividi.js',
  './js/condivisione/immagine.js',
  './js/condivisione/tabella-turni.js',
  './js/ui/cronologia.js',
  './js/ui/dati.js',
  './js/ui/elementi.js',
  './js/ui/finestre.js',
  './js/ui/formato.js',
  './js/ui/impostazioni-backup.js',
  './js/ui/impostazioni-comuni.js',
  './js/ui/impostazioni-dipendenti.js',
  './js/ui/impostazioni-installa.js',
  './js/ui/impostazioni-negozio.js',
  './js/ui/modifiche.js',
  './js/ui/moduli.js',
  './js/ui/motore-in-background.js',
  './js/ui/pagina-impostazioni.js',
  './js/ui/pagina-procedura.js',
  './js/ui/pagina-turni.js',
  './js/ui/pwa.js',
  './js/ui/router.js',
  './js/ui/stato.js',
  './js/ui/vista.js',
];

// ---------------------------------------------------------------- Installazione

self.addEventListener('install', (evento) => {
  evento.waitUntil((async () => {
    const cache = await caches.open(NOME_CACHE);
    // cache: 'reload' = scarica davvero dal sito, non da una copia vecchia
    // tenuta dal browser (GitHub Pages fa tenere i file per 10 minuti).
    await cache.addAll(FILE_APP.map((file) => new Request(file, { cache: 'reload' })));
  })());
  // Niente skipWaiting() qui: il nuovo service worker aspetta che la
  // responsabile tocchi "Aggiorna" (così l'app non cambia mentre lavora).
});

// ---------------------------------------------------------------- Attivazione

self.addEventListener('activate', (evento) => {
  evento.waitUntil((async () => {
    // Si cancellano le cache delle versioni precedenti.
    for (const nome of await caches.keys()) {
      if (nome.startsWith('turni-negozio-') && nome !== NOME_CACHE) await caches.delete(nome);
    }
    // Il nuovo service worker controlla subito le pagine aperte.
    await self.clients.claim();
  })());
});

// L'app chiede di passare alla nuova versione (tocco su "Aggiorna").
self.addEventListener('message', (evento) => {
  if (evento.data?.tipo === 'aggiorna') self.skipWaiting();
});

// ---------------------------------------------------------------- Richieste

self.addEventListener('fetch', (evento) => {
  const richiesta = evento.request;
  // Solo letture dal nostro sito: tutto il resto passa senza toccarlo.
  if (richiesta.method !== 'GET' || new URL(richiesta.url).origin !== self.location.origin) return;

  evento.respondWith((async () => {
    const cache = await caches.open(NOME_CACHE);
    // Prima la cache (veloce e offline), altrimenti la rete.
    // La parte "#/…" dell'indirizzo non arriva qui: aprire l'app su qualsiasi
    // pagina interna corrisponde a "./" nella cache. ignoreSearch: si ignora "?…".
    return (await cache.match(richiesta, { ignoreSearch: true })) ?? fetch(richiesta);
  })());
});
