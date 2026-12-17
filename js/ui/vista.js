/**
 * VISTE: disegnano la pagina a partire dallo stato dell'app.
 * Non modificano mai i dati: quando la responsabile tocca qualcosa,
 * chiamano una delle `azioni` passate dal controller (js/app.js).
 *
 * Ad ogni modifica la parte centrale della pagina viene ridisegnata da capo:
 * con pochi turni è velocissimo e rende il codice molto più semplice.
 */

import { crea } from './elementi.js';
import { descriviTurno, turnoBreve, descriviEccezione } from './formato.js';
import { giornoEffettivo } from '../motore/contesto.js';
import {
  NOMI_GIORNI, NOMI_GIORNI_BREVI, etichettaSettimana, etichettaData, formattaOre,
  settimanaCorrente, oggi,
} from '../modello/tempo.js';
import { contaBloccati } from './modifiche.js';

const GIORNI = [0, 1, 2, 3, 4, 5, 6];

/** Il dipendente con quell'id (anche se non più attivo), o un segnaposto. */
export function trovaDipendente(stato, id) {
  return stato.dipendenti.find((d) => d.id === id)
    ?? { id, nome: 'Persona eliminata', colore: '#475569', attivo: false };
}

/**
 * Avvisi gravi di un giorno. A settimana ancora vuota non se ne mostrano:
 * "manca 1 persona" ovunque spaventerebbe e basta.
 */
function avvisiDelGiorno(stato, g) {
  if (stato.turni.length === 0) return [];
  return stato.verifica.avvisi.filter((a) => a.livello === 'grave' && a.giorno === g);
}

// ---------------------------------------------------------------- Intestazione

/** Frecce della settimana, scelta Giorno/Settimana e striscia dei giorni. */
export function disegnaIntestazione(stato, azioni) {
  const questa = stato.settimana === settimanaCorrente();
  return [
    crea('div', { class: 'testata-riga' },
      crea('h1', {}, 'Turni negozio'),
      crea('button', { class: 'testata-pulsante', onclick: azioni.apriImpostazioni }, '⚙️ Impostazioni'),
    ),
    crea('div', { class: 'navigazione' },
      crea('button', { class: 'freccia', 'aria-label': 'Settimana precedente', onclick: () => azioni.cambiaSettimana(-1) }, '‹'),
      crea('button', { class: 'titolo-settimana', onclick: azioni.vaiAOggi },
        crea('span', { class: 'date' }, etichettaSettimana(stato.settimana)),
        crea('span', { class: 'sotto' }, questa ? 'Questa settimana' : 'Tocca per tornare a oggi'),
      ),
      crea('button', { class: 'freccia', 'aria-label': 'Settimana successiva', onclick: () => azioni.cambiaSettimana(1) }, '›'),
    ),
    crea('div', { class: 'interruttore', role: 'tablist' },
      ['giorno', 'settimana'].map((v) => crea('button', {
        class: stato.vista === v ? 'attivo' : '',
        role: 'tab',
        'aria-selected': String(stato.vista === v),
        onclick: () => azioni.cambiaVista(v),
      }, v === 'giorno' ? 'Giorno per giorno' : 'Tutta la settimana')),
    ),
    stato.vista === 'giorno' ? disegnaStrisciaGiorni(stato, azioni) : null,
  ];
}

function disegnaStrisciaGiorni(stato, azioni) {
  const dataOggi = oggi();
  return crea('div', { class: 'striscia-giorni' },
    GIORNI.map((g) => {
      const info = giornoEffettivo(stato.negozio, stato.giorniSpeciali, stato.settimana, g);
      const problemi = avvisiDelGiorno(stato, g).length > 0;
      const classi = ['giorno-chip',
        g === stato.giorno ? 'scelto' : '',
        info.aperto ? '' : 'chiuso',
        info.data === dataOggi ? 'oggi' : ''].join(' ');
      return crea('button', { class: classi, onclick: () => azioni.scegliGiorno(g) },
        crea('span', { class: 'chip-nome' }, NOMI_GIORNI_BREVI[g]),
        crea('span', { class: 'chip-numero' }, Number(info.data.slice(8))),
        problemi ? crea('span', { class: 'chip-avviso', 'aria-label': 'ci sono avvisi' }) : null,
      );
    }));
}

// ---------------------------------------------------------------- Vista del giorno

export function disegnaGiorno(stato, azioni) {
  const g = stato.giorno;
  const info = giornoEffettivo(stato.negozio, stato.giorniSpeciali, stato.settimana, g);
  const turni = stato.turni.filter((t) => t.giorno === g);
  const soglia = stato.config.pausa.spezzatoOltreMinuti;

  let orari = `Aperto ${info.apertura}–${info.chiusura}`;
  if (!info.aperto) orari = 'Negozio chiuso';
  if (info.speciale?.nota) orari += ` · ${info.speciale.nota}`;

  return crea('section', { class: 'giorno' },
    crea('div', { class: 'giorno-testa' },
      crea('h2', {}, etichettaData(info.data)),
      crea('p', { class: `giorno-orari${info.speciale ? ' speciale' : ''}` }, orari),
    ),
    disegnaAvvisi(avvisiDelGiorno(stato, g), null),
    stato.turni.length === 0 ? disegnaSettimanaVuota(azioni)
      : turni.length === 0 && info.aperto ? crea('p', { class: 'vuoto' }, 'Nessun turno in questo giorno.') : null,
    crea('div', { class: 'cards' }, turni.map((t) => disegnaCard(stato, t, soglia, azioni))),
    crea('button', { class: 'pulsante secondario largo aggiungi', onclick: () => azioni.aggiungiTurno(g) },
      '+ Aggiungi un turno'),
  );
}

function disegnaCard(stato, turno, soglia, azioni) {
  const dip = trovaDipendente(stato, turno.dipendenteId);
  const testi = descriviTurno(turno, soglia);
  return crea('button', {
    class: 'card',
    style: { background: dip.colore },
    onclick: () => azioni.apriTurno(turno.id),
  },
  crea('span', { class: 'card-riga' },
    crea('span', { class: 'card-nome' }, dip.nome),
    turno.bloccato ? crea('span', { class: 'card-blocco' }, '🔒 Bloccato') : null,
  ),
  crea('span', { class: 'card-orario' }, testi.orario),
  crea('span', { class: 'card-dettagli' }, [testi.ore, testi.pausa].filter(Boolean).join(' · ')),
  );
}

// ---------------------------------------------------------------- Vista della settimana

/** Tabella: una riga per persona, una colonna per giorno. Tocca una cella per aprire il giorno. */
export function disegnaSettimana(stato, azioni) {
  const info = GIORNI.map((g) => giornoEffettivo(stato.negozio, stato.giorniSpeciali, stato.settimana, g));

  // Persone attive + chi ha comunque un turno questa settimana.
  const persone = stato.dipendenti.filter((d) => d.attivo
    || stato.turni.some((t) => t.dipendenteId === d.id));

  const testa = crea('tr', {},
    crea('th', { class: 'col-nome' }, ''),
    GIORNI.map((g) => crea('th', {
      class: [info[g].aperto ? '' : 'chiuso', avvisiDelGiorno(stato, g).length ? 'con-avvisi' : ''].join(' '),
    }, crea('button', { class: 'testa-giorno', onclick: () => azioni.apriGiorno(g) },
      NOMI_GIORNI_BREVI[g], crea('br'), Number(info[g].data.slice(8))))),
  );

  const righe = persone.map((dip) => crea('tr', {},
    crea('th', { class: 'col-nome' },
      crea('span', { class: 'pallino', style: { background: dip.colore } }), dip.nome),
    GIORNI.map((g) => {
      const t = stato.turni.find((x) => x.dipendenteId === dip.id && x.giorno === g);
      return crea('td', { class: info[g].aperto ? '' : 'chiuso' },
        crea('button', {
          class: `cella${t ? ' piena' : ''}`,
          style: t ? { background: dip.colore } : null,
          'aria-label': `${dip.nome}, ${NOMI_GIORNI[g]}: ${t ? turnoBreve(t) : 'riposo'}`,
          onclick: () => (t ? azioni.apriTurno(t.id) : azioni.apriGiorno(g)),
        },
        // Un pezzo per riga (lo stacco della pausa si vede subito). Dopo il trattino c'è uno
        // spazio invisibile: se "9–12:30" non entra nella cella va a capo lì, invece di uscire.
        t ? turnoBreve(t).split(' ').map((pezzo) => crea('span', { class: 'cella-pezzo' }, pezzo.replace('–', '–\u200B'))) : '·',
        t?.bloccato ? crea('span', { class: 'cella-blocco' }, '🔒') : null));
    }),
  ));

  return crea('section', { class: 'settimana' },
    crea('div', { class: 'tabella-scorre' },
      crea('table', { class: 'tabella' }, crea('thead', {}, testa), crea('tbody', {}, righe))),
    crea('p', { class: 'nota' }, 'Tocca un turno per modificarlo, oppure il nome di un giorno per aprirlo.'),
  );
}

// ---------------------------------------------------------------- Riepilogo e avvisi

/**
 * Elenco di avvisi. Se `apriGiorno` è dato, gli avvisi di un giorno preciso
 * diventano pulsanti che aprono quel giorno.
 */
function disegnaAvvisi(avvisi, apriGiorno) {
  if (avvisi.length === 0) return null;
  return crea('ul', { class: 'avvisi' },
    avvisi.map((a) => crea('li', {},
      apriGiorno && a.giorno !== null
        ? crea('button', { class: `avviso ${a.livello} toccabile`, onclick: () => apriGiorno(a.giorno) },
          a.testo, crea('span', { class: 'avviso-freccia', 'aria-hidden': 'true' }, '›'))
        : crea('div', { class: `avviso ${a.livello}` }, a.testo))));
}

/** Settimana senza turni: invito a prepararla. */
function disegnaSettimanaVuota(azioni) {
  return crea('div', { class: 'invito' },
    crea('p', {}, 'Questa settimana non ha ancora turni.'),
    crea('button', { class: 'pulsante principale largo', onclick: azioni.apriProcedura }, 'Prepara la settimana'),
  );
}

/** Esigenze della settimana (assenze ecc.) e giorni speciali, con il pulsante per cambiarle. */
export function disegnaEsigenze(stato, azioni) {
  const eccezioni = stato.eccezioni.filter((e) => e.settimana === stato.settimana);
  const speciali = GIORNI
    .map((g) => giornoEffettivo(stato.negozio, stato.giorniSpeciali, stato.settimana, g))
    .filter((info) => info.speciale);

  const righe = [
    ...speciali.map((info) => crea('li', {},
      crea('span', { class: 'esigenza-chi' }, etichettaData(info.data)),
      info.aperto ? `Orario speciale ${info.apertura}–${info.chiusura}` : 'Negozio chiuso',
      info.speciale.nota ? ` · ${info.speciale.nota}` : '')),
    ...eccezioni.map((e) => {
      const dip = trovaDipendente(stato, e.dipendenteId);
      return crea('li', {},
        crea('span', { class: 'esigenza-chi' },
          crea('span', { class: 'pallino', style: { background: dip.colore } }), dip.nome),
        descriviEccezione(e));
    }),
  ];

  return crea('section', { class: 'esigenze' },
    crea('h2', {}, 'Esigenze della settimana'),
    righe.length ? crea('ul', { class: 'esigenze-elenco' }, righe)
      : crea('p', { class: 'nota' }, 'Nessuna: tutti come al solito.'),
    crea('button', { class: 'pulsante secondario largo', onclick: azioni.apriProcedura }, 'Cambia le esigenze'),
  );
}

// ---------------------------------------------------------------- Parti comuni alle pagine

/** Intestazione semplice delle altre pagine: "‹ Indietro" e titolo. */
export function intestazionePagina(titolo, { indietro, sottotitolo = null }) {
  return [
    crea('div', { class: 'testata-riga' },
      crea('button', { class: 'testata-pulsante', onclick: indietro }, '‹ Indietro'),
    ),
    crea('h2', { class: 'pagina-titolo' }, titolo),
    sottotitolo ? crea('p', { class: 'pagina-sottotitolo' }, sottotitolo) : null,
  ];
}

/** Barra in basso: Annulla + un pulsante principale. */
export function barraPulsanti({ puoAnnullare, annulla, principale }) {
  return [
    crea('button', {
      id: 'pulsante-annulla',
      class: 'pulsante secondario',
      disabled: !puoAnnullare,
      onclick: annulla,
    }, '↶ Annulla'),
    principale ? crea('button', { class: 'pulsante principale', onclick: principale.azione }, principale.testo) : null,
  ];
}

/** Ore di ogni persona e avvisi che non riguardano un giorno preciso. */
export function disegnaRiepilogo(stato, azioni) {
  const { riepilogo, avvisi } = stato.verifica;
  // Nella vista settimana si vedono tutti gli avvisi; nella vista giorno
  // quelli del giorno sono già in alto, qui restano quelli "della settimana".
  const daMostrare = stato.turni.length === 0 ? [] : avvisi.filter((a) => a.livello === 'grave'
    && (stato.vista === 'settimana' || a.giorno === null));

  return crea('section', { class: 'riepilogo' },
    daMostrare.length ? [
      crea('h2', {}, stato.vista === 'settimana' ? 'Da controllare' : 'Da controllare nella settimana'),
      disegnaAvvisi(daMostrare, azioni.apriGiorno),
    ] : null,
    crea('h2', {}, 'Ore della settimana'),
    crea('ul', { class: 'ore' }, riepilogo.map((r) => {
      const oltre = r.minutiLavorati > r.minutiMonteOre;
      const percentuale = r.minutiMonteOre ? Math.min(100, (r.minutiLavorati / r.minutiMonteOre) * 100) : 0;
      return crea('li', { class: `ore-riga${oltre ? ' oltre' : ''}` },
        crea('span', { class: 'ore-nome' },
          crea('span', { class: 'pallino', style: { background: r.colore } }), r.nome),
        crea('span', { class: 'ore-valore' },
          `${formattaOre(r.minutiLavorati)} su ${formattaOre(r.minutiMonteOre)}`),
        crea('span', { class: 'barra-ore', 'aria-hidden': 'true' },
          crea('span', { style: { width: `${percentuale}%`, background: r.colore } })),
      );
    })),
    contaBloccati(stato.turni) > 0
      ? crea('p', { class: 'nota' }, `Turni bloccati: ${contaBloccati(stato.turni)}. "Rigenera" non li cambia.`)
      : null,
  );
}

// ---------------------------------------------------------------- Pagina di benvenuto

/** Mostrata quando sul telefono non c'è ancora nessun dato. */
export function disegnaBenvenuto(azioni) {
  return crea('section', { class: 'benvenuto' },
    crea('h2', {}, 'Benvenuta!'),
    crea('p', {}, 'Su questo telefono non ci sono ancora dati del negozio.'),
    crea('p', {}, 'Per iniziare inserisci i dipendenti, gli orari del negozio e i turni tipici. '
      + 'Si fa una volta sola: poi ogni settimana bastano pochi tocchi.'),
    crea('button', { class: 'pulsante principale largo', onclick: azioni.inizia }, 'Inizia'),
    crea('a', { class: 'pulsante secondario largo', href: 'guida.html' }, '❓ Leggi la guida'),
    crea('p', { class: 'nota' }, 'Vuoi solo dare un\'occhiata? Puoi provare l\'app con dati inventati '
      + '(potrai cancellarli dopo).'),
    crea('button', { class: 'pulsante secondario largo', onclick: azioni.caricaEsempio },
      'Prova con dati di esempio'),
  );
}
