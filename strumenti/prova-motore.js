/**
 * Esegue il motore sui dati di esempio e stampa la settimana nel Terminale.
 * Utile per vedere al volo l'effetto di una modifica al motore o ai parametri.
 *
 * Avvio:  npm run prova-motore            (settimana 2026-12-14)
 *         npm run prova-motore 2026-12-21 (un'altra settimana)
 */

import { genera } from '../js/motore/motore.js';
import { creaDatiEsempio } from '../js/dati-esempio.js';
import { ID_NEGOZIO } from '../js/modello/schema.js';
import { NOMI_GIORNI_BREVI, etichettaSettimana } from '../js/modello/tempo.js';
import { configEffettiva } from '../js/config/vincoli.js';

const settimana = process.argv[2] ?? '2026-12-14';
const { dati } = creaDatiEsempio();

const input = {
  settimana,
  dipendenti: dati.dipendenti,
  negozio: dati.impostazioni.find((r) => r.id === ID_NEGOZIO),
  eccezioni: dati.eccezioni,
  giorniSpeciali: dati.giorniSpeciali,
  settimanePrecedenti: [],
  turniEsistenti: [],
  config: configEffettiva(),
};

const inizio = performance.now();
const risultato = genera(input);
const millisecondi = Math.round(performance.now() - inizio);

console.log(`\nSettimana ${etichettaSettimana(settimana)} — generata in ${millisecondi} ms\n`);

// Tabella: una riga per dipendente, una colonna per giorno.
const larghezza = 13;
console.log('Dipendente'.padEnd(10) + NOMI_GIORNI_BREVI.map((g) => g.padEnd(larghezza)).join('') + 'Ore');
for (const r of risultato.riepilogo) {
  const celle = [0, 1, 2, 3, 4, 5, 6].map((g) => {
    const t = risultato.turni.find((x) => x.dipendenteId === r.dipendenteId && x.giorno === g);
    if (!t) return '—'.padEnd(larghezza);
    const testo = t.pausaMinuti >= 120
      ? `${t.inizio.slice(0, 2)}-${t.pausaInizio.slice(0, 2)}/..${t.fine.slice(0, 2)}`
      : `${t.inizio}-${t.fine}`;
    return testo.padEnd(larghezza);
  });
  const ore = `${r.minutiLavorati / 60}/${r.minutiMonteOre / 60}`;
  console.log(r.nome.padEnd(10) + celle.join('') + ore);
}

console.log(`\nAvvisi (${risultato.avvisi.length}):`);
for (const a of risultato.avvisi) console.log(`  [${a.livello}] ${a.testo}`);
console.log(`\nPunteggio: ${Math.round(risultato.punteggio * 100) / 100}\n`);
