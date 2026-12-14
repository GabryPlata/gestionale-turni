/**
 * CONDIVISIONE di un file (immagine o backup).
 *
 * Sul telefono si apre la finestra "Condividi" del sistema (WhatsApp, Mail,
 * File, Drive…) grazie alla Web Share API. Dove non c'è (es. il Mac), o se
 * il browser rifiuta, il file viene scaricato.
 *
 * ATTENZIONE: i browser aprono "Condividi" solo come risposta DIRETTA a un tocco.
 * Per questo condividiOScarica() va chiamata dentro il gestore del clic, con il
 * file GIÀ PRONTO: niente attese (caricamenti, disegni) prima di navigator.share.
 *
 * Restituisce 'condiviso' | 'scaricato' | 'annullato'.
 */
export async function condividiOScarica(file, titolo) {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: titolo });
      return 'condiviso';
    } catch (errore) {
      // La responsabile ha chiuso la finestra "Condividi" senza scegliere.
      if (errore.name === 'AbortError') return 'annullato';
      // Altri errori (es. il browser ha rifiutato): si scarica il file.
      console.warn('Condivisione non riuscita, scarico il file', errore);
    }
  }
  scarica(file);
  return 'scaricato';
}

/** Scarica un file sul dispositivo (cartella Download / File). */
export function scarica(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  // Si libera la memoria dopo un po' (il download deve avere il tempo di partire).
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Il browser sa condividere file? (per scegliere il testo dei pulsanti) */
export function saCondividereFile() {
  try {
    return Boolean(navigator.canShare?.({ files: [new File([''], 'prova.png', { type: 'image/png' })] }));
  } catch {
    return false;
  }
}
