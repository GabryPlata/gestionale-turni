/**
 * MODULI: i "mattoncini" delle pagine di impostazione.
 * Ogni campo chiama `alCambio(valore)` quando la responsabile cambia qualcosa:
 * è lì che la pagina salva (salvataggio automatico, nessun pulsante "Salva").
 *
 * Per evitare la tastiera dove possibile:
 *   numeri → pulsanti – / +        orari → elenco a tendina
 *   sì/no  → interruttore          giorni → 7 pulsanti da accendere/spegnere
 * La tastiera serve solo per i testi (nomi, note).
 *
 * I campi aggiornano da soli il proprio aspetto: la pagina NON viene ridisegnata
 * a ogni tocco, così non si perde il punto in cui si sta scrivendo.
 */

import { crea } from './elementi.js';
import { NOMI_GIORNI_BREVI, NOMI_GIORNI } from '../modello/tempo.js';
import { orariSelezionabili } from './formato.js';
import { COLORI_DIPENDENTI } from '../modello/schema.js';

// ---------------------------------------------------------------- Testi in sospeso

// Mentre si scrive, il salvataggio parte dopo una breve pausa (non a ogni lettera).
// Qui restano i salvataggi "in attesa", da fare subito se serve (Annulla, app chiusa…).
const inSospeso = new Map(); // campo → funzione che salva

/** Salva subito tutti i testi in attesa. */
export function salvaCampiInSospeso() {
  for (const salva of [...inSospeso.values()]) salva();
}

// Se la responsabile passa a un'altra app o chiude, si salva subito.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') salvaCampiInSospeso();
  });
}

// ---------------------------------------------------------------- Contenitori

/** Un campo con etichetta e (facoltativo) una spiegazione sotto. */
export function campo(etichetta, controllo, aiuto = null) {
  return crea('div', { class: 'campo-modulo' },
    crea('span', { class: 'campo-etichetta' }, etichetta),
    controllo,
    aiuto ? crea('span', { class: 'campo-aiuto' }, aiuto) : null,
  );
}

/** Un riquadro bianco con titolo, per raggruppare campi. */
export function riquadro(titolo, ...figli) {
  return crea('div', { class: 'riquadro' },
    titolo ? crea('h3', { class: 'riquadro-titolo' }, titolo) : null,
    ...figli);
}

// ---------------------------------------------------------------- Testo

/** Campo di testo che si salva mentre si scrive (dopo mezzo secondo di pausa). */
export function testo({ valore, alCambio, segnaposto = '', etichettaAccessibile = null }) {
  const input = crea('input', {
    type: 'text', class: 'campo', value: valore ?? '', placeholder: segnaposto,
    autocomplete: 'off', 'aria-label': etichettaAccessibile,
  });
  let timer = null;
  let ultimoSalvato = input.value;

  const salva = () => {
    clearTimeout(timer);
    inSospeso.delete(input);
    if (input.value === ultimoSalvato) return;
    ultimoSalvato = input.value;
    alCambio(input.value);
  };
  input.addEventListener('input', () => {
    clearTimeout(timer);
    inSospeso.set(input, salva);
    timer = setTimeout(salva, 500);
  });
  input.addEventListener('change', salva); // quando si esce dal campo
  input.addEventListener('blur', salva);
  return input;
}

// ---------------------------------------------------------------- Numeri

/**
 * Numero con pulsanti – e +.
 *   formato(v) → testo mostrato (es. v => `${v} ore`)
 */
export function numero({ valore, min = 0, max = 99, passo = 1, formato = String, alCambio }) {
  let attuale = valore;
  const mostra = crea('span', { class: 'numero-valore', 'aria-live': 'polite' }, formato(attuale));
  const meno = crea('button', { class: 'numero-pulsante', type: 'button', 'aria-label': 'Diminuisci' }, '–');
  const piu = crea('button', { class: 'numero-pulsante', type: 'button', 'aria-label': 'Aumenta' }, '+');

  const aggiorna = () => {
    mostra.textContent = formato(attuale);
    meno.disabled = attuale - passo < min - 1e-9;
    piu.disabled = attuale + passo > max + 1e-9;
  };
  const cambia = (delta) => {
    const nuovo = Math.round((attuale + delta) * 100) / 100;
    if (nuovo < min || nuovo > max) return;
    attuale = nuovo;
    aggiorna();
    alCambio(attuale);
  };
  meno.addEventListener('click', () => cambia(-passo));
  piu.addEventListener('click', () => cambia(passo));
  aggiorna();
  return crea('div', { class: 'numero' }, meno, mostra, piu);
}

// ---------------------------------------------------------------- Scelte

/** Elenco a tendina. opzioni: [{ valore, testo }] */
export function selezione({ valore, opzioni, alCambio, etichettaAccessibile = null }) {
  const select = crea('select', { class: 'campo', 'aria-label': etichettaAccessibile },
    opzioni.map((o) => crea('option', { value: String(o.valore), selected: String(o.valore) === String(valore) }, o.testo)));
  select.addEventListener('change', () => {
    const scelta = opzioni.find((o) => String(o.valore) === select.value);
    alCambio(scelta.valore);
  });
  return select;
}

/** Orario a passi di 30 minuti. */
export function ora({ valore, alCambio, dalle = '05:00', alle = '23:30', etichettaAccessibile = null }) {
  const elenco = orariSelezionabili(dalle, alle);
  if (valore && !elenco.includes(valore)) elenco.push(valore); // orario "strano" già salvato
  return selezione({
    valore, alCambio, etichettaAccessibile,
    opzioni: elenco.sort().map((o) => ({ valore: o, testo: o })),
  });
}

/** Interruttore sì/no, con testo accanto. */
export function interruttore({ valore, testo: etichetta, aiuto = null, alCambio }) {
  const input = crea('input', { type: 'checkbox', role: 'switch', class: 'interruttore-input', checked: Boolean(valore) });
  input.addEventListener('change', () => alCambio(input.checked));
  return crea('label', { class: 'interruttore-riga' },
    crea('span', { class: 'interruttore-testi' },
      crea('span', { class: 'interruttore-testo' }, etichetta),
      aiuto ? crea('span', { class: 'campo-aiuto' }, aiuto) : null),
    input,
    crea('span', { class: 'interruttore-grafica', 'aria-hidden': 'true' }),
  );
}

/** Pulsanti affiancati, uno solo acceso (es. Indifferente / Mattina / Pomeriggio). */
export function segmenti({ valore, opzioni, alCambio }) {
  const pulsanti = opzioni.map((o) => crea('button', {
    type: 'button',
    class: `segmento${o.valore === valore ? ' acceso' : ''}`,
    'aria-pressed': String(o.valore === valore),
    onclick: () => {
      pulsanti.forEach((p) => { p.classList.remove('acceso'); p.setAttribute('aria-pressed', 'false'); });
      pulsanti[opzioni.indexOf(o)].classList.add('acceso');
      pulsanti[opzioni.indexOf(o)].setAttribute('aria-pressed', 'true');
      alCambio(o.valore);
    },
  }, o.testo));
  return crea('div', { class: 'segmenti' }, pulsanti);
}

/** I 7 giorni da accendere/spegnere. valore = elenco di giorni accesi (0 = lunedì). */
export function giorni({ valore, alCambio }) {
  const accesi = new Set(valore);
  const pulsanti = NOMI_GIORNI_BREVI.map((nome, g) => crea('button', {
    type: 'button',
    class: `giorno-interruttore${accesi.has(g) ? ' acceso' : ''}`,
    'aria-pressed': String(accesi.has(g)),
    'aria-label': NOMI_GIORNI[g],
    onclick: (e) => {
      if (accesi.has(g)) accesi.delete(g); else accesi.add(g);
      e.currentTarget.classList.toggle('acceso', accesi.has(g));
      e.currentTarget.setAttribute('aria-pressed', String(accesi.has(g)));
      alCambio([...accesi].sort((a, b) => a - b));
    },
  }, nome));
  return crea('div', { class: 'giorni-interruttori' }, pulsanti);
}

/** Scelta del colore di una persona. */
export function colore({ valore, alCambio }) {
  const pulsanti = COLORI_DIPENDENTI.map((c) => crea('button', {
    type: 'button',
    class: `colore${c === valore ? ' acceso' : ''}`,
    style: { background: c },
    'aria-label': `Colore ${c}`,
    'aria-pressed': String(c === valore),
    onclick: (e) => {
      pulsanti.forEach((p) => { p.classList.remove('acceso'); p.setAttribute('aria-pressed', 'false'); });
      e.currentTarget.classList.add('acceso');
      e.currentTarget.setAttribute('aria-pressed', 'true');
      alCambio(c);
    },
  }));
  return crea('div', { class: 'colori' }, pulsanti);
}

/** Data (calendario del telefono). */
export function data({ valore, alCambio }) {
  const input = crea('input', { type: 'date', class: 'campo', value: valore ?? '' });
  input.addEventListener('change', () => { if (input.value) alCambio(input.value); });
  return input;
}
