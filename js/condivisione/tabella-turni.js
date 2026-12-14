/**
 * TABELLA DEI TURNI da disegnare nell'immagine per WhatsApp.
 * Modulo PURO: prepara solo i dati (testi e colori); il disegno vero
 * lo fa immagine.js. Così la parte "cosa mostrare" si prova con `npm test`.
 *
 * Nell'immagine NON compaiono le esigenze (es. "visita medica"):
 * finisce nel gruppo di tutti, quindi solo turni e giorni speciali.
 */

import { giornoEffettivo } from '../motore/contesto.js';
import { NOMI_GIORNI_BREVI, NOMI_GIORNI, etichettaSettimana } from '../modello/tempo.js';
import { turnoBreve } from '../ui/formato.js';

/**
 * Restituisce:
 * {
 *   titolo: "Turni 14 – 20 dicembre 2026",
 *   giorni: [{ nome: "Lun", numero: 14, chiuso: false }],
 *   righe:  [{ nome, colore, celle: [ { testi: ["8–13"], bloccato } | null, ... ] }],
 *   note:   ["Giovedì 24: aperto 08:00–17:00 · Vigilia di Natale", "Venerdì 25: chiuso · Natale"]
 * }
 */
export function tabellaTurni({ settimana, dipendenti, turni, negozio, giorniSpeciali, sogliaSpezzato = 60 }) {
  const info = [0, 1, 2, 3, 4, 5, 6].map((g) => giornoEffettivo(negozio, giorniSpeciali, settimana, g));

  // Persone attive, più chi ha comunque un turno questa settimana.
  const persone = dipendenti.filter((d) => d.attivo || turni.some((t) => t.dipendenteId === d.id));

  const righe = persone.map((d) => ({
    nome: d.nome,
    colore: d.colore,
    celle: info.map((_, g) => {
      const t = turni.find((x) => x.dipendenteId === d.id && x.giorno === g);
      return t ? { testi: turnoBreve(t, sogliaSpezzato).split(' ') } : null;
    }),
  }));

  const note = info
    .map((i, g) => {
      if (!i.speciale) return null;
      const cosa = i.aperto ? `aperto ${i.apertura}–${i.chiusura}` : 'chiuso';
      const perche = i.speciale.nota ? ` · ${i.speciale.nota}` : '';
      return `${NOMI_GIORNI[g]} ${Number(i.data.slice(8))}: ${cosa}${perche}`;
    })
    .filter(Boolean);

  return {
    titolo: `Turni ${etichettaSettimana(settimana)}`,
    giorni: info.map((i, g) => ({ nome: NOMI_GIORNI_BREVI[g], numero: Number(i.data.slice(8)), chiuso: !i.aperto })),
    righe,
    note,
  };
}
