/**
 * PROCEDURA GUIDATA DELLA SETTIMANA
 *   #/prepara    passo 1: chi c'è questa settimana (assenze, solo mattina…) e giorni speciali
 *   #/prepara/2  passo 2: controlli e "Genera i turni"
 * Il passo 3 è la pagina dei turni, con le card da ritoccare.
 */

import { crea } from './elementi.js';
import { etichettaSettimana, etichettaData, NOMI_GIORNI } from '../modello/tempo.js';
import { nuovaEccezione, TIPI_ECCEZIONE } from '../modello/schema.js';
import { controllaImpostazioni } from '../modello/controlli.js';
import { giornoEffettivo } from '../motore/contesto.js';
import { descriviEccezione, giorniInParole } from './formato.js';
import { intestazionePagina, barraPulsanti } from './vista.js';
import { scegli, chiediEsigenza } from './finestre.js';
import { stato, cronologia, salvaRecord, annulla } from './stato.js';
import { vai, indietro, tornaA } from './router.js';
import { generaTurni } from './pagina-turni.js';
import { contaBloccati } from './modifiche.js';

const GIORNI = [0, 1, 2, 3, 4, 5, 6];

export function paginaProcedura(passo) {
  return passo === '2' ? passoGenera() : passoEsigenze();
}

// ---------------------------------------------------------------- Passo 1

function passoEsigenze() {
  const attivi = stato.dipendenti.filter((d) => d.attivo);
  const speciali = GIORNI
    .map((g) => giornoEffettivo(stato.negozio, stato.giorniSpeciali, stato.settimana, g))
    .filter((info) => info.speciale);

  return {
    intestazione: intestazionePagina('Chi c\'è questa settimana?', {
      sottotitolo: `${etichettaSettimana(stato.settimana)} · Passo 1 di 2`,
      indietro: () => indietro(),
    }),
    contenuto: [
      crea('p', { class: 'spiegazione' },
        'Segna chi è assente o ha esigenze particolari solo per questa settimana. '
        + 'Se è tutto come al solito, tocca «Avanti».'),

      crea('div', { class: 'elenco-persone' }, attivi.map(disegnaPersona)),
      attivi.length === 0 ? crea('p', { class: 'vuoto' }, 'Non ci sono dipendenti: aggiungili nelle Impostazioni.') : null,

      crea('section', {},
        crea('h2', {}, 'Giorni speciali'),
        speciali.length
          ? crea('ul', { class: 'esigenze-elenco' }, speciali.map((info) => crea('li', {},
            crea('span', { class: 'esigenza-chi' }, etichettaData(info.data)),
            info.aperto ? `Orario speciale ${info.apertura}–${info.chiusura}` : 'Negozio chiuso',
            info.speciale.nota ? ` · ${info.speciale.nota}` : '')))
          : crea('p', { class: 'nota' }, 'Nessuno in questa settimana (festivi, vigilie, chiusure…).'),
        crea('button', {
          class: 'pulsante secondario largo',
          onclick: () => vai('impostazioni', 'giorni-speciali'),
        }, 'Aggiungi o cambia un giorno speciale'),
      ),
    ],
    barra: barraPulsanti({
      puoAnnullare: cronologia.puoAnnullare(),
      annulla,
      principale: { testo: 'Avanti ›', azione: () => vai('prepara', '2') },
    }),
  };
}

/** Riquadro di una persona: esigenze della settimana e pulsante per aggiungerne. */
function disegnaPersona(dip) {
  const sue = stato.eccezioni.filter((e) => e.settimana === stato.settimana && e.dipendenteId === dip.id);
  const solito = dip.giorniNonDisponibili.length
    ? `Di solito non lavora ${giorniInParole(dip.giorniNonDisponibili)}` : null;

  return crea('div', { class: 'persona' },
    crea('div', { class: 'persona-testa' },
      crea('span', { class: 'pallino grande', style: { background: dip.colore } }),
      crea('span', { class: 'persona-nome' }, dip.nome),
    ),
    solito ? crea('p', { class: 'persona-solito' }, solito) : null,
    sue.length === 0 ? crea('p', { class: 'persona-solito' }, 'Come al solito') : null,
    sue.map((e) => crea('div', { class: 'esigenza' },
      crea('button', { class: 'esigenza-testo', onclick: () => modificaEsigenza(dip, e) }, descriviEccezione(e)),
      crea('button', {
        class: 'esigenza-togli',
        'aria-label': `Togli: ${descriviEccezione(e)}`,
        onclick: () => salvaRecord([{ collezione: 'eccezioni', id: e.id, elimina: true }],
          { descrizione: 'Esigenza tolta', ridisegna: true, messaggio: true }),
      }, '✕'))),
    crea('button', { class: 'persona-aggiungi', onclick: () => aggiungiEsigenza(dip) }, '+ Assenza o altra esigenza'),
  );
}

async function aggiungiEsigenza(dip) {
  const tipo = await scegli({
    titolo: `${dip.nome}, questa settimana:`,
    opzioni: Object.entries(TIPI_ECCEZIONE).map(([valore, testo]) => ({
      valore,
      testo,
      sottotesto: {
        'assente': 'Ferie, malattia, permesso…',
        'solo-mattina': `Turni che finiscono entro le ${stato.config.fineMattina}`,
        'solo-pomeriggio': `Turni che iniziano dalle ${stato.config.inizioPomeriggio}`,
        'ore-diverse': `Di solito ${dip.oreSettimanali} ore a settimana`,
        'nota': 'Un promemoria per te (i turni non cambiano)',
      }[valore],
    })),
  });
  if (!tipo) return;

  const dettagli = await chiediEsigenza({
    nome: dip.nome,
    iniziale: { tipo, giorni: [], oreSettimanali: dip.oreSettimanali, nota: '' },
  });
  if (!dettagli) return;

  await salvaRecord([{
    collezione: 'eccezioni',
    oggetto: nuovaEccezione({ settimana: stato.settimana, dipendenteId: dip.id, tipo, ...dettagli }),
  }], { descrizione: 'Esigenza aggiunta', ridisegna: true, messaggio: true });
}

async function modificaEsigenza(dip, eccezione) {
  const dettagli = await chiediEsigenza({ nome: dip.nome, iniziale: eccezione });
  if (!dettagli) return;
  await salvaRecord([{ collezione: 'eccezioni', oggetto: { ...eccezione, ...dettagli } }],
    { descrizione: 'Esigenza cambiata', ridisegna: true, messaggio: true });
}

// ---------------------------------------------------------------- Passo 2

/** Pagina delle Impostazioni in cui si corregge ogni tipo di problema. */
const PAGINA_DEL_PROBLEMA = {
  dipendenti: 'dipendenti', orari: 'orari', modelli: 'modelli', competenze: 'competenze',
};

function passoGenera() {
  const problemi = controllaImpostazioni({ negozio: stato.negozio, dipendenti: stato.dipendenti });
  const esigenze = stato.eccezioni.filter((e) => e.settimana === stato.settimana).length;
  const bloccati = contaBloccati(stato.turni);
  const altri = stato.turni.length - bloccati;
  const chiusi = GIORNI.filter((g) => !giornoEffettivo(stato.negozio, stato.giorniSpeciali, stato.settimana, g).aperto);
  const haSettimanaPrima = stato.settimanePrecedenti.some((s) => s.turni.length > 0);

  const punti = [
    `${stato.dipendenti.filter((d) => d.attivo).length} persone, `
      + (esigenze === 0 ? 'nessuna esigenza particolare'
        : `${esigenze} ${esigenze === 1 ? 'esigenza segnata' : 'esigenze segnate'}`),
    chiusi.length ? `Negozio chiuso: ${chiusi.map((g) => NOMI_GIORNI[g].toLowerCase()).join(', ')}` : null,
    haSettimanaPrima ? 'Si parte dalla settimana scorsa, per cambiare il meno possibile' : null,
    bloccati ? `${bloccati} ${bloccati === 1 ? 'turno bloccato resta' : 'turni bloccati restano'} com'è` : null,
    altri ? `${altri} ${altri === 1 ? 'turno già presente verrà rifatto' : 'turni già presenti verranno rifatti'} (puoi sempre annullare)` : null,
  ].filter(Boolean);

  const genera = async () => {
    if (await generaTurni()) {
      stato.vista = 'giorno';
      tornaA(); // ai turni, passo 3
    }
  };

  return {
    intestazione: intestazionePagina('Genera i turni', {
      sottotitolo: `${etichettaSettimana(stato.settimana)} · Passo 2 di 2`,
      indietro: () => indietro('prepara'),
    }),
    contenuto: [
      problemi.length ? crea('section', {},
        crea('h2', {}, 'Prima controlla le impostazioni'),
        crea('p', { class: 'nota' }, 'Puoi generare lo stesso, ma il risultato potrebbe avere dei buchi.'),
        crea('ul', { class: 'avvisi' }, problemi.map((p) => crea('li', {},
          crea('button', {
            class: 'avviso grave toccabile',
            onclick: () => vai('impostazioni', PAGINA_DEL_PROBLEMA[p.dove]),
          }, p.testo, crea('span', { class: 'avviso-freccia', 'aria-hidden': 'true' }, '›'))))),
      ) : null,
      crea('section', {},
        crea('h2', {}, 'Riepilogo'),
        crea('ul', { class: 'riepilogo-punti' }, punti.map((p) => crea('li', {}, p))),
      ),
      crea('button', { class: 'pulsante principale largo grande', onclick: genera }, 'Genera i turni'),
      crea('p', { class: 'nota centrata' }, 'Dopo potrai cambiare qualsiasi turno toccandolo.'),
    ],
    barra: barraPulsanti({ puoAnnullare: cronologia.puoAnnullare(), annulla, principale: null }),
  };
}
