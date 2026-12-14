/**
 * APP: avvio e navigazione tra le pagine.
 *
 * Ogni pagina è una funzione che restituisce { intestazione, contenuto, barra }:
 *   #/                 → pagina-turni.js
 *   #/prepara[/2]      → pagina-procedura.js
 *   #/impostazioni/…   → pagina-impostazioni.js
 * Lo stato e le operazioni comuni (salvataggio, Annulla) sono in ui/stato.js.
 */

import * as storage from './storage/storage.js';
import { aggiornaDatiSalvati } from './modello/migrazioni.js';
import { creaDatiEsempio } from './dati-esempio.js';
import { nuovoNegozio } from './modello/schema.js';
import { crea, sostituisci } from './ui/elementi.js';
import { disegnaBenvenuto } from './ui/vista.js';
import { mostraMessaggio } from './ui/finestre.js';
import { stato, caricaTutto, impostaRidisegno } from './ui/stato.js';
import { percorso, vai, registraVisita } from './ui/router.js';
import { paginaTurni } from './ui/pagina-turni.js';
import { paginaProcedura } from './ui/pagina-procedura.js';
import { paginaImpostazioni } from './ui/pagina-impostazioni.js';
import { avviaPwa, quandoCambiaInstallazione } from './ui/pwa.js';

// ---------------------------------------------------------------- Disegno

/** Ridisegna la pagina indicata dall'indirizzo (#/…). */
function disegna() {
  const intestazione = document.querySelector('#intestazione');
  const contenuto = document.querySelector('#contenuto');
  const barra = document.querySelector('#barra');

  if (!stato.negozio) {
    sostituisci(intestazione, crea('div', { class: 'testata-riga' }, crea('h1', {}, 'Turni negozio')));
    sostituisci(contenuto, disegnaBenvenuto(azioniBenvenuto));
    barra.hidden = true;
    return;
  }

  const [sezione, ...resto] = percorso();
  const pagina = sezione === 'impostazioni' ? paginaImpostazioni(resto)
    : sezione === 'prepara' ? paginaProcedura(resto[0])
      : paginaTurni();

  sostituisci(intestazione, pagina.intestazione);
  sostituisci(contenuto, pagina.contenuto);
  sostituisci(barra, pagina.barra);
  barra.hidden = !pagina.barra;
}

impostaRidisegno(disegna);

// Cambio di pagina (anche con il tasto Indietro del telefono).
window.addEventListener('hashchange', () => {
  registraVisita();
  const finestra = document.querySelector('#finestra');
  if (finestra.open) finestra.close();
  disegna();
  window.scrollTo({ top: 0 });
});

// ---------------------------------------------------------------- Benvenuto

const azioniBenvenuto = {
  /** Prima configurazione: negozio con orari e due turni tipici di partenza. */
  async inizia() {
    await storage.salva('impostazioni', nuovoNegozio({
      modelliTurno: [
        { id: 'mod-mattina', nome: 'Mattina', inizio: '08:00', fine: '14:00', pausaInizio: null, pausaMinuti: 0 },
        { id: 'mod-pomeriggio', nome: 'Pomeriggio', inizio: '14:00', fine: '20:00', pausaInizio: null, pausaMinuti: 0 },
      ],
    }));
    await caricaTutto();
    vai('impostazioni');
    disegna();
  },

  /** Solo per provare: carica i dati inventati di js/dati-esempio.js. */
  async caricaEsempio() {
    await storage.importaTutto(creaDatiEsempio());
    await caricaTutto();
    disegna();
    mostraMessaggio('Dati di esempio caricati');
  },
};

// ---------------------------------------------------------------- Errori

// Qualsiasi errore non previsto finisce in un messaggio leggibile.
window.addEventListener('unhandledrejection', (e) => {
  console.error(e.reason);
  mostraMessaggio(`Qualcosa non ha funzionato: ${e.reason?.message ?? 'errore sconosciuto'}`);
});

// ---------------------------------------------------------------- Avvio

/**
 * Tiene aggiornata la variabile CSS --barra-altezza con l'altezza vera della
 * barra in basso (cambia se il telefono ha il carattere ingrandito), così
 * la fine della pagina e i messaggi non finiscono sotto i pulsanti.
 */
function seguiAltezzaBarra() {
  const barra = document.querySelector('#barra');
  if (!('ResizeObserver' in window)) return;
  new ResizeObserver(() => {
    if (barra.hidden) return;
    document.documentElement.style.setProperty('--barra-altezza', `${barra.offsetHeight}px`);
  }).observe(barra);
}

async function avvia() {
  seguiAltezzaBarra();
  avviaPwa(); // service worker (offline e aggiornamenti) e installazione
  quandoCambiaInstallazione(() => disegna());
  registraVisita();
  try {
    await aggiornaDatiSalvati(storage); // migrazioni, se i dati sono di una versione vecchia
    await caricaTutto();
    disegna();
    // Chiede al browser di non cancellare i dati (funziona davvero con l'app installata).
    storage.richiediPersistenza().catch(() => {});
  } catch (errore) {
    sostituisci(document.querySelector('#contenuto'),
      crea('section', { class: 'benvenuto' },
        crea('h2', {}, 'Non riesco ad aprire i dati'),
        crea('p', {}, errore.message)));
    console.error(errore);
  }
}

avvia();
