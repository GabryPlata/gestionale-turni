/**
 * PAGINA DEI TURNI (#/): la settimana giorno per giorno o in tabella,
 * con il menu di ogni turno, l'aggiunta di turni e "Rigenera il resto".
 */

import {
  settimanaCorrente, aggiungiGiorni, giornoDellaSettimana, oggi,
  etichettaData, dataDelGiorno,
} from '../modello/tempo.js';
import { inputMotore } from './dati.js';
import { generaInBackground } from './motore-in-background.js';
import * as modifiche from './modifiche.js';
import { descriviTurno } from './formato.js';
import {
  disegnaIntestazione, disegnaGiorno, disegnaSettimana, disegnaRiepilogo, disegnaEsigenze,
  barraPulsanti, trovaDipendente,
} from './vista.js';
import { scegli, chiediOrario, mostraMessaggio, mostraAttesa, nascondiAttesa } from './finestre.js';
import {
  stato, cronologia, ridisegna, caricaSettimanaMostrata, modificaTurni, annulla,
} from './stato.js';
import { vai } from './router.js';

/** Disegna la pagina: { intestazione, contenuto, barra }. */
export function paginaTurni() {
  const vuota = stato.turni.length === 0;
  return {
    intestazione: disegnaIntestazione(stato, azioni),
    contenuto: [
      stato.vista === 'giorno' ? disegnaGiorno(stato, azioni) : disegnaSettimana(stato, azioni),
      disegnaRiepilogo(stato, azioni),
      disegnaEsigenze(stato, azioni),
    ],
    barra: barraPulsanti({
      puoAnnullare: cronologia.puoAnnullare(),
      annulla,
      principale: vuota
        ? { testo: 'Prepara la settimana', azione: azioni.apriProcedura }
        : { testo: 'Rigenera il resto', azione: () => generaTurni() },
    }),
  };
}

// ---------------------------------------------------------------- Generazione

/**
 * Genera (o rigenera) i turni della settimana mostrata, tenendo quelli bloccati.
 * Usata anche dalla procedura guidata. Restituisce true se è andata a buon fine.
 */
export async function generaTurni() {
  mostraAttesa('Sto preparando i turni…');
  try {
    const risultato = await generaInBackground(inputMotore(stato));
    nascondiAttesa();
    const gravi = risultato.avvisi.filter((a) => a.livello === 'grave').length;
    await modificaTurni(risultato.turni,
      gravi === 0 ? 'Turni pronti, nessun problema' : `Turni pronti. Da controllare: ${gravi}`);
    return true;
  } catch (errore) {
    nascondiAttesa();
    console.error(errore);
    mostraMessaggio(`Qualcosa non ha funzionato: ${errore.message}`);
    return false;
  }
}

// ---------------------------------------------------------------- Aiuti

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
    ridisegna();
  },

  async vaiAOggi() {
    stato.settimana = settimanaCorrente();
    stato.giorno = giornoDellaSettimana(oggi());
    await caricaSettimanaMostrata();
    ridisegna();
  },

  cambiaVista(vista) {
    stato.vista = vista;
    ridisegna();
  },

  scegliGiorno(g) {
    stato.giorno = g;
    ridisegna();
  },

  apriGiorno(g) {
    stato.giorno = g;
    stato.vista = 'giorno';
    ridisegna();
    window.scrollTo({ top: 0 });
  },

  apriImpostazioni() { vai('impostazioni'); },
  apriProcedura() { vai('prepara'); },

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
      if (orario) await modificaTurni(modifiche.cambiaOrario(stato.turni, id, orario), 'Orario cambiato');
    } else if (scelta === 'persona') {
      await scegliAltraPersona(turno);
    } else if (scelta === 'blocco') {
      await modificaTurni(modifiche.invertiBlocco(stato.turni, id),
        turno.bloccato ? 'Turno sbloccato' : 'Turno bloccato');
    } else if (scelta === 'elimina') {
      await modificaTurni(modifiche.eliminaTurno(stato.turni, id), 'Turno eliminato');
    }
  },

  /** Aggiunge un turno: prima la persona, poi l'orario. */
  async aggiungiTurno(g) {
    const attivi = stato.dipendenti.filter((d) => d.attivo);
    if (attivi.length === 0) {
      mostraMessaggio('Prima aggiungi i dipendenti nelle Impostazioni');
      return;
    }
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
    await modificaTurni(turni, 'Turno aggiunto');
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
  await modificaTurni(modifiche.cambiaPersona(stato.turni, turno.id, nuovo),
    scambio ? 'Turni scambiati' : 'Persona cambiata');
}
