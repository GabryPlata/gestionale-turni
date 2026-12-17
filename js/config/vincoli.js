/**
 * PARAMETRI DEI VINCOLI E DELLE PREFERENZE
 * ========================================
 * È l'UNICO posto in cui stanno i numeri delle regole sui turni.
 * Se il contratto collettivo cambia, modifica i valori qui sotto.
 *
 * Dalle Impostazioni dell'app si possono personalizzare alcuni valori:
 * le personalizzazioni vengono salvate nei dati (record "parametri") e
 * hanno la precedenza su quelli scritti qui. La funzione configEffettiva()
 * unisce le due cose.
 */

export const CONFIG_PREDEFINITA = {
  // ------------------------------------------------------------ Tempo
  // Passo degli orari: turni e fasce iniziano e finiscono a multipli di 30 minuti.
  granularitaMinuti: 30,

  // ------------------------------------------------------------ Vincoli obbligatori
  pausa: {
    // Se un turno dura PIÙ di queste ore (dall'inizio alla fine), serve una pausa.
    oltreOre: 6,
    // Durata minima della pausa obbligatoria.
    minimaMinuti: 30,
    // Una pausa di ALMENO questi minuti rende il turno "spezzato" (es. 8–13 / 14–20,
    // oppure 9–13 / 16–20): il motore lo assegna solo a chi accetta i turni spezzati.
    // Le pause più brevi (es. 30 minuti) sono normali pause pranzo.
    spezzatoDaMinuti: 60,
  },

  // Ore consecutive di riposo minimo tra la fine di un turno e l'inizio del successivo
  // (anche a cavallo tra due settimane: domenica → lunedì).
  riposoMinimoTraTurniOre: 11,

  // Giorni interi di riposo minimi per ogni persona in una settimana.
  giorniRiposoMinimiSettimana: 1,

  // ------------------------------------------------------------ Mattina / pomeriggio
  // Usati per le esigenze "solo mattina" / "solo pomeriggio" e per le preferenze:
  // - un turno è "di mattina" se finisce entro fineMattina;
  // - un turno è "di pomeriggio" se inizia dalle inizioPomeriggio in poi.
  fineMattina: '14:00',
  inizioPomeriggio: '13:00',

  // ------------------------------------------------------------ Pesi del punteggio
  // Il motore dà un "costo" a ogni soluzione e cerca quella che costa meno.
  // Ogni regola non rispettata aggiunge una penalità pari al suo peso.
  // I pesi sono molto diversi tra loro di proposito: creano una gerarchia
  // (prima le regole personali, poi la copertura, poi le ore, poi le preferenze).
  pesi: {
    // --- Vincoli obbligatori: NON abbassare questi due valori.
    vincoloPersonale: 100000,        // ore oltre il monte, riposo tra turni, giorno libero…
                                     // (per ogni mezz'ora di sforamento)
    copertura: 1000,                 // per ogni persona mancante in una mezz'ora
                                     // (anche quando manca una competenza)
    // --- Obiettivo: avvicinarsi al monte ore.
    oreSottoIlMonteOre: 20,          // per ogni ora sotto il monte ore
    // --- Preferenze.
    fasciaNonPreferita: 10,          // per ogni turno fuori dalla fascia preferita
    turniScomodiSquilibrati: 5,      // per lo squilibrio dei turni scomodi (al quadrato)
    cambioRispettoSettimanaPrima: 2, // per ogni giorno diverso dalla settimana precedente
  },

  // Quante settimane passate guardare per distribuire in modo equo i turni scomodi.
  settimaneStoricoTurniScomodi: 2,

  // ------------------------------------------------------------ Algoritmo
  ricerca: {
    // Quanti tentativi di miglioramento fa la ricerca locale.
    iterazioni: 25000,
    // "Temperatura" del simulated annealing: all'inizio si accettano ogni tanto
    // piccoli peggioramenti (per uscire da soluzioni "buone ma non ottime"),
    // poi sempre meno. Valori nella stessa unità dei pesi qui sopra.
    temperaturaIniziale: 1500,
    temperaturaFinale: 0.5,
    // Seme del generatore casuale: con gli stessi dati, stesso risultato.
    seme: 1,
  },
};

/**
 * Unisce i valori predefiniti con le personalizzazioni salvate.
 * L'unione è "profonda": se personalizzi solo pesi.turniScomodiSquilibrati,
 * gli altri pesi restano quelli predefiniti.
 */
export function configEffettiva(personalizzazioni = {}) {
  return unisci(structuredClone(CONFIG_PREDEFINITA), personalizzazioni);
}

function unisci(base, sopra) {
  for (const [chiave, valore] of Object.entries(sopra)) {
    if (chiave === 'id') continue; // l'id del record "parametri" non è un parametro
    const eOggetto = valore !== null && typeof valore === 'object' && !Array.isArray(valore);
    if (eOggetto && typeof base[chiave] === 'object') {
      unisci(base[chiave], valore);
    } else {
      base[chiave] = valore;
    }
  }
  return base;
}
