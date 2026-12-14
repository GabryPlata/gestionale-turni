/**
 * NAVIGAZIONE tra le pagine con la parte "#/…" dell'indirizzo:
 *   #/                         turni della settimana
 *   #/prepara, #/prepara/2     procedura guidata della settimana
 *   #/impostazioni             menu delle impostazioni
 *   #/impostazioni/dipendenti  …e così via
 *
 * Perché così: ogni pagina diventa un passo della "cronologia" del browser,
 * quindi il tasto INDIETRO di Android (o il gesto dell'iPhone) torna alla
 * pagina precedente invece di chiudere l'app. E GitHub Pages non deve
 * sapere niente: tutto succede dentro index.html.
 */

// Pila delle pagine visitate in questa sessione: serve a sapere se
// "Indietro" può usare la cronologia del browser.
const visitate = [];

/** La pagina attuale come elenco di parti, es. ['impostazioni', 'dipendente', 'dip-123']. */
export function percorso() {
  return location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
}

/** Va a una pagina, es. vai('impostazioni', 'dipendenti'). */
export function vai(...parti) {
  location.hash = `#/${parti.map(encodeURIComponent).join('/')}`;
}

/**
 * Torna alla pagina precedente; se non ce n'è una (app appena aperta su una
 * pagina interna), va a `riserva` senza aggiungere passi alla cronologia.
 */
export function indietro(...riserva) {
  if (visitate.length > 1) history.back();
  else location.replace(`#/${riserva.map(encodeURIComponent).join('/')}`);
}

/** Da chiamare a ogni cambio di pagina (lo fa app.js). */
export function registraVisita() {
  const attuale = location.hash || '#/';
  const indice = visitate.lastIndexOf(attuale);
  // Pagina già nella pila = si è tornati indietro (di uno o più passi):
  // si dimenticano le pagine successive. Altrimenti è una pagina nuova.
  if (indice >= 0) visitate.length = indice + 1;
  else visitate.push(attuale);
}

/**
 * Torna a una pagina già visitata (es. i turni dopo la procedura guidata)
 * "riavvolgendo" la cronologia, così INDIETRO non riporta nella procedura finita.
 */
export function tornaA(...parti) {
  const destinazione = `#/${parti.map(encodeURIComponent).join('/')}`;
  const normalizza = (h) => (h === '#/' || h === '' ? '#/' : h);
  const indice = visitate.map(normalizza).lastIndexOf(destinazione);
  const passi = visitate.length - 1 - indice;
  if (indice >= 0 && passi > 0) history.go(-passi);
  else location.replace(destinazione);
}
