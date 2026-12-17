/**
 * IMPOSTAZIONI DEL NEGOZIO
 *   #/impostazioni/orari            orari e persone necessarie, giorno per giorno
 *   #/impostazioni/modelli          turni tipici (modelli di turno)
 *   #/impostazioni/competenze       competenze e regole
 *   #/impostazioni/giorni-speciali  festivi, vigilie, chiusure
 */

import { crea } from './elementi.js';
import { NOMI_GIORNI, oggi, etichettaData } from '../modello/tempo.js';
import { nuovoId, nuovoGiornoSpeciale, QUANDO_REGOLA } from '../modello/schema.js';
import { durataInParole, turnoBreve, durateDaMostrare } from './formato.js';
import * as moduli from './moduli.js';
import { scegli, conferma } from './finestre.js';
import { stato, salvaRecord, aggiornaRecord } from './stato.js';
import { intestazioneSezione, aggiornaNegozio } from './impostazioni-comuni.js';

/** Pulsante piccolo "✕" per togliere una riga. */
function togli(etichetta, azione) {
  return crea('button', { class: 'togli', 'aria-label': etichetta, onclick: azione }, '✕');
}

// ---------------------------------------------------------------- Fasce di persone necessarie

/**
 * Editor delle fasce { dalle, alle, persone }.
 *   fasce       elenco attuale
 *   salva(muta, chiave, ridisegna)  muta riceve l'elenco (copia) da cambiare
 *   apertura/chiusura  per proporre la fascia nuova
 */
function editorFasce({ fasce, salva, apertura, chiusura, chiave }) {
  return crea('div', { class: 'fasce' },
    fasce.length === 0 ? crea('p', { class: 'nota' }, 'Nessuna fascia: non serve nessuno.') : null,
    fasce.map((f, i) => crea('div', { class: 'fascia' },
      crea('div', { class: 'riga-campi' },
        moduli.campo('Dalle', moduli.ora({ valore: f.dalle, alCambio: (v) => salva((l) => { l[i].dalle = v; }, `${chiave}-${i}-dalle`) })),
        moduli.campo('Alle', moduli.ora({ valore: f.alle, alCambio: (v) => salva((l) => { l[i].alle = v; }, `${chiave}-${i}-alle`) })),
      ),
      crea('div', { class: 'fascia-persone' },
        moduli.numero({
          valore: f.persone, min: 0, max: 20, passo: 1,
          formato: (v) => `${v} ${v === 1 ? 'persona' : 'persone'}`,
          alCambio: (v) => salva((l) => { l[i].persone = v; }, `${chiave}-${i}-persone`),
        }),
        togli('Togli questa fascia', () => salva((l) => { l.splice(i, 1); }, null, true)),
      ),
    )),
    crea('button', {
      class: 'pulsante secondario largo piccolo',
      onclick: () => salva((l) => {
        const dalle = l.at(-1)?.alle && l.at(-1).alle < chiusura ? l.at(-1).alle : apertura;
        l.push({ dalle, alle: chiusura, persone: 2 });
      }, null, true),
    }, '+ Aggiungi una fascia'),
  );
}

// ---------------------------------------------------------------- Orari

export function paginaOrari() {
  return {
    intestazione: intestazioneSezione('Orari e persone necessarie'),
    contenuto: [
      crea('p', { class: 'spiegazione' },
        'Per ogni giorno: quando è aperto e quante persone servono come minimo in ogni fascia oraria.'),
      stato.negozio.giorni.map((giorno, g) => disegnaGiorno(giorno, g)),
    ],
  };
}

function disegnaGiorno(giorno, g) {
  const salva = (muta, chiave, ridisegna = false) =>
    aggiornaNegozio((n) => muta(n.giorni[g]), `Orari di ${NOMI_GIORNI[g].toLowerCase()} cambiati`, chiave, ridisegna);

  return moduli.riquadro(NOMI_GIORNI[g],
    moduli.interruttore({
      valore: giorno.aperto, testo: 'Aperto',
      alCambio: (v) => salva((x) => { x.aperto = v; }, null, true),
    }),
    giorno.aperto ? [
      crea('div', { class: 'riga-campi' },
        moduli.campo('Apre alle', moduli.ora({ valore: giorno.apertura, alCambio: (v) => salva((x) => { x.apertura = v; }, `orari-${g}-apre`) })),
        moduli.campo('Chiude alle', moduli.ora({ valore: giorno.chiusura, alCambio: (v) => salva((x) => { x.chiusura = v; }, `orari-${g}-chiude`) })),
      ),
      crea('h4', { class: 'sottotitolo' }, 'Persone necessarie'),
      editorFasce({
        fasce: giorno.fabbisogno,
        apertura: giorno.apertura,
        chiusura: giorno.chiusura,
        chiave: `orari-${g}`,
        salva: (muta, chiave, ridisegna) => salva((x) => muta(x.fabbisogno), chiave, ridisegna),
      }),
    ] : null,
    crea('button', { class: 'pulsante secondario largo piccolo', onclick: () => copiaGiorno(g) },
      `Copia ${NOMI_GIORNI[g].toLowerCase()} su altri giorni`),
  );
}

async function copiaGiorno(g) {
  const destinazioni = await scegli({
    titolo: `Copiare gli orari di ${NOMI_GIORNI[g].toLowerCase()}?`,
    sottotitolo: 'Apertura, chiusura e persone necessarie',
    opzioni: [
      { valore: [0, 1, 2, 3, 4, 5, 6], testo: 'Su tutti gli altri giorni' },
      { valore: [0, 1, 2, 3, 4], testo: 'Sui giorni feriali', sottotesto: 'Da lunedì a venerdì' },
      { valore: [5, 6], testo: 'Su sabato e domenica' },
    ],
  });
  if (!destinazioni) return;
  await aggiornaNegozio((n) => {
    for (const d of destinazioni) if (d !== g) n.giorni[d] = structuredClone(n.giorni[g]);
  }, `Orari di ${NOMI_GIORNI[g].toLowerCase()} copiati`, null, true);
}

// ---------------------------------------------------------------- Turni tipici (modelli)

export function paginaModelli() {
  const modelli = stato.negozio.modelliTurno;
  return {
    intestazione: intestazioneSezione('Turni tipici'),
    contenuto: [
      crea('p', { class: 'spiegazione' },
        'I turni che fate di solito. Il programma sceglie tra questi; a mano puoi sempre '
        + 'mettere anche un orario diverso. Nei giorni con orario ridotto vengono adattati da soli.'),
      modelli.map((m) => disegnaModello(m)),
      crea('button', { class: 'pulsante principale largo', onclick: aggiungiModello }, '+ Aggiungi un turno tipico'),
    ],
  };
}

function disegnaModello(m) {
  const salva = (muta, chiave, ridisegna = false) => aggiornaNegozio((n) => {
    const x = n.modelliTurno.find((k) => k.id === m.id);
    if (x) muta(x);
  }, `Turno «${m.nome}» cambiato`, chiave && `modello-${m.id}-${chiave}`, ridisegna);

  return moduli.riquadro(null,
    crea('div', { class: 'riquadro-testa' },
      crea('span', { class: 'riquadro-titolo' }, turnoBreve(m)),
      togli(`Elimina il turno ${m.nome}`, () => aggiornaNegozio((n) => {
        n.modelliTurno = n.modelliTurno.filter((k) => k.id !== m.id);
      }, `Turno «${m.nome}» eliminato`, null, true)),
    ),
    moduli.campo('Nome', moduli.testo({ valore: m.nome, segnaposto: 'Es. Mattina', alCambio: (v) => salva((x) => { x.nome = v.trim(); }, 'nome') })),
    crea('div', { class: 'riga-campi' },
      moduli.campo('Inizio', moduli.ora({ valore: m.inizio, alCambio: (v) => salva((x) => { x.inizio = v; }, 'inizio', true) })),
      moduli.campo('Fine', moduli.ora({ valore: m.fine, alCambio: (v) => salva((x) => { x.fine = v; }, 'fine', true) })),
    ),
    moduli.interruttore({
      valore: Boolean(m.pausaInizio), testo: 'Con una pausa in mezzo',
      alCambio: (v) => salva((x) => {
        // Pausa proposta: un'ora (le pause del negozio durano sempre almeno un'ora).
        x.pausaInizio = v ? '12:00' : null;
        x.pausaMinuti = v ? 60 : 0;
      }, null, true),
    }),
    m.pausaInizio ? crea('div', { class: 'riga-campi' },
      moduli.campo('La pausa inizia alle', moduli.ora({ valore: m.pausaInizio, alCambio: (v) => salva((x) => { x.pausaInizio = v; }, 'pausa', true) })),
      moduli.campo('e dura', moduli.selezione({
        valore: m.pausaMinuti,
        opzioni: durateDaMostrare(m.pausaMinuti).map((v) => ({ valore: v, testo: durataInParole(v) })),
        alCambio: (v) => salva((x) => { x.pausaMinuti = v; }, 'durata', true),
      })),
    ) : null,
  );
}

function aggiungiModello() {
  return aggiornaNegozio((n) => {
    n.modelliTurno.push({ id: nuovoId('mod'), nome: 'Nuovo turno', inizio: '08:00', fine: '13:00', pausaInizio: null, pausaMinuti: 0 });
  }, 'Turno tipico aggiunto', null, true);
}

// ---------------------------------------------------------------- Competenze e regole

export function paginaCompetenze() {
  const { competenze, regoleCompetenze } = stato.negozio;
  const opzioniCompetenze = competenze.map((c) => ({ valore: c.id, testo: c.nome || '(senza nome)' }));

  return {
    intestazione: intestazioneSezione('Competenze'),
    contenuto: [
      crea('p', { class: 'spiegazione' },
        'Cose che non tutti sanno o possono fare (es. Cassa, avere le chiavi). '
        + 'Chi ha quale competenza si sceglie nella scheda di ogni dipendente.'),
      moduli.riquadro('Competenze',
        competenze.map((c) => crea('div', { class: 'riga-togli' },
          moduli.testo({
            valore: c.nome, segnaposto: 'Es. Cassa', etichettaAccessibile: 'Nome della competenza',
            alCambio: (v) => aggiornaNegozio((n) => {
              const x = n.competenze.find((k) => k.id === c.id);
              if (x) x.nome = v.trim();
            }, 'Competenza rinominata', `competenza-${c.id}`),
          }),
          togli(`Elimina la competenza ${c.nome}`, () => eliminaCompetenza(c)),
        )),
        crea('button', {
          class: 'pulsante secondario largo piccolo',
          onclick: () => aggiornaNegozio((n) => { n.competenze.push({ id: nuovoId('comp'), nome: '' }); },
            'Competenza aggiunta', null, true),
        }, '+ Aggiungi una competenza'),
      ),

      moduli.riquadro('Regole',
        crea('p', { class: 'nota' }, 'Quante persone con una competenza devono esserci. Sono obbligatorie: i turni le rispettano sempre.'),
        regoleCompetenze.map((r, i) => {
          const salva = (muta, chiave, ridisegna = false) =>
            aggiornaNegozio((n) => muta(n.regoleCompetenze[i]), 'Regola cambiata', chiave && `regola-${i}-${chiave}`, ridisegna);
          return crea('div', { class: 'regola' },
            crea('div', { class: 'riquadro-testa' },
              crea('span', { class: 'campo-etichetta' }, `Regola ${i + 1}`),
              togli('Elimina questa regola', () => aggiornaNegozio((n) => { n.regoleCompetenze.splice(i, 1); }, 'Regola eliminata', null, true)),
            ),
            moduli.campo('Serve almeno', moduli.numero({
              valore: r.persone, min: 1, max: 10, passo: 1,
              formato: (v) => `${v} ${v === 1 ? 'persona' : 'persone'}`,
              alCambio: (v) => salva((x) => { x.persone = v; }, 'persone'),
            })),
            moduli.campo('con la competenza', moduli.selezione({
              valore: r.competenzaId, opzioni: opzioniCompetenze,
              alCambio: (v) => salva((x) => { x.competenzaId = v; }, 'competenza'),
            })),
            moduli.campo('quando', moduli.selezione({
              valore: r.quando,
              opzioni: Object.entries(QUANDO_REGOLA).map(([valore, testo]) => ({ valore, testo })),
              alCambio: (v) => salva((x) => { x.quando = v; }, 'quando'),
            }), 'All\'apertura = prima mezz\'ora; alla chiusura = ultima mezz\'ora.'),
          );
        }),
        competenze.length
          ? crea('button', {
            class: 'pulsante secondario largo piccolo',
            onclick: () => aggiornaNegozio((n) => {
              n.regoleCompetenze.push({ competenzaId: n.competenze[0].id, quando: 'sempre', persone: 1 });
            }, 'Regola aggiunta', null, true),
          }, '+ Aggiungi una regola')
          : crea('p', { class: 'nota' }, 'Per aggiungere una regola, prima aggiungi una competenza.'),
      ),
    ],
  };
}

/** Elimina una competenza, insieme alle sue regole e togliendola alle persone che l'avevano. */
async function eliminaCompetenza(c) {
  const chi = stato.dipendenti.filter((d) => d.competenze.includes(c.id));
  const regole = stato.negozio.regoleCompetenze.filter((r) => r.competenzaId === c.id).length;
  if (chi.length || regole) {
    const ok = await conferma({
      titolo: `Eliminare «${c.nome || 'competenza senza nome'}»?`,
      testo: [
        chi.length ? `Verrà tolta a: ${chi.map((d) => d.nome).join(', ')}.` : '',
        regole === 1 ? 'Verrà eliminata anche la regola che la usa.' : '',
        regole > 1 ? `Verranno eliminate anche le ${regole} regole che la usano.` : '',
      ].filter(Boolean).join(' '),
      pulsante: 'Elimina',
      pericolo: true,
    });
    if (!ok) return;
  }
  const negozio = structuredClone(stato.negozio);
  negozio.competenze = negozio.competenze.filter((k) => k.id !== c.id);
  negozio.regoleCompetenze = negozio.regoleCompetenze.filter((r) => r.competenzaId !== c.id);
  await salvaRecord([
    { collezione: 'impostazioni', oggetto: negozio },
    ...chi.map((d) => ({ collezione: 'dipendenti', oggetto: { ...d, competenze: d.competenze.filter((k) => k !== c.id) } })),
  ], { descrizione: 'Competenza eliminata', ridisegna: true, messaggio: true });
}

// ---------------------------------------------------------------- Giorni speciali

export function paginaGiorniSpeciali() {
  const daOggi = oggi();
  const futuri = stato.giorniSpeciali.filter((s) => s.data >= daOggi);
  const passati = stato.giorniSpeciali.filter((s) => s.data < daOggi);

  return {
    intestazione: intestazioneSezione('Giorni speciali'),
    contenuto: [
      crea('p', { class: 'spiegazione' },
        'Giorni con orari diversi dal solito o di chiusura: festivi, vigilie, inventario…'),
      futuri.map(disegnaGiornoSpeciale),
      crea('button', { class: 'pulsante principale largo', onclick: aggiungiGiornoSpeciale }, '+ Aggiungi un giorno speciale'),
      passati.length ? crea('details', { class: 'passati' },
        crea('summary', {}, `Giorni già passati (${passati.length})`),
        passati.map(disegnaGiornoSpeciale)) : null,
    ],
  };
}

function disegnaGiornoSpeciale(s) {
  const salva = (muta, chiave, ridisegna = false) => aggiornaRecord('giorniSpeciali',
    () => stato.giorniSpeciali.find((x) => x.id === s.id), muta,
    { descrizione: 'Giorno speciale cambiato', chiave: chiave && `speciale-${s.id}-${chiave}`, ridisegna });
  const g = stato.negozio.giorni[(new Date(`${s.data}T12:00:00Z`).getUTCDay() + 6) % 7];

  return moduli.riquadro(null,
    crea('div', { class: 'riquadro-testa' },
      crea('span', { class: 'riquadro-titolo' }, etichettaData(s.data)),
      togli('Elimina questo giorno speciale', () => salvaRecord([{ collezione: 'giorniSpeciali', id: s.id, elimina: true }],
        { descrizione: 'Giorno speciale eliminato', ridisegna: true, messaggio: true })),
    ),
    moduli.campo('Data', moduli.data({ valore: s.data, alCambio: (v) => salva((x) => { x.data = v; }, null, true) })),
    moduli.campo('Descrizione', moduli.testo({ valore: s.nota, segnaposto: 'Es. Vigilia di Natale', alCambio: (v) => salva((x) => { x.nota = v.trim(); }, 'nota') })),
    moduli.interruttore({ valore: s.chiuso, testo: 'Negozio chiuso', alCambio: (v) => salva((x) => { x.chiuso = v; }, null, true) }),
    s.chiuso ? null : [
      crea('div', { class: 'riga-campi' },
        moduli.campo('Apre alle', moduli.ora({ valore: s.apertura, alCambio: (v) => salva((x) => { x.apertura = v; }, 'apre') })),
        moduli.campo('Chiude alle', moduli.ora({ valore: s.chiusura, alCambio: (v) => salva((x) => { x.chiusura = v; }, 'chiude') })),
      ),
      moduli.interruttore({
        valore: s.fabbisogno !== null,
        testo: 'Persone necessarie diverse dal solito',
        aiuto: s.fabbisogno === null ? 'Ora valgono quelle solite di quel giorno della settimana' : null,
        alCambio: (v) => salva((x) => {
          x.fabbisogno = v ? structuredClone(g?.fabbisogno ?? [{ dalle: x.apertura, alle: x.chiusura, persone: 2 }]) : null;
        }, null, true),
      }),
      s.fabbisogno ? editorFasce({
        fasce: s.fabbisogno, apertura: s.apertura, chiusura: s.chiusura, chiave: `speciale-${s.id}`,
        salva: (muta, chiave, ridisegna) => salva((x) => muta(x.fabbisogno), chiave, ridisegna),
      }) : null,
    ],
  );
}

function aggiungiGiornoSpeciale() {
  // Proposta: oggi, oppure il lunedì della settimana mostrata se è nel futuro.
  const data = stato.settimana > oggi() ? stato.settimana : oggi();
  return salvaRecord([{ collezione: 'giorniSpeciali', oggetto: nuovoGiornoSpeciale({ data, chiuso: true }) }],
    { descrizione: 'Giorno speciale aggiunto', ridisegna: true });
}
