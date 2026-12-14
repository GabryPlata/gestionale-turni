/**
 * STATO DELL'APP e operazioni comuni a tutte le pagine:
 * caricare i dati, salvare una modifica (registrandola per Annulla), annullare.
 *
 * Le pagine (pagina-turni.js, pagina-procedura.js, impostazioni-*.js) leggono
 * `stato` e, per modificare i dati, chiamano SOLO le funzioni di questo file.
 * Così salvataggio automatico e Annulla funzionano allo stesso modo ovunque.
 *
 * Due tipi di voce nella cronologia di Annulla:
 *   { tipo: 'turni',  settimana, turni, descrizione }          turni di una settimana
 *   { tipo: 'record', record: [{ collezione, id, prima }], …}  impostazioni ed esigenze
 */

import * as storage from '../storage/storage.js';
import { verifica } from '../motore/motore.js';
import { settimanaCorrente, giornoDellaSettimana, oggi } from '../modello/tempo.js';
import { caricaImpostazioni, caricaSettimana, salvaSettimana, inputMotore } from './dati.js';
import { creaCronologia } from './cronologia.js';
import { mostraMessaggio } from './finestre.js';
import { salvaCampiInSospeso } from './moduli.js';

export const stato = {
  settimana: settimanaCorrente(),
  giorno: giornoDellaSettimana(oggi()),
  vista: 'giorno',       // 'giorno' | 'settimana'
  // Impostazioni (da caricaImpostazioni)
  negozio: null, dipendenti: [], giorniSpeciali: [], eccezioni: [], config: null,
  meta: null, // versione dei dati e data dell'ultimo backup
  // Settimana mostrata
  turni: [], settimanePrecedenti: [],
  // Risultato di verifica(): avvisi e ore
  verifica: { avvisi: [], riepilogo: [] },
};

export const cronologia = creaCronologia(50);

// Funzione che ridisegna la pagina attuale: la imposta app.js all'avvio.
let ridisegnaPagina = () => {};
export function impostaRidisegno(funzione) { ridisegnaPagina = funzione; }
export function ridisegna() { ridisegnaPagina(); }

// ---------------------------------------------------------------- Caricamento

/** Ricalcola avvisi e ore della settimana mostrata (veloce). */
export function ricalcola() {
  if (!stato.negozio) return;
  stato.verifica = verifica(inputMotore(stato), stato.turni);
}

/** Rilegge le impostazioni (dopo una modifica nelle Impostazioni o un Annulla). */
export async function ricaricaImpostazioni() {
  Object.assign(stato, await caricaImpostazioni());
}

/** Legge i turni della settimana mostrata e ricalcola gli avvisi. */
export async function caricaSettimanaMostrata() {
  if (!stato.negozio) return;
  Object.assign(stato, await caricaSettimana(stato.settimana, stato.config));
  ricalcola();
}

export async function caricaTutto() {
  await ricaricaImpostazioni();
  await caricaSettimanaMostrata();
}

// ---------------------------------------------------------------- Turni

/**
 * Sostituisce i turni della settimana mostrata: registra per Annulla,
 * salva, ricalcola, ridisegna e mostra il messaggio con il pulsante Annulla.
 */
export function modificaTurni(nuoviTurni, descrizione) {
  return inCoda(() => modificaTurniOra(nuoviTurni, descrizione));
}

async function modificaTurniOra(nuoviTurni, descrizione) {
  cronologia.registra({ tipo: 'turni', settimana: stato.settimana, turni: stato.turni, descrizione });
  stato.turni = nuoviTurni;
  await salvaSettimana(stato.settimana, stato.turni);
  ricalcola();
  ridisegna();
  mostraMessaggio(descrizione, { testo: 'Annulla', quando: annulla });
}

// ---------------------------------------------------------------- Impostazioni ed esigenze

// CODA DEI SALVATAGGI: le operazioni vengono eseguite una alla volta, nell'ordine
// in cui arrivano. Senza coda, due salvataggi quasi contemporanei (es. il nome
// appena scritto e un interruttore toccato subito dopo) potrebbero partire
// entrambi dai dati vecchi, e il secondo cancellerebbe il primo.
let coda = Promise.resolve();
function inCoda(operazione) {
  const risultato = coda.then(operazione);
  coda = risultato.catch(() => {}); // un errore non blocca le operazioni successive
  return risultato;
}

/**
 * Modifica un record partendo dalla sua versione PIÙ RECENTE:
 *   trova()     restituisce il record attuale (es. () => stato.negozio)
 *   muta(copia) cambia la copia (l'originale non si tocca)
 * Esempio: aggiornaRecord('dipendenti', () => trovaPersona(id), (d) => { d.nome = 'Anna'; }, {...})
 */
export function aggiornaRecord(collezione, trova, muta, opzioni = {}) {
  return inCoda(async () => {
    const attuale = trova();
    if (!attuale) return;
    const copia = structuredClone(attuale);
    muta(copia);
    await salvaOra([{ collezione, oggetto: copia }], opzioni);
  });
}

// Modifiche allo stesso campo a meno di questi millisecondi l'una dall'altra
// diventano UNA sola voce di Annulla (es. le lettere di un nome scritte di fila).
const RAGGRUPPA_ENTRO_MS = 4000;

/**
 * Salva (o elimina) uno o più record in un colpo solo, registrando per Annulla.
 *   modifiche: [{ collezione, oggetto }]          salva oggetto
 *              [{ collezione, id, elimina: true }] elimina
 * opzioni:
 *   descrizione  testo per "Annullato: …"
 *   chiave       se uguale a quella della modifica precedente (e ravvicinata), non crea
 *                una nuova voce di Annulla (serve per i campi di testo)
 *   ridisegna    se true ridisegna la pagina (per aggiunte ed eliminazioni; NON per
 *                i campi, altrimenti si perderebbe il campo in cui si sta scrivendo)
 *   messaggio    se true mostra il messaggio con il pulsante Annulla
 */
export function salvaRecord(modifiche, opzioni = {}) {
  return inCoda(() => salvaOra(modifiche, opzioni));
}

async function salvaOra(modifiche, { descrizione, chiave = null, ridisegna: rid = false, messaggio = false } = {}) {
  const ultima = cronologia.ultima();
  const adesso = Date.now();
  const raggruppa = chiave && ultima?.chiave === chiave && adesso - ultima.quando < RAGGRUPPA_ENTRO_MS;

  if (raggruppa) {
    ultima.quando = adesso;
  } else {
    const record = [];
    for (const m of modifiche) {
      const id = m.elimina ? m.id : m.oggetto.id;
      record.push({ collezione: m.collezione, id, prima: await storage.carica(m.collezione, id) });
    }
    cronologia.registra({ tipo: 'record', record, descrizione, chiave, quando: adesso });
  }

  for (const m of modifiche) {
    if (m.elimina) await storage.elimina(m.collezione, m.id);
    else await storage.salva(m.collezione, m.oggetto);
  }
  await ricaricaImpostazioni();
  ricalcola();
  if (rid) ridisegna();
  else aggiornaPulsanteAnnulla();
  if (messaggio) mostraMessaggio(descrizione, { testo: 'Annulla', quando: annulla });
}

/** Abilita/disabilita il pulsante Annulla senza ridisegnare tutta la pagina. */
function aggiornaPulsanteAnnulla() {
  const pulsante = document.querySelector('#pulsante-annulla');
  if (pulsante) pulsante.disabled = !cronologia.puoAnnullare();
}

// ---------------------------------------------------------------- Annulla

/** Torna indietro di una modifica, di qualunque tipo. */
export async function annulla() {
  // Se si sta scrivendo in un campo, prima si salva quel che c'è (vedi moduli.js),
  // poi si aspetta che la coda dei salvataggi sia vuota.
  salvaCampiInSospeso();
  return inCoda(annullaOra);
}

async function annullaOra() {
  const voce = cronologia.annulla();
  if (!voce) return;

  if (voce.tipo === 'turni') {
    if (voce.settimana !== stato.settimana) {
      stato.settimana = voce.settimana;
      await caricaSettimanaMostrata();
    }
    stato.turni = voce.turni;
    await salvaSettimana(stato.settimana, stato.turni);
  } else {
    // Si rimettono i record com'erano, in ordine inverso.
    for (const r of [...voce.record].reverse()) {
      if (r.prima) await storage.salva(r.collezione, r.prima);
      else await storage.elimina(r.collezione, r.id);
    }
    await ricaricaImpostazioni();
  }
  ricalcola();
  ridisegna();
  mostraMessaggio(`Annullato: ${voce.descrizione.charAt(0).toLowerCase()}${voce.descrizione.slice(1)}`);
}
