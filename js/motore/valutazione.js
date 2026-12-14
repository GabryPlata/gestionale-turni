/**
 * VALUTAZIONE DI UNA SOLUZIONE
 * analizza()  → elenca tutto ciò che non va (scoperture, regole violate,
 *               preferenze non rispettate) e conta le ore.
 * punteggio() → trasforma l'analisi in un numero: più è basso, meglio è.
 * valuta()    → scorciatoia veloce usata migliaia di volte dalla ricerca.
 *
 * Una "soluzione" (assegnazione) è una tabella:
 *   assegnazione[i][g] = turno interno del dipendente i nel giorno g, oppure null (riposo).
 *
 * Modulo PURO: niente DOM, niente storage.
 */

import { contaScomodi, MINUTI_GIORNO } from './contesto.js';

/**
 * Analizza una soluzione.
 * Con dettagli = true (predefinito) restituisce anche gli elenchi completi,
 * che servono per scrivere gli avvisi. Con dettagli = false calcola solo i
 * totali: è molto più veloce ed è quello che serve durante la ricerca.
 *
 * Restituisce {
 *   mancanti:    totale delle persone mancanti (somma su tutte le mezz'ore)
 *   gravita:     totale delle violazioni delle regole obbligatorie
 *   scoperture:  [{ giorno, slot, competenzaId (null = persone in generale), mancano }]   (solo dettagli)
 *   problemi:    [{ tipo, i, g?, minuti?, gravita }]                                     (solo dettagli)
 *   minuti:      minuti lavorati da ogni dipendente
 *   minutiSotto: totale dei minuti mancanti al monte ore
 *   fuoriFascia: turni fuori dalla fascia preferita
 *   scomodi:     turni scomodi di ogni dipendente (storico compreso)
 *   squilibrio:  quanto sono distribuiti male i turni scomodi
 *   cambi:       giorni diversi rispetto alla settimana precedente
 * }
 */
export function analizza(ctx, assegnazione, dettagli = true) {
  const r = {
    mancanti: 0,
    gravita: 0,
    scoperture: dettagli ? [] : null,
    problemi: dettagli ? [] : null,
    minuti: [],
    minutiSotto: 0,
    fuoriFascia: 0,
    scomodi: [],
    squilibrio: 0,
    cambi: 0,
  };

  analizzaCopertura(ctx, assegnazione, r);
  analizzaPersone(ctx, assegnazione, r);
  r.squilibrio = calcolaSquilibrio(ctx, r.scomodi);
  return r;
}

/** Registra una mezz'ora scoperta. */
function scopertura(r, giorno, slot, competenzaId, mancano) {
  r.mancanti += mancano;
  if (r.scoperture) r.scoperture.push({ giorno, slot, competenzaId, mancano });
}

/** Registra una regola obbligatoria violata. */
function problema(r, dati) {
  r.gravita += dati.gravita;
  if (r.problemi) r.problemi.push(dati);
}

/** Per ogni mezz'ora: quante persone (e quante con ogni competenza richiesta) mancano. */
function analizzaCopertura(ctx, assegnazione, r) {
  for (const giorno of ctx.giorni) {
    const nSlot = giorno.slot.length;
    if (!giorno.aperto || nSlot === 0) continue;
    const g = giorno.indice;

    // presenti[k] = persone presenti nello slot k;
    // conCompetenza[c][k] = persone con la competenza c presenti nello slot k.
    const presenti = new Array(nSlot).fill(0);
    const conCompetenza = {};
    for (const c of ctx.competenzeRichieste) conCompetenza[c] = new Array(nSlot).fill(0);

    for (let i = 0; i < ctx.dipendenti.length; i++) {
      const t = assegnazione[i][g];
      if (!t) continue;
      const competenze = ctx.dipendenti[i].competenzeRichieste;
      for (const k of t.copre) {
        presenti[k]++;
        for (const c of competenze) conCompetenza[c][k]++;
      }
    }

    for (let k = 0; k < nSlot; k++) {
      const slot = giorno.slot[k];
      if (presenti[k] < slot.persone) scopertura(r, g, k, null, slot.persone - presenti[k]);
      for (const richiesta of slot.competenze) {
        const n = conCompetenza[richiesta.competenzaId][k];
        if (n < richiesta.persone) scopertura(r, g, k, richiesta.competenzaId, richiesta.persone - n);
      }
    }
  }
}

/** Regole personali (ore, riposi, singolo turno) e preferenze, persona per persona. */
function analizzaPersone(ctx, assegnazione, r) {
  ctx.dipendenti.forEach((dip, i) => {
    let totale = 0;
    let giorniLavorati = 0;
    let turniScomodi = dip.storicoScomodi;

    for (let g = 0; g < 7; g++) {
      const t = assegnazione[i][g];

      if (t) {
        totale += t.lavorati;
        giorniLavorati++;
        // Regole del singolo turno (possono capitare solo con turni bloccati o modificati a mano).
        for (const p of t.problemi) problema(r, { ...p, i, g, gravita: 1 });

        if (dip.preferenza === 'mattina' && t.fin > ctx.fineMattina) r.fuoriFascia++;
        if (dip.preferenza === 'pomeriggio' && t.ini < ctx.inizioPomeriggio) r.fuoriFascia++;
        turniScomodi += contaScomodi(ctx.negozio.turniScomodi, ctx.giorni[g], t);
      }

      // Riposo minimo tra la fine del turno precedente e l'inizio di questo
      // (per il lunedì si guarda la domenica della settimana prima).
      const prima = g === 0 ? dip.precedente[6] : assegnazione[i][g - 1];
      if (t && prima) {
        const riposo = MINUTI_GIORNO - prima.fin + t.ini;
        if (riposo < ctx.riposoMinimo) {
          problema(r, { tipo: 'riposo-breve', i, g, minuti: riposo,
            gravita: Math.ceil((ctx.riposoMinimo - riposo) / ctx.passo) });
        }
      }

      // Continuità: il turno è diverso da quello dello stesso giorno della settimana prima?
      if (ctx.haSettimanaPrecedente && ctx.giorni[g].aperto) {
        const p = dip.precedente[g];
        if (Boolean(p) !== Boolean(t) || (t && (p.ini !== t.ini || p.fin !== t.fin))) r.cambi++;
      }
    }

    r.minuti.push(totale);
    r.scomodi.push(turniScomodi);

    if (totale > dip.limite) {
      problema(r, { tipo: 'ore-oltre', i, minuti: totale,
        gravita: Math.ceil((totale - dip.limite) / ctx.passo) });
    } else {
      r.minutiSotto += dip.limite - totale;
    }

    const giorniLiberi = 7 - giorniLavorati;
    if (giorniLiberi < ctx.config.giorniRiposoMinimiSettimana) {
      problema(r, { tipo: 'senza-riposo', i, giorniLiberi,
        gravita: ctx.config.giorniRiposoMinimiSettimana - giorniLiberi });
    }
  });
}

/**
 * Squilibrio dei turni scomodi. Ognuno dovrebbe farne una quota
 * proporzionale al suo monte ore (chi lavora 20 ore ne fa la metà di chi
 * ne lavora 40). Si somma il quadrato della differenza tra turni fatti e
 * quota: il quadrato penalizza di più gli squilibri grandi.
 */
function calcolaSquilibrio(ctx, scomodi) {
  const totaleScomodi = scomodi.reduce((a, b) => a + b, 0);
  const totaleLimiti = ctx.dipendenti.reduce((a, d) => a + d.limite, 0);
  if (totaleScomodi === 0 || totaleLimiti === 0) return 0;

  let squilibrio = 0;
  ctx.dipendenti.forEach((dip, i) => {
    const quota = (totaleScomodi * dip.limite) / totaleLimiti;
    squilibrio += (scomodi[i] - quota) ** 2;
  });
  return squilibrio;
}

/** Il "costo" della soluzione: somma delle penalità pesate (vedi config pesi). */
export function punteggio(ctx, analisi) {
  const pesi = ctx.config.pesi;
  return pesi.vincoloPersonale * analisi.gravita
    + pesi.copertura * analisi.mancanti
    + pesi.oreSottoIlMonteOre * (analisi.minutiSotto / 60)
    + pesi.fasciaNonPreferita * analisi.fuoriFascia
    + pesi.turniScomodiSquilibrati * analisi.squilibrio
    + pesi.cambioRispettoSettimanaPrima * analisi.cambi;
}

/** Punteggio di una soluzione, calcolato in modo veloce (senza dettagli). */
export function valuta(ctx, assegnazione) {
  return punteggio(ctx, analizza(ctx, assegnazione, false));
}
