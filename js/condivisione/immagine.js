/**
 * IMMAGINE DEI TURNI per WhatsApp, disegnata su un <canvas>.
 * Riceve la tabella preparata da tabella-turni.js e restituisce un file PNG.
 *
 * Larga 1080 pixel (la misura che WhatsApp mostra bene senza ridurla troppo),
 * alta quanto serve per il numero di persone.
 */

const LARGHEZZA = 1080;
const MARGINE = 32;
const COLONNA_NOME = 200;
const ALTEZZA_TITOLO = 132;
const ALTEZZA_TESTA = 88;
const ALTEZZA_RIGA = 96;
const SPAZIO = 6;            // tra le celle
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

const COLORI = {
  sfondo: '#ffffff',
  testata: '#1e3a8a',
  testo: '#18181b',
  tenue: '#52525b',
  riposo: '#f4f4f5',
  chiuso: '#e4e4e7',
  righe: '#e4e4e7',
};

/** Rettangolo con angoli arrotondati (roundRect non c'è su tutti i telefoni). */
function rettangolo(ctx, x, y, l, a, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + l, y, x + l, y + a, r);
  ctx.arcTo(x + l, y + a, x, y + a, r);
  ctx.arcTo(x, y + a, x, y, r);
  ctx.arcTo(x, y, x + l, y, r);
  ctx.closePath();
  ctx.fill();
}

/**
 * Scrive un testo che stia in `larghezza`: prima riduce il carattere
 * (fino a `minimo`), poi, se `accorcia` è vero, lo accorcia con "…".
 * Gli orari NON si accorciano mai (un orario tagliato è un orario sbagliato).
 */
function testoCheSta(ctx, testo, x, y, larghezza, { dimensione, minimo = 18, peso = 700, accorcia = true }) {
  let d = dimensione;
  ctx.font = `${peso} ${d}px ${FONT}`;
  while (ctx.measureText(testo).width > larghezza && d > minimo) {
    d -= 1;
    ctx.font = `${peso} ${d}px ${FONT}`;
  }
  let t = testo;
  if (accorcia) {
    while (ctx.measureText(t).width > larghezza && t.length > 1) t = t.slice(0, -1);
    if (t !== testo) t = `${t.slice(0, -1)}…`;
  }
  ctx.fillText(t, x, y);
}

/**
 * Righe di testo di una cella. Un orario troppo largo (es. "8:30–13:30")
 * va a capo dopo il trattino: "8:30–" / "13:30".
 */
function righeDellaCella(ctx, testi, larghezza) {
  ctx.font = `700 26px ${FONT}`;
  return testi.flatMap((t) => {
    if (ctx.measureText(t).width <= larghezza || !t.includes('–')) return [t];
    const [da, a] = t.split('–');
    return [`${da}–`, a];
  });
}

/**
 * Disegna la tabella e restituisce { blob, canvas }.
 *   tabella      da tabellaTurni()
 *   aggiornatoIl data dell'immagine (scritta in fondo)
 */
export async function creaImmagineTurni(tabella, aggiornatoIl = new Date()) {
  const colonnaGiorno = (LARGHEZZA - 2 * MARGINE - COLONNA_NOME) / 7;
  const altezzaNote = tabella.note.length ? 24 + tabella.note.length * 40 : 0;
  const altezza = ALTEZZA_TITOLO + ALTEZZA_TESTA + tabella.righe.length * ALTEZZA_RIGA
    + altezzaNote + 70 + MARGINE;

  const canvas = document.createElement('canvas');
  canvas.width = LARGHEZZA;
  canvas.height = altezza;
  const ctx = canvas.getContext('2d');
  ctx.textBaseline = 'middle';

  // Sfondo e titolo
  ctx.fillStyle = COLORI.sfondo;
  ctx.fillRect(0, 0, LARGHEZZA, altezza);
  ctx.fillStyle = COLORI.testata;
  ctx.fillRect(0, 0, LARGHEZZA, ALTEZZA_TITOLO - 20);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  testoCheSta(ctx, tabella.titolo, MARGINE, (ALTEZZA_TITOLO - 20) / 2, LARGHEZZA - 2 * MARGINE, { dimensione: 46 });

  // Intestazione dei giorni
  const xGiorno = (g) => MARGINE + COLONNA_NOME + g * colonnaGiorno;
  let y = ALTEZZA_TITOLO;
  ctx.textAlign = 'center';
  tabella.giorni.forEach((giorno, g) => {
    const centro = xGiorno(g) + colonnaGiorno / 2;
    ctx.fillStyle = giorno.chiuso ? COLORI.tenue : COLORI.testo;
    ctx.font = `600 26px ${FONT}`;
    ctx.fillText(giorno.nome, centro, y + 24);
    ctx.font = `800 34px ${FONT}`;
    ctx.fillText(String(giorno.numero), centro, y + 60);
  });
  y += ALTEZZA_TESTA;

  // Righe delle persone
  for (const riga of tabella.righe) {
    // Nome con pallino colorato
    ctx.fillStyle = riga.colore;
    ctx.beginPath();
    ctx.arc(MARGINE + 12, y + ALTEZZA_RIGA / 2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORI.testo;
    ctx.textAlign = 'left';
    testoCheSta(ctx, riga.nome, MARGINE + 32, y + ALTEZZA_RIGA / 2, COLONNA_NOME - 40, { dimensione: 30, minimo: 24 });

    // Celle dei giorni
    riga.celle.forEach((cella, g) => {
      const x = xGiorno(g) + SPAZIO / 2;
      const l = colonnaGiorno - SPAZIO;
      const a = ALTEZZA_RIGA - SPAZIO;
      const chiuso = tabella.giorni[g].chiuso;
      ctx.fillStyle = cella ? riga.colore : chiuso ? COLORI.chiuso : COLORI.riposo;
      rettangolo(ctx, x, y + SPAZIO / 2, l, a, 12);

      ctx.textAlign = 'center';
      const centro = x + l / 2;
      if (cella) {
        ctx.fillStyle = '#ffffff';
        const righeTesto = righeDellaCella(ctx, cella.testi, l - 10);
        // Più righe = carattere più piccolo, per stare nell'altezza della cella.
        const dimensione = [30, 26, 22, 20][Math.min(righeTesto.length, 4) - 1];
        const passo = dimensione + 4;
        righeTesto.forEach((t, k) => {
          testoCheSta(ctx, t, centro, y + ALTEZZA_RIGA / 2 + (k - (righeTesto.length - 1) / 2) * passo, l - 10,
            { dimensione, minimo: 14, accorcia: false });
        });
      } else {
        ctx.fillStyle = COLORI.tenue;
        ctx.font = `500 20px ${FONT}`;
        ctx.fillText(chiuso ? 'chiuso' : 'riposo', centro, y + ALTEZZA_RIGA / 2);
      }
    });
    y += ALTEZZA_RIGA;
  }

  // Note sui giorni speciali
  ctx.textAlign = 'left';
  if (tabella.note.length) {
    y += 24;
    for (const nota of tabella.note) {
      ctx.fillStyle = '#9a3412';
      testoCheSta(ctx, `• ${nota}`, MARGINE, y + 18, LARGHEZZA - 2 * MARGINE, { dimensione: 28, peso: 600 });
      y += 40;
    }
  }

  // Piede: data di aggiornamento
  ctx.fillStyle = COLORI.tenue;
  ctx.font = `400 22px ${FONT}`;
  const quando = aggiornatoIl.toLocaleString('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  ctx.fillText(`Aggiornato il ${quando}`, MARGINE, altezza - MARGINE - 10);

  const blob = await new Promise((risolvi, rifiuta) => {
    canvas.toBlob((b) => (b ? risolvi(b) : rifiuta(new Error('Impossibile creare l\'immagine'))), 'image/png');
  });
  return { blob, canvas };
}
