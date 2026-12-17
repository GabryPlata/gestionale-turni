// Test delle parti "pure" dell'interfaccia: formato dei testi,
// modifiche a mano ai turni e cronologia per il tasto Annulla.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  orarioBreve, intervalloBreve, descriviTurno, turnoBreve, descriviModello,
  orariSelezionabili, durataInParole, durateDaMostrare,
} from '../js/ui/formato.js';
import {
  aggiungiTurno, cambiaOrario, cambiaPersona, eliminaTurno, invertiBlocco,
  orarioDaModello, controllaOrario, turnoDi, contaBloccati,
} from '../js/ui/modifiche.js';
import { creaCronologia } from '../js/ui/cronologia.js';
import { nuovoTurno } from '../js/modello/schema.js';

// ---------------------------------------------------------------- Formato

test('orari brevi', () => {
  assert.equal(orarioBreve('08:00'), '8');
  assert.equal(orarioBreve('08:30'), '8:30');
  assert.equal(orarioBreve('20:00'), '20');
  assert.equal(intervalloBreve('08:00', '13:00'), '8–13');
});

test('descrizione di un turno senza pausa, con pausa breve e spezzato', () => {
  assert.deepEqual(descriviTurno(nuovoTurno({ inizio: '08:00', fine: '13:00' })),
    { orario: '08:00 – 13:00', pausa: '', ore: '5 ore' });

  assert.deepEqual(
    descriviTurno(nuovoTurno({ inizio: '09:00', fine: '16:00', pausaInizio: '12:30', pausaMinuti: 30 })),
    { orario: '09:00 – 16:00', pausa: 'Pausa 12:30–13:00', ore: '6,5 ore' });

  const spezzato = nuovoTurno({ inizio: '08:00', fine: '20:00', pausaInizio: '12:00', pausaMinuti: 240 });
  assert.deepEqual(descriviTurno(spezzato),
    { orario: '08:00 – 12:00 e 16:00 – 20:00', pausa: 'Turno spezzato', ore: '8 ore' });
  assert.equal(turnoBreve(spezzato), '8–12 16–20');
  // Con un'ora di pausa la card lo chiama già «Turno spezzato».
  assert.equal(descriviTurno(nuovoTurno({ inizio: '08:00', fine: '20:00', pausaInizio: '13:00', pausaMinuti: 60 })).pausa,
    'Turno spezzato');
  // Lo stacco si vede per qualsiasi pausa, anche breve.
  assert.equal(turnoBreve(nuovoTurno({ inizio: '08:00', fine: '20:00', pausaInizio: '13:00', pausaMinuti: 60 })), '8–13 14–20');
  assert.equal(turnoBreve(nuovoTurno({ inizio: '09:00', fine: '16:00', pausaInizio: '12:30', pausaMinuti: 30 })), '9–12:30 13–16');
  assert.equal(turnoBreve(nuovoTurno({ inizio: '08:00', fine: '13:00' })), '8–13');
});

test('descrizione dei modelli, orari selezionabili, durate', () => {
  assert.equal(descriviModello({ nome: 'Mattina', inizio: '08:00', fine: '13:00' }), 'Mattina · 8–13');
  const orari = orariSelezionabili('08:00', '10:00');
  assert.deepEqual(orari, ['08:00', '08:30', '09:00', '09:30', '10:00']);
  assert.equal(durataInParole(30), '30 minuti');
  assert.equal(durataInParole(60), '1 ora');
  assert.equal(durataInParole(90), '1 ora e 30 minuti');
  assert.equal(durataInParole(240), '4 ore');
});

// ---------------------------------------------------------------- Modifiche

function settimanaDiProva() {
  return [
    nuovoTurno({ id: 'a0', giorno: 0, dipendenteId: 'anna', inizio: '08:00', fine: '13:00' }),
    nuovoTurno({ id: 'm0', giorno: 0, dipendenteId: 'marco', inizio: '14:00', fine: '20:00' }),
    nuovoTurno({ id: 'a1', giorno: 1, dipendenteId: 'anna', inizio: '08:00', fine: '13:00' }),
  ];
}

test('le modifiche non toccano l\'elenco originale', () => {
  const turni = settimanaDiProva();
  const copia = structuredClone(turni);
  eliminaTurno(turni, 'a0');
  cambiaOrario(turni, 'a0', { inizio: '09:00', fine: '14:00' });
  cambiaPersona(turni, 'a0', 'marco');
  invertiBlocco(turni, 'a0');
  aggiungiTurno(turni, { giorno: 2, dipendenteId: 'anna', orario: { inizio: '08:00', fine: '12:00' } });
  assert.deepEqual(turni, copia);
});

test('aggiungere un turno lo blocca e sostituisce quello già presente quel giorno', () => {
  const { turni, turno } = aggiungiTurno(settimanaDiProva(),
    { giorno: 0, dipendenteId: 'anna', orario: { inizio: '09:00', fine: '15:00' } });
  assert.equal(turno.bloccato, true);
  const diAnnaLunedi = turni.filter((t) => t.dipendenteId === 'anna' && t.giorno === 0);
  assert.equal(diAnnaLunedi.length, 1);
  assert.equal(diAnnaLunedi[0].inizio, '09:00');
});

test('cambiare orario aggiorna il turno e lo blocca', () => {
  const turni = cambiaOrario(settimanaDiProva(), 'a0', orarioDaModello(
    { id: 'centrale', inizio: '09:00', fine: '16:00', pausaInizio: '12:30', pausaMinuti: 30 }));
  const t = turni.find((x) => x.id === 'a0');
  assert.equal(t.inizio, '09:00');
  assert.equal(t.pausaInizio, '12:30');
  assert.equal(t.modelloId, 'centrale');
  assert.equal(t.bloccato, true);
});

test('cambiare persona: se l\'altra lavorava già quel giorno, si scambiano', () => {
  const turni = cambiaPersona(settimanaDiProva(), 'a0', 'marco');
  assert.equal(turnoDi(turni, 'marco', 0).inizio, '08:00');
  assert.equal(turnoDi(turni, 'anna', 0).inizio, '14:00');
  assert.equal(contaBloccati(turni), 2);

  // Persona libera quel giorno: nessuno scambio.
  const altri = cambiaPersona(settimanaDiProva(), 'a1', 'marco');
  assert.equal(turnoDi(altri, 'anna', 1), null);
  assert.equal(turnoDi(altri, 'marco', 1).inizio, '08:00');
});

test('eliminare e bloccare', () => {
  assert.equal(eliminaTurno(settimanaDiProva(), 'm0').length, 2);
  const bloccati = invertiBlocco(settimanaDiProva(), 'm0');
  assert.equal(bloccati.find((t) => t.id === 'm0').bloccato, true);
  assert.equal(invertiBlocco(bloccati, 'm0').find((t) => t.id === 'm0').bloccato, false);
});

test('controllo di un orario scritto a mano', () => {
  assert.equal(controllaOrario({ inizio: '08:00', fine: '13:00', pausaInizio: null, pausaMinuti: 0 }), null);
  assert.match(controllaOrario({ inizio: '13:00', fine: '08:00' }), /fine/);
  assert.match(controllaOrario({ inizio: '08:00', fine: '13:00', pausaInizio: '08:00', pausaMinuti: 30 }), /pausa/);
  assert.match(controllaOrario({ inizio: '08:00', fine: '13:00', pausaInizio: '12:00', pausaMinuti: 60 }), /pausa/);
  assert.equal(controllaOrario({ inizio: '08:00', fine: '20:00', pausaInizio: '12:00', pausaMinuti: 240 }), null);
});

// ---------------------------------------------------------------- Cronologia

test('cronologia: annulla in ordine inverso e copia i dati', () => {
  const c = creaCronologia();
  assert.equal(c.puoAnnullare(), false);
  assert.equal(c.annulla(), null);

  const turni = settimanaDiProva();
  c.registra({ settimana: 'S1', turni, descrizione: 'prima' });
  c.registra({ settimana: 'S1', turni: [], descrizione: 'seconda' });
  turni.pop(); // una modifica successiva non deve cambiare quanto registrato

  assert.equal(c.annulla().descrizione, 'seconda');
  const prima = c.annulla();
  assert.equal(prima.descrizione, 'prima');
  assert.equal(prima.turni.length, 3);
  assert.equal(c.puoAnnullare(), false);
});

test('cronologia: tiene al massimo le ultime N modifiche', () => {
  const c = creaCronologia(3);
  for (let i = 1; i <= 5; i++) c.registra({ settimana: 'S', turni: [], descrizione: `m${i}` });
  assert.equal(c.lunghezza, 3);
  assert.equal(c.annulla().descrizione, 'm5');
  assert.equal(c.annulla().descrizione, 'm4');
  assert.equal(c.annulla().descrizione, 'm3');
  assert.equal(c.annulla(), null);
});

test('cronologia: svuota dimentica tutto', () => {
  const c = creaCronologia();
  c.registra({ descrizione: 'a' });
  c.registra({ descrizione: 'b' });
  c.svuota();
  assert.equal(c.puoAnnullare(), false);
  assert.equal(c.annulla(), null);
});

test('durate della pausa: da un\'ora in su, più il valore già salvato', () => {
  assert.equal(durateDaMostrare(60)[0], 60);
  assert.ok(!durateDaMostrare(60).includes(30));
  assert.deepEqual(durateDaMostrare(30).slice(0, 2), [30, 60]); // turno vecchio: il suo valore resta
});
