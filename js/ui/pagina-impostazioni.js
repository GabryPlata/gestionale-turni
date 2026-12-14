/**
 * IMPOSTAZIONI (#/impostazioni/…): menu e smistamento verso le pagine.
 * Qui ci sono anche le due pagine più semplici: turni scomodi e riposi/pause.
 * Le altre stanno in impostazioni-dipendenti.js e impostazioni-negozio.js.
 *
 * Tutto si salva da solo; il pulsante Annulla in basso torna indietro di una modifica.
 */

import { crea } from './elementi.js';
import { formattaOre } from '../modello/tempo.js';
import { controllaImpostazioni } from '../modello/controlli.js';
import { CONFIG_PREDEFINITA } from '../config/vincoli.js';
import { ID_PARAMETRI } from '../modello/schema.js';
import { giorniInParole } from './formato.js';
import { intestazionePagina, barraPulsanti } from './vista.js';
import * as moduli from './moduli.js';
import { stato, cronologia, annulla, aggiornaRecord, salvaRecord } from './stato.js';
import { vai, indietro, tornaA } from './router.js';
import { intestazioneSezione, aggiornaNegozio } from './impostazioni-comuni.js';
import { paginaBackup } from './impostazioni-backup.js';
import { paginaInstalla } from './impostazioni-installa.js';
import { eInstallata } from './pwa.js';
import { VERSIONE_APP } from '../versione.js';
import { giorniDallUltimoBackup } from '../condivisione/backup.js';
import { paginaDipendenti, paginaDipendente } from './impostazioni-dipendenti.js';
import {
  paginaOrari, paginaModelli, paginaCompetenze, paginaGiorniSpeciali,
} from './impostazioni-negozio.js';

/** Smista verso la pagina giusta. parti = ciò che segue "impostazioni/" nell'indirizzo. */
export function paginaImpostazioni([sezione, id] = []) {
  const pagine = {
    dipendenti: paginaDipendenti,
    dipendente: () => paginaDipendente(id),
    orari: paginaOrari,
    modelli: paginaModelli,
    competenze: paginaCompetenze,
    'giorni-speciali': paginaGiorniSpeciali,
    'turni-scomodi': paginaTurniScomodi,
    regole: paginaRegole,
    backup: paginaBackup,
    installa: paginaInstalla,
  };
  const pagina = (pagine[sezione] ?? paginaMenu)();
  return {
    ...pagina,
    barra: barraPulsanti({
      puoAnnullare: cronologia.puoAnnullare(),
      annulla,
      principale: { testo: 'Torna ai turni', azione: () => tornaA() },
    }),
  };
}

// ---------------------------------------------------------------- Menu

function paginaMenu() {
  const n = stato.negozio;
  const attivi = stato.dipendenti.filter((d) => d.attivo).length;
  const aperti = n.giorni.filter((g) => g.aperto).length;
  const problemi = controllaImpostazioni({ negozio: n, dipendenti: stato.dipendenti });
  const daOggi = stato.giorniSpeciali.filter((s) => s.data >= new Date().toISOString().slice(0, 10)).length;
  const c = stato.config;

  const voci = [
    ['dipendenti', '👥', 'Dipendenti', `${attivi} ${attivi === 1 ? 'persona' : 'persone'}`],
    ['orari', '🕗', 'Orari e persone necessarie', aperti === 7 ? 'Aperto tutti i giorni' : `Aperto ${aperti} giorni su 7`],
    ['modelli', '🧩', 'Turni tipici', `${n.modelliTurno.length} modelli di turno`],
    ['competenze', '⭐', 'Competenze', `${n.competenze.length} competenze, ${n.regoleCompetenze.length} regole`],
    ['giorni-speciali', '📅', 'Giorni speciali', daOggi ? `${daOggi} in arrivo` : 'Festivi, vigilie, chiusure'],
    ['turni-scomodi', '⚖️', 'Turni scomodi', descriviScomodi(n.turniScomodi)],
    ['regole', '⏱️', 'Riposi e pause', `${c.riposoMinimoTraTurniOre} ore tra due turni, pausa oltre ${formattaOre(c.pausa.oltreOre * 60)} ore`],
    ['backup', '💾', 'Backup dei dati', descriviUltimoBackup(stato.meta?.ultimoBackup)],
    ['installa', '📲', 'Installa l\'app', eInstallata() ? 'Installata su questo telefono' : 'Icona sulla schermata Home'],
    ['guida', '❓', 'Guida', 'Come si usa l\'app, passo per passo'],
  ];

  return {
    intestazione: intestazionePagina('Impostazioni', { indietro: () => indietro() }),
    contenuto: [
      problemi.length ? crea('section', {},
        crea('h2', {}, 'Da sistemare'),
        crea('ul', { class: 'avvisi' }, problemi.map((p) => crea('li', {},
          crea('button', { class: 'avviso grave toccabile', onclick: () => vai('impostazioni', p.dove) },
            p.testo, crea('span', { class: 'avviso-freccia', 'aria-hidden': 'true' }, '›'))))),
      ) : null,
      crea('nav', { class: 'menu' }, voci.map(([sezione, icona, titolo, dettaglio]) => crea('button', {
        class: 'menu-voce',
        // La guida è una pagina a sé (guida.html), le altre voci sono pagine dell'app.
        onclick: () => (sezione === 'guida' ? location.assign('guida.html') : vai('impostazioni', sezione)),
      },
      crea('span', { class: 'menu-icona', 'aria-hidden': 'true' }, icona),
      crea('span', { class: 'scelta-testi' },
        crea('span', { class: 'scelta-testo' }, titolo),
        crea('span', { class: 'scelta-sottotesto' }, dettaglio)),
      crea('span', { class: 'avviso-freccia', 'aria-hidden': 'true' }, '›')))),
      crea('p', { class: 'nota centrata' }, `Turni negozio · versione ${VERSIONE_APP}`),
    ],
  };
}

function descriviUltimoBackup(ultimo) {
  const giorni = giorniDallUltimoBackup(ultimo);
  if (giorni === null) return 'Mai fatto';
  if (giorni === 0) return 'Ultimo: oggi';
  if (giorni === 1) return 'Ultimo: ieri';
  return `Ultimo: ${giorni} giorni fa`;
}

function descriviScomodi(s) {
  const parti = [];
  if (s.apertura) parti.push('apertura');
  if (s.chiusura) parti.push('chiusura');
  if (s.giorni.length) parti.push(giorniInParole(s.giorni));
  if (parti.length === 0) return 'Nessuno';
  const testo = parti.join(', ');
  return testo.charAt(0).toUpperCase() + testo.slice(1);
}

// ---------------------------------------------------------------- Turni scomodi

function paginaTurniScomodi() {
  const s = stato.negozio.turniScomodi;
  const salva = (muta, chiave) => aggiornaNegozio((n) => muta(n.turniScomodi), 'Turni scomodi cambiati', chiave);
  return {
    intestazione: intestazioneSezione('Turni scomodi'),
    contenuto: [
      crea('p', { class: 'spiegazione' },
        'Questi turni vengono distribuiti in modo equo tra le persone, '
        + `guardando anche le ultime ${stato.config.settimaneStoricoTurniScomodi} settimane.`),
      moduli.riquadro(null,
        moduli.interruttore({
          valore: s.apertura, testo: 'Aprire il negozio', aiuto: 'Chi lavora nella prima mezz\'ora',
          alCambio: (v) => salva((t) => { t.apertura = v; }, 'scomodi-apertura'),
        }),
        moduli.interruttore({
          valore: s.chiusura, testo: 'Chiudere il negozio', aiuto: 'Chi lavora nell\'ultima mezz\'ora',
          alCambio: (v) => salva((t) => { t.chiusura = v; }, 'scomodi-chiusura'),
        }),
      ),
      moduli.riquadro('Giorni scomodi',
        moduli.campo('Lavorare in questi giorni conta come turno scomodo',
          moduli.giorni({ valore: s.giorni, alCambio: (g) => salva((t) => { t.giorni = g; }, 'scomodi-giorni') }))),
    ],
  };
}

// ---------------------------------------------------------------- Riposi e pause

/** Legge un valore "annidato", es. leggi(obj, 'pausa.oltreOre'). */
function leggi(oggetto, percorso) {
  return percorso.split('.').reduce((o, k) => o?.[k], oggetto);
}

/** Scrive un valore annidato creando gli oggetti intermedi. */
function scrivi(oggetto, percorso, valore) {
  const chiavi = percorso.split('.');
  const ultima = chiavi.pop();
  let o = oggetto;
  for (const k of chiavi) o = (o[k] ??= {});
  o[ultima] = valore;
}

function paginaRegole() {
  const c = stato.config;
  const salva = (percorso) => (valore) => aggiornaRecord('impostazioni', () => stato.parametri,
    (p) => scrivi(p, percorso, valore), { descrizione: 'Regola cambiata', chiave: `parametro-${percorso}` });

  // Un campo numerico, con il valore consigliato (quello di js/config/vincoli.js) sotto.
  const numero = (percorso, etichetta, { min, max, passo, unita }) => {
    const consigliato = leggi(CONFIG_PREDEFINITA, percorso);
    const formato = (v) => `${String(v).replace('.', ',')} ${unita}`;
    return moduli.campo(etichetta,
      moduli.numero({ valore: leggi(c, percorso), min, max, passo, formato, alCambio: salva(percorso) }),
      `Valore consigliato: ${formato(consigliato)}`);
  };

  return {
    intestazione: intestazioneSezione('Riposi e pause'),
    contenuto: [
      crea('p', { class: 'spiegazione' },
        'Regole del contratto: i turni le rispettano sempre. Cambiale solo se sei sicura.'),
      moduli.riquadro('Riposo',
        numero('riposoMinimoTraTurniOre', 'Riposo minimo tra un turno e il successivo',
          { min: 6, max: 16, passo: 1, unita: 'ore' }),
        numero('giorniRiposoMinimiSettimana', 'Giorni liberi minimi a settimana',
          { min: 0, max: 3, passo: 1, unita: 'giorni' }),
      ),
      moduli.riquadro('Pausa',
        numero('pausa.oltreOre', 'Serve una pausa se il turno dura più di',
          { min: 3, max: 10, passo: 0.5, unita: 'ore' }),
        numero('pausa.minimaMinuti', 'Durata minima della pausa',
          { min: 10, max: 60, passo: 5, unita: 'minuti' }),
      ),
      moduli.riquadro('Mattina e pomeriggio',
        moduli.campo('Un turno è "di mattina" se finisce entro le',
          moduli.ora({ valore: c.fineMattina, alCambio: salva('fineMattina') }),
          `Valore consigliato: ${CONFIG_PREDEFINITA.fineMattina}`),
        moduli.campo('Un turno è "di pomeriggio" se inizia dalle',
          moduli.ora({ valore: c.inizioPomeriggio, alCambio: salva('inizioPomeriggio') }),
          `Valore consigliato: ${CONFIG_PREDEFINITA.inizioPomeriggio}`),
      ),
      moduli.riquadro('Turni scomodi',
        numero('settimaneStoricoTurniScomodi', 'Settimane da guardare per l\'equità',
          { min: 1, max: 8, passo: 1, unita: 'settimane' }),
      ),
      crea('button', {
        class: 'pulsante secondario largo',
        onclick: () => salvaRecord([{ collezione: 'impostazioni', oggetto: { id: ID_PARAMETRI } }],
          { descrizione: 'Valori consigliati rimessi', ridisegna: true, messaggio: true }),
      }, 'Rimetti tutti i valori consigliati'),
    ],
  };
}
