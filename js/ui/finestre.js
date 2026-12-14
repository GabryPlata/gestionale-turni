/**
 * FINESTRE: menu che salgono dal basso, conferme, messaggi e attesa.
 * Ogni finestra restituisce una Promise con la scelta fatta
 * (null se la si chiude senza scegliere), così nel codice si scrive:
 *
 *   const scelta = await scegli({ titolo: '…', opzioni: [...] });
 *   if (!scelta) return;
 */

import { crea, sostituisci } from './elementi.js';
import { orariSelezionabili, descriviModello, durataInParole } from './formato.js';
import { controllaOrario, orarioDaModello } from './modifiche.js';

const finestra = () => document.querySelector('#finestra');

// ---------------------------------------------------------------- Finestra base

/**
 * Apre la finestra con il contenuto creato da `costruisci(chiudi)`.
 * `chiudi(valore)` chiude la finestra e risolve la Promise con `valore`.
 */
function apri(costruisci) {
  const dialogo = finestra();
  return new Promise((risolvi) => {
    let risolta = false;
    const chiudi = (valore = null) => {
      if (risolta) return;
      risolta = true;
      dialogo.close();
      risolvi(valore);
    };
    const contenuto = crea('div', { class: 'finestra-contenuto' },
      costruisci(chiudi),
      crea('button', { class: 'pulsante secondario largo', onclick: () => chiudi(null) }, 'Chiudi'),
    );
    sostituisci(dialogo, contenuto);

    // Tocco fuori dal riquadro o tasto "indietro"/Esc = chiudi senza scegliere.
    dialogo.onclick = (e) => { if (e.target === dialogo) chiudi(null); };
    dialogo.oncancel = (e) => { e.preventDefault(); chiudi(null); };

    dialogo.showModal();
    contenuto.scrollTop = 0;
  });
}

function intestazione(titolo, sottotitolo) {
  return [
    crea('h2', { class: 'finestra-titolo' }, titolo),
    sottotitolo ? crea('p', { class: 'finestra-sottotitolo' }, sottotitolo) : null,
  ];
}

// ---------------------------------------------------------------- Scelta da un elenco

/**
 * Elenco di pulsanti grandi.
 * opzioni: [{ valore, testo, sottotesto?, colore?, pericolo?, disabilitato? }]
 */
export function scegli({ titolo, sottotitolo, opzioni }) {
  return apri((chiudi) => [
    ...intestazione(titolo, sottotitolo),
    crea('div', { class: 'elenco-scelte' },
      opzioni.map((o) => crea('button', {
        class: `scelta${o.pericolo ? ' pericolo' : ''}`,
        disabled: Boolean(o.disabilitato),
        onclick: () => chiudi(o.valore),
      },
      o.colore ? crea('span', { class: 'pallino', style: { background: o.colore } }) : null,
      crea('span', { class: 'scelta-testi' },
        crea('span', { class: 'scelta-testo' }, o.testo),
        o.sottotesto ? crea('span', { class: 'scelta-sottotesto' }, o.sottotesto) : null,
      ),
      ))),
  ]);
}

/** Conferma per le azioni che non si possono annullare. Restituisce true/false. */
export async function conferma({ titolo, testo, pulsante = 'Conferma', pericolo = false }) {
  const scelta = await apri((chiudi) => [
    ...intestazione(titolo, testo),
    crea('button', {
      class: `pulsante largo ${pericolo ? 'pericolo' : 'principale'}`,
      onclick: () => chiudi(true),
    }, pulsante),
  ]);
  return scelta === true;
}

// ---------------------------------------------------------------- Scelta dell'orario

const DURATE_PAUSA = [30, 60, 90, 120, 180, 240];

function selezione(valori, scelto, testoDi = (v) => v) {
  return crea('select', { class: 'campo' },
    valori.map((v) => crea('option', { value: String(v), selected: String(v) === String(scelto) }, testoDi(v))));
}

/**
 * Chiede un orario: un pulsante per ogni modello di turno, oppure "Altro orario"
 * con inizio, fine ed eventuale pausa scelti dagli elenchi a tendina.
 * Restituisce { inizio, fine, pausaInizio, pausaMinuti, modelloId } oppure null.
 */
export function chiediOrario({ titolo, sottotitolo, modelli, iniziale }) {
  return apri((chiudi) => {
    const orari = orariSelezionabili('05:00', '23:30');
    const inizio = selezione(orari, iniziale.inizio);
    const fine = selezione(orari, iniziale.fine);
    const conPausa = crea('input', { type: 'checkbox', class: 'spunta', checked: Boolean(iniziale.pausaInizio) });
    const pausaInizio = selezione(orari, iniziale.pausaInizio ?? '12:00');
    const pausaMinuti = selezione(DURATE_PAUSA, iniziale.pausaMinuti || 30, durataInParole);
    const errore = crea('p', { class: 'errore', role: 'alert' });

    const campiPausa = crea('div', { class: 'campi-pausa', hidden: !conPausa.checked },
      crea('label', { class: 'etichetta' }, 'La pausa inizia alle', pausaInizio),
      crea('label', { class: 'etichetta' }, 'e dura', pausaMinuti),
    );
    conPausa.addEventListener('change', () => { campiPausa.hidden = !conPausa.checked; });

    const altro = crea('div', { class: 'orario-libero', hidden: true },
      crea('div', { class: 'riga-campi' },
        crea('label', { class: 'etichetta' }, 'Inizio', inizio),
        crea('label', { class: 'etichetta' }, 'Fine', fine),
      ),
      crea('label', { class: 'riga-spunta' }, conPausa, 'Con una pausa in mezzo'),
      campiPausa,
      errore,
      crea('button', {
        class: 'pulsante principale largo',
        onclick: () => {
          const orario = {
            inizio: inizio.value,
            fine: fine.value,
            pausaInizio: conPausa.checked ? pausaInizio.value : null,
            pausaMinuti: conPausa.checked ? Number(pausaMinuti.value) : 0,
            modelloId: null,
          };
          const problema = controllaOrario(orario);
          if (problema) { errore.textContent = problema; return; }
          chiudi(orario);
        },
      }, 'Conferma orario'),
    );

    const apriAltro = crea('button', {
      class: 'scelta',
      onclick: () => { altro.hidden = false; apriAltro.hidden = true; altro.scrollIntoView({ block: 'nearest' }); },
    }, crea('span', { class: 'scelta-testi' },
      crea('span', { class: 'scelta-testo' }, 'Altro orario…'),
      crea('span', { class: 'scelta-sottotesto' }, 'Scegli inizio, fine e pausa'),
    ));

    return [
      ...intestazione(titolo, sottotitolo),
      crea('div', { class: 'elenco-scelte' },
        modelli.map((m) => crea('button', {
          class: `scelta${m.id === iniziale.modelloId ? ' attuale' : ''}`,
          onclick: () => chiudi(orarioDaModello(m)),
        }, crea('span', { class: 'scelta-testi' },
          crea('span', { class: 'scelta-testo' }, descriviModello(m)),
          m.pausaInizio ? crea('span', { class: 'scelta-sottotesto' },
            `Pausa alle ${m.pausaInizio}, ${durataInParole(m.pausaMinuti)}`) : null,
        ))),
        apriAltro,
      ),
      altro,
    ];
  });
}

// ---------------------------------------------------------------- Messaggio in basso

let timerMessaggio = null;

/**
 * Messaggio temporaneo in basso, es. "Turno eliminato".
 * Con `azione` mostra anche un pulsante (es. Annulla).
 */
export function mostraMessaggio(testo, azione = null) {
  const box = document.querySelector('#messaggio');
  sostituisci(box,
    crea('span', {}, testo),
    azione ? crea('button', {
      class: 'messaggio-azione',
      onclick: () => { nascondiMessaggio(); azione.quando(); },
    }, azione.testo) : null,
  );
  box.hidden = false;
  clearTimeout(timerMessaggio);
  timerMessaggio = setTimeout(nascondiMessaggio, azione ? 6000 : 3500);
}

export function nascondiMessaggio() {
  document.querySelector('#messaggio').hidden = true;
}

// ---------------------------------------------------------------- Attesa

export function mostraAttesa(testo) {
  const box = document.querySelector('#attesa');
  box.querySelector('.attesa-testo').textContent = testo;
  box.hidden = false;
}

export function nascondiAttesa() {
  document.querySelector('#attesa').hidden = true;
}
