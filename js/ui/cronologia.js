/**
 * CRONOLOGIA per il tasto Annulla.
 * Modulo PURO: prima di ogni modifica l'app "registra" com'era la settimana;
 * Annulla riprende l'ultima registrazione e la rimette com'era.
 *
 * Ogni voce è { settimana, turni, descrizione }:
 *   settimana    la settimana modificata (si può annullare anche dopo aver cambiato settimana)
 *   turni        i turni PRIMA della modifica
 *   descrizione  cosa è stato fatto, es. "Turno eliminato" (per il messaggio "Annullato: …")
 *
 * La cronologia vive solo finché l'app è aperta: non viene salvata.
 */

export function creaCronologia(massimo = 30) {
  const pila = [];

  return {
    /** Registra lo stato PRIMA di una modifica. */
    registra(voce) {
      // structuredClone = copia completa: modifiche successive non la toccano.
      pila.push(structuredClone(voce));
      if (pila.length > massimo) pila.shift(); // si dimentica la più vecchia
    },

    /** Toglie e restituisce l'ultima voce (null se non c'è niente da annullare). */
    annulla() {
      return pila.pop() ?? null;
    },

    /** L'ultima voce SENZA toglierla (null se vuota): serve a raggruppare modifiche di fila. */
    ultima() {
      return pila.at(-1) ?? null;
    },

    /** Dimentica tutto (es. dopo un ripristino: le voci si riferirebbero a dati che non ci sono più). */
    svuota() {
      pila.length = 0;
    },

    /** C'è qualcosa da annullare? */
    puoAnnullare() {
      return pila.length > 0;
    },

    /** Quante voci ci sono (utile nei test). */
    get lunghezza() {
      return pila.length;
    },
  };
}
