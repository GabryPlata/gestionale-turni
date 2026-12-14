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
  if (turno.pausaMinuti > sogliaSpezzatoMinuti) {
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

/** Testo corto per la tabella della settimana: "8–13" oppure "8–12 16–20" (spezzato). */
export function turnoBreve(turno, sogliaSpezzatoMinuti = 60) {
  if (haPausa(turno) && turno.pausaMinuti > sogliaSpezzatoMinuti) {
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
