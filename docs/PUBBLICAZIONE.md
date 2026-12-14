# Pubblicare e aggiornare l'app

Guida per lo sviluppatore. L'app è online su
**https://gabryplata.github.io/gestionale-turni/**, pubblicata con GitHub Pages
dal ramo `main` del repository pubblico `GabryPlata/gestionale-turni`.

Online c'è **solo il programma**. I dati (dipendenti, turni…) restano nel
telefono della responsabile, in IndexedDB, e non passano mai da GitHub.

---

## 1. Come funziona

```
  Mac (codice)  ──git push──▶  GitHub (repository)  ──Pages──▶  sito HTTPS
                                                                  │
                                         telefono: app installata ◀┘
                                         (service worker + dati in IndexedDB)
```

- **GitHub Pages** ricostruisce il sito a ogni `git push` su `main`, in circa un minuto.
- Il **service worker** (`sw.js`) salva sul telefono tutti i file dell'app, così l'app
  funziona anche senza internet.
- Il telefono capisce che c'è una versione nuova **solo se `sw.js` cambia**. Per questo
  ogni pubblicazione aumenta il numero di versione (`npm run nuova-versione`), che sta
  dentro `sw.js`.
- Quando la versione nuova è pronta, l'app mostra **«È pronta una nuova versione — Aggiorna»**.
  La responsabile tocca, l'app salva quello che stava scrivendo e si ricarica. Non si
  aggiorna mai da sola mentre lei lavora.

## 2. Pubblicare un aggiornamento

1. **Prova in locale**
   ```bash
   npm test          # tutti i test devono passare
   npm run avvia     # poi apri http://localhost:8080 (o l'indirizzo per il telefono)
   ```
2. **Hai aggiunto un file nuovo** (es. `js/ui/nuova-pagina.js`)? Aggiungilo all'elenco
   `FILE_APP` in `sw.js`. Se te ne dimentichi te lo dice `npm test`: senza quel file
   l'app offline si romperebbe.
3. **Aumenta la versione**
   ```bash
   npm run nuova-versione             # 1.0.0 → 1.0.1  correzioni
   npm run nuova-versione -- minore   # 1.0.1 → 1.1.0  funzioni nuove
   ```
   Lo script cambia insieme `js/versione.js` e `sw.js`, che devono restare uguali
   (anche questo lo controlla un test).
4. **Salva e pubblica**
   ```bash
   git add -A
   git commit -m "Descrizione in italiano di cosa cambia"
   git push
   ```
5. **Controlla che il sito sia stato ricostruito**
   ```bash
   gh api repos/GabryPlata/gestionale-turni/pages/builds/latest --jq '.status'
   ```
   Deve dire `built`. Si vede anche dal sito di GitHub: scheda *Actions* del repository.
6. **Sul telefono**: apri l'app. L'aggiornamento viene cercato all'apertura e ogni volta
   che l'app torna in primo piano. Se la barra non compare subito, chiudi l'app del tutto
   e riaprila. La versione in uso si legge in fondo a *Impostazioni*.

## 3. Se cambi la forma dei dati

Esempi: un campo nuovo nei dipendenti, un dato salvato in modo diverso. Sul telefono ci
sono dati salvati con la forma vecchia, che vanno trasformati.

1. Aumenta `VERSIONE_DATI` in `js/modello/schema.js`.
2. In `js/modello/migrazioni.js` aggiungi la funzione che porta i dati dalla versione
   vecchia alla nuova. Nel file c'è un esempio.
3. Aggiungi un test in `test/migrazioni.test.js`, con dati della forma vecchia.
4. Prima di pubblicare, fai fare un **backup** alla responsabile (Impostazioni ›
   Backup dei dati).

La migrazione si applica da sola all'avvio dell'app e quando si ripristina un backup
vecchio. Un backup fatto con una versione **più nuova** dell'app viene rifiutato con un
messaggio chiaro.

## 4. Provare il service worker sul Mac

Sul server di sviluppo il service worker è **spento**: altrimenti vedresti sempre i
file vecchi salvati in cache. Per provarlo:

1. Apri `http://localhost:8080/?sw=1`.
2. Per simulare un aggiornamento: `npm run nuova-versione`, poi in Chrome
   *Strumenti per sviluppatori › Application › Service workers › Update*.
   Deve comparire la barra «Aggiorna».
3. **Alla fine fai pulizia**: *Application › Storage › Clear site data*, oppure togli
   il service worker da *Service workers › Unregister*. Rimetti anche la versione di
   prima, se non stai pubblicando davvero.

## 5. Problemi comuni

| Problema | Cosa fare |
|---|---|
| Sul telefono non compare «Aggiorna» | Controlla che la build sia `built` e che la versione sia cambiata. Chiudi l'app del tutto e riaprila. |
| `git push` chiede una password o usa l'account sbagliato | Questo repository usa in locale `gh auth git-credential` con l'utente GabryPlata (`git config --local --get-regexp credential`). Controlla `gh auth status`: GabryPlata deve essere tra gli account collegati. |
| iPhone: l'app installata è vuota ma in Safari i dati c'erano | Su iPhone l'app installata ha dati separati da Safari. Fai un backup da Safari e ripristinalo nell'app installata. |
| Cambiare le icone | Modifica `strumenti/crea-icone.js`, poi `npm run crea-icone` e una nuova versione. |
| Condivisione su WhatsApp assente, solo download | Funziona solo su HTTPS (GitHub Pages). Via `http://192.168…` viene sempre scaricato il file. |

## 6. Da non fare mai

- Mettere **dati reali** (nomi, turni, backup) nel repository: è pubblico. I file
  `backup-*.json` e la cartella `dati-reali/` sono già esclusi da `.gitignore`.
- Cambiare la configurazione **globale** di Git: questo progetto usa nome, email e
  credenziali locali.
- Pubblicare senza aumentare la versione: i telefoni con l'app installata non
  riceverebbero l'aggiornamento.
