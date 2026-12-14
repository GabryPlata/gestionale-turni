/**
 * WEB WORKER DEL MOTORE
 * Un Web Worker è un piccolo programma che il browser esegue "in parallelo"
 * alla pagina. Il motore impiega 1–2 secondi sul telefono: facendolo girare
 * qui, la pagina resta fluida e può mostrare "Sto preparando i turni…".
 *
 * Comunicazione tramite messaggi:
 *   pagina → worker:  { id, input }
 *   worker → pagina:  { id, risultato }   oppure   { id, errore }
 */

import { genera } from './motore.js';

self.onmessage = (evento) => {
  const { id, input } = evento.data;
  try {
    self.postMessage({ id, risultato: genera(input) });
  } catch (errore) {
    self.postMessage({ id, errore: errore.message });
  }
};
