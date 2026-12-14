# Turni negozio

Web app per programmare i turni settimanali di un piccolo negozio, pensata per
essere usata dal telefono in pochi minuti.

- Funziona **offline** e si installa come icona sulla schermata Home.
- I dati restano **solo sul telefono** (nessun cloud, nessun account).
- Genera i turni rispettando copertura, monte ore, pause, riposi e competenze,
  e segnala con avvisi chiari quello che non si riesce a rispettare.

## Sviluppo

Requisiti: [Node.js](https://nodejs.org) 20 o superiore. Nessuna dipendenza da installare.

```bash
npm test         # esegue i test
npm run avvia    # server locale su http://localhost:8080
```

App online: https://gabryplata.github.io/gestionale-turni/ —
per pubblicare un aggiornamento vedi [docs/PUBBLICAZIONE.md](docs/PUBBLICAZIONE.md).

I dati di esempio sono inventati.
