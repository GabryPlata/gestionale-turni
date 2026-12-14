// Test del motore sui DATI DI ESEMPIO (situazione realistica, 7 persone, aperto
// tutti i giorni): qualunque sia la soluzione trovata, le regole obbligatorie
// personali devono essere SEMPRE rispettate.
// Avvio: npm test

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { genera } from '../js/motore/motore.js';
import { creaDatiEsempio } from '../js/dati-esempio.js';
import { ID_NEGOZIO } from '../js/modello/schema.js';
import { configEffettiva, CONFIG_PREDEFINITA } from '../js/config/vincoli.js';
import { oraInMinuti } from '../js/modello/tempo.js';
import { oreLavorate } from './aiuti.js';

const { dati } = creaDatiEsempio();
const negozio = dati.impostazioni.find((r) => r.id === ID_NEGOZIO);
const perId = new Map(dati.dipendenti.map((d) => [d.id, d]));

function generaSettimana(settimana) {
  return genera({
    settimana,
    dipendenti: dati.dipendenti,
    negozio,
    eccezioni: dati.eccezioni,
    giorniSpeciali: dati.giorniSpeciali,
    settimanePrecedenti: [],
    turniEsistenti: [],
    config: configEffettiva(), // parametri veri, compresa la ricerca completa
  });
}

for (const settimana of ['2026-12-14', '2026-12-21']) {
  describe(`dati di esempio, settimana del ${settimana}`, () => {
    const inizio = performance.now();
    const r = generaSettimana(settimana);
    const millisecondi = performance.now() - inizio;

    test('nessuna regola personale violata', () => {
      const personali = r.avvisi.filter((a) => a.livello === 'grave' && a.dipendenteId);
      assert.deepEqual(personali.map((a) => a.testo), []);
    });

    test('monte ore, durata dei turni e pausa rispettati', () => {
      for (const riga of r.riepilogo) assert.ok(riga.minutiLavorati <= riga.minutiMonteOre, riga.nome);
      for (const t of r.turni) {
        const d = perId.get(t.dipendenteId);
        assert.ok(oreLavorate(t) >= d.durataMinTurnoOre && oreLavorate(t) <= d.durataMaxTurnoOre);
        const durata = oraInMinuti(t.fine) - oraInMinuti(t.inizio);
        if (durata > CONFIG_PREDEFINITA.pausa.oltreOre * 60) assert.ok(t.pausaMinuti >= 30);
      }
    });

    test('un giorno di riposo per tutti, 11 ore tra un turno e l\'altro', () => {
      for (const d of dati.dipendenti) {
        const turni = r.turni.filter((t) => t.dipendenteId === d.id);
        assert.ok(turni.length <= 6, d.nome);
        for (const t of turni) {
          const prima = turni.find((x) => x.giorno === t.giorno - 1);
          if (prima) assert.ok(24 * 60 - oraInMinuti(prima.fine) + oraInMinuti(t.inizio) >= 11 * 60);
        }
      }
    });

    test('indisponibilità ed eccezioni rispettate', () => {
      for (const t of r.turni) {
        assert.ok(!perId.get(t.dipendenteId).giorniNonDisponibili.includes(t.giorno));
      }
      if (settimana === '2026-12-14') {
        assert.ok(!r.turni.some((t) => t.dipendenteId === 'dip-giulia' && t.giorno === 3)); // assente giovedì
        assert.ok(r.turni.filter((t) => t.dipendenteId === 'dip-luca').every((t) => t.inizio >= '13:00'));
      }
    });

    test('quasi tutta la settimana è coperta', () => {
      // Il negozio di esempio è molto "stretto" (servono quasi tutte le ore disponibili):
      // accettiamo al massimo un paio di buchi piccoli.
      const gravi = r.avvisi.filter((a) => a.livello === 'grave');
      assert.ok(gravi.length <= 2, gravi.map((a) => a.testo).join('\n'));
    });

    test('abbastanza veloce per un telefono', () => {
      assert.ok(millisecondi < 3000, `${Math.round(millisecondi)} ms`);
    });

    if (settimana === '2026-12-21') {
      test('Natale chiuso e vigilia fino alle 17', () => {
        assert.ok(!r.turni.some((t) => t.giorno === 4)); // venerdì 25
        assert.ok(r.turni.filter((t) => t.giorno === 3).every((t) => t.fine <= '17:00'));
      });
    }
  });
}
