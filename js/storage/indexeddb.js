/**
 * Backend di storage basato su IndexedDB (il database interno del browser).
 * I dati restano SOLO sul telefono.
 *
 * IndexedDB ha un'interfaccia "a eventi" un po' scomoda: qui la
 * trasformiamo in funzioni che restituiscono Promise (usabili con await).
 *
 * Nota: VERSIONE_DB è la versione della STRUTTURA del database (quali
 * collezioni esistono). È diversa da VERSIONE_DATI in schema.js, che
 * riguarda la forma dei dati dentro le collezioni.
 */

import { COLLEZIONI } from '../modello/schema.js';

const NOME_DB = 'gestionale-turni';
const VERSIONE_DB = 1;

let promessaDb = null;

/** Apre il database (una volta sola) e crea le collezioni se mancano. */
function apri() {
  if (promessaDb) return promessaDb;

  promessaDb = new Promise((risolvi, rifiuta) => {
    const richiesta = globalThis.indexedDB.open(NOME_DB, VERSIONE_DB);

    // Chiamato alla prima apertura o quando VERSIONE_DB aumenta.
    richiesta.onupgradeneeded = () => {
      const db = richiesta.result;
      for (const collezione of COLLEZIONI) {
        if (!db.objectStoreNames.contains(collezione)) {
          // keyPath 'id': ogni oggetto è identificato dal suo campo id.
          db.createObjectStore(collezione, { keyPath: 'id' });
        }
      }
    };

    richiesta.onsuccess = () => {
      const db = richiesta.result;
      // Se il browser chiude la connessione (succede su iPhone quando l'app
      // resta a lungo in background), la riapriamo alla prossima operazione.
      db.onclose = () => { promessaDb = null; };
      db.onversionchange = () => { db.close(); promessaDb = null; };
      risolvi(db);
    };

    richiesta.onerror = () => {
      promessaDb = null;
      rifiuta(richiesta.error);
    };
  });

  return promessaDb;
}

/**
 * Esegue un'operazione su una collezione dentro una transazione e
 * restituisce il risultato quando la transazione è completata
 * (cioè quando i dati sono davvero scritti).
 */
async function operazione(collezione, modo, azione) {
  const db = await apri();
  return new Promise((risolvi, rifiuta) => {
    const tx = db.transaction(collezione, modo);
    const richiesta = azione(tx.objectStore(collezione));
    tx.oncomplete = () => risolvi(richiesta.result);
    tx.onerror = () => rifiuta(tx.error);
    tx.onabort = () => rifiuta(tx.error);
  });
}

export function carica(collezione, id) {
  return operazione(collezione, 'readonly', (store) => store.get(id));
}

export async function salva(collezione, oggetto) {
  await operazione(collezione, 'readwrite', (store) => store.put(oggetto));
}

export function elenca(collezione) {
  return operazione(collezione, 'readonly', (store) => store.getAll());
}

export async function elimina(collezione, id) {
  await operazione(collezione, 'readwrite', (store) => store.delete(id));
}

/**
 * Cancella tutto e scrive i nuovi dati in UN'UNICA transazione:
 * se qualcosa va storto a metà, il browser annulla tutto e i dati
 * vecchi restano intatti.
 */
export async function sostituisciTutto(dati) {
  const db = await apri();
  return new Promise((risolvi, rifiuta) => {
    const tx = db.transaction(COLLEZIONI, 'readwrite');
    for (const collezione of COLLEZIONI) {
      const store = tx.objectStore(collezione);
      store.clear();
      for (const oggetto of dati[collezione] ?? []) store.put(oggetto);
    }
    tx.oncomplete = () => risolvi();
    tx.onerror = () => rifiuta(tx.error);
    tx.onabort = () => rifiuta(tx.error);
  });
}
