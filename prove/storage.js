// Logica della pagina di prova del salvataggio (solo per sviluppo).

import * as storage from '../js/storage/storage.js';
import { aggiornaDatiSalvati } from '../js/modello/migrazioni.js';
import { creaDatiEsempio } from '../js/dati-esempio.js';
import { nuovoDipendente, COLORI_DIPENDENTI, VERSIONE_DATI } from '../js/modello/schema.js';

const stato = document.querySelector('#stato');
const uscita = document.querySelector('#dati');

/** Mostra quanti elementi ci sono in ogni collezione. */
async function aggiornaStato(messaggio = '') {
  const backup = await storage.esportaTutto();
  const conteggi = Object.entries(backup.dati)
    .map(([collezione, elenco]) => `${collezione}: ${elenco.length}`)
    .join(' · ');
  stato.textContent = `${messaggio} Versione dati: ${backup.versione}. ${conteggi}`;
}

/** Esegue un'azione mostrando eventuali errori a schermo. */
function quandoTocchi(id, azione) {
  document.querySelector(id).addEventListener('click', async () => {
    try {
      await azione();
    } catch (errore) {
      stato.textContent = `Errore: ${errore.message}`;
      console.error(errore);
    }
  });
}

quandoTocchi('#carica-esempio', async () => {
  await storage.importaTutto(creaDatiEsempio());
  await aggiornaStato('Dati di esempio caricati.');
});

quandoTocchi('#aggiungi', async () => {
  const quanti = (await storage.elenca('dipendenti')).length;
  const nuovo = nuovoDipendente({
    nome: `Prova ${quanti + 1}`,
    colore: COLORI_DIPENDENTI[quanti % COLORI_DIPENDENTI.length],
  });
  await storage.salva('dipendenti', nuovo);
  await aggiornaStato(`Aggiunto "${nuovo.nome}".`);
});

quandoTocchi('#mostra', async () => {
  uscita.textContent = JSON.stringify(await storage.esportaTutto(), null, 2);
});

quandoTocchi('#persistenza', async () => {
  const esito = await storage.richiediPersistenza();
  await aggiornaStato(`Salvataggio persistente: ${esito}.`);
});

quandoTocchi('#svuota', async () => {
  if (!confirm('Cancellare tutti i dati salvati su questo dispositivo?')) return;
  await storage.importaTutto({ versione: VERSIONE_DATI, dati: {} });
  uscita.textContent = '';
  await aggiornaStato('Dati cancellati.');
});

// All'apertura: aggiorna eventuali dati vecchi e mostra lo stato.
try {
  const migrati = await aggiornaDatiSalvati(storage);
  await aggiornaStato(migrati ? 'Dati aggiornati alla nuova versione.' : 'Pronto.');
} catch (errore) {
  stato.textContent = `Errore all'avvio: ${errore.message}`;
}
