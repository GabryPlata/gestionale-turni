/**
 * Generatore di numeri casuali CON SEME (algoritmo "mulberry32").
 *
 * Math.random() dà numeri diversi a ogni esecuzione; questo invece, partendo
 * dallo stesso seme, produce sempre la stessa sequenza. Così:
 * - con gli stessi dati il motore dà sempre lo stesso risultato;
 * - i test sono ripetibili.
 */

export function creaCasuale(seme = 1) {
  let stato = seme >>> 0;
  /** Numero casuale tra 0 (compreso) e 1 (escluso). */
  const casuale = () => {
    stato = (stato + 0x6d2b79f5) >>> 0;
    let t = stato;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /** Intero casuale tra 0 e n - 1. */
  casuale.intero = (n) => Math.floor(casuale() * n);
  /** Elemento casuale di un array. */
  casuale.scegli = (elenco) => elenco[casuale.intero(elenco.length)];
  return casuale;
}
