/**
 * MOTORE DI GENERAZIONE DEI TURNI — interfaccia pubblica
 * ======================================================
 * Il resto dell'app usa SOLO queste due funzioni. Per provare un altro
 * algoritmo (es. un solver) basta scrivere un modulo con la stessa
 * interfaccia e importarlo al posto di questo.
 *
 *   genera(input)          → { turni, avvisi, riepilogo, punteggio }
 *   verifica(input, turni) → { avvisi, riepilogo, punteggio }
 *
 * input = {
 *   settimana, dipendenti, negozio, eccezioni, giorniSpeciali,
 *   settimanePrecedenti: [{ id, turni }],   // per continuità, riposi ed equità
 *   turniEsistenti: [turni della settimana] // quelli con bloccato = true restano
 *   config                                  // configEffettiva(); facoltativo
 * }
 *
 * Il motore NON fallisce mai: se un vincolo non si può rispettare produce la
 * soluzione migliore possibile e lo segnala negli avvisi.
 *
 * Modulo PURO: niente DOM, niente storage. Si prova con `npm test`.
 */

import { preparaContesto, assegnazioneDaTurni, aTurnoSalvato } from './contesto.js';
import { analizza, punteggio } from './valutazione.js';
import { creaAvvisi } from './avvisi.js';
import { partiDallaSettimanaPrecedente, costruisci } from './greedy.js';
import { migliora } from './ricerca-locale.js';
import { creaCasuale } from './casuale.js';

/** Genera i turni della settimana, tenendo quelli bloccati. */
export function genera(input) {
  const ctx = preparaContesto(input);

  // 1. Si parte dai turni bloccati: non verranno mai toccati.
  const bloccati = (input.turniEsistenti ?? []).filter((t) => t.bloccato);
  const { assegnazione, doppioni, esclusi } = assegnazioneDaTurni(ctx, bloccati);

  // 2. Base: la settimana precedente. 3. Greedy. 4. Ricerca locale.
  partiDallaSettimanaPrecedente(ctx, assegnazione);
  costruisci(ctx, assegnazione);
  const finale = migliora(ctx, assegnazione, creaCasuale(ctx.config.ricerca.seme));

  // 5. Turni nel formato salvato (i bloccati in più o di persone non attive restano com'erano).
  const turni = [];
  ctx.dipendenti.forEach((dip, i) => {
    for (let g = 0; g < 7; g++) {
      if (finale[i][g]) turni.push(aTurnoSalvato(ctx, dip, g, finale[i][g]));
    }
  });
  turni.push(...doppioni.map((d) => d.turno), ...esclusi);
  ordinaTurni(turni);

  const risultato = verifica(input, turni);
  if (ctx.modelli.length === 0) {
    risultato.avvisi.unshift({
      livello: 'grave', tipo: 'senza-modelli', giorno: null, dipendenteId: null,
      testo: 'Non ci sono modelli di turno: aggiungili nelle Impostazioni',
    });
  }
  return { turni, ...risultato };
}

/**
 * Controlla un qualsiasi insieme di turni (es. dopo una modifica a mano)
 * e restituisce avvisi e riepilogo delle ore.
 */
export function verifica(input, turni) {
  const ctx = preparaContesto(input);
  const { assegnazione, doppioni } = assegnazioneDaTurni(ctx, turni);
  const analisi = analizza(ctx, assegnazione);

  return {
    avvisi: creaAvvisi(ctx, analisi, doppioni),
    riepilogo: ctx.dipendenti.map((dip, i) => ({
      dipendenteId: dip.id,
      nome: dip.nome,
      colore: dip.colore,
      minutiLavorati: analisi.minuti[i],
      minutiMonteOre: dip.limite,
    })),
    punteggio: punteggio(ctx, analisi),
  };
}

/** Ordina per giorno e poi per orario di inizio. */
function ordinaTurni(turni) {
  turni.sort((a, b) => a.giorno - b.giorno || a.inizio.localeCompare(b.inizio)
    || a.fine.localeCompare(b.fine) || a.dipendenteId.localeCompare(b.dipendenteId));
}
