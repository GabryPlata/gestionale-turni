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
- Credenziali per il push, sempre **in locale**: `credential.helper` svuotato (niente
  Portachiavi, che ha l'altro account) + `!gh auth git-credential` + `credential.username GabryPlata`.
  `gh` ha due account; quello di questo progetto è GabryPlata.
- Pubblicare un aggiornamento = `git push` su `main`: GitHub Pages ricostruisce il sito in ~1 minuto.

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
- In questo negozio le pause durano **sempre almeno un'ora** (niente pause da 30'): ogni turno con
  pausa è spezzato (`spezzatoDaMinuti: 60`). I menu offrono solo `DURATE_PAUSA` (60–240').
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
index.html                 pagina dell'app (contenitori vuoti riempiti da js/app.js)
guida.html                 guida per la responsabile (HTML statico, offline, aperta da Impostazioni › Guida)
manifest.webmanifest       nome, icone e colori dell'app installata
sw.js                      service worker: cache offline (FILE_APP) e aggiornamenti
icone/                     icone PNG generate da strumenti/crea-icone.js
css/stile.css              stile mobile-first (pulsanti ≥ 48px, safe-area dell'iPhone)
js/versione.js             VERSIONE_APP (uguale a VERSIONE in sw.js)
js/app.js                  avvio e smistamento tra le pagine (#/, #/prepara, #/impostazioni/…)
js/config/vincoli.js       parametri dei vincoli e pesi delle preferenze
js/modello/schema.js       forma dei dati, costruttori, etichette, colori
js/modello/tempo.js        utilità su orari e settimane (puro)
js/modello/migrazioni.js   migrazioni dei dati tra versioni
js/modello/controlli.js    controlli sulle impostazioni, in italiano (PURO, testato)
js/storage/storage.js      interfaccia di storage (unica usata dall'app)
js/storage/indexeddb.js    backend IndexedDB (telefono)
js/storage/memoria.js      backend in memoria (test)
js/dati-esempio.js         dati INVENTATI per provare
js/motore/motore.js        interfaccia pubblica: genera(input), verifica(input, turni)
js/motore/contesto.js      dati → forma comoda (minuti, slot da 30', candidati filtrati)
js/motore/valutazione.js   analisi di una soluzione e punteggio (pesi in config)
js/motore/avvisi.js        avvisi in italiano (mezz'ore consecutive raggruppate)
js/motore/greedy.js        base = settimana precedente, poi aggiunte greedy
js/motore/ricerca-locale.js simulated annealing + rifinitura finale
js/motore/casuale.js       generatore casuale con seme (risultati ripetibili)
js/motore/lavoratore.js    Web Worker che esegue genera()
js/ui/stato.js             stato dell'app, coda dei salvataggi, Annulla (turni e record)
js/ui/router.js            navigazione con #/… (il tasto Indietro del telefono funziona)
js/ui/pagina-turni.js      settimana: card, tabella, menu del turno, Rigenera
js/ui/pagina-procedura.js  procedura guidata: esigenze della settimana → Genera
js/ui/pagina-impostazioni.js  menu impostazioni, turni scomodi, riposi e pause
js/ui/impostazioni-*.js    dipendenti; orari/fasce, turni tipici, competenze, giorni speciali
js/ui/moduli.js            campi dei moduli (numero –/+, interruttore, giorni, colori…)
js/ui/dati.js              lettura/salvataggio per l'interfaccia + input del motore
js/ui/motore-in-background.js  genera() nel worker (piano B: nella pagina)
js/ui/modifiche.js         modifiche manuali ai turni (PURO, testato)
js/ui/cronologia.js        pila per Annulla (PURO, testato)
js/ui/formato.js           testi di orari e turni (PURO, testato)
js/ui/vista.js             disegno: intestazione, giorno, settimana, riepilogo, benvenuto
js/ui/finestre.js          finestre dal basso (<dialog>), scelta orario, messaggi, attesa
js/ui/elementi.js          crea(tag, attributi, ...figli): mai innerHTML
js/ui/pwa.js               registra sw.js, barra «Aggiorna», installazione (Android)
js/ui/impostazioni-installa.js  istruzioni Android/iPhone, protezione dei dati
js/ui/impostazioni-backup.js  backup (condividi/scarica), ripristino, cancella tutto
js/condivisione/backup.js  file di backup: nome, lettura+migrazione, riassunto, promemoria (PURO)
js/condivisione/tabella-turni.js  dati della tabella per l'immagine (PURO, senza esigenze private)
js/condivisione/immagine.js  disegno PNG su canvas (1080px di larghezza)
js/condivisione/condividi.js  Web Share API con file, altrimenti download
prove/storage.html         pagina di prova del salvataggio (sviluppo)
strumenti/server.js        server di sviluppo senza dipendenze
strumenti/prova-motore.js  genera una settimana dei dati di esempio e la stampa
strumenti/crea-icone.js    genera le icone PNG senza librerie
strumenti/nuova-versione.js aumenta la versione in js/versione.js e sw.js
test/                      test Node (*.test.js); test/aiuti.js = negozi su misura
docs/PUBBLICAZIONE.md      come pubblicare un aggiornamento (per lo sviluppatore)
```

## Comandi utili
- `npm test` — esegue tutti i test (`node --test`).
- `npm run prova-motore [AAAA-MM-GG]` — genera una settimana di esempio e la stampa a tabella.
- `npm run nuova-versione [-- minore|maggiore]` — da fare prima di ogni pubblicazione.
- `npm run crea-icone` — rigenera le icone in icone/.
- `npm run avvia` — server di sviluppo su http://localhost:8080 (stampa anche
  l'indirizzo per il telefono sulla stessa Wi-Fi). Via HTTP sul telefono non
  funzionano service worker e condivisione: per quelli si usa GitHub Pages.

## Stato delle fasi
1. ✅ Struttura, Git, modello dati, storage, dati di esempio
2. ✅ Motore di generazione + test per ogni vincolo
3. ✅ Interfaccia (settimana/giorno, modifica, blocco, Annulla) + prima pubblicazione su GitHub Pages
4. ✅ Impostazioni, procedura guidata settimanale e avvisi
5. ✅ Immagine per WhatsApp, backup/ripristino, promemoria backup
6. ✅ PWA completa (manifest, icone, service worker) + docs/PUBBLICAZIONE.md
7. ✅ Guida per la responsabile (guida.html, dentro l'app invece di docs/GUIDA-RESPONSABILE.md)

## Note sul motore
- Soluzione = tabella dipendenti × 7 giorni (cella = turno o riposo): "un turno al giorno" è garantito
  dalla struttura. Le regole del singolo turno sono garantite filtrando i candidati; quelle settimanali
  (monte ore, 11h, giorno libero) sono penalità enormi (`pesi.vincoloPersonale`).
- Gerarchia dei pesi: vincoli personali ≫ copertura ≫ ore sotto il monte ore ≫ preferenze.
- Nei giorni con orario diverso, i modelli vengono sia accorciati sia spostati (es. 14–20 → 11–17).
  ECCEZIONE: i turni spezzati (pausa ≥ `spezzatoDaMinuti`, cioè da 1 ora in su) si usano solo esattamente come definiti;
  se non entrano nell'orario del giorno, quel giorno non si usano (niente spezzati "inventati").
- Mosse della ricerca: cambia, migliore della cella, scambia (stesso giorno), sposta, scambia giorni,
  scambio su due giorni (le ultime due mantengono le ore: fondamentali quando tutti sono al limite).
- Taratura (25.000 iterazioni, T0 = 1500): ~0,4 s sul Mac, previsto 1–2 s sul telefono →
  nell'interfaccia far girare il motore in un Web Worker con messaggio di attesa.
- I turni bloccati non vengono mai toccati; quelli violanti restano e generano avvisi.

## Note sull'interfaccia
- Ad ogni modifica: registra in cronologia → salva → `verifica()` → ridisegna tutto (DOM piccolo).
- Un turno aggiunto/modificato a mano diventa **bloccato** (Rigenera non lo tocca); si sblocca dal menu.
- Cambia persona: se l'altra lavora già quel giorno, i due turni si scambiano.
- Tabella della settimana e immagine: un turno con pausa (qualsiasi durata) si mostra in due pezzi,
  uno per riga ("8–13" / "14–20"); dopo il trattino c'è uno spazio invisibile per andare a capo.
- A settimana vuota gli avvisi non si mostrano (sarebbero solo "manca 1 persona" ovunque).
- Pagine = funzioni che restituiscono `{ intestazione, contenuto, barra }`; app.js le sceglie dall'indirizzo.
- Le pagine modificano i dati SOLO tramite stato.js: `modificaTurni`, `salvaRecord`, `aggiornaRecord`
  (questa parte dalla versione più recente del record). Tutto passa da una **coda**: un salvataggio alla volta.
- Annulla vale anche per le impostazioni: si registra com'era il record prima. Modifiche allo stesso
  campo entro 4 s (`chiave` uguale) = una sola voce (lettere di un nome, tocchi su +).
- Nei moduli i campi non ridisegnano la pagina (si perderebbe il campo attivo); solo aggiunte ed
  eliminazioni ridisegnano. I testi si salvano dopo 0,5 s di pausa e subito se l'app va in background.
- Nomi delle classi CSS: sempre specifici (un nome condiviso ha già tagliato la barra in basso).
- A dati vuoti: "Inizia" (negozio con 2 turni tipici → Impostazioni) oppure "Prova con dati di esempio".

## Note su condivisione e backup
- `navigator.share` funziona solo come risposta DIRETTA a un tocco (Safari è severo): il file va
  preparato PRIMA (anteprima dell'immagine; backup preparato all'apertura della pagina) e
  `condividiOScarica` chiamata dentro il gestore del clic.
- Nell'immagine niente esigenze/note personali (finisce in un gruppo): solo turni e giorni speciali.
  Gli orari non si accorciano mai: se non entrano vanno a capo dopo il trattino.
- Ripristino e "Cancella tutto" svuotano la cronologia di Annulla ma offrono un Annulla proprio
  (tengono da parte l'esportazione di prima). Il file di backup contiene già `meta.ultimoBackup`.
- Promemoria backup dopo 7 giorni (`GIORNI_PROMEMORIA_BACKUP`); "Più tardi" vale fino alla riapertura.
- Nei test nel browser: non usare un modulo importato prima di ricaricare la pagina (le sue Promise
  di IndexedDB non si risolvono più).

## Note sulla PWA
- Service worker: cache-first con `cache: 'reload'` all'installazione; niente skipWaiting automatico:
  la barra «Aggiorna» manda `{tipo:'aggiorna'}` e la pagina si ricarica su `controllerchange`.
- Attivo solo su HTTPS; in locale con `?sw=1`. Ogni file nuovo va in FILE_APP (test/pwa.test.js).
- Ogni pubblicazione: `npm run nuova-versione` (altrimenti i telefoni non si aggiornano).
- iPhone: l'app installata ha storage separato da Safari → spostare i dati con backup/ripristino.

## Note sulla guida
- guida.html usa ESATTAMENTE i testi dei pulsanti dell'app (es. «Prepara la settimana»):
  se cambi un pulsante, aggiorna anche la guida. Linguaggio semplice, passi numerati,
  nessun termine tecnico (backup = «copia di sicurezza»).

## Da chiedere alla responsabile (quando possibile)
Modelli di turno reali, persone necessarie per fascia (normale/punta), chi ha quali
competenze, monte ore e part-time, indisponibilità e preferenze, contratto collettivo
applicato (per i parametri di pausa e riposo). I dati reali vanno inseriti solo sul telefono.
