/**
 * APP: il "controller" dell'interfaccia.
 * - tiene lo STATO (settimana e giorno scelti, dati, turni, avvisi);
 * - esegue le AZIONI (cambia settimana, modifica un turno, genera…);
 * - dopo ogni modifica: registra per Annulla, salva in automatico,
 *   ricalcola gli avvisi e ridisegna la pagina.
 */

import * as storage from './storage/storage.js';
import { aggiornaDatiSalvati } from './modello/migrazioni.js';
import { creaDatiEsempio } from './dati-esempio.js';
import { verifica } from './motore/motore.js';
import {
  settimanaCorrente, aggiungiGiorni, giornoDellaSettimana, oggi,
  etichettaData, dataDelGiorno,
} from './modello/tempo.js';
import { caricaImpostazioni, caricaSettimana, salvaSettimana, inputMotore } from './ui/dati.js';
import { generaInBackground } from './ui/motore-in-background.js';
import { creaCronologia } from './ui/cronologia.js';
import * as modifiche from './ui/modifiche.js';
import { descriviTurno } from './ui/formato.js';
import { crea, sostituisci } from './ui/elementi.js';
import {
  disegnaIntestazione, disegnaGiorno, disegnaSettimana, disegnaRiepilogo,
  disegnaBenvenuto, trovaDipendente,
} from './ui/vista.js';
import {
  scegli, chiediOrario, mostraMessaggio, mostraAttesa, nascondiAttesa,
} from './ui/finestre.js';

// ---------------------------------------------------------------- Stato

const stato = {
  pronta: false,         // dati caricati?
  settimana: settimanaCorrente(),
  giorno: giornoDellaSettimana(oggi()),
  vista: 'giorno',       // 'giorno' | 'settimana'
  // Impostazioni (da caricaImpostazioni)
  negozio: null, dipendenti: [], giorniSpeciali: [], eccezioni: [], config: null,
  // Settimana mostrata
  turni: [], settimanePrecedenti: [],
  // Risultato di verifica(): avvisi e ore
  verifica: { avvisi: [], riepilogo: [] },
};

const cronologia = creaCronologia();

// ---------------------------------------------------------------- Disegno

/** Ridisegna tutta la parte variabile della pagina. */
function disegna() {
  const intestazione = document.querySelector('#intestazione');
  const contenuto = document.querySelector('#contenuto');
  const barra = document.querySelector('#barra');

  if (!stato.negozio) {
    sostituisci(intestazione);
    sostituisci(contenuto, disegnaBenvenuto(azioni));
    barra.hidden = true;
    return;
  }

  sostituisci(intestazione, disegnaIntestazione(stato, azioni));
  sostituisci(contenuto,
    stato.vista === 'giorno' ? disegnaGiorno(stato, azioni) : disegnaSettimana(stato, azioni),
    disegnaRiepilogo(stato),
  );

  barra.hidden = false;
  const vuota = stato.turni.length === 0;
  sostituisci(barra,
    crea('button', {
      class: 'pulsante secondario',
      disabled: !cronologia.puoAnnullare(),
      onclick: azioni.annulla,
    }, '↶ Annulla'),
    crea('button', { class: 'pulsante principale', onclick: azioni.genera },
      vuota ? 'Genera turni' : 'Rigenera il resto'),
  );
}

/** Ricalcola avvisi e ore (veloce: si fa dopo ogni modifica). */
function ricalcola() {
  stato.verifica = verifica(inputMotore(stato), stato.turni);
}

// ---------------------------------------------------------------- Caricamento

async function caricaTutto() {
  Object.assign(stato, await caricaImpostazioni());
  await caricaSettimanaMostrata();
}

async function caricaSettimanaMostrata() {
  if (!stato.negozio) return;
  Object.assign(stato, await caricaSettimana(stato.settimana, stato.config));
  ricalcola();
}

// ---------------------------------------------------------------- Modifiche

/**
 * Applica una modifica ai turni della settimana mostrata:
 * registra lo stato di prima (per Annulla), salva, ricalcola e ridisegna.
 */
async function modifica(nuoviTurni, descrizione) {
  cronologia.registra({ settimana: stato.settimana, turni: stato.turni, descrizione });
  stato.turni = nuoviTurni;
  await salvaSettimana(stato.settimana, stato.turni);
  ricalcola();
  disegna();
  mostraMessaggio(descrizione, { testo: 'Annulla', quando: azioni.annulla });
}

/** Orario iniziale proposto per un turno nuovo: il primo modello, o l'apertura. */
function orarioProposto() {
  const m = stato.negozio.modelliTurno[0];
  if (m) return modifiche.orarioDaModello(m);
  const giorno = stato.negozio.giorni[stato.giorno];
  return { inizio: giorno.apertura, fine: giorno.chiusura, pausaInizio: null, pausaMinuti: 0, modelloId: null };
}

/**
 * Perché una persona potrebbe non poter lavorare in un giorno (testo breve), oppure null.
 * Serve solo come promemoria: la scelta resta possibile, e se viola un vincolo
 * compare un avviso.
 */
function limiteDisponibilita(dip, g) {
  if (dip.giorniNonDisponibili.includes(g)) return 'Di solito non lavora in questo giorno';
  const eccezioni = stato.eccezioni.filter((e) => e.settimana === stato.settimana
    && e.dipendenteId === dip.id && (e.giorni.length === 0 || e.giorni.includes(g)));
  for (const e of eccezioni) {
    if (e.tipo === 'assente') return e.nota ? `Assente (${e.nota})` : 'Assente';
    if (e.tipo === 'solo-mattina') return 'Solo di mattina';
    if (e.tipo === 'solo-pomeriggio') return 'Solo di pomeriggio';
  }
  return null;
}

function titoloGiorno(g) {
  return etichettaData(dataDelGiorno(stato.settimana, g));
}

// ---------------------------------------------------------------- Azioni

const azioni = {
  async cambiaSettimana(direzione) {
    stato.settimana = aggiungiGiorni(stato.settimana, 7 * direzione);
    await caricaSettimanaMostrata();
    disegna();
  },

  async vaiAOggi() {
    stato.settimana = settimanaCorrente();
    stato.giorno = giornoDellaSettimana(oggi());
    await caricaSettimanaMostrata();
    disegna();
  },

  cambiaVista(vista) {
    stato.vista = vista;
    disegna();
  },

  scegliGiorno(g) {
    stato.giorno = g;
    disegna();
  },

  apriGiorno(g) {
    stato.giorno = g;
    stato.vista = 'giorno';
    disegna();
    window.scrollTo({ top: 0 });
  },

  /** Menu di un turno: cambia orario, cambia persona, blocca, elimina. */
  async apriTurno(id) {
    const turno = stato.turni.find((t) => t.id === id);
    if (!turno) return;
    const dip = trovaDipendente(stato, turno.dipendenteId);
    const testi = descriviTurno(turno, stato.config.pausa.spezzatoOltreMinuti);

    const scelta = await scegli({
      titolo: `${dip.nome} · ${titoloGiorno(turno.giorno)}`,
      sottotitolo: [testi.orario, testi.pausa].filter(Boolean).join(' · '),
      opzioni: [
        { valore: 'orario', testo: 'Cambia orario' },
        { valore: 'persona', testo: 'Cambia persona', sottotesto: 'Dai questo turno a qualcun altro' },
        turno.bloccato
          ? { valore: 'blocco', testo: '🔓 Sblocca', sottotesto: '"Rigenera" potrà cambiarlo' }
          : { valore: 'blocco', testo: '🔒 Blocca', sottotesto: '"Rigenera" non lo cambierà' },
        { valore: 'elimina', testo: 'Elimina turno', pericolo: true },
      ],
    });

    if (scelta === 'orario') {
      const orario = await chiediOrario({
        titolo: 'Nuovo orario',
        sottotitolo: `${dip.nome} · ${titoloGiorno(turno.giorno)}`,
        modelli: stato.negozio.modelliTurno,
        iniziale: turno,
      });
      if (orario) await modifica(modifiche.cambiaOrario(stato.turni, id, orario), 'Orario cambiato');
    } else if (scelta === 'persona') {
      await scegliAltraPersona(turno);
    } else if (scelta === 'blocco') {
      await modifica(modifiche.invertiBlocco(stato.turni, id),
        turno.bloccato ? 'Turno sbloccato' : 'Turno bloccato');
    } else if (scelta === 'elimina') {
      await modifica(modifiche.eliminaTurno(stato.turni, id), 'Turno eliminato');
    }
  },

  /** Aggiunge un turno: prima la persona, poi l'orario. */
  async aggiungiTurno(g) {
    const attivi = stato.dipendenti.filter((d) => d.attivo);
    const idPersona = await scegli({
      titolo: 'Chi lavora?',
      sottotitolo: titoloGiorno(g),
      opzioni: attivi.map((d) => {
        const giaInTurno = modifiche.turnoDi(stato.turni, d.id, g);
        return {
          valore: d.id,
          testo: d.nome,
          colore: d.colore,
          sottotesto: giaInTurno ? 'Lavora già in questo giorno' : limiteDisponibilita(d, g),
          disabilitato: Boolean(giaInTurno),
        };
      }),
    });
    if (!idPersona) return;

    const orario = await chiediOrario({
      titolo: 'Quale orario?',
      sottotitolo: `${trovaDipendente(stato, idPersona).nome} · ${titoloGiorno(g)}`,
      modelli: stato.negozio.modelliTurno,
      iniziale: orarioProposto(),
    });
    if (!orario) return;
    const { turni } = modifiche.aggiungiTurno(stato.turni, { giorno: g, dipendenteId: idPersona, orario });
    await modifica(turni, 'Turno aggiunto');
  },

  /** Genera (o rigenera) i turni della settimana, tenendo quelli bloccati. */
  async genera() {
    mostraAttesa('Sto preparando i turni…');
    try {
      const risultato = await generaInBackground(inputMotore(stato));
      nascondiAttesa();
      const gravi = risultato.avvisi.filter((a) => a.livello === 'grave').length;
      await modifica(risultato.turni,
        gravi === 0 ? 'Turni pronti, nessun problema' : `Turni pronti. Da controllare: ${gravi}`);
    } catch (errore) {
      nascondiAttesa();
      mostraErrore(errore);
    }
  },

  /** Torna indietro di una modifica (anche se fatta in un'altra settimana). */
  async annulla() {
    const voce = cronologia.annulla();
    if (!voce) return;
    if (voce.settimana !== stato.settimana) {
      stato.settimana = voce.settimana;
      await caricaSettimanaMostrata();
    }
    stato.turni = voce.turni;
    await salvaSettimana(stato.settimana, stato.turni);
    ricalcola();
    disegna();
    mostraMessaggio(`Annullato: ${voce.descrizione.toLowerCase()}`);
  },

  /** Solo per provare: carica i dati inventati di js/dati-esempio.js. */
  async caricaEsempio() {
    await storage.importaTutto(creaDatiEsempio());
    await caricaTutto();
    disegna();
    mostraMessaggio('Dati di esempio caricati');
  },
};

/** Cambia persona: chi lavora già quel giorno si scambia il turno. */
async function scegliAltraPersona(turno) {
  const altri = stato.dipendenti.filter((d) => d.attivo && d.id !== turno.dipendenteId);
  const nuovo = await scegli({
    titolo: 'A chi lo dai?',
    sottotitolo: titoloGiorno(turno.giorno),
    opzioni: altri.map((d) => {
      const suo = modifiche.turnoDi(stato.turni, d.id, turno.giorno);
      return {
        valore: d.id,
        testo: d.nome,
        colore: d.colore,
        sottotesto: suo ? `Ha già il turno ${suo.inizio}–${suo.fine}: vi scambiate`
          : limiteDisponibilita(d, turno.giorno) ?? 'Libera in questo giorno',
      };
    }),
  });
  if (!nuovo) return;
  const scambio = modifiche.turnoDi(stato.turni, nuovo, turno.giorno);
  await modifica(modifiche.cambiaPersona(stato.turni, turno.id, nuovo),
    scambio ? 'Turni scambiati' : 'Persona cambiata');
}

// ---------------------------------------------------------------- Errori

function mostraErrore(errore) {
  console.error(errore);
  mostraMessaggio(`Qualcosa non ha funzionato: ${errore.message}`);
}

// Qualsiasi errore non previsto finisce in un messaggio leggibile.
window.addEventListener('unhandledrejection', (e) => mostraErrore(e.reason ?? new Error('errore sconosciuto')));

// ---------------------------------------------------------------- Avvio

/**
 * Tiene aggiornata la variabile CSS --barra-altezza con l'altezza vera della
 * barra in basso (cambia se il telefono ha il carattere ingrandito), così
 * la fine della pagina e i messaggi non finiscono sotto i pulsanti.
 */
function seguiAltezzaBarra() {
  const barra = document.querySelector('#barra');
  if (!('ResizeObserver' in window)) return;
  new ResizeObserver(() => {
    if (barra.hidden) return;
    document.documentElement.style.setProperty('--barra-altezza', `${barra.offsetHeight}px`);
  }).observe(barra);
}

async function avvia() {
  seguiAltezzaBarra();
  try {
    await aggiornaDatiSalvati(storage); // migrazioni, se i dati sono di una versione vecchia
    await caricaTutto();
    stato.pronta = true;
    disegna();
    // Chiede al browser di non cancellare i dati (funziona davvero con l'app installata).
    storage.richiediPersistenza().catch(() => {});
  } catch (errore) {
    sostituisci(document.querySelector('#contenuto'),
      crea('section', { class: 'benvenuto' },
        crea('h2', {}, 'Non riesco ad aprire i dati'),
        crea('p', {}, errore.message)));
    console.error(errore);
  }
}

avvia();
