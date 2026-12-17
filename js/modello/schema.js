/**
 * SCHEMA DEI DATI: descrive la forma di tutti i dati dell'app.
 * Modulo PURO (niente DOM, niente storage).
 *
 * I dati sono divisi in "collezioni". Ogni elemento di una collezione è un
 * oggetto con un campo `id` univoco.
 *
 *   impostazioni   → 3 record fissi:
 *                    - "meta"      versione dei dati, data dell'ultimo backup
 *                    - "negozio"   orari, fabbisogno, competenze, modelli di turno…
 *                    - "parametri" personalizzazioni dei vincoli (vedi js/config/vincoli.js)
 *   dipendenti     → una persona per record
 *   eccezioni      → esigenze di una persona in una settimana (assente, solo mattina…)
 *   giorniSpeciali → una data con orari diversi dal solito o chiusa (festivi, vigilie…)
 *   settimane      → i turni di una settimana; l'id è la data del lunedì
 *
 * Se cambi la forma dei dati: aumenta VERSIONE_DATI e aggiungi una migrazione
 * in migrazioni.js, così i dati già salvati sul telefono vengono aggiornati.
 */

export const NOME_APP = 'gestionale-turni';
export const VERSIONE_DATI = 1;

export const COLLEZIONI = ['impostazioni', 'dipendenti', 'eccezioni', 'giorniSpeciali', 'settimane'];

// Id dei record fissi nella collezione "impostazioni"
export const ID_META = 'meta';
export const ID_NEGOZIO = 'negozio';
export const ID_PARAMETRI = 'parametri';

// ---------------------------------------------------------------- Etichette

/** Tipi di eccezione settimanale, con il testo mostrato all'utente. */
export const TIPI_ECCEZIONE = {
  'assente': 'Assente',
  'solo-mattina': 'Solo mattina',
  'solo-pomeriggio': 'Solo pomeriggio',
  'ore-diverse': 'Ore diverse dal solito',
  'nota': 'Nota',
};

export const PREFERENZE_FASCIA = {
  'indifferente': 'Indifferente',
  'mattina': 'Mattina',
  'pomeriggio': 'Pomeriggio',
};

/** Quando si applica una regola sulle competenze. */
export const QUANDO_REGOLA = {
  'sempre': 'In tutte le fasce',
  'apertura': "All'apertura",
  'chiusura': 'Alla chiusura',
};

/**
 * Colori per i dipendenti: abbastanza scuri da rendere leggibile
 * il testo bianco sopra (contrasto ≥ 4,5:1).
 */
export const COLORI_DIPENDENTI = [
  '#2563eb', // blu
  '#dc2626', // rosso
  '#15803d', // verde
  '#9333ea', // viola
  '#c2410c', // arancio
  '#0e7490', // azzurro
  '#db2777', // rosa
  '#4d7c0f', // verde oliva
  '#854d0e', // marrone
  '#475569', // grigio
];

// ---------------------------------------------------------------- Id

/**
 * Crea un id univoco, es. "dip-lx3k9a-4f2c".
 * Non usiamo crypto.randomUUID() perché il browser lo offre solo su HTTPS,
 * e durante lo sviluppo proviamo anche via HTTP sulla rete di casa.
 */
export function nuovoId(prefisso = 'id') {
  const tempo = Date.now().toString(36);
  const caso = Math.random().toString(36).slice(2, 6);
  return `${prefisso}-${tempo}-${caso}`;
}

// ---------------------------------------------------------------- Costruttori
// Ogni funzione crea un oggetto completo con valori predefiniti sensati;
// i campi passati in `campi` sovrascrivono quelli predefiniti.

/**
 * Dipendente.
 * - oreSettimanali: monte ore del contratto (il motore non lo supera mai)
 * - durataMinTurnoOre / durataMaxTurnoOre: limiti della durata di un turno,
 *   contando le ore lavorate (pausa esclusa)
 * - giorniNonDisponibili: giorni fissi (0 = lunedì … 6 = domenica)
 * - preferenzaFascia: 'indifferente' | 'mattina' | 'pomeriggio'
 * - accettaTurnoSpezzato: se può fare turni con una pausa lunga in mezzo
 * - pausaPreferitaMinuti: non più usato (le pause le decidono i turni tipici); resta per compatibilità
 * - competenze: id delle competenze (vedi negozio.competenze)
 * - attivo: se false, il dipendente non compare nella programmazione
 */
export function nuovoDipendente(campi = {}) {
  return {
    id: nuovoId('dip'),
    nome: '',
    colore: COLORI_DIPENDENTI[0],
    oreSettimanali: 40,
    durataMinTurnoOre: 4,
    durataMaxTurnoOre: 8,
    giorniNonDisponibili: [],
    preferenzaFascia: 'indifferente',
    accettaTurnoSpezzato: false,
    pausaPreferitaMinuti: 30,
    competenze: [],
    attivo: true,
    ...campi,
  };
}

/**
 * Turno di un dipendente in un giorno (al massimo uno al giorno per persona).
 * La pausa, se c'è, è DENTRO il turno: es. 09:00–20:00 con pausa 13:00 per 180 minuti
 * è un turno spezzato 9–13 / 16–20.
 * - modelloId: il modello di turno da cui viene (null = orario personalizzato)
 * - bloccato: se true, "Rigenera" non lo modifica mai
 */
export function nuovoTurno(campi = {}) {
  return {
    id: nuovoId('tur'),
    giorno: 0,
    dipendenteId: null,
    inizio: '08:00',
    fine: '13:00',
    pausaInizio: null,
    pausaMinuti: 0,
    modelloId: null,
    bloccato: false,
    ...campi,
  };
}

/** I turni di una settimana. L'id è la data del lunedì. */
export function nuovaSettimana(settimana) {
  return {
    id: settimana,
    turni: [],
    aggiornataIl: null,
  };
}

/**
 * Eccezione: un'esigenza di un dipendente in una settimana.
 * - tipo: una delle chiavi di TIPI_ECCEZIONE
 * - giorni: giorni interessati (vuoto = tutta la settimana)
 * - oreSettimanali: solo per 'ore-diverse', il monte ore di quella settimana
 * - nota: testo libero (facoltativo per tutti i tipi)
 */
export function nuovaEccezione(campi = {}) {
  return {
    id: nuovoId('ecc'),
    settimana: null,
    dipendenteId: null,
    tipo: 'assente',
    giorni: [],
    oreSettimanali: null,
    nota: '',
    ...campi,
  };
}

/**
 * Giorno speciale del negozio (festivo, vigilia, apertura straordinaria).
 * - chiuso: se true, quel giorno non si lavora
 * - apertura / chiusura: orari di quel giorno (se non chiuso)
 * - fabbisogno: fasce di quel giorno; null = usa quelle solite del giorno della settimana
 */
export function nuovoGiornoSpeciale(campi = {}) {
  return {
    id: nuovoId('gsp'),
    data: null,
    chiuso: false,
    apertura: '08:00',
    chiusura: '20:00',
    fabbisogno: null,
    nota: '',
    ...campi,
  };
}

/** Un giorno della settimana "normale" del negozio. */
export function nuovoGiornoNegozio(campi = {}) {
  return {
    aperto: true,
    apertura: '08:00',
    chiusura: '20:00',
    // Fasce di fabbisogno: dalle/alle a passi di 30 minuti, persone minime.
    fabbisogno: [{ dalle: '08:00', alle: '20:00', persone: 2 }],
    ...campi,
  };
}

/**
 * Impostazioni del negozio.
 * - giorni: 7 elementi, da lunedì a domenica
 * - competenze: elenco modificabile, es. { id: 'cassa', nome: 'Cassa' }
 * - regoleCompetenze: es. { competenzaId: 'cassa', quando: 'sempre', persone: 1 }
 * - modelliTurno: turni tipici tra cui sceglie il motore, es.
 *     { id, nome: 'Mattina', inizio: '08:00', fine: '13:00', pausaInizio: null, pausaMinuti: 0 }
 * - turniScomodi: quali turni contano come scomodi (per distribuirli in modo equo)
 */
export function nuovoNegozio(campi = {}) {
  return {
    id: ID_NEGOZIO,
    giorni: Array.from({ length: 7 }, () => nuovoGiornoNegozio()),
    competenze: [],
    regoleCompetenze: [],
    modelliTurno: [],
    turniScomodi: { apertura: true, chiusura: true, giorni: [5, 6] },
    ...campi,
  };
}

export function nuovoMeta(campi = {}) {
  return {
    id: ID_META,
    versione: VERSIONE_DATI,
    ultimoBackup: null,
    ...campi,
  };
}

/** Personalizzazioni dei parametri: vuoto = valori di js/config/vincoli.js */
export function nuoviParametri(campi = {}) {
  return { id: ID_PARAMETRI, ...campi };
}
