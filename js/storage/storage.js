/**
 * STORAGE: interfaccia unica per salvare e leggere i dati.
 *
 * Il resto dell'app usa SOLO le funzioni di questo file e non sa dove
 * finiscono i dati. Oggi finiscono in IndexedDB (il database del browser,
 * sul telefono). In futuro si potrà scrivere un altro "backend" (es. un
 * piccolo server Node + SQLite) con le stesse funzioni e attivarlo con
 * impostaBackend(), senza cambiare nient'altro.
 *
 * Un backend deve offrire queste funzioni, tutte asincrone (Promise):
 *   carica(collezione, id)        → oggetto oppure undefined
 *   salva(collezione, oggetto)    → salva (crea o sostituisce) per oggetto.id
 *   elenca(collezione)            → array di tutti gli oggetti
 *   elimina(collezione, id)
 *   sostituisciTutto(dati)        → cancella tutto e scrive { collezione: [oggetti] }
 *                                   in un'unica operazione (per il ripristino)
 */

import * as backendIndexedDB from './indexeddb.js';
import { COLLEZIONI, ID_META, NOME_APP, VERSIONE_DATI } from '../modello/schema.js';

let backend = backendIndexedDB;

/** Cambia il backend (usato nei test, e in futuro per un server locale). */
export function impostaBackend(nuovoBackend) {
  backend = nuovoBackend;
}

function controllaCollezione(collezione) {
  if (!COLLEZIONI.includes(collezione)) {
    throw new Error(`Collezione sconosciuta: "${collezione}"`);
  }
}

// ---------------------------------------------------------------- Operazioni base

/** Legge un oggetto. Restituisce null se non esiste. */
export async function carica(collezione, id) {
  controllaCollezione(collezione);
  return (await backend.carica(collezione, id)) ?? null;
}

/** Salva un oggetto (deve avere un campo id). Restituisce l'oggetto. */
export async function salva(collezione, oggetto) {
  controllaCollezione(collezione);
  if (!oggetto || !oggetto.id) throw new Error("Impossibile salvare un oggetto senza id");
  await backend.salva(collezione, oggetto);
  return oggetto;
}

/** Tutti gli oggetti di una collezione. */
export async function elenca(collezione) {
  controllaCollezione(collezione);
  return backend.elenca(collezione);
}

export async function elimina(collezione, id) {
  controllaCollezione(collezione);
  await backend.elimina(collezione, id);
}

// ---------------------------------------------------------------- Backup

/**
 * Esporta tutti i dati in un unico oggetto (il contenuto del file di backup):
 *   { app, versione, esportatoIl, dati: { impostazioni: [...], dipendenti: [...], ... } }
 */
export async function esportaTutto() {
  const dati = {};
  for (const collezione of COLLEZIONI) {
    dati[collezione] = await backend.elenca(collezione);
  }
  const meta = dati.impostazioni.find((r) => r.id === ID_META);
  return {
    app: NOME_APP,
    // Database vuoto (prima apertura) = versione attuale.
    versione: meta?.versione ?? VERSIONE_DATI,
    esportatoIl: new Date().toISOString(),
    dati,
  };
}

/**
 * Sostituisce TUTTI i dati con quelli del backup.
 * Non fa migrazioni: se il backup è vecchio, va prima passato a migra()
 * (vedi modello/migrazioni.js).
 */
export async function importaTutto(backup) {
  if (!backup || typeof backup.dati !== 'object' || backup.dati === null) {
    throw new Error('Il file non contiene dati validi');
  }

  const dati = {};
  for (const collezione of COLLEZIONI) {
    const elenco = backup.dati[collezione] ?? [];
    if (!Array.isArray(elenco)) throw new Error(`Dati non validi in "${collezione}"`);
    dati[collezione] = elenco;
  }

  // Il record "meta" deve sempre esistere e riportare la versione del backup.
  const meta = dati.impostazioni.find((r) => r.id === ID_META);
  if (meta) {
    meta.versione = backup.versione;
  } else {
    dati.impostazioni.push({ id: ID_META, versione: backup.versione, ultimoBackup: null });
  }

  await backend.sostituisciTutto(dati);
}

// ---------------------------------------------------------------- Persistenza

/**
 * Chiede al browser di NON cancellare mai i dati da solo (es. quando il
 * telefono ha poco spazio). Restituisce:
 *   'attivo'          il browser ha accettato
 *   'gia-attivo'      era già attivo
 *   'negato'          il browser ha rifiutato (succede se l'app non è installata)
 *   'non-supportato'  il browser non offre questa funzione
 */
export async function richiediPersistenza() {
  const s = globalThis.navigator?.storage;
  if (!s?.persist) return 'non-supportato';
  if (await s.persisted()) return 'gia-attivo';
  return (await s.persist()) ? 'attivo' : 'negato';
}
