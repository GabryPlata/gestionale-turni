/**
 * APP INSTALLABILE (PWA): service worker, aggiornamenti, installazione.
 *
 * - Registra sw.js (solo su HTTPS, cioè su GitHub Pages: sul server di
 *   sviluppo resta spento, altrimenti si vedrebbero sempre i file vecchi;
 *   per provarlo lì si apre l'indirizzo con "?sw=1").
 * - Quando c'è una versione nuova pronta, mostra la barra
 *   "È pronta una nuova versione — Aggiorna". Al tocco: si salvano i campi
 *   in sospeso, il nuovo service worker prende il posto del vecchio e la
 *   pagina si ricarica.
 * - Su Android tiene da parte la proposta di installazione del browser,
 *   per offrirla con un pulsante (Impostazioni › Installa l'app).
 */

import { crea, sostituisci } from './elementi.js';
import { salvaCampiInSospeso } from './moduli.js';

let aggiornamentoRichiesto = false;
let propostaInstallazione = null; // evento "beforeinstallprompt" (solo Chrome/Android)
const ascoltatori = new Set();    // chi vuole sapere quando cambia lo stato dell'installazione

/** Avvia il service worker e la gestione degli aggiornamenti. */
export function avviaPwa() {
  window.addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault(); // niente fascetta automatica: lo offriamo noi, al momento giusto
    propostaInstallazione = evento;
    avvisa();
  });
  window.addEventListener('appinstalled', () => {
    propostaInstallazione = null;
    avvisa();
  });

  // Su HTTPS (GitHub Pages) sempre; sul server di sviluppo solo aprendo l'indirizzo
  // con "?sw=1" (per provarlo: http://localhost:8080/?sw=1).
  const attivo = location.protocol === 'https:' || new URLSearchParams(location.search).has('sw');
  if (!('serviceWorker' in navigator) || !attivo) return;

  // La pagina si ricarica quando il nuovo service worker prende il controllo,
  // ma solo se l'ha chiesto la responsabile (non alla primissima installazione).
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (aggiornamentoRichiesto) location.reload();
  });

  // updateViaCache: 'none' = per controllare gli aggiornamenti si scarica sempre sw.js dal sito.
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((registrazione) => {
    const seInAttesa = (worker) => {
      // C'è già una versione in uso (controller) e una nuova pronta: si propone l'aggiornamento.
      if (worker && navigator.serviceWorker.controller) mostraAggiornamento(worker);
    };
    seInAttesa(registrazione.waiting);
    registrazione.addEventListener('updatefound', () => {
      const nuovo = registrazione.installing;
      nuovo?.addEventListener('statechange', () => {
        if (nuovo.state === 'installed') seInAttesa(nuovo);
      });
    });
    // Ogni volta che l'app torna in primo piano, si controlla se c'è una versione nuova.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registrazione.update().catch(() => {});
    });
  }).catch((errore) => console.warn('Service worker non registrato', errore));
}

function mostraAggiornamento(worker) {
  const barra = document.querySelector('#aggiornamento');
  sostituisci(barra,
    crea('span', {}, 'È pronta una nuova versione dell\'app.'),
    crea('button', {
      class: 'messaggio-azione',
      onclick: () => {
        salvaCampiInSospeso();
        aggiornamentoRichiesto = true;
        barra.textContent = 'Aggiornamento…';
        // Piccola attesa: lascia finire i salvataggi appena partiti.
        setTimeout(() => worker.postMessage({ tipo: 'aggiorna' }), 400);
      },
    }, 'Aggiorna'),
  );
  barra.hidden = false;
}

// ---------------------------------------------------------------- Installazione

/** L'app è aperta come app installata (icona sulla schermata Home)? */
export function eInstallata() {
  return window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
}

/** 'iphone' | 'android' | 'altro' (per mostrare le istruzioni giuste). */
export function sistema() {
  const ua = navigator.userAgent;
  // Gli iPad recenti si presentano come Mac, ma hanno lo schermo touch.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone';
  if (/Android/.test(ua)) return 'android';
  return 'altro';
}

/** Il browser ha proposto l'installazione (solo Chrome/Android)? */
export function puoInstallareConUnTocco() {
  return propostaInstallazione !== null;
}

/** Mostra la finestra di installazione del browser. Restituisce true se accettata. */
export async function installa() {
  if (!propostaInstallazione) return false;
  propostaInstallazione.prompt();
  const { outcome } = await propostaInstallazione.userChoice;
  propostaInstallazione = null;
  avvisa();
  return outcome === 'accepted';
}

/** Registra una funzione da chiamare quando cambia lo stato dell'installazione. */
export function quandoCambiaInstallazione(funzione) {
  ascoltatori.add(funzione);
}

function avvisa() {
  for (const f of ascoltatori) f();
}

/** I dati sono protetti dalla cancellazione automatica del browser? (true/false/null se non si sa) */
export async function datiProtetti() {
  try {
    return (await navigator.storage?.persisted?.()) ?? null;
  } catch {
    return null;
  }
}
