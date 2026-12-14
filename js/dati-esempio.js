/**
 * DATI DI ESEMPIO, completamente INVENTATI.
 * Il repository è pubblico: qui non devono mai comparire nomi o dati reali.
 * I dati veri si inseriscono solo sul telefono, dalle Impostazioni.
 *
 * Situazione simulata: negozio aperto tutti i giorni 8:00–20:00
 * (periodo natalizio), 7 dipendenti, due competenze.
 *
 * creaDatiEsempio() restituisce un oggetto nello stesso formato di un
 * file di backup, quindi si carica con storage.importaTutto().
 */

import {
  VERSIONE_DATI, NOME_APP,
  nuovoMeta, nuoviParametri, nuovoNegozio, nuovoGiornoNegozio,
  nuovoDipendente, nuovaEccezione, nuovoGiornoSpeciale, COLORI_DIPENDENTI,
} from './modello/schema.js';

// ---------------------------------------------------------------- Negozio

// Fabbisogno (persone minime per fascia), diverso tra feriali e weekend.
const FERIALE = [{ dalle: '08:00', alle: '20:00', persone: 2 }];
const VENERDI = [
  { dalle: '08:00', alle: '16:00', persone: 2 },
  { dalle: '16:00', alle: '20:00', persone: 3 },
];
const WEEKEND = [
  { dalle: '08:00', alle: '10:00', persone: 2 },
  { dalle: '10:00', alle: '20:00', persone: 3 },
];

function giorno(fabbisogno) {
  return nuovoGiornoNegozio({ apertura: '08:00', chiusura: '20:00', fabbisogno });
}

function creaNegozio() {
  return nuovoNegozio({
    giorni: [
      giorno(FERIALE), // lunedì
      giorno(FERIALE), // martedì
      giorno(FERIALE), // mercoledì
      giorno(FERIALE), // giovedì
      giorno(VENERDI), // venerdì
      giorno(WEEKEND), // sabato
      giorno(WEEKEND), // domenica
    ],
    competenze: [
      { id: 'cassa', nome: 'Cassa' },
      { id: 'chiavi', nome: 'Apertura/Chiusura' },
    ],
    regoleCompetenze: [
      { competenzaId: 'cassa', quando: 'sempre', persone: 1 },
      { competenzaId: 'chiavi', quando: 'apertura', persone: 1 },
      { competenzaId: 'chiavi', quando: 'chiusura', persone: 1 },
    ],
    // Turni tipici tra cui sceglie il motore.
    modelliTurno: [
      { id: 'mattina', nome: 'Mattina', inizio: '08:00', fine: '13:00', pausaInizio: null, pausaMinuti: 0 },
      { id: 'mattina-corta', nome: 'Mattina corta', inizio: '08:00', fine: '12:00', pausaInizio: null, pausaMinuti: 0 },
      { id: 'mattina-lunga', nome: 'Mattina lunga', inizio: '08:00', fine: '14:00', pausaInizio: null, pausaMinuti: 0 },
      { id: 'centrale', nome: 'Centrale', inizio: '09:00', fine: '16:00', pausaInizio: '12:30', pausaMinuti: 30 },
      { id: 'pomeriggio-centrale', nome: 'Pomeriggio centrale', inizio: '14:00', fine: '18:00', pausaInizio: null, pausaMinuti: 0 },
      { id: 'pomeriggio', nome: 'Pomeriggio', inizio: '14:00', fine: '20:00', pausaInizio: null, pausaMinuti: 0 },
      { id: 'pomeriggio-corto', nome: 'Pomeriggio corto', inizio: '16:00', fine: '20:00', pausaInizio: null, pausaMinuti: 0 },
      { id: 'spezzato', nome: 'Spezzato', inizio: '08:00', fine: '20:00', pausaInizio: '12:00', pausaMinuti: 240 },
    ],
    turniScomodi: { apertura: true, chiusura: true, giorni: [5, 6] },
  });
}

// ---------------------------------------------------------------- Dipendenti

function creaDipendenti() {
  return [
    nuovoDipendente({
      id: 'dip-anna', nome: 'Anna', colore: COLORI_DIPENDENTI[0],
      oreSettimanali: 40, preferenzaFascia: 'mattina',
      competenze: ['cassa', 'chiavi'],
    }),
    nuovoDipendente({
      id: 'dip-marco', nome: 'Marco', colore: COLORI_DIPENDENTI[1],
      oreSettimanali: 40, preferenzaFascia: 'pomeriggio',
      competenze: ['cassa', 'chiavi'],
    }),
    nuovoDipendente({
      id: 'dip-giulia', nome: 'Giulia', colore: COLORI_DIPENDENTI[2],
      oreSettimanali: 30, giorniNonDisponibili: [6], // mai la domenica
      competenze: ['cassa'],
    }),
    nuovoDipendente({
      id: 'dip-luca', nome: 'Luca', colore: COLORI_DIPENDENTI[3],
      oreSettimanali: 30,
      competenze: ['chiavi'],
    }),
    nuovoDipendente({
      id: 'dip-sara', nome: 'Sara', colore: COLORI_DIPENDENTI[4],
      oreSettimanali: 24, durataMaxTurnoOre: 6, preferenzaFascia: 'mattina',
      competenze: ['cassa'],
    }),
    nuovoDipendente({
      id: 'dip-paolo', nome: 'Paolo', colore: COLORI_DIPENDENTI[5],
      oreSettimanali: 24, preferenzaFascia: 'pomeriggio',
      accettaTurnoSpezzato: true,
    }),
    nuovoDipendente({
      id: 'dip-elena', nome: 'Elena', colore: COLORI_DIPENDENTI[6],
      oreSettimanali: 20, durataMaxTurnoOre: 6, giorniNonDisponibili: [0], // mai il lunedì
      competenze: ['cassa'],
    }),
  ];
}

// ---------------------------------------------------------------- Eccezioni e giorni speciali

function creaEccezioni() {
  return [
    nuovaEccezione({
      id: 'ecc-esempio-1', settimana: '2026-12-14', dipendenteId: 'dip-giulia',
      tipo: 'assente', giorni: [3], nota: 'Visita medica',
    }),
    nuovaEccezione({
      id: 'ecc-esempio-2', settimana: '2026-12-14', dipendenteId: 'dip-luca',
      tipo: 'solo-pomeriggio', giorni: [],
    }),
  ];
}

function creaGiorniSpeciali() {
  return [
    nuovoGiornoSpeciale({
      id: 'gsp-vigilia-2026', data: '2026-12-24', apertura: '08:00', chiusura: '17:00',
      fabbisogno: [{ dalle: '08:00', alle: '17:00', persone: 3 }], nota: 'Vigilia di Natale',
    }),
    nuovoGiornoSpeciale({ id: 'gsp-natale-2026', data: '2026-12-25', chiuso: true, nota: 'Natale' }),
    nuovoGiornoSpeciale({ id: 'gsp-capodanno-2027', data: '2027-01-01', chiuso: true, nota: 'Capodanno' }),
  ];
}

// ---------------------------------------------------------------- Tutto insieme

export function creaDatiEsempio() {
  return {
    app: NOME_APP,
    versione: VERSIONE_DATI,
    esportatoIl: null,
    dati: {
      impostazioni: [nuovoMeta(), creaNegozio(), nuoviParametri()],
      dipendenti: creaDipendenti(),
      eccezioni: creaEccezioni(),
      giorniSpeciali: creaGiorniSpeciali(),
      settimane: [],
    },
  };
}
