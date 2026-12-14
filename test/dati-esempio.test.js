// Controlla che i dati di esempio siano coerenti (riferimenti, orari, durate).
// Avvio: npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creaDatiEsempio } from '../js/dati-esempio.js';
import { ID_NEGOZIO, COLLEZIONI, TIPI_ECCEZIONE } from '../js/modello/schema.js';
import { oraInMinuti } from '../js/modello/tempo.js';
import { CONFIG_PREDEFINITA, configEffettiva } from '../js/config/vincoli.js';

const { dati } = creaDatiEsempio();
const negozio = dati.impostazioni.find((r) => r.id === ID_NEGOZIO);
const passo = CONFIG_PREDEFINITA.granularitaMinuti;

test('ci sono tutte le collezioni', () => {
  for (const c of COLLEZIONI) assert.ok(Array.isArray(dati[c]), c);
});

test('il negozio ha 7 giorni con fasce dentro l\'orario e a passi di 30 minuti', () => {
  assert.equal(negozio.giorni.length, 7);
  for (const g of negozio.giorni) {
    for (const f of g.fabbisogno) {
      assert.ok(oraInMinuti(f.dalle) >= oraInMinuti(g.apertura));
      assert.ok(oraInMinuti(f.alle) <= oraInMinuti(g.chiusura));
      assert.equal(oraInMinuti(f.dalle) % passo, 0);
      assert.equal(oraInMinuti(f.alle) % passo, 0);
    }
  }
});

test('i modelli di turno sopra le 6 ore hanno la pausa', () => {
  for (const m of negozio.modelliTurno) {
    const durata = oraInMinuti(m.fine) - oraInMinuti(m.inizio);
    if (durata > CONFIG_PREDEFINITA.pausa.oltreOre * 60) {
      assert.ok(m.pausaMinuti >= CONFIG_PREDEFINITA.pausa.minimaMinuti, m.nome);
    }
  }
});

test('competenze e riferimenti ai dipendenti esistono', () => {
  const competenze = new Set(negozio.competenze.map((c) => c.id));
  const dipendenti = new Set(dati.dipendenti.map((d) => d.id));

  for (const d of dati.dipendenti) {
    for (const c of d.competenze) assert.ok(competenze.has(c), `${d.nome}: ${c}`);
  }
  for (const r of negozio.regoleCompetenze) assert.ok(competenze.has(r.competenzaId));
  for (const e of dati.eccezioni) {
    assert.ok(dipendenti.has(e.dipendenteId));
    assert.ok(e.tipo in TIPI_ECCEZIONE);
  }
});

test('id univoci in ogni collezione', () => {
  for (const c of COLLEZIONI) {
    const ids = dati[c].map((o) => o.id);
    assert.equal(new Set(ids).size, ids.length, c);
  }
});

test('configEffettiva: le personalizzazioni sostituiscono solo ciò che cambiano', () => {
  const config = configEffettiva({ id: 'parametri', riposoMinimoTraTurniOre: 12, pesi: { fasciaNonPreferita: 1 } });
  assert.equal(config.riposoMinimoTraTurniOre, 12);
  assert.equal(config.pesi.fasciaNonPreferita, 1);
  assert.equal(config.pesi.turniScomodiSquilibrati, CONFIG_PREDEFINITA.pesi.turniScomodiSquilibrati);
  assert.equal(config.id, undefined);
  // I valori predefiniti non vengono modificati.
  assert.equal(CONFIG_PREDEFINITA.riposoMinimoTraTurniOre, 11);
});
