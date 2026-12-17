/**
 * CONTESTO DEL MOTORE
 * Trasforma i dati come sono salvati (orari "HH:MM", eccezioni sparse…) in
 * una forma comoda e veloce per i calcoli:
 * - orari in minuti dalla mezzanotte;
 * - ogni giorno diviso in "slot" da 30 minuti, ognuno con il suo fabbisogno;
 * - per ogni dipendente e giorno, l'elenco dei turni candidati già filtrati.
 *
 * Modulo PURO: niente DOM, niente storage.
 *
 * "Turno interno" = turno in minuti, usato solo dentro il motore:
 *   { id, ini, fin, pIni, pMin, modelloId, bloccato, copre, lavorati, problemi }
 *   ini/fin      inizio e fine (minuti)
 *   pIni/pMin    inizio e durata della pausa (pIni null = nessuna pausa)
 *   copre        indici degli slot del giorno in cui la persona è presente
 *   lavorati     minuti lavorati (pausa esclusa)
 *   problemi     regole del singolo turno non rispettate (vuoto = turno valido)
 */

import { oraInMinuti, minutiInOra, dataDelGiorno, aggiungiGiorni } from '../modello/tempo.js';
import { configEffettiva } from '../config/vincoli.js';

const TUTTI_I_GIORNI = [0, 1, 2, 3, 4, 5, 6];
const MINUTI_GIORNO = 24 * 60;

// ---------------------------------------------------------------- Giorni

/**
 * Orari e fabbisogno di un giorno, tenendo conto dei giorni speciali.
 * Restituisce { data, aperto, apertura, chiusura, fabbisogno, speciale }.
 * Esportata perché serve anche all'interfaccia.
 */
export function giornoEffettivo(negozio, giorniSpeciali, settimana, g) {
  const data = dataDelGiorno(settimana, g);
  const normale = negozio.giorni[g];
  const speciale = (giorniSpeciali ?? []).find((s) => s.data === data) ?? null;

  if (!speciale) {
    return { data, aperto: normale.aperto, apertura: normale.apertura,
      chiusura: normale.chiusura, fabbisogno: normale.fabbisogno, speciale: null };
  }
  if (speciale.chiuso) {
    return { data, aperto: false, apertura: normale.apertura,
      chiusura: normale.chiusura, fabbisogno: [], speciale };
  }
  return { data, aperto: true, apertura: speciale.apertura, chiusura: speciale.chiusura,
    fabbisogno: speciale.fabbisogno ?? normale.fabbisogno, speciale };
}

/** Prepara un giorno: slot da 30 minuti con persone e competenze richieste. */
function preparaGiorno(negozio, giorniSpeciali, settimana, g, passo) {
  const e = giornoEffettivo(negozio, giorniSpeciali, settimana, g);
  const giorno = {
    indice: g,
    data: e.data,
    aperto: e.aperto,
    apertura: oraInMinuti(e.apertura),
    chiusura: oraInMinuti(e.chiusura),
    slot: [],
  };
  if (!giorno.aperto) return giorno;

  for (let inizio = giorno.apertura; inizio + passo <= giorno.chiusura; inizio += passo) {
    // Se due fasce si sovrappongono vale la richiesta più alta.
    let persone = 0;
    for (const f of e.fabbisogno ?? []) {
      if (oraInMinuti(f.dalle) <= inizio && inizio + passo <= oraInMinuti(f.alle)) {
        persone = Math.max(persone, f.persone);
      }
    }
    giorno.slot.push({ inizio, persone, competenze: [] });
  }

  // Regole sulle competenze: "sempre" = tutti gli slot,
  // "apertura" = la prima mezz'ora, "chiusura" = l'ultima.
  const ultimo = giorno.slot.length - 1;
  for (const regola of negozio.regoleCompetenze ?? []) {
    if (ultimo < 0) break;
    const indici = regola.quando === 'sempre' ? giorno.slot.map((_, k) => k)
      : regola.quando === 'apertura' ? [0]
        : [ultimo];
    for (const k of indici) {
      giorno.slot[k].competenze.push({ competenzaId: regola.competenzaId, persone: regola.persone });
    }
  }
  return giorno;
}

// ---------------------------------------------------------------- Turni

/** Chiave che identifica un orario (due turni con la stessa chiave sono "uguali"). */
export function chiaveTurno(t) {
  return `${t.ini}-${t.fin}-${t.pIni ?? ''}-${t.pMin}`;
}

/** Turno salvato ("HH:MM") → orari in minuti. */
export function daTurnoSalvato(turno) {
  const pMin = turno.pausaMinuti || 0;
  return {
    id: turno.id ?? null,
    ini: oraInMinuti(turno.inizio),
    fin: oraInMinuti(turno.fine),
    pIni: pMin > 0 && turno.pausaInizio ? oraInMinuti(turno.pausaInizio) : null,
    pMin,
    modelloId: turno.modelloId ?? null,
    bloccato: Boolean(turno.bloccato),
  };
}

/** Turno interno → turno da salvare ("HH:MM"). */
export function aTurnoSalvato(ctx, dip, g, t) {
  return {
    id: t.id ?? `tur-${ctx.settimana}-${dip.id}-${g}`,
    giorno: g,
    dipendenteId: dip.id,
    inizio: minutiInOra(t.ini),
    fine: minutiInOra(t.fin),
    pausaInizio: t.pIni === null ? null : minutiInOra(t.pIni),
    pausaMinuti: t.pMin,
    modelloId: t.modelloId,
    bloccato: t.bloccato,
  };
}

/** Indici degli slot del giorno in cui la persona è presente (pausa esclusa). */
function slotCoperti(giorno, t, passo) {
  const indici = [];
  giorno.slot.forEach((s, k) => {
    const fineSlot = s.inizio + passo;
    const dentroIlTurno = s.inizio >= t.ini && fineSlot <= t.fin;
    const inPausa = t.pIni !== null && s.inizio < t.pIni + t.pMin && fineSlot > t.pIni;
    if (dentroIlTurno && !inPausa) indici.push(k);
  });
  return indici;
}

/**
 * Regole del SINGOLO turno che non sono rispettate.
 * Restituisce un array di { tipo, ... } (vuoto = turno valido).
 */
function problemiTurno(ctx, dip, giorno, t) {
  const { config } = ctx;
  const g = giorno.indice;
  const problemi = [];
  const durata = t.fin - t.ini;
  const lavorati = durata - t.pMin;

  if (!giorno.aperto) problemi.push({ tipo: 'negozio-chiuso' });
  else if (t.ini < giorno.apertura || t.fin > giorno.chiusura) problemi.push({ tipo: 'fuori-orario' });

  if (dip.indisponibile[g]) problemi.push({ tipo: 'non-disponibile' });
  if (dip.soloMattina[g] && t.fin > ctx.fineMattina) problemi.push({ tipo: 'solo-mattina' });
  if (dip.soloPomeriggio[g] && t.ini < ctx.inizioPomeriggio) problemi.push({ tipo: 'solo-pomeriggio' });

  if (lavorati < dip.minTurno) problemi.push({ tipo: 'turno-corto', minuti: lavorati });
  if (lavorati > dip.maxTurno) problemi.push({ tipo: 'turno-lungo', minuti: lavorati });

  if (durata > config.pausa.oltreOre * 60 && t.pMin < config.pausa.minimaMinuti) {
    problemi.push({ tipo: 'senza-pausa', minuti: durata });
  }
  if (t.pMin > config.pausa.spezzatoOltreMinuti && !dip.accettaSpezzato) {
    problemi.push({ tipo: 'spezzato' });
  }
  return problemi;
}

/** Completa un turno (in minuti) con slot coperti, minuti lavorati e problemi. */
export function creaTurnoInterno(ctx, dip, g, base) {
  const giorno = ctx.giorni[g];
  return {
    ...base,
    copre: slotCoperti(giorno, base, ctx.passo),
    lavorati: base.fin - base.ini - base.pMin,
    problemi: problemiTurno(ctx, dip, giorno, base),
  };
}

/**
 * Adatta un modello di turno all'orario di un giorno (es. alla vigilia il
 * negozio chiude alle 17: "Pomeriggio 14–20" diventa 14–17).
 * Restituisce null se il modello non si può usare quel giorno.
 */
function adattaModello(modello, giorno) {
  const ini = Math.max(oraInMinuti(modello.inizio), giorno.apertura);
  let fin = Math.min(oraInMinuti(modello.fine), giorno.chiusura);
  let inizioEffettivo = ini;
  if (fin <= ini) return null;

  let pIni = modello.pausaInizio && modello.pausaMinuti ? oraInMinuti(modello.pausaInizio) : null;
  let pMin = pIni === null ? 0 : modello.pausaMinuti;

  if (pIni !== null) {
    const pFin = pIni + pMin;
    if (pFin <= ini || pIni >= fin) {
      pIni = null; pMin = 0;                                  // la pausa cade fuori: tolta
    } else if (pIni <= ini && pFin < fin) {
      inizioEffettivo = pFin; pIni = null; pMin = 0;          // si inizia dopo la pausa
    } else if (pFin >= fin && pIni > ini) {
      fin = pIni; pIni = null; pMin = 0;                      // si finisce prima della pausa
    } else if (pIni <= ini && pFin >= fin) {
      return null;                                            // resterebbe solo la pausa
    }
  }

  const modificato = inizioEffettivo !== oraInMinuti(modello.inizio) || fin !== oraInMinuti(modello.fine);
  return {
    id: null,
    ini: inizioEffettivo,
    fin,
    pIni,
    pMin,
    // Se l'orario è stato accorciato non è più "quel" modello: orario personalizzato.
    modelloId: modificato ? null : modello.id,
    bloccato: false,
  };
}

/**
 * Se il negozio quel giorno apre più tardi o chiude prima del solito, oltre a
 * ACCORCIARE il modello proviamo anche a SPOSTARLO mantenendo la durata:
 * es. con chiusura alle 17, "Pomeriggio 14–20" diventa anche 11–17.
 */
function modelloSpostato(modello, giorno) {
  const ini = oraInMinuti(modello.inizio);
  const fin = oraInMinuti(modello.fine);
  let spostamento = 0;
  if (fin > giorno.chiusura) spostamento = giorno.chiusura - fin;   // indietro
  else if (ini < giorno.apertura) spostamento = giorno.apertura - ini; // avanti
  if (spostamento === 0) return null;

  const sposta = (minuti) => minutiInOra(minuti + spostamento);
  return {
    ...modello,
    inizio: sposta(ini),
    fine: sposta(fin),
    pausaInizio: modello.pausaInizio ? sposta(oraInMinuti(modello.pausaInizio)) : null,
  };
}

/** Turni candidati di un dipendente in un giorno: solo turni VALIDI e senza doppioni. */
function calcolaCandidati(ctx, dip, g) {
  const giorno = ctx.giorni[g];
  if (!giorno.aperto) return [];
  const visti = new Map();
  const aggiungi = (base) => {
    if (!base) return;
    const t = creaTurnoInterno(ctx, dip, g, base);
    if (t.problemi.length === 0 && t.copre.length > 0 && !visti.has(chiaveTurno(t))) {
      visti.set(chiaveTurno(t), t);
    }
  };

  for (const modello of ctx.modelli) {
    // I turni SPEZZATI si usano solo esattamente come li ha definiti la responsabile:
    // accorciarli o spostarli creerebbe spezzati "inventati" (es. 8–12 / 16–17).
    // Se in un giorno con orario diverso non entrano, quel giorno non si usano.
    const spezzato = modello.pausaInizio && modello.pausaMinuti > ctx.config.pausa.spezzatoOltreMinuti;
    if (spezzato) {
      const base = adattaModello(modello, giorno);
      if (base && base.modelloId === modello.id) aggiungi(base); // solo se non è stato toccato
      continue;
    }
    aggiungi(adattaModello(modello, giorno));
    const spostato = modelloSpostato(modello, giorno);
    if (spostato) {
      const base = adattaModello(spostato, giorno);
      if (base) aggiungi({ ...base, modelloId: null }); // orario diverso dal modello
    }
  }
  return [...visti.values()];
}

// ---------------------------------------------------------------- Turni scomodi

/** Quante volte un turno è "scomodo" (apertura, chiusura, giorno scomodo). */
export function contaScomodi(turniScomodi, giorno, t) {
  if (!turniScomodi) return 0;
  let n = 0;
  if (turniScomodi.apertura && t.ini === giorno.apertura) n++;
  if (turniScomodi.chiusura && t.fin === giorno.chiusura) n++;
  if ((turniScomodi.giorni ?? []).includes(giorno.indice)) n++;
  return n;
}

// ---------------------------------------------------------------- Contesto

/**
 * Prepara tutto ciò che serve al motore.
 *
 * input = {
 *   settimana:            "AAAA-MM-GG" (lunedì)
 *   dipendenti:           tutti i dipendenti (quelli non attivi vengono ignorati)
 *   negozio:              record impostazioni/negozio
 *   eccezioni:            eccezioni (vengono usate solo quelle di questa settimana)
 *   giorniSpeciali:       tutti i giorni speciali
 *   settimanePrecedenti:  settimane salvate { id, turni } (per continuità, riposo
 *                         domenica→lunedì ed equità dei turni scomodi)
 *   config:               parametri (configEffettiva); se manca si usano i predefiniti
 * }
 */
export function preparaContesto(input) {
  const config = input.config ?? configEffettiva();
  const passo = config.granularitaMinuti;
  const negozio = input.negozio;
  const giorniSpeciali = input.giorniSpeciali ?? [];

  const ctx = {
    settimana: input.settimana,
    config,
    passo,
    negozio,
    fineMattina: oraInMinuti(config.fineMattina),
    inizioPomeriggio: oraInMinuti(config.inizioPomeriggio),
    riposoMinimo: config.riposoMinimoTraTurniOre * 60,
    modelli: negozio.modelliTurno ?? [],
    nomiCompetenze: new Map((negozio.competenze ?? []).map((c) => [c.id, c.nome])),
    // Competenze usate in almeno una regola: solo queste vanno contate.
    competenzeRichieste: [...new Set((negozio.regoleCompetenze ?? []).map((r) => r.competenzaId))],
    giorni: TUTTI_I_GIORNI.map((g) => preparaGiorno(negozio, giorniSpeciali, input.settimana, g, passo)),
    dipendenti: [],
    haSettimanaPrecedente: false,
  };

  const eccezioni = (input.eccezioni ?? []).filter((e) => e.settimana === input.settimana);
  const precedenti = input.settimanePrecedenti ?? [];
  const idPrecedente = aggiungiGiorni(input.settimana, -7);
  const settimanaPrima = precedenti.find((s) => s.id === idPrecedente);
  ctx.haSettimanaPrecedente = Boolean(settimanaPrima);

  for (const d of input.dipendenti.filter((x) => x.attivo)) {
    const dip = preparaDipendente(d, eccezioni.filter((e) => e.dipendenteId === d.id));
    dip.competenzeRichieste = dip.competenze.filter((c) => ctx.competenzeRichieste.includes(c));
    ctx.dipendenti.push(dip);
    dip.candidati = TUTTI_I_GIORNI.map((g) => calcolaCandidati(ctx, dip, g));
    dip.candidatiPerChiave = dip.candidati.map((elenco) => new Map(elenco.map((t) => [chiaveTurno(t), t])));

    // Turni della settimana precedente (minuti), giorno per giorno.
    dip.precedente = TUTTI_I_GIORNI.map(() => null);
    for (const t of settimanaPrima?.turni ?? []) {
      if (t.dipendenteId === d.id) dip.precedente[t.giorno] = daTurnoSalvato(t);
    }

    // Turni scomodi delle ultime settimane.
    dip.storicoScomodi = 0;
    for (let k = 1; k <= config.settimaneStoricoTurniScomodi; k++) {
      const id = aggiungiGiorni(input.settimana, -7 * k);
      const s = precedenti.find((x) => x.id === id);
      for (const t of s?.turni ?? []) {
        if (t.dipendenteId !== d.id) continue;
        const e = giornoEffettivo(negozio, giorniSpeciali, id, t.giorno);
        const giorno = { indice: t.giorno, apertura: oraInMinuti(e.apertura), chiusura: oraInMinuti(e.chiusura) };
        dip.storicoScomodi += contaScomodi(negozio.turniScomodi, giorno, daTurnoSalvato(t));
      }
    }
  }
  return ctx;
}

/** Dipendente in forma comoda: limiti in minuti, disponibilità giorno per giorno. */
function preparaDipendente(d, eccezioni) {
  const giorniDi = (e) => (e.giorni?.length ? e.giorni : TUTTI_I_GIORNI);
  const perGiorno = (tipo) => {
    const risultato = TUTTI_I_GIORNI.map(() => false);
    for (const e of eccezioni.filter((x) => x.tipo === tipo)) {
      for (const g of giorniDi(e)) risultato[g] = true;
    }
    return risultato;
  };

  const assente = perGiorno('assente');
  const oreDiverse = eccezioni.find((e) => e.tipo === 'ore-diverse' && e.oreSettimanali != null);

  return {
    id: d.id,
    nome: d.nome,
    colore: d.colore,
    dati: d,
    limite: Math.round((oreDiverse ? oreDiverse.oreSettimanali : d.oreSettimanali) * 60),
    minTurno: Math.round(d.durataMinTurnoOre * 60),
    maxTurno: Math.round(d.durataMaxTurnoOre * 60),
    preferenza: d.preferenzaFascia,
    accettaSpezzato: Boolean(d.accettaTurnoSpezzato),
    competenze: d.competenze ?? [],
    indisponibile: TUTTI_I_GIORNI.map((g) => (d.giorniNonDisponibili ?? []).includes(g) || assente[g]),
    soloMattina: perGiorno('solo-mattina'),
    soloPomeriggio: perGiorno('solo-pomeriggio'),
  };
}

/**
 * Trasforma un elenco di turni salvati in una "assegnazione":
 * assegnazione[i][g] = turno interno del dipendente i nel giorno g, oppure null.
 * Restituisce anche:
 * - doppioni: turni di una persona che ha già un turno quel giorno;
 * - esclusi:  turni di persone non attive o sconosciute (non valutati).
 */
export function assegnazioneDaTurni(ctx, turni) {
  const indice = new Map(ctx.dipendenti.map((d, i) => [d.id, i]));
  const assegnazione = ctx.dipendenti.map(() => TUTTI_I_GIORNI.map(() => null));
  const doppioni = [];
  const esclusi = [];

  for (const turno of turni) {
    const i = indice.get(turno.dipendenteId);
    if (i === undefined) { esclusi.push(turno); continue; }
    const t = creaTurnoInterno(ctx, ctx.dipendenti[i], turno.giorno, daTurnoSalvato(turno));
    if (assegnazione[i][turno.giorno]) doppioni.push({ i, g: turno.giorno, turno });
    else assegnazione[i][turno.giorno] = t;
  }
  return { assegnazione, doppioni, esclusi };
}

export { MINUTI_GIORNO };
