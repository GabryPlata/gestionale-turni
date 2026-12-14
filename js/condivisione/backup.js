/**
 * BACKUP: le parti "pure" (senza DOM né storage), provate con `npm test`.
 * - nome del file
 * - lettura e controllo di un file di backup (con migrazione se è vecchio)
 * - riassunto in italiano di cosa contiene
 * - quando mostrare il promemoria
 *
 * Il formato del file è quello di storage.esportaTutto():
 *   { app, versione, esportatoIl, dati: { impostazioni: [...], dipendenti: [...], ... } }
 */

import { NOME_APP, ID_META } from '../modello/schema.js';
import { migra } from '../modello/migrazioni.js';
import { oggi, differenzaGiorni, etichettaData } from '../modello/tempo.js';

/** Dopo quanti giorni senza backup compare il promemoria. */
export const GIORNI_PROMEMORIA_BACKUP = 7;

/** "backup-turni-2026-12-14.json" (senza nomi: il file può finire ovunque). */
export function nomeFileBackup(adesso = new Date()) {
  return `backup-turni-${oggi(adesso)}.json`;
}

/**
 * Legge il testo di un file di backup, lo controlla e lo porta alla
 * versione attuale dei dati. Lancia un errore in italiano se non va bene.
 */
export function leggiBackup(testo) {
  let backup;
  try {
    backup = JSON.parse(testo);
  } catch {
    throw new Error('Il file non è leggibile: non sembra un backup di questa app');
  }
  if (!backup || backup.app !== NOME_APP || typeof backup.dati !== 'object' || backup.dati === null) {
    throw new Error('Questo file non è un backup dei turni');
  }
  return migra(backup);
}

/**
 * Riassunto di un backup:
 *   { dipendenti, settimane, data, testo }
 * testo es. "Backup del 14 dicembre 2026: 7 dipendenti, 3 settimane di turni"
 */
export function riassuntoBackup(backup) {
  const dipendenti = (backup.dati.dipendenti ?? []).filter((d) => d.attivo !== false).length;
  const settimane = (backup.dati.settimane ?? []).filter((s) => (s.turni ?? []).length > 0).length;
  const data = backup.esportatoIl ? oggi(new Date(backup.esportatoIl)) : null;

  const parti = [
    `${dipendenti} ${dipendenti === 1 ? 'dipendente' : 'dipendenti'}`,
    `${settimane} ${settimane === 1 ? 'settimana' : 'settimane'} di turni`,
  ];
  const quando = data ? `Backup del ${etichettaData(data).replace(/^\S+ /, '').toLowerCase()} ${data.slice(0, 4)}` : 'Backup';
  return { dipendenti, settimane, data, testo: `${quando}: ${parti.join(', ')}` };
}

/** Giorni passati dall'ultimo backup (null se non è mai stato fatto). */
export function giorniDallUltimoBackup(ultimoBackup, adesso = new Date()) {
  if (!ultimoBackup) return null;
  return differenzaGiorni(oggi(new Date(ultimoBackup)), oggi(adesso));
}

/**
 * Serve il promemoria? Sì se ci sono dati da proteggere (almeno un dipendente)
 * e il backup non è mai stato fatto oppure è più vecchio di GIORNI_PROMEMORIA_BACKUP.
 */
export function serveBackup({ ultimoBackup, haDati, adesso = new Date() }) {
  if (!haDati) return false;
  const giorni = giorniDallUltimoBackup(ultimoBackup, adesso);
  return giorni === null || giorni >= GIORNI_PROMEMORIA_BACKUP;
}

/** Testo del promemoria. */
export function testoPromemoria(ultimoBackup, adesso = new Date()) {
  const giorni = giorniDallUltimoBackup(ultimoBackup, adesso);
  if (giorni === null) return 'Non hai ancora fatto un backup dei dati.';
  return `L'ultimo backup è di ${giorni} giorni fa.`;
}

/** Il record "meta" di un backup (per leggere o aggiornare ultimoBackup). */
export function metaDi(backup) {
  return (backup.dati.impostazioni ?? []).find((r) => r.id === ID_META) ?? null;
}
