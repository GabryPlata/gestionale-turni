/**
 * IMPOSTAZIONI › DIPENDENTI
 *   #/impostazioni/dipendenti        elenco
 *   #/impostazioni/dipendente/<id>   scheda di una persona
 */

import { crea } from './elementi.js';
import { nuovoDipendente, COLORI_DIPENDENTI, PREFERENZE_FASCIA } from '../modello/schema.js';
import { durataInParole, giorniInParole } from './formato.js';
import * as moduli from './moduli.js';
import { conferma, mostraMessaggio } from './finestre.js';
import { stato, salvaRecord, aggiornaRecord, annulla } from './stato.js';
import { vai, indietro } from './router.js';
import { intestazioneSezione } from './impostazioni-comuni.js';

const formatoOre = (v) => `${String(v).replace('.', ',')} ore`;

// ---------------------------------------------------------------- Elenco

export function paginaDipendenti() {
  const attivi = stato.dipendenti.filter((d) => d.attivo);
  const ex = stato.dipendenti.filter((d) => !d.attivo);

  const voce = (d) => crea('button', { class: 'menu-voce', onclick: () => vai('impostazioni', 'dipendente', d.id) },
    crea('span', { class: 'pallino grande', style: { background: d.colore } }),
    crea('span', { class: 'scelta-testi' },
      crea('span', { class: 'scelta-testo' }, d.nome || '(senza nome)'),
      crea('span', { class: 'scelta-sottotesto' }, riassunto(d))),
    crea('span', { class: 'avviso-freccia', 'aria-hidden': 'true' }, '›'));

  return {
    intestazione: intestazioneSezione('Dipendenti', 'Tocca una persona per vedere o cambiare i suoi dati.'),
    contenuto: [
      crea('nav', { class: 'menu' }, attivi.map(voce)),
      crea('button', { class: 'pulsante principale largo', onclick: aggiungiPersona }, '+ Aggiungi una persona'),
      ex.length ? crea('section', {},
        crea('h2', {}, 'Non lavorano più qui'),
        crea('nav', { class: 'menu tenue' }, ex.map(voce))) : null,
    ],
  };
}

/** Es. "40 ore · Cassa, Apertura/Chiusura · non lavora domenica" */
function riassunto(d) {
  const competenze = d.competenze
    .map((id) => stato.negozio.competenze.find((c) => c.id === id)?.nome).filter(Boolean);
  return [
    formatoOre(d.oreSettimanali),
    competenze.join(', '),
    d.giorniNonDisponibili.length ? `non lavora ${giorniInParole(d.giorniNonDisponibili)}` : '',
  ].filter(Boolean).join(' · ');
}

async function aggiungiPersona() {
  // Primo colore non ancora usato (o si ricomincia dal primo).
  const usati = new Set(stato.dipendenti.map((d) => d.colore));
  const colore = COLORI_DIPENDENTI.find((c) => !usati.has(c))
    ?? COLORI_DIPENDENTI[stato.dipendenti.length % COLORI_DIPENDENTI.length];
  const nuova = nuovoDipendente({ colore });
  await salvaRecord([{ collezione: 'dipendenti', oggetto: nuova }], { descrizione: 'Persona aggiunta' });
  vai('impostazioni', 'dipendente', nuova.id);
}

// ---------------------------------------------------------------- Scheda

export function paginaDipendente(id) {
  const d = stato.dipendenti.find((x) => x.id === id);
  if (!d) {
    return {
      intestazione: intestazioneSezione('Persona non trovata', ''),
      contenuto: [crea('p', { class: 'vuoto' }, 'Questa persona non esiste più.')],
    };
  }

  // Salva un campo della persona, partendo dai suoi dati più recenti.
  const salva = (campo, muta) => aggiornaRecord('dipendenti', () => stato.dipendenti.find((x) => x.id === id),
    muta, { descrizione: `Dati di ${d.nome || 'una persona'} cambiati`, chiave: `dipendente-${id}-${campo}` });

  const competenze = stato.negozio.competenze;
  const nome = moduli.testo({
    valore: d.nome, segnaposto: 'Nome', etichettaAccessibile: 'Nome',
    alCambio: (v) => salva('nome', (x) => { x.nome = v.trim(); }),
  });
  // Persona appena aggiunta: si parte scrivendo il nome.
  if (!d.nome) setTimeout(() => nome.focus(), 50);

  return {
    intestazione: intestazioneSezione(d.nome || 'Nuova persona'),
    contenuto: [
      moduli.riquadro(null,
        moduli.campo('Nome', nome, 'Basta il nome, o nome e iniziale del cognome.'),
        moduli.campo('Colore', moduli.colore({ valore: d.colore, alCambio: (c) => salva('colore', (x) => { x.colore = c; }) })),
      ),

      moduli.riquadro('Ore',
        moduli.campo('Ore a settimana (contratto)', moduli.numero({
          valore: d.oreSettimanali, min: 1, max: 60, passo: 0.5, formato: formatoOre,
          alCambio: (v) => salva('ore', (x) => { x.oreSettimanali = v; }),
        }), 'I turni non superano mai queste ore e cercano di arrivarci vicino.'),
        moduli.campo('Turno più corto', moduli.numero({
          valore: d.durataMinTurnoOre, min: 1, max: 12, passo: 0.5, formato: formatoOre,
          alCambio: (v) => salva('minimo', (x) => { x.durataMinTurnoOre = v; }),
        }), 'Ore lavorate, pausa esclusa.'),
        moduli.campo('Turno più lungo', moduli.numero({
          valore: d.durataMaxTurnoOre, min: 1, max: 12, passo: 0.5, formato: formatoOre,
          alCambio: (v) => salva('massimo', (x) => { x.durataMaxTurnoOre = v; }),
        })),
      ),

      moduli.riquadro('Disponibilità',
        moduli.campo('Giorni in cui non lavora mai', moduli.giorni({
          valore: d.giorniNonDisponibili,
          alCambio: (g) => salva('giorni', (x) => { x.giorniNonDisponibili = g; }),
        }), 'Per un\'assenza di una sola settimana usa invece «Prepara la settimana».'),
        moduli.campo('Preferisce lavorare', moduli.segmenti({
          valore: d.preferenzaFascia,
          opzioni: Object.entries(PREFERENZE_FASCIA).map(([valore, testo]) => ({ valore, testo })),
          alCambio: (v) => salva('fascia', (x) => { x.preferenzaFascia = v; }),
        }), 'È una preferenza: se serve, può lavorare anche nell\'altra fascia.'),
        moduli.interruttore({
          valore: d.accettaTurnoSpezzato, testo: 'Accetta turni spezzati',
          aiuto: 'Es. 8–12 e 16–20 nello stesso giorno',
          alCambio: (v) => salva('spezzato', (x) => { x.accettaTurnoSpezzato = v; }),
        }),
        moduli.campo('Pausa preferita, quando serve', moduli.selezione({
          valore: d.pausaPreferitaMinuti,
          opzioni: [30, 45, 60, 90, 120].map((m) => ({ valore: m, testo: durataInParole(m) })),
          alCambio: (v) => salva('pausa', (x) => { x.pausaPreferitaMinuti = v; }),
        })),
      ),

      moduli.riquadro('Competenze',
        competenze.length === 0
          ? crea('p', { class: 'nota' }, 'Non ci sono competenze: si aggiungono in Impostazioni › Competenze.')
          : competenze.map((c) => moduli.interruttore({
            valore: d.competenze.includes(c.id),
            testo: c.nome,
            alCambio: (si) => salva(`competenza-${c.id}`, (x) => {
              x.competenze = si ? [...new Set([...x.competenze, c.id])] : x.competenze.filter((k) => k !== c.id);
            }),
          })),
      ),

      moduli.riquadro(null,
        moduli.interruttore({
          valore: d.attivo, testo: 'Lavora ancora qui',
          aiuto: 'Se lo spegni, non riceve più turni ma i turni passati restano con il suo nome.',
          alCambio: (v) => salva('attivo', (x) => { x.attivo = v; }),
        }),
      ),

      crea('button', { class: 'pulsante pericolo-leggero largo', onclick: () => eliminaPersona(d) }, 'Elimina questa persona'),
    ],
  };
}

async function eliminaPersona(d) {
  const ok = await conferma({
    titolo: `Eliminare ${d.nome || 'questa persona'}?`,
    testo: 'Se non lavora più qui è meglio spegnere «Lavora ancora qui»: così i turni passati '
      + 'restano con il suo nome. Eliminandola, nei turni passati comparirà «Persona eliminata».',
    pulsante: 'Elimina',
    pericolo: true,
  });
  if (!ok) return;
  await salvaRecord([{ collezione: 'dipendenti', id: d.id, elimina: true }],
    { descrizione: `${d.nome || 'Persona'} eliminata` });
  mostraMessaggio(`${d.nome || 'Persona'} eliminata`, { testo: 'Annulla', quando: annulla });
  indietro('impostazioni', 'dipendenti');
}
