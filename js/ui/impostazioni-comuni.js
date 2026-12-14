/**
 * Funzioni comuni a tutte le pagine delle Impostazioni.
 */

import { intestazionePagina } from './vista.js';
import { stato, aggiornaRecord } from './stato.js';
import { indietro } from './router.js';

/** Intestazione delle sottopagine: "Indietro" porta al menu delle impostazioni. */
export function intestazioneSezione(titolo, sottotitolo = 'Le modifiche si salvano da sole.') {
  return intestazionePagina(titolo, { sottotitolo, indietro: () => indietro('impostazioni') });
}

/**
 * Modifica il negozio partendo dalla sua versione più recente.
 *   muta(negozio)  cambia la copia
 *   chiave         stessa chiave entro pochi secondi = una sola voce di Annulla
 *   ridisegna      true per aggiunte/eliminazioni (la pagina cambia forma)
 */
export function aggiornaNegozio(muta, descrizione, chiave = null, ridisegna = false) {
  return aggiornaRecord('impostazioni', () => stato.negozio, muta, { descrizione, chiave, ridisegna });
}
