/**
 * IMPOSTAZIONI › BACKUP DEI DATI (#/impostazioni/backup)
 *   - Salva un backup: file JSON da condividere (WhatsApp a sé stessa, Drive, email…)
 *   - Ripristina da un backup: sostituisce tutti i dati (con conferma e Annulla)
 *   - Ricomincia da zero: cancella tutto (con conferma e Annulla)
 */

import * as storage from '../storage/storage.js';
import { ID_META, VERSIONE_DATI } from '../modello/schema.js';
import { etichettaData, oggi } from '../modello/tempo.js';
import { nomeFileBackup, leggiBackup, riassuntoBackup, metaDi } from '../condivisione/backup.js';
import { condividiOScarica, saCondividereFile } from '../condivisione/condividi.js';
import { crea } from './elementi.js';
import * as moduli from './moduli.js';
import { conferma, mostraMessaggio } from './finestre.js';
import { stato, cronologia, caricaTutto, ridisegna } from './stato.js';
import { intestazioneSezione } from './impostazioni-comuni.js';

/** "14 dicembre 2026" a partire da una data ISO. */
function dataLeggibile(iso) {
  const data = oggi(new Date(iso));
  return `${etichettaData(data).replace(/^\S+ /, '')} ${data.slice(0, 4)}`;
}

export function paginaBackup() {
  const ultimo = stato.meta?.ultimoBackup;
  const condivide = saCondividereFile();

  // Il file si prepara SUBITO, all'apertura della pagina: così il tocco su
  // "Salva il backup" può aprire "Condividi" senza attese (vedi condividi.js).
  const pulsanteSalva = crea('button', { class: 'pulsante principale largo', disabled: true }, 'Preparazione…');
  preparaFileBackup().then((file) => {
    pulsanteSalva.disabled = false;
    pulsanteSalva.textContent = condivide ? 'Salva il backup…' : 'Scarica il backup';
    pulsanteSalva.onclick = () => salvaBackup(file);
  }).catch((errore) => {
    pulsanteSalva.textContent = 'Errore nel preparare il backup';
    console.error(errore);
  });

  const sceltaFile = crea('input', { type: 'file', accept: '.json,application/json', hidden: true });
  sceltaFile.addEventListener('change', () => {
    const file = sceltaFile.files?.[0];
    sceltaFile.value = ''; // così si può scegliere di nuovo lo stesso file
    if (file) ripristina(file);
  });

  return {
    intestazione: intestazioneSezione('Backup dei dati', 'Una copia di sicurezza di tutto.'),
    contenuto: [
      moduli.riquadro('Salva un backup',
        crea('p', {}, 'Il backup è un file con tutti i dati: dipendenti, impostazioni e turni. '
          + 'Salvalo fuori dal telefono, per esempio mandandolo a te stessa su WhatsApp o salvandolo su Drive.'),
        crea('p', { class: 'nota' }, 'Se il telefono si rompe o lo cambi, con quel file recuperi tutto.'),
        crea('p', { class: `ultimo-backup${ultimo ? '' : ' mai'}` },
          ultimo ? `Ultimo backup: ${dataLeggibile(ultimo)}` : 'Non hai ancora fatto un backup.'),
        pulsanteSalva,
      ),
      moduli.riquadro('Ripristina da un backup',
        crea('p', {}, 'Rimette i dati salvati in un file di backup. Usalo su un telefono nuovo, '
          + 'o se qualcosa è andato storto.'),
        crea('p', { class: 'nota' }, 'Attenzione: sostituisce tutti i dati di questo telefono con quelli del file.'),
        sceltaFile,
        crea('button', { class: 'pulsante secondario largo', onclick: () => sceltaFile.click() }, 'Scegli il file di backup'),
      ),
      moduli.riquadro('Ricomincia da zero',
        crea('p', { class: 'nota' }, 'Cancella tutti i dati di questo telefono (ad esempio dopo aver provato '
          + 'l\'app con i dati di esempio).'),
        crea('button', { class: 'pulsante pericolo-leggero largo', onclick: cancellaTutto }, 'Cancella tutti i dati'),
      ),
    ],
  };
}

// ---------------------------------------------------------------- Salvataggio

/** Prepara il file di backup (con la data di questo backup già scritta dentro). */
async function preparaFileBackup() {
  const backup = await storage.esportaTutto();
  const meta = metaDi(backup);
  if (meta) meta.ultimoBackup = backup.esportatoIl;
  else backup.dati.impostazioni.push({ id: ID_META, versione: backup.versione, ultimoBackup: backup.esportatoIl });
  // Testo leggibile (rientri di 2 spazi): occupa un po' di più ma si può aprire e controllare.
  return new File([JSON.stringify(backup, null, 2)], nomeFileBackup(), { type: 'application/json' });
}

/** Da chiamare dentro il tocco sul pulsante. */
async function salvaBackup(file) {
  const esito = await condividiOScarica(file, 'Backup turni negozio');
  if (esito === 'annullato') return;

  // Si ricorda la data, per il promemoria (non è una modifica da annullare).
  const meta = (await storage.carica('impostazioni', ID_META)) ?? { id: ID_META, versione: VERSIONE_DATI };
  await storage.salva('impostazioni', { ...meta, ultimoBackup: new Date().toISOString() });
  await caricaTutto();
  ridisegna();
  mostraMessaggio(esito === 'condiviso' ? 'Backup salvato' : 'Backup scaricato (cartella Download)');
}

// ---------------------------------------------------------------- Ripristino e cancellazione

/**
 * Sostituisce tutti i dati e offre "Annulla" (rimette i dati di prima).
 * La cronologia di Annulla si svuota: le sue voci parlerebbero di dati che non ci sono più.
 */
async function sostituisciDati(nuovi, descrizione) {
  const prima = await storage.esportaTutto();
  await storage.importaTutto(nuovi);
  cronologia.svuota();
  await caricaTutto();
  if (!stato.negozio) location.replace('#/');
  ridisegna();

  mostraMessaggio(descrizione, {
    testo: 'Annulla',
    quando: async () => {
      await storage.importaTutto(prima);
      cronologia.svuota();
      await caricaTutto();
      ridisegna();
      mostraMessaggio('Dati di prima rimessi');
    },
  });
}

async function ripristina(file) {
  let backup;
  try {
    backup = leggiBackup(await file.text());
  } catch (errore) {
    mostraMessaggio(errore.message);
    return;
  }
  const riassunto = riassuntoBackup(backup);
  const ok = await conferma({
    titolo: 'Ripristinare questo backup?',
    testo: `${riassunto.testo}. Tutti i dati attuali di questo telefono verranno sostituiti.`,
    pulsante: 'Ripristina',
    pericolo: true,
  });
  if (!ok) return;
  await sostituisciDati(backup, 'Backup ripristinato');
}

async function cancellaTutto() {
  const ok = await conferma({
    titolo: 'Cancellare tutti i dati?',
    testo: 'Dipendenti, impostazioni e turni di questo telefono verranno cancellati. '
      + 'Se non hai un backup, non si potranno recuperare dopo aver chiuso l\'app.',
    pulsante: 'Cancella tutto',
    pericolo: true,
  });
  if (!ok) return;
  await sostituisciDati({ versione: VERSIONE_DATI, dati: {} }, 'Dati cancellati');
}
