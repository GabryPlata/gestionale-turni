/**
 * CONTROLLI SULLE IMPOSTAZIONI
 * Cerca impostazioni incomplete o contraddittorie e le descrive in italiano,
 * PRIMA di generare i turni (es. "Nessuno ha la competenza Cassa, ma una
 * regola la richiede"). Così la responsabile capisce perché il motore non
 * riesce a coprire una fascia.
 *
 * Modulo PURO: si prova con `npm test`.
 *
 * controllaImpostazioni({ negozio, dipendenti }) → [{ testo, dove }]
 *   dove = la pagina delle Impostazioni in cui si corregge:
 *          'dipendenti' | 'orari' | 'modelli' | 'competenze'
 */

import { oraInMinuti, formattaOre, NOMI_GIORNI } from './tempo.js';

export function controllaImpostazioni({ negozio, dipendenti }) {
  const problemi = [];
  const aggiungi = (dove, testo) => problemi.push({ dove, testo });
  const attivi = dipendenti.filter((d) => d.attivo);

  // ------------------------------------------------------------ Dipendenti
  if (attivi.length === 0) aggiungi('dipendenti', 'Non c\'è nessun dipendente: aggiungine almeno uno');
  for (const d of attivi) {
    const nome = d.nome.trim() || 'Una persona senza nome';
    if (!d.nome.trim()) aggiungi('dipendenti', 'C\'è una persona senza nome');
    if (!(d.oreSettimanali > 0)) aggiungi('dipendenti', `${nome}: mancano le ore a settimana`);
    if (d.durataMinTurnoOre > d.durataMaxTurnoOre) {
      aggiungi('dipendenti', `${nome}: il turno minimo (${formattaOre(d.durataMinTurnoOre * 60)} ore) `
        + `è più lungo del massimo (${formattaOre(d.durataMaxTurnoOre * 60)} ore)`);
    }
    if (d.giorniNonDisponibili.length === 7) aggiungi('dipendenti', `${nome}: non è disponibile in nessun giorno`);
  }

  // ------------------------------------------------------------ Orari e fabbisogno
  negozio.giorni.forEach((g, i) => {
    if (!g.aperto) return;
    if (oraInMinuti(g.chiusura) <= oraInMinuti(g.apertura)) {
      aggiungi('orari', `${NOMI_GIORNI[i]}: la chiusura deve venire dopo l'apertura`);
      return;
    }
    for (const f of g.fabbisogno) {
      if (oraInMinuti(f.alle) <= oraInMinuti(f.dalle)) {
        aggiungi('orari', `${NOMI_GIORNI[i]}: la fascia ${f.dalle}–${f.alle} finisce prima di iniziare`);
      } else if (f.dalle < g.apertura || f.alle > g.chiusura) {
        aggiungi('orari', `${NOMI_GIORNI[i]}: la fascia ${f.dalle}–${f.alle} è fuori dall'orario del negozio`);
      }
    }
  });
  if (negozio.giorni.every((g) => !g.aperto)) aggiungi('orari', 'Il negozio risulta chiuso tutti i giorni');

  // ------------------------------------------------------------ Modelli di turno
  if (negozio.modelliTurno.length === 0) {
    aggiungi('modelli', 'Non ci sono modelli di turno: senza, non si possono generare i turni');
  }
  for (const m of negozio.modelliTurno) {
    const nome = m.nome.trim() || 'Un modello senza nome';
    if (oraInMinuti(m.fine) <= oraInMinuti(m.inizio)) {
      aggiungi('modelli', `${nome}: la fine deve venire dopo l'inizio`);
    } else if (m.pausaInizio) {
      const finePausa = oraInMinuti(m.pausaInizio) + m.pausaMinuti;
      if (oraInMinuti(m.pausaInizio) <= oraInMinuti(m.inizio) || finePausa >= oraInMinuti(m.fine)) {
        aggiungi('modelli', `${nome}: la pausa deve stare dentro il turno`);
      }
    }
  }

  // ------------------------------------------------------------ Competenze
  for (const r of negozio.regoleCompetenze) {
    const competenza = negozio.competenze.find((c) => c.id === r.competenzaId);
    if (!competenza) continue;
    const quanti = attivi.filter((d) => d.competenze.includes(r.competenzaId)).length;
    if (quanti === 0) {
      aggiungi('competenze', `Nessuno ha la competenza «${competenza.nome}», ma una regola la richiede`);
    } else if (quanti < r.persone) {
      aggiungi('competenze', `Servono ${r.persone} persone con «${competenza.nome}», ma solo ${quanti} ce l'hanno`);
    }
  }

  // ------------------------------------------------------------ Ore totali
  const servono = oreRichieste(negozio);
  const disponibili = attivi.reduce((somma, d) => somma + (d.oreSettimanali || 0) * 60, 0);
  if (attivi.length > 0 && disponibili < servono) {
    aggiungi('dipendenti', `Per coprire le fasce servono circa ${formattaOre(servono)} ore a settimana, `
      + `ma il monte ore di tutti insieme è ${formattaOre(disponibili)}`);
  }

  return problemi;
}

/**
 * Minuti di lavoro necessari in una settimana "normale": per ogni mezz'ora
 * in cui il negozio è aperto, le persone richieste dalla fascia più alta.
 */
export function oreRichieste(negozio, passo = 30) {
  let totale = 0;
  for (const g of negozio.giorni) {
    if (!g.aperto) continue;
    for (let m = oraInMinuti(g.apertura); m + passo <= oraInMinuti(g.chiusura); m += passo) {
      let persone = 0;
      for (const f of g.fabbisogno) {
        if (oraInMinuti(f.dalle) <= m && m + passo <= oraInMinuti(f.alle)) persone = Math.max(persone, f.persone);
      }
      totale += persone * passo;
    }
  }
  return totale;
}
