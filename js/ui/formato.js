/**
 * FORMATO: trasforma orari e turni in testi da mostrare.
 * Modulo PURO (niente DOM): si prova con `npm test`.
 */

import { oraInMinuti, minutiInOra, minutiLavorati, formattaOre } from '../modello/tempo.js';

/** "08:00" → "8", "08:30" → "8:30", "14:00" → "14" (per spazi stretti). */
export function orarioBreve(ora) {
  const [h, m] = ora.split(':');
  return m === '00' ? String(Number(h)) : `${Number(h)}:${m}`;
}

/** "08:00", "13:00" → "8–13" */
export function intervalloBreve(inizio, fine) {
  return `${orarioBreve(inizio)}–${orarioBreve(fine)}`;
}

/** Fine della pausa di un turno, come "HH:MM". */
export function finePausa(turno) {
  return minutiInOra(oraInMinuti(turno.pausaInizio) + turno.pausaMinuti);
}

/** Un turno ha una pausa? */
export function haPausa(turno) {
  return Boolean(turno.pausaInizio) && turno.pausaMinuti > 0;
}

/**
 * Testi per la card di un turno:
 *   { orario: "08:00 – 13:00", pausa: "Pausa 12:30–13:00" | "", ore: "5 ore" }
 * Un turno con una pausa lunga (spezzato) mostra i due pezzi: "08:00 – 12:00 e 16:00 – 20:00".
 */
export function descriviTurno(turno, sogliaSpezzatoMinuti = 60) {
  const ore = minutiLavorati(turno);
  const testoOre = `${formattaOre(ore)} ${ore === 60 ? 'ora' : 'ore'}`;

  if (!haPausa(turno)) {
    return { orario: `${turno.inizio} – ${turno.fine}`, pausa: '', ore: testoOre };
  }
  const fine = finePausa(turno);
  if (turno.pausaMinuti >= sogliaSpezzatoMinuti) {
    return {
      orario: `${turno.inizio} – ${turno.pausaInizio} e ${fine} – ${turno.fine}`,
      pausa: 'Turno spezzato',
      ore: testoOre,
    };
  }
  return {
    orario: `${turno.inizio} – ${turno.fine}`,
    pausa: `Pausa ${turno.pausaInizio}–${fine}`,
    ore: testoOre,
  };
}

/**
 * Testo corto per la tabella della settimana e l'immagine di WhatsApp.
 * Se il turno ha una pausa si vede lo stacco, con i due pezzi separati da uno spazio:
 *   "8–13"   oppure   "8–13 14–20"   oppure   "9–12:30 13–16"
 * (chi disegna va a capo sullo spazio: un pezzo per riga).
 */
export function turnoBreve(turno) {
  if (haPausa(turno)) {
    return `${intervalloBreve(turno.inizio, turno.pausaInizio)} ${intervalloBreve(finePausa(turno), turno.fine)}`;
  }
  return intervalloBreve(turno.inizio, turno.fine);
}

/** Descrizione di un modello di turno per i pulsanti: "Mattina · 8–13". */
export function descriviModello(modello) {
  return `${modello.nome} · ${turnoBreve(modello)}`;
}

/**
 * Orari selezionabili negli elenchi a tendina: ogni `passo` minuti
 * da `dalle` ad `alle` compresi. Es. ["06:00", "06:30", …].
 */
export function orariSelezionabili(dalle = '05:00', alle = '23:30', passo = 30) {
  const elenco = [];
  for (let m = oraInMinuti(dalle); m <= oraInMinuti(alle); m += passo) elenco.push(minutiInOra(m));
  return elenco;
}

/** 90 → "1 ora e 30 minuti", 30 → "30 minuti", 240 → "4 ore". */
export function durataInParole(minuti) {
  const ore = Math.floor(minuti / 60);
  const resto = minuti % 60;
  const parti = [];
  if (ore > 0) parti.push(`${ore} ${ore === 1 ? 'ora' : 'ore'}`);
  if (resto > 0) parti.push(`${resto} minuti`);
  return parti.join(' e ') || '0 minuti';
}

// ---------------------------------------------------------------- Esigenze della settimana

const GIORNI_MINUSCOLI = ['lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato', 'domenica'];

/** [3] → "giovedì", [0, 2] → "lunedì e mercoledì", [0,1,2] → "lunedì, martedì e mercoledì", [] → "tutta la settimana". */
export function giorniInParole(giorni) {
  if (!giorni || giorni.length === 0 || giorni.length === 7) return 'tutta la settimana';
  const nomi = [...giorni].sort((a, b) => a - b).map((g) => GIORNI_MINUSCOLI[g]);
  if (nomi.length === 1) return nomi[0];
  return `${nomi.slice(0, -1).join(', ')} e ${nomi.at(-1)}`;
}

/**
 * Testo di un'esigenza (eccezione) settimanale, es.
 *   "Assente giovedì · Visita medica"
 *   "Solo pomeriggio, tutta la settimana"
 *   "20 ore questa settimana"
 */
export function descriviEccezione(e) {
  const quando = giorniInParole(e.giorni);
  const tutta = quando === 'tutta la settimana';
  let testo;
  switch (e.tipo) {
    case 'assente': testo = tutta ? 'Assente tutta la settimana' : `Assente ${quando}`; break;
    case 'solo-mattina': testo = tutta ? 'Solo mattina, tutta la settimana' : `Solo mattina ${quando}`; break;
    case 'solo-pomeriggio': testo = tutta ? 'Solo pomeriggio, tutta la settimana' : `Solo pomeriggio ${quando}`; break;
    case 'ore-diverse': testo = `${String(e.oreSettimanali ?? 0).replace('.', ',')} ore questa settimana`; break;
    default: testo = tutta ? 'Nota' : `Nota per ${quando}`;
  }
  return e.nota ? `${testo} · ${e.nota}` : testo;
}

// ---------------------------------------------------------------- Durate delle pause

/**
 * Durate della pausa tra cui scegliere (minuti). Nel negozio le pause durano
 * sempre almeno un'ora (= turno spezzato), quindi niente 30 o 45 minuti.
 */
export const DURATE_PAUSA = [60, 90, 120, 150, 180, 210, 240];

/**
 * Le durate da mostrare in un menu: quelle standard più, se diverso, il valore
 * già salvato (così un turno vecchio con 30 minuti non cambia di nascosto).
 */
export function durateDaMostrare(valoreAttuale) {
  const elenco = new Set(DURATE_PAUSA);
  if (valoreAttuale > 0) elenco.add(valoreAttuale);
  return [...elenco].sort((a, b) => a - b);
}
