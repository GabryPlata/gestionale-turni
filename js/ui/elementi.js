/**
 * Piccolo aiuto per creare elementi HTML da JavaScript.
 *
 *   crea('button', { class: 'grande', onclick: fai }, 'Testo')
 *
 * I testi diventano sempre testo semplice (mai HTML), così un nome
 * scritto in modo strano non può "rompere" la pagina.
 */
export function crea(tag, attributi = {}, ...figli) {
  const el = document.createElement(tag);
  for (const [nome, valore] of Object.entries(attributi ?? {})) {
    if (valore === null || valore === undefined || valore === false) continue;
    if (nome.startsWith('on')) el.addEventListener(nome.slice(2), valore);
    else if (nome === 'style' && typeof valore === 'object') Object.assign(el.style, valore);
    else if (nome in el && typeof valore !== 'string') el[nome] = valore; // es. disabled, value
    else el.setAttribute(nome, valore === true ? '' : valore);
  }
  aggiungi(el, figli);
  return el;
}

function aggiungi(el, figli) {
  for (const figlio of figli.flat(Infinity)) {
    if (figlio === null || figlio === undefined || figlio === false) continue;
    el.append(figlio instanceof Node ? figlio : String(figlio));
  }
}

/** Svuota un elemento e ci mette dentro i nuovi figli. */
export function sostituisci(el, ...figli) {
  el.replaceChildren();
  aggiungi(el, figli);
}
