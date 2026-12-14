/**
 * AVVISI IN ITALIANO
 * Trasforma l'analisi di una soluzione in messaggi chiari per la responsabile.
 *
 * Ogni avviso è:
 *   { livello, tipo, testo, giorno, dipendenteId }
 *   livello: 'grave'  → regola obbligatoria non rispettata (copertura, ore, riposi…)
 *            'info'   → da sapere, ma non è un errore (es. ore sotto il monte ore)
 *   giorno / dipendenteId: a chi o a cosa si riferisce (null se non pertinente),
 *   così l'interfaccia può evidenziare il giorno o la persona.
 *
 * Modulo PURO: niente DOM, niente storage.
 */

import { NOMI_GIORNI, minutiInOra, formattaOre } from '../modello/tempo.js';

const giornoMinuscolo = (g) => NOMI_GIORNI[g].toLowerCase();

function persone(n) {
  return n === 1 ? 'manca 1 persona' : `mancano ${n} persone`;
}

/**
 * Crea l'elenco degli avvisi.
 * `doppioni` = turni in più della stessa persona nello stesso giorno.
 */
export function creaAvvisi(ctx, analisi, doppioni = []) {
  return [
    ...avvisiCopertura(ctx, analisi.scoperture),
    ...analisi.problemi.map((p) => avvisoProblema(ctx, p)),
    ...doppioni.map(({ i, g }) => ({
      livello: 'grave', tipo: 'doppio-turno', giorno: g, dipendenteId: ctx.dipendenti[i].id,
      testo: `${ctx.dipendenti[i].nome}: più di un turno ${giornoMinuscolo(g)}`,
    })),
    ...avvisiOreSotto(ctx, analisi),
  ];
}

/**
 * Raggruppa le mezz'ore scoperte consecutive con lo stesso numero di persone
 * mancanti, es. "Martedì 16:00–19:00 manca 1 persona".
 */
function avvisiCopertura(ctx, scoperture) {
  const ordinate = [...scoperture].sort((a, b) =>
    a.giorno - b.giorno
    || String(a.competenzaId ?? '').localeCompare(String(b.competenzaId ?? ''))
    || a.slot - b.slot);

  const gruppi = [];
  for (const s of ordinate) {
    const ultimo = gruppi.at(-1);
    const continua = ultimo && ultimo.giorno === s.giorno && ultimo.competenzaId === s.competenzaId
      && ultimo.mancano === s.mancano && ultimo.slotFine === s.slot - 1;
    if (continua) ultimo.slotFine = s.slot;
    else gruppi.push({ ...s, slotInizio: s.slot, slotFine: s.slot });
  }

  return gruppi.map((gr) => {
    const giorno = ctx.giorni[gr.giorno];
    const da = minutiInOra(giorno.slot[gr.slotInizio].inizio);
    const a = minutiInOra(giorno.slot[gr.slotFine].inizio + ctx.passo);
    const competenza = gr.competenzaId
      ? ` con ${ctx.nomiCompetenze.get(gr.competenzaId) ?? gr.competenzaId}` : '';
    return {
      livello: 'grave',
      tipo: gr.competenzaId ? 'competenza' : 'copertura',
      giorno: gr.giorno,
      dipendenteId: null,
      testo: `${NOMI_GIORNI[gr.giorno]} ${da}–${a} ${persone(gr.mancano)}${competenza}`,
    };
  });
}

/** Un avviso per ogni regola personale non rispettata. */
function avvisoProblema(ctx, p) {
  const dip = ctx.dipendenti[p.i];
  const nome = dip.nome;
  const giorno = p.g === undefined ? '' : giornoMinuscolo(p.g);
  const c = ctx.config;
  let testo;

  switch (p.tipo) {
    case 'ore-oltre':
      testo = `${nome}: ${formattaOre(p.minuti)} ore su ${formattaOre(dip.limite)}`;
      break;
    case 'riposo-breve': {
      const prima = p.g === 0 ? 'domenica scorsa' : giornoMinuscolo(p.g - 1);
      testo = `${nome}: tra ${prima} e ${giorno} solo ${formattaOre(p.minuti)} ore di riposo `
        + `(minimo ${c.riposoMinimoTraTurniOre})`;
      break;
    }
    case 'senza-riposo':
      testo = c.giorniRiposoMinimiSettimana === 1
        ? `${nome}: nessun giorno di riposo nella settimana`
        : `${nome}: ${p.giorniLiberi} giorni di riposo (minimo ${c.giorniRiposoMinimiSettimana})`;
      break;
    case 'negozio-chiuso':
      testo = `${nome}: turno ${giorno}, ma il negozio è chiuso`;
      break;
    case 'fuori-orario':
      testo = `${nome}: turno di ${giorno} fuori dall'orario del negozio`;
      break;
    case 'non-disponibile':
      testo = `${nome}: ${giorno} non è disponibile`;
      break;
    case 'solo-mattina':
      testo = `${nome}: ${giorno} può lavorare solo di mattina`;
      break;
    case 'solo-pomeriggio':
      testo = `${nome}: ${giorno} può lavorare solo di pomeriggio`;
      break;
    case 'turno-corto':
      testo = `${nome}: turno di ${giorno} di ${formattaOre(p.minuti)} ore `
        + `(minimo ${formattaOre(dip.minTurno)})`;
      break;
    case 'turno-lungo':
      testo = `${nome}: turno di ${giorno} di ${formattaOre(p.minuti)} ore `
        + `(massimo ${formattaOre(dip.maxTurno)})`;
      break;
    case 'senza-pausa':
      testo = `${nome}: turno di ${giorno} di più di ${c.pausa.oltreOre} ore `
        + `senza una pausa di almeno ${c.pausa.minimaMinuti} minuti`;
      break;
    case 'spezzato':
      testo = `${nome}: turno spezzato ${giorno}, ma non fa turni spezzati`;
      break;
    default:
      testo = `${nome}: regola non rispettata (${p.tipo})`;
  }

  return { livello: 'grave', tipo: p.tipo, giorno: p.g ?? null, dipendenteId: dip.id, testo };
}

/** Informazione: chi resta sotto il monte ore (almeno mezz'ora). */
function avvisiOreSotto(ctx, analisi) {
  const avvisi = [];
  ctx.dipendenti.forEach((dip, i) => {
    const mancano = dip.limite - analisi.minuti[i];
    if (mancano >= ctx.passo) {
      avvisi.push({
        livello: 'info', tipo: 'ore-sotto', giorno: null, dipendenteId: dip.id,
        testo: `${dip.nome}: ${formattaOre(analisi.minuti[i])} ore su ${formattaOre(dip.limite)}`,
      });
    }
  });
  return avvisi;
}
