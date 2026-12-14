// Test delle PREFERENZE (penalità, non vincoli rigidi) e del comportamento generale.
// Avvio: npm test

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { genera, verifica } from '../js/motore/motore.js';
import { negozio, dipendente, input, turno, turniDi } from './aiuti.js';

describe('preferenze', () => {
  test('ognuno riceve la sua fascia preferita quando è possibile', () => {
    const mattiniero = dipendente({ preferenzaFascia: 'mattina' });
    const pomeridiano = dipendente({ preferenzaFascia: 'pomeriggio' });
    const r = genera(input({ negozio: negozio({ giorni: [0, 1, 2] }), dipendenti: [pomeridiano, mattiniero] }));

    assert.ok(turniDi(r, mattiniero.id).every((t) => t.fine <= '14:00'));
    assert.ok(turniDi(r, pomeridiano.id).every((t) => t.inizio >= '14:00'));
  });

  test('i turni di chiusura vanno a chi ne ha fatti meno nelle settimane prima', () => {
    const a = dipendente({ oreSettimanali: 12, durataMaxTurnoOre: 6 });
    const b = dipendente({ oreSettimanali: 12, durataMaxTurnoOre: 6 });
    // Nelle due settimane precedenti "a" ha chiuso 4 volte, "b" mai.
    const storico = [
      { id: '2026-12-07', turni: [turno(a.id, 0, '14:00', '20:00'), turno(a.id, 1, '14:00', '20:00')] },
      { id: '2026-11-30', turni: [turno(a.id, 0, '14:00', '20:00'), turno(a.id, 1, '14:00', '20:00')] },
    ];
    const r = genera(input({
      negozio: negozio({ giorni: [0, 1], turniScomodi: { apertura: false, chiusura: true, giorni: [] } }),
      dipendenti: [a, b],
      settimanePrecedenti: storico,
    }, { pesi: { cambioRispettoSettimanaPrima: 0 } }));

    assert.ok(turniDi(r, b.id).every((t) => t.fine === '20:00'), 'b fa le chiusure');
    assert.ok(turniDi(r, a.id).every((t) => t.fine === '14:00'), 'a fa le mattine');
  });

  test('a parità di condizioni si ripetono i turni della settimana precedente', () => {
    const a = dipendente();
    const b = dipendente();
    const settimanaPrima = {
      id: '2026-12-07',
      turni: [0, 1, 2].flatMap((g) => [turno(a.id, g, '14:00', '20:00'), turno(b.id, g, '08:00', '14:00')]),
    };
    const r = genera(input({
      negozio: negozio({ giorni: [0, 1, 2] }), dipendenti: [a, b], settimanePrecedenti: [settimanaPrima],
    }));
    assert.ok(turniDi(r, a.id).every((t) => t.inizio === '14:00'));
    assert.ok(turniDi(r, b.id).every((t) => t.inizio === '08:00'));
  });
});

describe('comportamento generale', () => {
  test('con gli stessi dati il risultato è sempre identico', () => {
    const dati = input({ dipendenti: [dipendente(), dipendente(), dipendente()] });
    assert.deepEqual(genera(dati), genera(dati));
  });

  test('il riepilogo riporta ore lavorate e monte ore di ognuno', () => {
    const d = dipendente({ nome: 'Anna', oreSettimanali: 30 });
    const r = verifica(input({ dipendenti: [d] }), [turno(d.id, 0, '08:00', '14:00')]);
    assert.deepEqual(r.riepilogo, [{
      dipendenteId: d.id, nome: 'Anna', colore: d.colore, minutiLavorati: 360, minutiMonteOre: 1800,
    }]);
    assert.ok(r.avvisi.some((a) => a.livello === 'info' && a.testo === 'Anna: 6 ore su 30'));
  });

  test('le mezz\'ore scoperte consecutive sono raggruppate in un solo avviso', () => {
    const d = dipendente();
    const r = verifica(input({ negozio: negozio({ giorni: [1] }), dipendenti: [d] }),
      [turno(d.id, 1, '08:00', '16:00', { pausaInizio: '12:00', pausaMinuti: 30 })]);
    const testi = r.avvisi.filter((a) => a.tipo === 'copertura').map((a) => a.testo);
    assert.deepEqual(testi, ['Martedì 12:00–12:30 manca 1 persona', 'Martedì 16:00–20:00 manca 1 persona']);
  });
});
