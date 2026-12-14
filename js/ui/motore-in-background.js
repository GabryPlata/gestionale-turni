/**
 * Esegue il motore nel Web Worker (js/motore/lavoratore.js).
 * Se il browser non riesce ad avviare il worker, il motore gira
 * direttamente nella pagina: più lento a "rispondere", ma funziona.
 */

import { genera } from '../motore/motore.js';

let worker = null;
let workerNonDisponibile = false;
let contatore = 0;
const inAttesa = new Map(); // id della richiesta → { risolvi, rifiuta }

function avviaWorker() {
  if (worker || workerNonDisponibile) return worker;
  try {
    // type: 'module' permette di usare import dentro il worker.
    worker = new Worker(new URL('../motore/lavoratore.js', import.meta.url), { type: 'module' });
    worker.onmessage = (evento) => {
      const { id, risultato, errore } = evento.data;
      const richiesta = inAttesa.get(id);
      if (!richiesta) return;
      inAttesa.delete(id);
      if (errore) richiesta.rifiuta(new Error(errore));
      else richiesta.risolvi(risultato);
    };
    worker.onerror = (evento) => {
      // Il worker non è partito (es. browser vecchio): da ora si usa il piano B.
      evento.preventDefault?.();
      console.warn('Web Worker non disponibile, il motore gira nella pagina', evento.message);
      workerNonDisponibile = true;
      worker = null;
      for (const [id, richiesta] of inAttesa) {
        inAttesa.delete(id);
        richiesta.pianoB();
      }
    };
  } catch (errore) {
    console.warn('Web Worker non disponibile, il motore gira nella pagina', errore);
    workerNonDisponibile = true;
    worker = null;
  }
  return worker;
}

/** Piano B: motore nella pagina (dopo una piccola attesa, per far comparire il messaggio). */
function generaNellaPagina(input) {
  return new Promise((risolvi, rifiuta) => {
    setTimeout(() => {
      try { risolvi(genera(input)); } catch (errore) { rifiuta(errore); }
    }, 50);
  });
}

/** Genera i turni senza bloccare la pagina. Restituisce una Promise con il risultato del motore. */
export function generaInBackground(input) {
  const w = avviaWorker();
  if (!w) return generaNellaPagina(input);

  return new Promise((risolvi, rifiuta) => {
    const id = ++contatore;
    inAttesa.set(id, {
      risolvi,
      rifiuta,
      pianoB: () => generaNellaPagina(input).then(risolvi, rifiuta),
    });
    w.postMessage({ id, input });
  });
}
