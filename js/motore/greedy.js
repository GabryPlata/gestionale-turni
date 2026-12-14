/**
 * COSTRUZIONE GREEDY ("avida") DELLA PRIMA SOLUZIONE
 *
 * 1. partiDallaSettimanaPrecedente(): copia i turni della settimana prima,
 *    se sono ancora validi e non creano problemi (continuità).
 * 2. costruisci(): aggiunge un turno alla volta, scegliendo ogni volta quello
 *    che migliora di più il punteggio; si ferma quando nessuna aggiunta migliora.
 *
 * "Greedy" perché ogni scelta è la migliore NEL MOMENTO in cui viene fatta,
 * senza tornare indietro: è veloce, ma non sempre ottima. Per questo dopo
 * c'è la ricerca locale.
 *
 * Modulo PURO: niente DOM, niente storage.
 */

import { analizza, valuta } from './valutazione.js';
import { creaTurnoInterno } from './contesto.js';

/** Somma delle gravità delle regole obbligatorie violate. */
function gravitaTotale(ctx, assegnazione) {
  return analizza(ctx, assegnazione, false).gravita;
}

/**
 * Copia i turni della settimana precedente dove possibile:
 * il turno deve essere valido anche questa settimana (orari, disponibilità,
 * eccezioni…) e non deve far violare regole (monte ore, riposi).
 * Modifica e restituisce l'assegnazione.
 */
export function partiDallaSettimanaPrecedente(ctx, assegnazione) {
  if (!ctx.haSettimanaPrecedente) return assegnazione;

  let gravita = gravitaTotale(ctx, assegnazione);
  for (let g = 0; g < 7; g++) {
    ctx.dipendenti.forEach((dip, i) => {
      const vecchio = dip.precedente[g];
      if (!vecchio || assegnazione[i][g]) return;

      const t = creaTurnoInterno(ctx, dip, g, { ...vecchio, id: null, bloccato: false });
      if (t.problemi.length > 0 || t.copre.length === 0) return;

      assegnazione[i][g] = t;
      const nuovaGravita = gravitaTotale(ctx, assegnazione);
      if (nuovaGravita > gravita) assegnazione[i][g] = null; // crea problemi: non lo teniamo
      else gravita = nuovaGravita;
    });
  }
  return assegnazione;
}

/**
 * Aggiunge turni finché il punteggio migliora.
 * A ogni passo prova TUTTI i turni candidati nei giorni ancora liberi e
 * tiene il migliore. Modifica e restituisce l'assegnazione.
 */
export function costruisci(ctx, assegnazione) {
  let attuale = valuta(ctx, assegnazione);

  for (;;) {
    let migliore = null;

    ctx.dipendenti.forEach((dip, i) => {
      for (let g = 0; g < 7; g++) {
        if (assegnazione[i][g]) continue; // giorno già occupato (o turno bloccato)
        for (const candidato of dip.candidati[g]) {
          assegnazione[i][g] = candidato;
          const p = valuta(ctx, assegnazione);
          assegnazione[i][g] = null;
          if (p < attuale - 1e-9 && (!migliore || p < migliore.p)) {
            migliore = { i, g, candidato, p };
          }
        }
      }
    });

    if (!migliore) return assegnazione; // nessuna aggiunta migliora: fine
    assegnazione[migliore.i][migliore.g] = migliore.candidato;
    attuale = migliore.p;
  }
}
