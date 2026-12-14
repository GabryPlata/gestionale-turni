/**
 * RICERCA LOCALE (simulated annealing)
 *
 * Parte dalla soluzione del greedy e prova migliaia di piccole modifiche
 * casuali ("mosse"):
 *   - cambia:  cambia il turno di una persona in un giorno (o lo toglie)
 *   - scambia: due persone si scambiano il turno nello stesso giorno
 *   - sposta:  una persona sposta il suo turno su un giorno in cui riposa
 *
 * Una mossa che migliora (o lascia uguale) il punteggio viene sempre tenuta.
 * Una mossa che peggiora viene tenuta ogni tanto, con probabilità che cala
 * col tempo ("temperatura" che si abbassa): serve a non restare bloccati in
 * una soluzione buona ma non ottima. Alla fine si restituisce la soluzione
 * migliore mai vista.
 *
 * I turni bloccati non vengono mai toccati.
 * Modulo PURO: niente DOM, niente storage.
 */

import { valuta } from './valutazione.js';
import { chiaveTurno } from './contesto.js';

const copia = (assegnazione) => assegnazione.map((riga) => riga.slice());
const bloccato = (t) => Boolean(t && t.bloccato);

/**
 * Prova una mossa casuale. Se possibile la applica e restituisce una
 * funzione per annullarla; altrimenti restituisce null.
 */
/**
 * Il turno t (di qualcuno) reso valido per il dipendente `dip` nel giorno g:
 * restituisce il candidato con lo stesso orario, oppure undefined se non è
 * ammesso. Per t = null (riposo) restituisce null.
 */
function stessoTurnoPer(dip, g, t) {
  if (!t) return null;
  return dip.candidatiPerChiave[g].get(chiaveTurno(t));
}

/**
 * Prova a impostare più celle insieme; se una non è valida non cambia nulla.
 * `modifiche` = [[i, g, turno]]. Restituisce la funzione per annullare, o null.
 */
function applicaInsieme(a, modifiche) {
  if (modifiche.some(([, , t]) => t === undefined)) return null;
  const prima = modifiche.map(([i, g]) => [i, g, a[i][g]]);
  for (const [i, g, t] of modifiche) a[i][g] = t;
  return () => { for (const [i, g, t] of prima) a[i][g] = t; };
}

function mossaCasuale(ctx, a, casuale) {
  const n = ctx.dipendenti.length;
  const tipo = casuale.intero(6);
  const i = casuale.intero(n);
  const g = casuale.intero(7);
  const dip = ctx.dipendenti[i];

  if (tipo === 4) {
    // SCAMBIA I GIORNI: la persona i scambia il turno del giorno g con quello del giorno h.
    const h = casuale.intero(7);
    const tg = a[i][g];
    const th = a[i][h];
    if (g === h || bloccato(tg) || bloccato(th) || (!tg && !th)) return null;
    return applicaInsieme(a, [[i, g, stessoTurnoPer(dip, g, th)], [i, h, stessoTurnoPer(dip, h, tg)]]);
  }

  if (tipo === 5) {
    // SCAMBIO SU DUE GIORNI: i e j si scambiano i turni sia nel giorno g sia nel giorno h.
    // Le ore e i giorni di riposo di entrambi restano quasi uguali.
    const j = casuale.intero(n);
    const h = casuale.intero(7);
    if (i === j || g === h) return null;
    const celle = [a[i][g], a[j][g], a[i][h], a[j][h]];
    if (celle.some(bloccato)) return null;
    const altro = ctx.dipendenti[j];
    return applicaInsieme(a, [
      [i, g, stessoTurnoPer(dip, g, a[j][g])], [j, g, stessoTurnoPer(altro, g, a[i][g])],
      [i, h, stessoTurnoPer(dip, h, a[j][h])], [j, h, stessoTurnoPer(altro, h, a[i][h])],
    ]);
  }

  if (tipo === 3) {
    // MIGLIORE DELLA CELLA: prova tutti i turni possibili di i nel giorno g
    // (e il riposo) e tiene il migliore. È una piccola scelta "greedy".
    if (bloccato(a[i][g])) return null;
    const prima = a[i][g];
    let migliore = null;
    let punteggioMigliore = Infinity;
    for (const t of [null, ...dip.candidati[g]]) {
      if (t === prima) continue;
      a[i][g] = t;
      const p = valuta(ctx, a);
      if (p < punteggioMigliore) { punteggioMigliore = p; migliore = t; }
    }
    if (punteggioMigliore === Infinity) { a[i][g] = prima; return null; }
    a[i][g] = migliore;
    return () => { a[i][g] = prima; };
  }

  if (tipo === 0) {
    // CAMBIA: un altro candidato del giorno, oppure riposo.
    if (bloccato(a[i][g])) return null;
    const opzioni = [null, ...dip.candidati[g]].filter((t) => t !== a[i][g]);
    if (opzioni.length === 0) return null;
    const prima = a[i][g];
    a[i][g] = casuale.scegli(opzioni);
    return () => { a[i][g] = prima; };
  }

  if (tipo === 1) {
    // SCAMBIA: i e j si scambiano il turno di quel giorno (se valido per entrambi).
    const j = casuale.intero(n);
    if (i === j) return null;
    const ti = a[i][g];
    const tj = a[j][g];
    if (bloccato(ti) || bloccato(tj) || (!ti && !tj)) return null;
    const perJ = ti ? ctx.dipendenti[j].candidatiPerChiave[g].get(chiaveTurno(ti)) : null;
    const perI = tj ? dip.candidatiPerChiave[g].get(chiaveTurno(tj)) : null;
    if ((ti && !perJ) || (tj && !perI)) return null;
    a[i][g] = perI ?? null;
    a[j][g] = perJ ?? null;
    return () => { a[i][g] = ti; a[j][g] = tj; };
  }

  // SPOSTA: il turno del giorno g va su un giorno h in cui i riposa.
  const h = casuale.intero(7);
  const t = a[i][g];
  if (g === h || !t || bloccato(t) || a[i][h]) return null;
  const nuovo = dip.candidatiPerChiave[h].get(chiaveTurno(t)) ?? casuale.scegli(dip.candidati[h]);
  if (!nuovo) return null;
  a[i][g] = null;
  a[i][h] = nuovo;
  return () => { a[i][g] = t; a[i][h] = null; };
}

/** Migliora la soluzione. Restituisce la migliore trovata (non modifica l'originale). */
export function migliora(ctx, assegnazione, casuale) {
  const { iterazioni, temperaturaIniziale, temperaturaFinale } = ctx.config.ricerca;
  if (ctx.dipendenti.length === 0) return assegnazione;

  const attuale = copia(assegnazione);
  let punteggioAttuale = valuta(ctx, attuale);
  let migliore = copia(attuale);
  let punteggioMigliore = punteggioAttuale;

  for (let k = 0; k < iterazioni; k++) {
    // La temperatura scende da "iniziale" a "finale" in modo esponenziale.
    const temperatura = temperaturaIniziale * (temperaturaFinale / temperaturaIniziale) ** (k / iterazioni);

    const annulla = mossaCasuale(ctx, attuale, casuale);
    if (!annulla) continue;

    const nuovo = valuta(ctx, attuale);
    const peggioramento = nuovo - punteggioAttuale;

    if (peggioramento <= 0 || casuale() < Math.exp(-peggioramento / temperatura)) {
      punteggioAttuale = nuovo; // mossa accettata
      if (nuovo < punteggioMigliore - 1e-9) {
        punteggioMigliore = nuovo;
        migliore = copia(attuale);
      }
    } else {
      annulla(); // mossa rifiutata
    }
  }
  return rifinisci(ctx, migliore);
}

/**
 * RIFINITURA: prova in modo sistematico (non casuale) tutti i cambi di
 * turno e tutti gli scambi tra due persone nello stesso giorno, e applica
 * ogni modifica che migliora. Ripete finché nessuna modifica migliora:
 * così il risultato finale non si può migliorare con una singola mossa.
 */
export function rifinisci(ctx, assegnazione) {
  const a = copia(assegnazione);
  const n = ctx.dipendenti.length;
  let attuale = valuta(ctx, a);
  let migliorato = true;

  while (migliorato) {
    migliorato = false;

    for (let g = 0; g < 7; g++) {
      // Cambi: ogni persona, ogni turno possibile (o riposo).
      for (let i = 0; i < n; i++) {
        if (bloccato(a[i][g])) continue;
        for (const t of [null, ...ctx.dipendenti[i].candidati[g]]) {
          const prima = a[i][g];
          if (t === prima) continue;
          a[i][g] = t;
          const p = valuta(ctx, a);
          if (p < attuale - 1e-9) { attuale = p; migliorato = true; } else a[i][g] = prima;
        }
      }
      // Scambi: due persone si scambiano il turno di quel giorno.
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const ti = a[i][g];
          const tj = a[j][g];
          if (bloccato(ti) || bloccato(tj) || (!ti && !tj)) continue;
          const perJ = ti ? ctx.dipendenti[j].candidatiPerChiave[g].get(chiaveTurno(ti)) : null;
          const perI = tj ? ctx.dipendenti[i].candidatiPerChiave[g].get(chiaveTurno(tj)) : null;
          if ((ti && !perJ) || (tj && !perI)) continue;
          a[i][g] = perI ?? null;
          a[j][g] = perJ ?? null;
          const p = valuta(ctx, a);
          if (p < attuale - 1e-9) { attuale = p; migliorato = true; } else { a[i][g] = ti; a[j][g] = tj; }
        }
      }
    }
  }
  return a;
}
