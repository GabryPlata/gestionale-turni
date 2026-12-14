// Test dell'interfaccia di storage, usando il backend in memoria.  Avvio: npm test
// (IndexedDB esiste solo nel browser: lo proviamo con la pagina prove/storage.html.)

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import * as storage from '../js/storage/storage.js';
import { creaBackendMemoria } from '../js/storage/memoria.js';
import { creaDatiEsempio } from '../js/dati-esempio.js';
import { COLLEZIONI, VERSIONE_DATI, nuovoDipendente } from '../js/modello/schema.js';

beforeEach(() => {
  // Ogni test parte da un archivio vuoto.
  storage.impostaBackend(creaBackendMemoria());
});

test('salva, carica, elenca, elimina', async () => {
  const anna = nuovoDipendente({ id: 'd1', nome: 'Anna' });
  await storage.salva('dipendenti', anna);

  assert.deepEqual(await storage.carica('dipendenti', 'd1'), anna);
  assert.equal((await storage.elenca('dipendenti')).length, 1);

  await storage.elimina('dipendenti', 'd1');
  assert.equal(await storage.carica('dipendenti', 'd1'), null);
});

test('salvare di nuovo lo stesso id sostituisce', async () => {
  await storage.salva('dipendenti', { id: 'd1', nome: 'Anna' });
  await storage.salva('dipendenti', { id: 'd1', nome: 'Anna Maria' });
  const tutti = await storage.elenca('dipendenti');
  assert.equal(tutti.length, 1);
  assert.equal(tutti[0].nome, 'Anna Maria');
});

test('modificare un oggetto letto non cambia i dati salvati', async () => {
  await storage.salva('dipendenti', { id: 'd1', nome: 'Anna' });
  const letto = await storage.carica('dipendenti', 'd1');
  letto.nome = 'Cambiato';
  assert.equal((await storage.carica('dipendenti', 'd1')).nome, 'Anna');
});

test('errori chiari per collezione sconosciuta o oggetto senza id', async () => {
  await assert.rejects(storage.elenca('clienti'), /Collezione sconosciuta/);
  await assert.rejects(storage.salva('dipendenti', { nome: 'X' }), /senza id/);
});

test('esporta e reimporta tutti i dati senza perdite', async () => {
  const esempio = creaDatiEsempio();
  await storage.importaTutto(esempio);

  const esportato = await storage.esportaTutto();
  assert.equal(esportato.app, 'gestionale-turni');
  assert.equal(esportato.versione, VERSIONE_DATI);
  for (const c of COLLEZIONI) {
    assert.equal(esportato.dati[c].length, esempio.dati[c].length, `collezione ${c}`);
  }

  // Reimporto in un archivio nuovo e confronto.
  storage.impostaBackend(creaBackendMemoria());
  await storage.importaTutto(esportato);
  const diNuovo = await storage.esportaTutto();
  assert.deepEqual(diNuovo.dati, esportato.dati);
});

test("l'importazione sostituisce tutto (non aggiunge)", async () => {
  await storage.salva('dipendenti', { id: 'vecchio', nome: 'Da cancellare' });
  await storage.importaTutto(creaDatiEsempio());
  assert.equal(await storage.carica('dipendenti', 'vecchio'), null);
});

test('importare un file non valido dà un errore e non tocca i dati', async () => {
  await storage.salva('dipendenti', { id: 'd1', nome: 'Anna' });
  await assert.rejects(storage.importaTutto({ ciao: 1 }), /non contiene dati validi/);
  await assert.rejects(storage.importaTutto({ versione: 1, dati: { dipendenti: 'x' } }), /non validi/);
  assert.equal((await storage.elenca('dipendenti')).length, 1);
});

test('archivio vuoto: la versione è quella attuale', async () => {
  assert.equal((await storage.esportaTutto()).versione, VERSIONE_DATI);
});
