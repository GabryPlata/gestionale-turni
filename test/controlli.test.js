// Test dei controlli sulle impostazioni e dei testi delle esigenze settimanali.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { controllaImpostazioni, oreRichieste } from '../js/modello/controlli.js';
import { giorniInParole, descriviEccezione } from '../js/ui/formato.js';
import { creaCronologia } from '../js/ui/cronologia.js';
import { creaDatiEsempio } from '../js/dati-esempio.js';
import { nuovoNegozio, nuovoDipendente, nuovaEccezione, ID_NEGOZIO } from '../js/modello/schema.js';

const MATTINA = { id: 'm', nome: 'Mattina', inizio: '08:00', fine: '14:00', pausaInizio: null, pausaMinuti: 0 };

function testi(problemi) {
  return problemi.map((p) => p.testo).join('\n');
}

test('i dati di esempio non hanno problemi', () => {
  const { dati } = creaDatiEsempio();
  const negozio = dati.impostazioni.find((r) => r.id === ID_NEGOZIO);
  assert.deepEqual(controllaImpostazioni({ negozio, dipendenti: dati.dipendenti }), []);
});

test('negozio appena creato: mancano dipendenti e modelli', () => {
  const problemi = controllaImpostazioni({ negozio: nuovoNegozio(), dipendenti: [] });
  assert.ok(problemi.some((p) => p.dove === 'dipendenti'));
  assert.ok(problemi.some((p) => p.dove === 'modelli'));
});

test('ore richieste: 2 persone per 12 ore per 7 giorni = 168 ore', () => {
  assert.equal(oreRichieste(nuovoNegozio()), 168 * 60);
});

test('monte ore totale insufficiente', () => {
  const negozio = nuovoNegozio({ modelliTurno: [MATTINA] });
  const dipendenti = [nuovoDipendente({ nome: 'Uno', oreSettimanali: 40 })];
  assert.match(testi(controllaImpostazioni({ negozio, dipendenti })), /servono circa 168 ore.*è 40/);
});

test('competenza richiesta ma posseduta da nessuno, o da troppo pochi', () => {
  const negozio = nuovoNegozio({
    modelliTurno: [MATTINA],
    competenze: [{ id: 'cassa', nome: 'Cassa' }],
    regoleCompetenze: [{ competenzaId: 'cassa', quando: 'sempre', persone: 2 }],
  });
  const senza = [nuovoDipendente({ nome: 'Uno', oreSettimanali: 200 })];
  assert.match(testi(controllaImpostazioni({ negozio, dipendenti: senza })), /Nessuno ha la competenza «Cassa»/);

  const uno = [nuovoDipendente({ nome: 'Uno', oreSettimanali: 200, competenze: ['cassa'] })];
  assert.match(testi(controllaImpostazioni({ negozio, dipendenti: uno })), /Servono 2 persone con «Cassa», ma solo 1/);
});

test('orari, fasce, modelli e dipendenti sbagliati', () => {
  const negozio = nuovoNegozio({
    modelliTurno: [
      { id: 'x', nome: 'Rovescio', inizio: '14:00', fine: '08:00', pausaInizio: null, pausaMinuti: 0 },
      { id: 'y', nome: 'Pausa fuori', inizio: '08:00', fine: '12:00', pausaInizio: '11:30', pausaMinuti: 60 },
    ],
  });
  negozio.giorni[0].chiusura = '07:00';
  negozio.giorni[1].fabbisogno = [{ dalle: '07:00', alle: '20:00', persone: 2 }];
  const dipendenti = [
    nuovoDipendente({ nome: 'Uno', oreSettimanali: 500, durataMinTurnoOre: 8, durataMaxTurnoOre: 4 }),
    nuovoDipendente({ nome: '', oreSettimanali: 0 }),
  ];
  const t = testi(controllaImpostazioni({ negozio, dipendenti }));
  assert.match(t, /Lunedì: la chiusura deve venire dopo l'apertura/);
  assert.match(t, /Martedì: la fascia 07:00–20:00 è fuori dall'orario/);
  assert.match(t, /Rovescio: la fine deve venire dopo l'inizio/);
  assert.match(t, /Pausa fuori: la pausa deve stare dentro il turno/);
  assert.match(t, /Uno: il turno minimo \(8 ore\) è più lungo del massimo \(4 ore\)/);
  assert.match(t, /persona senza nome/);
  assert.match(t, /mancano le ore a settimana/);
});

test('le persone non attive non contano', () => {
  const negozio = nuovoNegozio({ modelliTurno: [MATTINA] });
  const dipendenti = [nuovoDipendente({ nome: 'Ex', attivo: false })];
  assert.match(testi(controllaImpostazioni({ negozio, dipendenti })), /nessun dipendente/);
});

test('giorni in parole', () => {
  assert.equal(giorniInParole([]), 'tutta la settimana');
  assert.equal(giorniInParole([3]), 'giovedì');
  assert.equal(giorniInParole([2, 0]), 'lunedì e mercoledì');
  assert.equal(giorniInParole([0, 1, 2]), 'lunedì, martedì e mercoledì');
  assert.equal(giorniInParole([0, 1, 2, 3, 4, 5, 6]), 'tutta la settimana');
});

test('descrizione delle esigenze', () => {
  assert.equal(descriviEccezione(nuovaEccezione({ tipo: 'assente', giorni: [3], nota: 'Visita medica' })),
    'Assente giovedì · Visita medica');
  assert.equal(descriviEccezione(nuovaEccezione({ tipo: 'solo-pomeriggio', giorni: [] })),
    'Solo pomeriggio, tutta la settimana');
  assert.equal(descriviEccezione(nuovaEccezione({ tipo: 'ore-diverse', oreSettimanali: 20.5 })),
    '20,5 ore questa settimana');
  assert.equal(descriviEccezione(nuovaEccezione({ tipo: 'nota', giorni: [5], nota: 'Esce alle 18' })),
    'Nota per sabato · Esce alle 18');
});

test('cronologia: ultima() guarda senza togliere', () => {
  const c = creaCronologia();
  assert.equal(c.ultima(), null);
  c.registra({ descrizione: 'a' });
  assert.equal(c.ultima().descrizione, 'a');
  assert.equal(c.lunghezza, 1);
});
