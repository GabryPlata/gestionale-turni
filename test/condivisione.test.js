// Test delle parti pure della fase 5: file di backup, promemoria, tabella per l'immagine.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  nomeFileBackup, leggiBackup, riassuntoBackup, serveBackup, giorniDallUltimoBackup,
  testoPromemoria, metaDi, GIORNI_PROMEMORIA_BACKUP,
} from '../js/condivisione/backup.js';
import { tabellaTurni } from '../js/condivisione/tabella-turni.js';
import { creaDatiEsempio } from '../js/dati-esempio.js';
import { ID_NEGOZIO, nuovoTurno, VERSIONE_DATI } from '../js/modello/schema.js';

// Mezzogiorno ora locale: evita sorprese con i fusi orari nei test.
const QUANDO = new Date(2026, 11, 14, 12, 0);

// ---------------------------------------------------------------- Backup

test('nome del file di backup', () => {
  assert.equal(nomeFileBackup(QUANDO), 'backup-turni-2026-12-14.json');
});

test('un backup valido si legge e resta identico (versione attuale)', () => {
  const originale = { ...creaDatiEsempio(), esportatoIl: QUANDO.toISOString() };
  const letto = leggiBackup(JSON.stringify(originale));
  assert.equal(letto.versione, VERSIONE_DATI);
  assert.deepEqual(letto.dati, originale.dati);
});

test('file non validi: errori in italiano', () => {
  assert.throws(() => leggiBackup('ciao'), /non è leggibile/);
  assert.throws(() => leggiBackup('{"app":"altro","dati":{}}'), /non è un backup dei turni/);
  assert.throws(() => leggiBackup('{"app":"gestionale-turni"}'), /non è un backup dei turni/);
  const futuro = { ...creaDatiEsempio(), versione: VERSIONE_DATI + 1 };
  assert.throws(() => leggiBackup(JSON.stringify(futuro)), /versione più recente/);
});

test('riassunto di un backup', () => {
  const backup = { ...creaDatiEsempio(), esportatoIl: QUANDO.toISOString() };
  backup.dati.settimane = [
    { id: '2026-12-07', turni: [nuovoTurno()] },
    { id: '2026-12-14', turni: [nuovoTurno(), nuovoTurno()] },
    { id: '2026-12-21', turni: [] }, // vuota: non conta
  ];
  const r = riassuntoBackup(backup);
  assert.equal(r.dipendenti, 7);
  assert.equal(r.settimane, 2);
  assert.equal(r.testo, 'Backup del 14 dicembre 2026: 7 dipendenti, 2 settimane di turni');
});

test('il record meta si trova nel backup', () => {
  assert.equal(metaDi(creaDatiEsempio()).id, 'meta');
});

test('promemoria del backup', () => {
  const ieri = new Date(2026, 11, 13, 18, 0).toISOString();
  const settimanaFa = new Date(2026, 11, 7, 9, 0).toISOString();

  assert.equal(giorniDallUltimoBackup(null, QUANDO), null);
  assert.equal(giorniDallUltimoBackup(ieri, QUANDO), 1);
  assert.equal(giorniDallUltimoBackup(settimanaFa, QUANDO), GIORNI_PROMEMORIA_BACKUP);

  assert.equal(serveBackup({ ultimoBackup: null, haDati: false, adesso: QUANDO }), false);
  assert.equal(serveBackup({ ultimoBackup: null, haDati: true, adesso: QUANDO }), true);
  assert.equal(serveBackup({ ultimoBackup: ieri, haDati: true, adesso: QUANDO }), false);
  assert.equal(serveBackup({ ultimoBackup: settimanaFa, haDati: true, adesso: QUANDO }), true);

  assert.match(testoPromemoria(null, QUANDO), /non hai ancora/i);
  assert.match(testoPromemoria(settimanaFa, QUANDO), /7 giorni fa/);
});

// ---------------------------------------------------------------- Tabella per l'immagine

test('tabella dei turni per WhatsApp', () => {
  const { dati } = creaDatiEsempio();
  const negozio = dati.impostazioni.find((r) => r.id === ID_NEGOZIO);
  const turni = [
    nuovoTurno({ giorno: 0, dipendenteId: 'dip-anna', inizio: '08:00', fine: '13:00' }),
    nuovoTurno({ giorno: 2, dipendenteId: 'dip-paolo', inizio: '08:00', fine: '20:00', pausaInizio: '12:00', pausaMinuti: 240 }),
  ];
  const t = tabellaTurni({
    settimana: '2026-12-21', dipendenti: dati.dipendenti, turni, negozio, giorniSpeciali: dati.giorniSpeciali,
  });

  assert.equal(t.titolo, 'Turni 21 – 27 dicembre 2026');
  assert.deepEqual(t.giorni[0], { nome: 'Lun', numero: 21, chiuso: false });
  assert.equal(t.giorni[4].chiuso, true); // Natale
  assert.equal(t.righe.length, 7);

  const anna = t.righe.find((r) => r.nome === 'Anna');
  assert.deepEqual(anna.celle[0], { testi: ['8–13'] });
  assert.equal(anna.celle[1], null);
  const paolo = t.righe.find((r) => r.nome === 'Paolo');
  assert.deepEqual(paolo.celle[2], { testi: ['8–12', '16–20'] }); // spezzato su due righe

  assert.deepEqual(t.note, [
    'Giovedì 24: aperto 08:00–17:00 · Vigilia di Natale',
    'Venerdì 25: chiuso · Natale',
  ]);
});

test('nella tabella compaiono anche persone non più attive, se hanno turni', () => {
  const { dati } = creaDatiEsempio();
  const negozio = dati.impostazioni.find((r) => r.id === ID_NEGOZIO);
  const dipendenti = dati.dipendenti.map((d) => (d.id === 'dip-elena' ? { ...d, attivo: false } : d));
  const senza = tabellaTurni({ settimana: '2026-12-14', dipendenti, turni: [], negozio, giorniSpeciali: [] });
  assert.equal(senza.righe.length, 6);
  const con = tabellaTurni({
    settimana: '2026-12-14', dipendenti, negozio, giorniSpeciali: [],
    turni: [nuovoTurno({ giorno: 1, dipendenteId: 'dip-elena' })],
  });
  assert.equal(con.righe.length, 7);
});
