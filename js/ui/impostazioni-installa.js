/**
 * IMPOSTAZIONI › INSTALLA L'APP (#/impostazioni/installa)
 * Istruzioni per mettere l'icona sulla schermata Home (Android e iPhone)
 * e stato della protezione dei dati.
 */

import * as storage from '../storage/storage.js';
import { crea } from './elementi.js';
import * as moduli from './moduli.js';
import { mostraMessaggio } from './finestre.js';
import { ridisegna } from './stato.js';
import { eInstallata, sistema, puoInstallareConUnTocco, installa, datiProtetti } from './pwa.js';
import { intestazioneSezione } from './impostazioni-comuni.js';

/** Elenco numerato di passi. */
function passi(...elenco) {
  return crea('ol', { class: 'passi' }, elenco.map((p) => crea('li', {}, p)));
}

export function paginaInstalla() {
  const installata = eInstallata();
  const quale = sistema();

  // Lo stato della protezione si legge in modo asincrono: si riempie dopo.
  const protezione = crea('p', { class: 'nota' }, 'Controllo in corso…');
  datiProtetti().then((protetti) => {
    if (protetti === true) {
      protezione.className = 'stato-ok';
      protezione.textContent = '✅ I dati sono protetti: il telefono non li cancella da solo.';
    } else {
      protezione.className = 'nota';
      protezione.textContent = protetti === false
        ? 'Non ancora protetti: se il telefono resta senza spazio potrebbe cancellarli. '
          + 'Installare l\'app di solito risolve; in ogni caso fai backup regolari.'
        : 'Questo browser non dice se i dati sono protetti: fai backup regolari.';
    }
  });

  let istruzioni;
  if (installata) {
    istruzioni = crea('p', { class: 'stato-ok' }, '✅ Stai usando l\'app installata.');
  } else if (quale === 'android') {
    istruzioni = [
      puoInstallareConUnTocco()
        ? crea('button', {
          class: 'pulsante principale largo grande',
          onclick: async () => { if (await installa()) mostraMessaggio('App installata'); ridisegna(); },
        }, '📲 Installa l\'app')
        : passi('Apri questa pagina con Chrome.',
          'Tocca i tre puntini ⋮ in alto a destra.',
          'Tocca «Installa app» (o «Aggiungi a schermata Home»).',
          'Conferma: l\'icona «Turni negozio» compare tra le app.'),
    ];
  } else if (quale === 'iphone') {
    istruzioni = [
      passi('Apri questa pagina con Safari.',
        'Tocca il pulsante Condividi (il quadrato con la freccia verso l\'alto).',
        'Scorri e tocca «Aggiungi alla schermata Home».',
        'Tocca «Aggiungi»: l\'icona «Turni negozio» compare nella schermata Home.'),
      crea('div', { class: 'promemoria' },
        crea('p', {}, crea('strong', {}, 'Importante su iPhone: '),
          'l\'app installata ha dati suoi, separati da quelli di Safari. Se hai già inserito dei dati '
          + 'in Safari, prima fai un backup (Impostazioni › Backup dei dati), poi aprilo nell\'app '
          + 'installata con «Ripristina da un backup».')),
    ];
  } else {
    istruzioni = crea('p', {}, 'Apri questa pagina dal telefono: con Chrome su Android o con Safari su iPhone.');
  }

  return {
    intestazione: intestazioneSezione('Installa l\'app', 'Un\'icona sulla schermata Home, come le altre app.'),
    contenuto: [
      moduli.riquadro(installata ? 'App installata' : 'Come si installa',
        crea('p', { class: 'nota' }, 'Installata, l\'app si apre a tutto schermo, funziona anche senza internet '
          + 'e i dati sono più al sicuro.'),
        istruzioni),
      moduli.riquadro('Protezione dei dati',
        protezione,
        crea('button', {
          class: 'pulsante secondario largo piccolo',
          onclick: async () => {
            const esito = await storage.richiediPersistenza();
            mostraMessaggio(esito === 'attivo' || esito === 'gia-attivo'
              ? 'Protezione attiva' : 'Il telefono non l\'ha concessa: installa l\'app e riprova');
            ridisegna();
          },
        }, 'Chiedi di proteggere i dati'),
      ),
    ],
  };
}
