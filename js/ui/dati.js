/**
 * DATI PER L'INTERFACCIA: legge e salva tramite lo storage e prepara
 * l'input per il motore. Qui non c'è niente di grafico.
 */

import * as storage from '../storage/storage.js';
import { ID_NEGOZIO, ID_PARAMETRI, ID_META, nuovaSettimana, nuoviParametri, nuovoMeta } from '../modello/schema.js';
import { configEffettiva } from '../config/vincoli.js';
import { aggiungiGiorni } from '../modello/tempo.js';

/**
 * Impostazioni generali (cambiano solo dalle Impostazioni):
 *   { negozio, dipendenti, giorniSpeciali, eccezioni, parametri, config, meta }
 * meta = versione dei dati e data dell'ultimo backup.
 * parametri = personalizzazioni salvate; config = valori predefiniti + personalizzazioni.
 * negozio è null se l'app non è ancora stata configurata.
 */
export async function caricaImpostazioni() {
  const [meta, negozio, parametri, dipendenti, giorniSpeciali, eccezioni] = await Promise.all([
    storage.carica('impostazioni', ID_META),
    storage.carica('impostazioni', ID_NEGOZIO),
    storage.carica('impostazioni', ID_PARAMETRI),
    storage.elenca('dipendenti'),
    storage.elenca('giorniSpeciali'),
    storage.elenca('eccezioni'),
  ]);
  return {
    negozio,
    dipendenti,
    giorniSpeciali: giorniSpeciali.sort((a, b) => a.data.localeCompare(b.data)),
    eccezioni,
    parametri: parametri ?? nuoviParametri(),
    config: configEffettiva(parametri ?? {}),
    meta: meta ?? nuovoMeta(),
  };
}

/**
 * I turni di una settimana e quelli delle settimane prima (servono al motore
 * per continuità, riposo tra domenica e lunedì ed equità dei turni scomodi).
 */
export async function caricaSettimana(settimana, config) {
  const quantePrima = Math.max(1, config.settimaneStoricoTurniScomodi);
  const idPrecedenti = Array.from({ length: quantePrima }, (_, k) => aggiungiGiorni(settimana, -7 * (k + 1)));

  const [record, ...precedenti] = await Promise.all([
    storage.carica('settimane', settimana),
    ...idPrecedenti.map((id) => storage.carica('settimane', id)),
  ]);
  return {
    turni: (record ?? nuovaSettimana(settimana)).turni,
    settimanePrecedenti: precedenti.filter(Boolean),
  };
}

/** Salva i turni di una settimana (salvataggio automatico dopo ogni modifica). */
export async function salvaSettimana(settimana, turni) {
  await storage.salva('settimane', { id: settimana, turni, aggiornataIl: new Date().toISOString() });
}

/** Input per il motore (genera / verifica) a partire dallo stato dell'app. */
export function inputMotore(stato) {
  return {
    settimana: stato.settimana,
    dipendenti: stato.dipendenti,
    negozio: stato.negozio,
    eccezioni: stato.eccezioni.filter((e) => e.settimana === stato.settimana),
    giorniSpeciali: stato.giorniSpeciali,
    settimanePrecedenti: stato.settimanePrecedenti,
    turniEsistenti: stato.turni,
    config: stato.config,
  };
}
