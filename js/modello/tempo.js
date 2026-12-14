/**
 * Utilità per orari e settimane. Modulo PURO: nessun accesso a DOM o storage,
 * così si può usare sia nel browser sia nei test con Node.
 *
 * Convenzioni usate in tutta l'app:
 * - Un orario è una stringa "HH:MM" (es. "08:30"). Nei calcoli lo convertiamo
 *   in minuti dalla mezzanotte (es. 510).
 * - Una data è una stringa "AAAA-MM-GG" (es. "2026-12-14").
 * - Una settimana è identificata dalla data del suo LUNEDÌ.
 * - I giorni della settimana sono numeri da 0 (lunedì) a 6 (domenica).
 *   Attenzione: in JavaScript Date.getDay() usa 0 = domenica; qui convertiamo.
 */

export const NOMI_GIORNI = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
export const NOMI_GIORNI_BREVI = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
const NOMI_MESI = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
];

// ---------------------------------------------------------------- Orari

/** "08:30" → 510 */
export function oraInMinuti(ora) {
  const [ore, minuti] = ora.split(':').map(Number);
  return ore * 60 + minuti;
}

/** 510 → "08:30" */
export function minutiInOra(minuti) {
  const ore = Math.floor(minuti / 60);
  const resto = minuti % 60;
  return `${String(ore).padStart(2, '0')}:${String(resto).padStart(2, '0')}`;
}

/** Minuti effettivamente lavorati in un turno (durata meno la pausa). */
export function minutiLavorati(turno) {
  return oraInMinuti(turno.fine) - oraInMinuti(turno.inizio) - (turno.pausaMinuti || 0);
}

/** 390 → "6,5" (ore in formato italiano, senza zeri inutili) */
export function formattaOre(minuti) {
  const ore = Math.round((minuti / 60) * 100) / 100;
  return String(ore).replace('.', ',');
}

// ---------------------------------------------------------------- Date
// Per i calcoli sulle date usiamo l'ora UTC: così il cambio dell'ora legale
// non fa mai "saltare" o duplicare un giorno.

function daStringa(data) {
  const [anno, mese, giorno] = data.split('-').map(Number);
  return new Date(Date.UTC(anno, mese - 1, giorno));
}

function aStringa(dataUtc) {
  return dataUtc.toISOString().slice(0, 10);
}

/** Data di oggi in ora LOCALE del telefono, come "AAAA-MM-GG". */
export function oggi(adesso = new Date()) {
  const a = adesso.getFullYear();
  const m = String(adesso.getMonth() + 1).padStart(2, '0');
  const g = String(adesso.getDate()).padStart(2, '0');
  return `${a}-${m}-${g}`;
}

/** Aggiunge (o toglie, se negativo) n giorni a una data. */
export function aggiungiGiorni(data, n) {
  const d = daStringa(data);
  d.setUTCDate(d.getUTCDate() + n);
  return aStringa(d);
}

/** Numero di giorni da `da` ad `a` (positivo se `a` viene dopo). */
export function differenzaGiorni(da, a) {
  return Math.round((daStringa(a) - daStringa(da)) / 86_400_000);
}

/** Giorno della settimana: 0 = lunedì … 6 = domenica. */
export function giornoDellaSettimana(data) {
  return (daStringa(data).getUTCDay() + 6) % 7;
}

/** Il lunedì della settimana che contiene la data. */
export function lunediDi(data) {
  return aggiungiGiorni(data, -giornoDellaSettimana(data));
}

export function settimanaCorrente(adesso = new Date()) {
  return lunediDi(oggi(adesso));
}

export function settimanaPrecedente(settimana) {
  return aggiungiGiorni(settimana, -7);
}

export function settimanaSuccessiva(settimana) {
  return aggiungiGiorni(settimana, 7);
}

/** Data di un giorno (0–6) dentro una settimana. */
export function dataDelGiorno(settimana, giorno) {
  return aggiungiGiorni(settimana, giorno);
}

/** "2026-12-24" → "Giovedì 24 dicembre" */
export function etichettaData(data) {
  const d = daStringa(data);
  return `${NOMI_GIORNI[giornoDellaSettimana(data)]} ${d.getUTCDate()} ${NOMI_MESI[d.getUTCMonth()]}`;
}

/**
 * Etichetta leggibile di una settimana, adattata a mese e anno:
 *   "14 – 20 dicembre 2026"
 *   "28 dicembre – 3 gennaio 2027"   (cambia il mese)
 *   "29 dicembre 2025 – 4 gennaio 2026" (cambia l'anno)
 */
export function etichettaSettimana(settimana) {
  const inizio = daStringa(settimana);
  const fine = daStringa(aggiungiGiorni(settimana, 6));
  const gi = inizio.getUTCDate();
  const gf = fine.getUTCDate();
  const mi = NOMI_MESI[inizio.getUTCMonth()];
  const mf = NOMI_MESI[fine.getUTCMonth()];
  const ai = inizio.getUTCFullYear();
  const af = fine.getUTCFullYear();

  if (ai !== af) return `${gi} ${mi} ${ai} – ${gf} ${mf} ${af}`;
  if (mi !== mf) return `${gi} ${mi} – ${gf} ${mf} ${af}`;
  return `${gi} – ${gf} ${mf} ${af}`;
}
