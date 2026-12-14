/**
 * MODIFICHE AI TURNI fatte a mano dalla responsabile.
 * Modulo PURO (niente DOM, niente storage): ogni funzione riceve l'elenco
 * dei turni della settimana e ne restituisce uno NUOVO, senza toccare
 * l'originale. Così il tasto Annulla può semplicemente rimettere l'elenco
 * di prima.
 *
 * Scelta importante: un turno aggiunto o modificato a mano diventa
 * BLOCCATO, così "Rigenera il resto" non cancella il lavoro fatto a mano.
 * Si può sempre sbloccare dal menu del turno.
 */

import { nuovoTurno } from '../modello/schema.js';

/** Ordina per giorno, poi per orario di inizio (come fa il motore). */
export function ordinaTurni(turni) {
  return [...turni].sort((a, b) => a.giorno - b.giorno || a.inizio.localeCompare(b.inizio)
    || a.fine.localeCompare(b.fine) || a.dipendenteId.localeCompare(b.dipendenteId));
}

/** Orario di un modello di turno, nella forma usata dalle funzioni qui sotto. */
export function orarioDaModello(modello) {
  return {
    inizio: modello.inizio,
    fine: modello.fine,
    pausaInizio: modello.pausaInizio ?? null,
    pausaMinuti: modello.pausaInizio ? modello.pausaMinuti : 0,
    modelloId: modello.id,
  };
}

/** Controlla un orario scritto a mano. Restituisce un messaggio di errore oppure null. */
export function controllaOrario(orario) {
  if (orario.fine <= orario.inizio) return "L'orario di fine deve venire dopo quello di inizio";
  if (orario.pausaInizio) {
    if (orario.pausaInizio <= orario.inizio) return 'La pausa deve iniziare dopo l\'inizio del turno';
    const [h, m] = orario.pausaInizio.split(':').map(Number);
    const finePausa = h * 60 + m + orario.pausaMinuti;
    const [hf, mf] = orario.fine.split(':').map(Number);
    if (finePausa >= hf * 60 + mf) return 'La pausa deve finire prima della fine del turno';
  }
  return null;
}

/** Il turno di una persona in un giorno (o null). */
export function turnoDi(turni, dipendenteId, giorno) {
  return turni.find((t) => t.dipendenteId === dipendenteId && t.giorno === giorno) ?? null;
}

/**
 * Aggiunge un turno. Se la persona ha già un turno quel giorno, lo sostituisce
 * (un solo turno al giorno per persona).
 * Restituisce { turni, turno }.
 */
export function aggiungiTurno(turni, { giorno, dipendenteId, orario }) {
  const turno = nuovoTurno({ giorno, dipendenteId, ...orario, bloccato: true });
  const altri = turni.filter((t) => !(t.dipendenteId === dipendenteId && t.giorno === giorno));
  return { turni: ordinaTurni([...altri, turno]), turno };
}

/** Cambia l'orario di un turno (e lo blocca). */
export function cambiaOrario(turni, id, orario) {
  return ordinaTurni(turni.map((t) => (t.id === id ? { ...t, ...orario, bloccato: true } : t)));
}

/**
 * Assegna il turno a un'altra persona (e lo blocca).
 * Se quella persona lavorava già quel giorno, le due persone si SCAMBIANO i turni.
 */
export function cambiaPersona(turni, id, nuovoDipendenteId) {
  const turno = turni.find((t) => t.id === id);
  if (!turno) return turni;
  const altro = turnoDi(turni, nuovoDipendenteId, turno.giorno);

  return ordinaTurni(turni.map((t) => {
    if (t.id === id) return { ...t, dipendenteId: nuovoDipendenteId, bloccato: true };
    if (altro && t.id === altro.id) return { ...t, dipendenteId: turno.dipendenteId, bloccato: true };
    return t;
  }));
}

/** Elimina un turno. */
export function eliminaTurno(turni, id) {
  return turni.filter((t) => t.id !== id);
}

/** Blocca un turno sbloccato e viceversa. */
export function invertiBlocco(turni, id) {
  return turni.map((t) => (t.id === id ? { ...t, bloccato: !t.bloccato } : t));
}

/** Quanti turni bloccati ci sono. */
export function contaBloccati(turni) {
  return turni.filter((t) => t.bloccato).length;
}
