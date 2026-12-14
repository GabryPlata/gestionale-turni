/**
 * MIGRAZIONI: aggiornano i dati salvati quando cambia la loro forma.
 *
 * Come funziona:
 * - Ogni backup (e il database sul telefono) ha un numero di "versione".
 * - Quando cambi la forma dei dati, aumenti VERSIONE_DATI in schema.js e
 *   aggiungi qui una funzione che trasforma i dati dalla versione vecchia
 *   alla nuova.
 * - All'avvio, l'app controlla la versione dei dati salvati e applica in
 *   ordine tutte le migrazioni mancanti (es. da 1 a 2, poi da 2 a 3).
 * - Lo stesso succede quando si ripristina un backup vecchio.
 */

import { VERSIONE_DATI } from './schema.js';

/**
 * MIGRAZIONI[n] trasforma un backup dalla versione n alla versione n + 1.
 * Riceve una COPIA del backup e la restituisce modificata.
 *
 * Esempio per il futuro (passaggio alla versione 2):
 *
 *   1: (backup) => {
 *     for (const d of backup.dati.dipendenti) d.telefono = '';
 *     return backup;
 *   },
 */
export const MIGRAZIONI = {};

/**
 * Porta un backup alla versione attuale.
 * `migrazioni` e `versioneFinale` si possono passare per i test.
 */
export function migra(backup, migrazioni = MIGRAZIONI, versioneFinale = VERSIONE_DATI) {
  let versione = backup.versione ?? 1;

  if (versione > versioneFinale) {
    throw new Error(
      "Questi dati sono stati creati con una versione più recente dell'app. " +
      "Aggiorna l'app prima di aprirli."
    );
  }

  // Lavoriamo su una copia: l'originale resta intatto se qualcosa va storto.
  let risultato = structuredClone(backup);

  while (versione < versioneFinale) {
    const passo = migrazioni[versione];
    if (!passo) {
      throw new Error(`Manca la migrazione dalla versione ${versione} alla ${versione + 1}.`);
    }
    risultato = passo(risultato);
    versione += 1;
    risultato.versione = versione;
  }

  return risultato;
}

/**
 * Controlla i dati salvati e, se sono di una versione vecchia, li aggiorna.
 * Riceve il modulo storage come parametro (così nei test si può usare
 * uno storage in memoria). Restituisce true se ha fatto una migrazione.
 */
export async function aggiornaDatiSalvati(storage) {
  const backup = await storage.esportaTutto();
  if (backup.versione === VERSIONE_DATI) return false;

  await storage.importaTutto(migra(backup));
  return true;
}
