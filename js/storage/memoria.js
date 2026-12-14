/**
 * Backend di storage "in memoria": i dati vivono solo finché il programma
 * è in esecuzione. Serve per i test con Node (dove IndexedDB non esiste)
 * ed è un esempio di come scrivere un backend alternativo.
 *
 * Restituisce sempre COPIE degli oggetti, come fa IndexedDB: così chi
 * modifica un oggetto letto non cambia per sbaglio i dati salvati.
 */

import { COLLEZIONI } from '../modello/schema.js';

export function creaBackendMemoria() {
  // Una Map (id → oggetto) per ogni collezione.
  const archivio = Object.fromEntries(COLLEZIONI.map((c) => [c, new Map()]));

  return {
    async carica(collezione, id) {
      const oggetto = archivio[collezione].get(id);
      return oggetto === undefined ? undefined : structuredClone(oggetto);
    },
    async salva(collezione, oggetto) {
      archivio[collezione].set(oggetto.id, structuredClone(oggetto));
    },
    async elenca(collezione) {
      return [...archivio[collezione].values()].map((o) => structuredClone(o));
    },
    async elimina(collezione, id) {
      archivio[collezione].delete(id);
    },
    async sostituisciTutto(dati) {
      for (const collezione of COLLEZIONI) {
        archivio[collezione].clear();
        for (const oggetto of dati[collezione] ?? []) {
          archivio[collezione].set(oggetto.id, structuredClone(oggetto));
        }
      }
    },
  };
}
