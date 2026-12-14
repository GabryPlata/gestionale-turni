// Test delle utilità su orari e settimane.  Avvio: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  oraInMinuti, minutiInOra, minutiLavorati, formattaOre,
  aggiungiGiorni, differenzaGiorni, giornoDellaSettimana, lunediDi, settimanaCorrente,
  settimanaPrecedente, settimanaSuccessiva, dataDelGiorno, etichettaData, etichettaSettimana,
} from '../js/modello/tempo.js';

test('conversione orari ↔ minuti', () => {
  assert.equal(oraInMinuti('00:00'), 0);
  assert.equal(oraInMinuti('08:30'), 510);
  assert.equal(oraInMinuti('20:00'), 1200);
  assert.equal(minutiInOra(510), '08:30');
  assert.equal(minutiInOra(1200), '20:00');
});

test('minuti lavorati: la pausa viene tolta', () => {
  assert.equal(minutiLavorati({ inizio: '09:00', fine: '16:00', pausaMinuti: 30 }), 390);
  assert.equal(minutiLavorati({ inizio: '08:00', fine: '13:00', pausaMinuti: 0 }), 300);
  assert.equal(formattaOre(390), '6,5');
  assert.equal(formattaOre(300), '5');
});

test('giorno della settimana: 0 = lunedì, 6 = domenica', () => {
  assert.equal(giornoDellaSettimana('2026-12-14'), 0); // lunedì
  assert.equal(giornoDellaSettimana('2026-12-20'), 6); // domenica
  assert.equal(giornoDellaSettimana('2026-12-24'), 3); // giovedì
});

test('lunedì di una settimana, anche a cavallo di mese e anno', () => {
  assert.equal(lunediDi('2026-12-14'), '2026-12-14');
  assert.equal(lunediDi('2026-12-20'), '2026-12-14');
  assert.equal(lunediDi('2027-01-01'), '2026-12-28');
});

test('settimana corrente usa la data locale', () => {
  // Domenica 20 dicembre 2026, alle 23:30 ora locale
  assert.equal(settimanaCorrente(new Date(2026, 11, 20, 23, 30)), '2026-12-14');
  // Lunedì 21 dicembre 2026, appena dopo mezzanotte
  assert.equal(settimanaCorrente(new Date(2026, 11, 21, 0, 10)), '2026-12-21');
});

test("aritmetica delle date senza problemi con l'ora legale", () => {
  // In Italia l'ora legale finisce il 25/10/2026: il giorno dura 25 ore.
  assert.equal(aggiungiGiorni('2026-10-24', 1), '2026-10-25');
  assert.equal(aggiungiGiorni('2026-10-25', 1), '2026-10-26');
  assert.equal(differenzaGiorni('2026-10-19', '2026-10-26'), 7);
  assert.equal(settimanaSuccessiva('2026-10-19'), '2026-10-26');
  assert.equal(settimanaPrecedente('2027-01-04'), '2026-12-28');
  assert.equal(dataDelGiorno('2026-12-21', 3), '2026-12-24');
});

test('etichette leggibili in italiano', () => {
  assert.equal(etichettaData('2026-12-24'), 'Giovedì 24 dicembre');
  assert.equal(etichettaSettimana('2026-12-14'), '14 – 20 dicembre 2026');
  assert.equal(etichettaSettimana('2026-11-30'), '30 novembre – 6 dicembre 2026');
  assert.equal(etichettaSettimana('2026-12-28'), '28 dicembre 2026 – 3 gennaio 2027');
});
