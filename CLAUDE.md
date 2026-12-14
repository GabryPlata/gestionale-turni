# Gestionale turni — contesto per Claude Code

## Scopo
Web app (PWA) per programmare i turni settimanali di un piccolo negozio di vendita
diretta (industria dolciaria). La usa **solo** la responsabile del negozio, dal suo
telefono **Android** (Chrome), ed è poco pratica con la tecnologia: pochi tocchi,
pulsanti grandi, niente termini tecnici, salvataggio automatico, tasto Annulla.
Lo sviluppatore (Gabriele, studente di ingegneria) prova da **iPhone** (Safari) e dal Mac.

## Regole di lavoro
- **Tutto in italiano**: interfaccia, commenti, documentazione, messaggi di commit.
- Fare **una domanda alla volta** e **spiegare ogni passaggio** (comandi, scelte):
  Gabriele vuole imparare.
- Lavoro a fasi: alla fine di ogni fase fermarsi, spiegare cosa è stato fatto e come
  provarlo, fare il commit e **aspettare conferma** prima di proseguire.
- Codice semplice e commentato: la chiarezza viene prima delle ottimizzazioni.
- **Repository pubblico**: nel codice e nei dati di esempio non devono comparire nomi,
  dati reali o email personali. I dati veri stanno solo sul telefono.
- Git: l'identità (nome + email noreply di GitHub) è configurata **in locale** nel
  repository. Non modificare la configurazione globale (appartiene a un altro contesto).

## Vincoli tecnici (decisi, non cambiarli senza chiedere)
- HTML/CSS/JS puro con ES modules, **nessun framework, nessuna build, nessuna CDN**.
- Nessun cloud/database online/login. Dati in **IndexedDB** dietro `js/storage/storage.js`.
- PWA installabile e offline (manifest + service worker, fase 6).
- Pubblicazione: **GitHub Pages** dall'account personale `GabryPlata`,
  repo `gestionale-turni` → https://gabryplata.github.io/gestionale-turni/
- Motore dei turni: modulo JS **puro** (niente DOM né storage), testato con `node --test`,
  sostituibile (stessa interfaccia: input dati → `{ turni, avvisi }`).
- Parametri dei vincoli **solo** in `js/config/vincoli.js` (personalizzabili dalle
  Impostazioni: le personalizzazioni stanno nel record `impostazioni/parametri`).

## Decisioni sul modello dati
- Settimana = data del **lunedì** ("AAAA-MM-GG"). Giorni 0 = lunedì … 6 = domenica.
- Orari come stringhe "HH:MM"; i calcoli usano i minuti dalla mezzanotte.
- **Un solo turno al giorno per persona**; il turno spezzato è un turno con una pausa
  dentro (`pausaInizio` + `pausaMinuti`). Durata min/max del dipendente = ore lavorate.
- **Modelli di turno** (es. Mattina 8–13, Pomeriggio 14–20) nelle impostazioni del
  negozio: il motore sceglie tra quelli; in modifica manuale c'è anche l'orario personalizzato.
- **Competenze** (elenco modificabile, es. Cassa, Apertura/Chiusura) assegnate ai
  dipendenti; **regole** `{ competenzaId, quando: sempre|apertura|chiusura, persone }`
  = vincolo obbligatorio. Apertura/chiusura = prima/ultima mezz'ora del giorno.
- **Turni scomodi**: apertura, chiusura, giorni scelti (default sabato e domenica);
  equità calcolata sulle ultime 2 settimane (`settimaneStoricoTurniScomodi`).
- **Giorni speciali** del negozio per data: chiuso oppure orari/fabbisogno diversi.
- Eccezioni settimanali per dipendente: assente / solo mattina / solo pomeriggio /
  ore diverse / nota, con elenco di giorni (vuoto = tutta la settimana).
- `VERSIONE_DATI` in `schema.js` + migrazioni in `migrazioni.js` (applicate all'avvio
  e al ripristino di un backup).
- Formato backup = `storage.esportaTutto()`: `{ app, versione, esportatoIl, dati: { collezione: [...] } }`.

## Struttura
```
index.html                 pagina dell'app (per ora provvisoria)
js/config/vincoli.js       parametri dei vincoli e pesi delle preferenze
js/modello/schema.js       forma dei dati, costruttori, etichette, colori
js/modello/tempo.js        utilità su orari e settimane (puro)
js/modello/migrazioni.js   migrazioni dei dati tra versioni
js/storage/storage.js      interfaccia di storage (unica usata dall'app)
js/storage/indexeddb.js    backend IndexedDB (telefono)
js/storage/memoria.js      backend in memoria (test)
js/dati-esempio.js         dati INVENTATI per provare
js/motore/                 (fase 2) generazione turni
js/ui/                     (fase 3) interfaccia
js/condivisione/           (fase 5) immagine WhatsApp e backup
prove/storage.html         pagina di prova del salvataggio (sviluppo)
strumenti/server.js        server di sviluppo senza dipendenze
test/                      test Node (*.test.js)
docs/                      guide (fasi 6–7)
```

## Comandi utili
- `npm test` — esegue tutti i test (`node --test`).
- `npm run avvia` — server di sviluppo su http://localhost:8080 (stampa anche
  l'indirizzo per il telefono sulla stessa Wi-Fi). Via HTTP sul telefono non
  funzionano service worker e condivisione: per quelli si usa GitHub Pages.

## Stato delle fasi
1. ✅ Struttura, Git, modello dati, storage, dati di esempio
2. ⏳ Motore di generazione + test per ogni vincolo
3. Interfaccia (settimana/giorno, modifica, blocco, Annulla) + **prima pubblicazione su GitHub Pages**
4. Procedura guidata settimanale e avvisi
5. Immagine per WhatsApp, backup/ripristino, promemoria backup
6. PWA completa (manifest, icone, service worker) + istruzioni per gli aggiornamenti
7. Guida per la responsabile

## Da chiedere alla responsabile (quando possibile)
Modelli di turno reali, persone necessarie per fascia (normale/punta), chi ha quali
competenze, monte ore e part-time, indisponibilità e preferenze, contratto collettivo
applicato (per i parametri di pausa e riposo). I dati reali vanno inseriti solo sul telefono.
