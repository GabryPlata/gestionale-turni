// Funzioni di supporto per i test del motore: costruiscono piccoli negozi
// e dipendenti "su misura", in cui il risultato giusto è facile da prevedere.

import { nuovoDipendente, nuovoNegozio, nuovoGiornoNegozio } from '../js/modello/schema.js';
import { configEffettiva } from '../js/config/vincoli.js';
import { oraInMinuti } from '../js/modello/tempo.js';

export const SETTIMANA = '2026-12-14'; // lunedì

export const MATTINA = { id: 'm', nome: 'Mattina', inizio: '08:00', fine: '14:00', pausaInizio: null, pausaMinuti: 0 };
export const POMERIGGIO = { id: 'p', nome: 'Pomeriggio', inizio: '14:00', fine: '20:00', pausaInizio: null, pausaMinuti: 0 };

/**
 * Negozio aperto 8–20 nei giorni indicati, con `persone` richieste tutto il giorno.
 */
export function negozio({ giorni = [0, 1, 2, 3, 4, 5, 6], persone = 1, modelli = [MATTINA, POMERIGGIO],
  regole = [], competenze = [], turniScomodi = { apertura: false, chiusura: false, giorni: [] } } = {}) {
  return nuovoNegozio({
    giorni: [0, 1, 2, 3, 4, 5, 6].map((g) => nuovoGiornoNegozio({
      aperto: giorni.includes(g),
      fabbisogno: [{ dalle: '08:00', alle: '20:00', persone }],
    })),
    modelliTurno: modelli,
    regoleCompetenze: regole,
    competenze,
    turniScomodi,
  });
}

let contatore = 0;
/** Dipendente con valori comodi per i test (40 ore, turni da 4 a 8 ore). */
export function dipendente(campi = {}) {
  contatore++;
  return nuovoDipendente({ id: `d${contatore}`, nome: `Persona ${contatore}`, ...campi });
}

/** Input completo per il motore; la ricerca è più corta per tenere i test veloci. */
export function input(campi = {}, parametri = {}) {
  return {
    settimana: SETTIMANA,
    dipendenti: [],
    negozio: negozio(),
    eccezioni: [],
    giorniSpeciali: [],
    settimanePrecedenti: [],
    turniEsistenti: [],
    config: configEffettiva({ ricerca: { iterazioni: 3000 }, ...parametri }),
    ...campi,
  };
}

/** Turno salvato, per costruire turni bloccati o della settimana precedente. */
export function turno(dipendenteId, giorno, inizio, fine, altro = {}) {
  return { id: `t-${dipendenteId}-${giorno}-${inizio}`, giorno, dipendenteId, inizio, fine,
    pausaInizio: null, pausaMinuti: 0, modelloId: null, bloccato: false, ...altro };
}

export const turniDi = (risultato, id) => risultato.turni.filter((t) => t.dipendenteId === id);
export const testiAvvisi = (risultato) => risultato.avvisi.map((a) => a.testo);
export const oreLavorate = (t) => (oraInMinuti(t.fine) - oraInMinuti(t.inizio) - t.pausaMinuti) / 60;
