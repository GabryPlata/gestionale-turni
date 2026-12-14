// Test delle migrazioni dei dati.  Avvio: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { migra, aggiornaDatiSalvati } from '../js/modello/migrazioni.js';
import { VERSIONE_DATI } from '../js/modello/schema.js';
import * as storage from '../js/storage/storage.js';
import { creaBackendMemoria } from '../js/storage/memoria.js';

// Migrazioni finte, per provare il meccanismo senza toccare quelle vere.
const MIGRAZIONI_FINTE = {
  1: (b) => { for (const d of b.dati.dipendenti) d.telefono = ''; return b; },
  2: (b) => { for (const d of b.dati.dipendenti) d.nome = d.nome.toUpperCase(); return b; },
};

test('applica in ordine tutte le migrazioni mancanti', () => {
  const vecchio = { versione: 1, dati: { dipendenti: [{ id: 'd1', nome: 'Anna' }] } };
  const nuovo = migra(vecchio, MIGRAZIONI_FINTE, 3);

  assert.equal(nuovo.versione, 3);
  assert.deepEqual(nuovo.dati.dipendenti[0], { id: 'd1', nome: 'ANNA', telefono: '' });
  // L'originale non viene modificato.
  assert.equal(vecchio.versione, 1);
  assert.equal(vecchio.dati.dipendenti[0].nome, 'Anna');
});

test('dati già aggiornati: nessuna modifica', () => {
  const dati = { versione: 3, dati: { dipendenti: [] } };
  assert.deepEqual(migra(dati, MIGRAZIONI_FINTE, 3), dati);
});

test('dati di una versione più recente dell\'app: errore chiaro', () => {
  assert.throws(() => migra({ versione: 99, dati: {} }), /versione più recente/);
});

test('migrazione mancante: errore chiaro', () => {
  assert.throws(() => migra({ versione: 1, dati: {} }, {}, 2), /Manca la migrazione/);
});

test('aggiornaDatiSalvati non fa nulla se i dati sono già alla versione attuale', async () => {
  storage.impostaBackend(creaBackendMemoria());
  await storage.importaTutto({ versione: VERSIONE_DATI, dati: {} });
  assert.equal(await aggiornaDatiSalvati(storage), false);
});
