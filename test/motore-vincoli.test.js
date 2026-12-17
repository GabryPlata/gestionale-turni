// Test dei VINCOLI OBBLIGATORI del motore: almeno un test per ogni vincolo.
// Si usano negozi piccoli costruiti apposta, in cui il risultato giusto è certo.
// Avvio: npm test

import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { genera, verifica } from '../js/motore/motore.js';
import {
  negozio, dipendente, input, turno, turniDi, testiAvvisi, oreLavorate, MATTINA, POMERIGGIO,
} from './aiuti.js';

describe('copertura minima', () => {
  test('se le persone bastano, ogni fascia è coperta', () => {
    const r = genera(input({
      negozio: negozio({ giorni: [0, 1, 2, 3, 4], persone: 1 }),
      dipendenti: [dipendente({ oreSettimanali: 30 }), dipendente({ oreSettimanali: 30 }),
        dipendente({ oreSettimanali: 30 })],
    }));
    assert.deepEqual(r.avvisi.filter((a) => a.tipo === 'copertura'), []);
  });

  test('se le persone non bastano, non fallisce e avvisa in italiano', () => {
    const r = genera(input({
      negozio: negozio({ giorni: [1], persone: 2, modelli: [MATTINA] }),
      dipendenti: [dipendente()],
    }));
    assert.equal(r.turni.length, 1);
    assert.ok(testiAvvisi(r).includes('Martedì 08:00–14:00 manca 1 persona'));
    assert.ok(testiAvvisi(r).includes('Martedì 14:00–20:00 mancano 2 persone'));
  });
});

describe('monte ore settimanale', () => {
  test('nessuno supera il proprio monte ore', () => {
    const d = dipendente({ oreSettimanali: 10 });
    const r = genera(input({ negozio: negozio({ giorni: [0, 1, 2, 3, 4] }), dipendenti: [d] }));
    const ore = turniDi(r, d.id).reduce((s, t) => s + oreLavorate(t), 0);
    assert.ok(ore <= 10, `ore assegnate: ${ore}`);
  });

  test('si avvicina il più possibile al monte ore', () => {
    const d = dipendente({ oreSettimanali: 12 });
    const r = genera(input({ negozio: negozio({ giorni: [0, 1, 2, 3, 4] }), dipendenti: [d] }));
    assert.equal(turniDi(r, d.id).length, 2); // 2 turni da 6 ore = 12 ore esatte
  });

  test('avviso se i turni (es. bloccati) superano il monte ore', () => {
    const d = dipendente({ nome: 'Anna', oreSettimanali: 10 });
    const r = verifica(input({ dipendenti: [d] }),
      [turno(d.id, 0, '08:00', '14:00'), turno(d.id, 1, '08:00', '14:00')]);
    assert.ok(testiAvvisi(r).includes('Anna: 12 ore su 10'));
  });
});

describe('durata del turno', () => {
  test('mai turni più lunghi del massimo del dipendente', () => {
    const corto = { id: 'c', nome: 'Corto', inizio: '08:00', fine: '12:00', pausaInizio: null, pausaMinuti: 0 };
    const d = dipendente({ durataMaxTurnoOre: 4 });
    const r = genera(input({ negozio: negozio({ modelli: [MATTINA, POMERIGGIO, corto] }), dipendenti: [d] }));
    assert.ok(turniDi(r, d.id).length > 0);
    for (const t of turniDi(r, d.id)) assert.ok(oreLavorate(t) <= 4);
  });

  test('mai turni più corti del minimo del dipendente', () => {
    const corto = { id: 'c', nome: 'Corto', inizio: '08:00', fine: '12:00', pausaInizio: null, pausaMinuti: 0 };
    const d = dipendente({ durataMinTurnoOre: 5 });
    const r = genera(input({ negozio: negozio({ modelli: [corto, POMERIGGIO] }), dipendenti: [d] }));
    for (const t of turniDi(r, d.id)) assert.ok(oreLavorate(t) >= 5);
  });

  test('avviso per un turno modificato a mano troppo lungo', () => {
    const d = dipendente({ nome: 'Sara', durataMaxTurnoOre: 6 });
    const r = verifica(input({ dipendenti: [d] }),
      [turno(d.id, 1, '08:00', '15:30', { pausaInizio: '12:00', pausaMinuti: 30 })]);
    assert.ok(testiAvvisi(r).includes('Sara: turno di martedì di 7 ore (massimo 6)'));
  });
});

describe('pausa oltre le 6 ore', () => {
  const lungoSenzaPausa = { id: 'l', nome: 'Lungo', inizio: '08:00', fine: '16:00', pausaInizio: null, pausaMinuti: 0 };
  const lungoConPausa = { id: 'lp', nome: 'Lungo con pausa', inizio: '08:00', fine: '16:30',
    pausaInizio: '12:00', pausaMinuti: 30 };

  test('un modello di più di 6 ore senza pausa non viene mai usato', () => {
    const d = dipendente();
    const r = genera(input({ negozio: negozio({ giorni: [0], modelli: [lungoSenzaPausa] }), dipendenti: [d] }));
    assert.equal(r.turni.length, 0);
  });

  test('con la pausa il turno lungo è ammesso', () => {
    const d = dipendente();
    const r = genera(input({ negozio: negozio({ giorni: [0], modelli: [lungoConPausa] }), dipendenti: [d] }));
    assert.equal(r.turni.length, 1);
    assert.equal(r.turni[0].pausaMinuti, 30);
  });

  test('avviso per un turno lungo senza pausa', () => {
    const d = dipendente({ nome: 'Marco' });
    const r = verifica(input({ dipendenti: [d] }), [turno(d.id, 0, '08:00', '16:00')]);
    assert.ok(testiAvvisi(r).includes(
      'Marco: turno di lunedì di più di 6 ore senza una pausa di almeno 30 minuti'));
  });
});

describe('turni spezzati', () => {
  // Pausa di UN'ORA: per questo negozio è già un turno spezzato (spezzatoDaMinuti: 60).
  const conUnOra = { id: 'u', nome: 'Con un\'ora', inizio: '08:00', fine: '15:00', pausaInizio: '11:00', pausaMinuti: 60 };

  test('con un\'ora di pausa il turno va solo a chi accetta gli spezzati', () => {
    const no = dipendente();
    const si = dipendente({ accettaTurnoSpezzato: true });
    const r = genera(input({ negozio: negozio({ giorni: [0, 1, 2], modelli: [conUnOra] }), dipendenti: [no, si] }));
    assert.equal(turniDi(r, no.id).length, 0);
    assert.ok(turniDi(r, si.id).length > 0);
  });

  test('avviso se lo si dà a mano a chi non accetta gli spezzati', () => {
    const d = dipendente({ nome: 'Elena' });
    const r = verifica(input({ dipendenti: [d] }),
      [turno(d.id, 0, '08:00', '15:00', { pausaInizio: '11:00', pausaMinuti: 60 })]);
    assert.ok(testiAvvisi(r).some((t) => t.startsWith('Elena: turno spezzato lunedì')));
  });

  test('una pausa di 30 minuti non rende il turno spezzato', () => {
    const d = dipendente();
    const pranzo = { id: 'p', nome: 'Pranzo', inizio: '08:00', fine: '14:30', pausaInizio: '12:00', pausaMinuti: 30 };
    const r = genera(input({ negozio: negozio({ giorni: [0], modelli: [pranzo] }), dipendenti: [d] }));
    assert.equal(r.turni.length, 1);
  });
});

describe('riposo tra un turno e il successivo', () => {
  // Con 13 ore di riposo minimo, "Pomeriggio" (fine 20) seguito da "Mattina" (inizio 8) = 12 ore: vietato.
  const parametri = { riposoMinimoTraTurniOre: 13 };

  test('mai un turno che finisce tardi seguito da uno che inizia presto', () => {
    const d = dipendente();
    const r = genera(input({ dipendenti: [d] }, parametri));
    const perGiorno = new Map(turniDi(r, d.id).map((t) => [t.giorno, t]));
    for (let g = 1; g < 7; g++) {
      const prima = perGiorno.get(g - 1);
      const dopo = perGiorno.get(g);
      if (prima && dopo) assert.ok(!(prima.fine === '20:00' && dopo.inizio === '08:00'), `giorno ${g}`);
    }
  });

  test('vale anche tra la domenica della settimana prima e il lunedì', () => {
    const d = dipendente();
    const r = genera(input({
      negozio: negozio({ giorni: [0], modelli: [MATTINA] }),
      dipendenti: [d],
      settimanePrecedenti: [{ id: '2026-12-07', turni: [turno(d.id, 6, '14:00', '20:00')] }],
    }, parametri));
    assert.equal(r.turni.length, 0);
  });

  test('avviso con le ore di riposo effettive', () => {
    const d = dipendente({ nome: 'Anna' });
    const r = verifica(input({ dipendenti: [d] }, parametri),
      [turno(d.id, 0, '14:00', '20:00'), turno(d.id, 1, '08:00', '14:00')]);
    assert.ok(testiAvvisi(r).includes('Anna: tra lunedì e martedì solo 12 ore di riposo (minimo 13)'));
  });
});

describe('giorno di riposo settimanale', () => {
  test('anche con ore a disposizione, almeno un giorno libero', () => {
    const d = dipendente({ oreSettimanali: 100 });
    const r = genera(input({ negozio: negozio({ modelli: [MATTINA] }), dipendenti: [d] }));
    assert.equal(turniDi(r, d.id).length, 6);
  });

  test('avviso se qualcuno lavora tutti i giorni', () => {
    const d = dipendente({ nome: 'Luca', oreSettimanali: 100 });
    const turni = [0, 1, 2, 3, 4, 5, 6].map((g) => turno(d.id, g, '08:00', '14:00'));
    assert.ok(testiAvvisi(verifica(input({ dipendenti: [d] }), turni))
      .includes('Luca: nessun giorno di riposo nella settimana'));
  });
});

describe('indisponibilità fisse ed eccezioni della settimana', () => {
  test('nessun turno nei giorni non disponibili', () => {
    const d = dipendente({ giorniNonDisponibili: [0, 6] });
    const r = genera(input({ dipendenti: [d, dipendente()] }));
    for (const t of turniDi(r, d.id)) assert.ok(![0, 6].includes(t.giorno));
  });

  test('assente in un giorno: nessun turno quel giorno', () => {
    const d = dipendente();
    const r = genera(input({
      dipendenti: [d, dipendente()],
      eccezioni: [{ id: 'e', settimana: '2026-12-14', dipendenteId: d.id, tipo: 'assente', giorni: [2] }],
    }));
    assert.ok(turniDi(r, d.id).every((t) => t.giorno !== 2));
  });

  test("le eccezioni di un'altra settimana non contano", () => {
    const d = dipendente({ oreSettimanali: 100 });
    const r = genera(input({
      negozio: negozio({ giorni: [0], modelli: [MATTINA] }),
      dipendenti: [d],
      eccezioni: [{ id: 'e', settimana: '2026-12-21', dipendenteId: d.id, tipo: 'assente', giorni: [] }],
    }));
    assert.equal(r.turni.length, 1);
  });

  test('solo mattina / solo pomeriggio', () => {
    const mattina = dipendente();
    const pomeriggio = dipendente();
    const r = genera(input({
      dipendenti: [mattina, pomeriggio],
      eccezioni: [
        { id: 'e1', settimana: '2026-12-14', dipendenteId: mattina.id, tipo: 'solo-mattina', giorni: [] },
        { id: 'e2', settimana: '2026-12-14', dipendenteId: pomeriggio.id, tipo: 'solo-pomeriggio', giorni: [] },
      ],
    }));
    assert.ok(turniDi(r, mattina.id).length > 0 && turniDi(r, pomeriggio.id).length > 0);
    for (const t of turniDi(r, mattina.id)) assert.ok(t.fine <= '14:00');
    for (const t of turniDi(r, pomeriggio.id)) assert.ok(t.inizio >= '13:00');
  });

  test('ore diverse dal solito: vale il nuovo monte ore', () => {
    const d = dipendente({ oreSettimanali: 40 });
    const r = genera(input({
      dipendenti: [d],
      eccezioni: [{ id: 'e', settimana: '2026-12-14', dipendenteId: d.id, tipo: 'ore-diverse',
        giorni: [], oreSettimanali: 12 }],
    }));
    assert.equal(turniDi(r, d.id).reduce((s, t) => s + oreLavorate(t), 0), 12);
  });

  test('avviso per un turno in un giorno non disponibile', () => {
    const d = dipendente({ nome: 'Giulia', giorniNonDisponibili: [6] });
    const r = verifica(input({ dipendenti: [d] }), [turno(d.id, 6, '08:00', '14:00')]);
    assert.ok(testiAvvisi(r).includes('Giulia: domenica non è disponibile'));
  });
});

describe('turni bloccati', () => {
  test('restano identici quando si rigenera', () => {
    const d = dipendente();
    const altro = dipendente();
    const bloccato = turno(d.id, 0, '10:00', '15:00', { id: 'bloccato-1', bloccato: true });
    const libero = turno(altro.id, 0, '10:00', '15:00', { id: 'libero-1' });
    const r = genera(input({ dipendenti: [d, altro], turniEsistenti: [bloccato, libero] }));

    assert.deepEqual(r.turni.find((t) => t.id === 'bloccato-1'), bloccato);
    assert.equal(r.turni.find((t) => t.id === 'libero-1'), undefined); // quello libero viene rifatto
    assert.equal(turniDi(r, d.id).filter((t) => t.giorno === 0).length, 1); // nessun doppione
  });

  test('restano anche se violano una regola, con un avviso', () => {
    const d = dipendente({ nome: 'Elena', giorniNonDisponibili: [0] });
    const bloccato = turno(d.id, 0, '08:00', '14:00', { id: 'b', bloccato: true });
    const r = genera(input({ dipendenti: [d], turniEsistenti: [bloccato] }));
    assert.ok(r.turni.some((t) => t.id === 'b'));
    assert.ok(testiAvvisi(r).includes('Elena: lunedì non è disponibile'));
  });
});

describe('competenze', () => {
  const competenze = [{ id: 'chiavi', nome: 'Apertura/Chiusura' }];
  const regole = [
    { competenzaId: 'chiavi', quando: 'apertura', persone: 1 },
    { competenzaId: 'chiavi', quando: 'chiusura', persone: 1 },
  ];

  test("all'apertura e alla chiusura c'è chi ha le chiavi", () => {
    const conChiavi1 = dipendente({ competenze: ['chiavi'] });
    const conChiavi2 = dipendente({ competenze: ['chiavi'] });
    const senza = dipendente();
    const r = genera(input({
      negozio: negozio({ giorni: [0, 1, 2], competenze, regole }),
      dipendenti: [senza, conChiavi1, conChiavi2],
    }));
    assert.deepEqual(r.avvisi.filter((a) => a.tipo === 'competenza'), []);
    for (const g of [0, 1, 2]) {
      const delGiorno = r.turni.filter((t) => t.giorno === g);
      const chiaviIds = [conChiavi1.id, conChiavi2.id];
      assert.ok(delGiorno.some((t) => t.inizio === '08:00' && chiaviIds.includes(t.dipendenteId)));
      assert.ok(delGiorno.some((t) => t.fine === '20:00' && chiaviIds.includes(t.dipendenteId)));
    }
  });

  test('se nessuno con la competenza è disponibile, avviso chiaro', () => {
    const r = genera(input({
      negozio: negozio({ giorni: [0], competenze, regole }),
      dipendenti: [dipendente(), dipendente()],
    }));
    assert.ok(testiAvvisi(r).includes('Lunedì 08:00–08:30 manca 1 persona con Apertura/Chiusura'));
    assert.ok(testiAvvisi(r).includes('Lunedì 19:30–20:00 manca 1 persona con Apertura/Chiusura'));
  });
});

describe('giorni speciali del negozio', () => {
  test('giorno chiuso: nessun turno', () => {
    const r = genera(input({
      dipendenti: [dipendente(), dipendente()],
      giorniSpeciali: [{ id: 's', data: '2026-12-17', chiuso: true }],
    }));
    assert.ok(r.turni.every((t) => t.giorno !== 3));
  });

  test('orario ridotto: i modelli vengono spostati o accorciati', () => {
    const r = genera(input({
      negozio: negozio({ giorni: [3] }),
      dipendenti: [dipendente(), dipendente()],
      giorniSpeciali: [{ id: 's', data: '2026-12-17', chiuso: false, apertura: '08:00',
        chiusura: '17:00', fabbisogno: null }],
    }));
    assert.ok(r.turni.length > 0);
    for (const t of r.turni) assert.ok(t.fine <= '17:00');
    assert.deepEqual(r.avvisi.filter((a) => a.tipo === 'copertura'), []);
  });

  test('i turni spezzati non vengono mai accorciati né spostati', () => {
    const SPEZZATO = { id: 'sp', nome: 'Spezzato', inizio: '08:00', fine: '20:00', pausaInizio: '12:00', pausaMinuti: 240 };
    const r = genera(input({
      // Mercoledì (2) orario normale, giovedì (3) chiude alle 17.
      negozio: negozio({ giorni: [2, 3], modelli: [SPEZZATO] }),
      dipendenti: [dipendente({ accettaTurnoSpezzato: true })],
      giorniSpeciali: [{ id: 's', data: '2026-12-17', chiuso: false, apertura: '08:00',
        chiusura: '17:00', fabbisogno: null }],
    }));
    // Mercoledì lo spezzato si usa così com'è…
    const mercoledi = r.turni.find((t) => t.giorno === 2);
    assert.deepEqual([mercoledi.inizio, mercoledi.pausaInizio, mercoledi.fine], ['08:00', '12:00', '20:00']);
    // …giovedì non entra nell'orario: nessuno spezzato "inventato" (es. 8–12 / 16–17).
    assert.ok(r.turni.every((t) => t.giorno !== 3));
  });
});

describe('robustezza', () => {
  test('i dipendenti non attivi non ricevono turni', () => {
    const inattivo = dipendente({ attivo: false });
    const r = genera(input({ dipendenti: [inattivo, dipendente()] }));
    assert.equal(turniDi(r, inattivo.id).length, 0);
  });

  test('senza modelli di turno: nessun errore e un avviso', () => {
    const r = genera(input({ negozio: negozio({ modelli: [] }), dipendenti: [dipendente()] }));
    assert.equal(r.turni.length, 0);
    assert.match(r.avvisi[0].testo, /Non ci sono modelli di turno/);
  });

  test('senza dipendenti: nessun errore', () => {
    const r = genera(input());
    assert.equal(r.turni.length, 0);
    assert.ok(r.avvisi.length > 0);
  });

  test('due turni della stessa persona nello stesso giorno: avviso', () => {
    const d = dipendente({ nome: 'Paolo' });
    const r = verifica(input({ dipendenti: [d] }),
      [turno(d.id, 4, '08:00', '12:00'), turno(d.id, 4, '16:00', '20:00')]);
    assert.ok(testiAvvisi(r).includes('Paolo: più di un turno venerdì'));
  });
});
