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

  // ------------------------------------------------------------ Preferenze
  // Le preferenze non sono obbligatorie: ogni volta che non vengono rispettate,
  // la soluzione prende una "penalità". Il motore cerca la soluzione con meno
  // penalità. Più alto è il peso, più il motore si sforza di rispettarla.
  // (I valori verranno tarati nella fase 2, con i test.)
  pesi: {
    fasciaNonPreferita: 10,          // per ogni turno fuori dalla fascia preferita
    turniScomodiSquilibrati: 5,      // per ogni turno scomodo oltre la media
    cambioRispettoSettimanaPrima: 2, // per ogni turno diverso dalla settimana precedente
    oreSottoIlMonteOre: 1,           // per ogni ora sotto il monte ore
  },

  // Quante settimane passate guardare per distribuire in modo equo i turni scomodi.
  settimaneStoricoTurniScomodi: 2,

  // ------------------------------------------------------------ Algoritmo
  ricerca: {
    // Quanti tentativi di miglioramento fa la ricerca locale.
    iterazioni: 3000,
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
