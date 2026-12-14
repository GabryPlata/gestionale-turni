/**
 * Genera le icone dell'app (PNG) nella cartella icone/, senza librerie esterne.
 *
 * Avvio:  npm run crea-icone
 *
 * Disegno: un calendario bianco su sfondo blu, con dei quadratini colorati
 * (i colori delle persone) come fossero i turni della settimana.
 *
 * Come funziona, in breve:
 * - per ogni pixel si calcola il colore con una funzione matematica (forme
 *   geometriche: rettangoli arrotondati);
 * - per avere bordi morbidi ogni pixel viene "campionato" 4×4 volte e si fa la media;
 * - i pixel vengono poi impacchettati nel formato PNG con zlib (incluso in Node).
 */

import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const CARTELLA = join(dirname(fileURLToPath(import.meta.url)), '..', 'icone');

// ---------------------------------------------------------------- Colori

const esadecimale = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
const BLU = esadecimale('#1e3a8a');
const BIANCO = esadecimale('#ffffff');
const TESTA = esadecimale('#93c5fd');
const VUOTO = esadecimale('#e4e4e7');
const TRASPARENTE = [0, 0, 0, 0];
// Stessi colori delle persone (js/modello/schema.js); null = riposo.
const GRIGLIA = [
  ['#2563eb', '#dc2626', null],
  ['#15803d', null, '#9333ea'],
  [null, '#c2410c', '#0e7490'],
].map((riga) => riga.map((c) => (c ? esadecimale(c) : VUOTO)));

// ---------------------------------------------------------------- Forme

/** Il punto (x, y) è dentro un rettangolo arrotondato? Coordinate da 0 a 1. */
function dentro(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

/**
 * Colore di un punto dell'icona.
 *   pieno     true = sfondo su tutto il quadrato (iPhone e icone "maskable")
 *   scala     quanto è grande il disegno (le icone maskable vengono ritagliate
 *             a cerchio da Android: il disegno deve stare nell'80% centrale)
 */
function coloreIn(x, y, { pieno, scala }) {
  // Sfondo
  const sfondo = pieno || dentro(x, y, 0, 0, 1, 1, 0.22);
  if (!sfondo) return TRASPARENTE;

  // Il calendario si disegna in coordinate "ridotte" attorno al centro.
  const u = (x - 0.5) / scala + 0.5;
  const v = (y - 0.5) / scala + 0.5;

  if (dentro(u, v, 0.17, 0.2, 0.83, 0.84, 0.07)) {
    if (v < 0.33) return TESTA; // intestazione del calendario
    // Griglia 3×3 di "turni", centrata nella parte bianca
    const x0 = 0.26; const y0 = 0.4; const passoX = 0.17; const passoY = 0.145;
    const larghezza = 0.14; const altezza = 0.12;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const a = x0 + c * passoX; const b = y0 + r * passoY;
        if (dentro(u, v, a, b, a + larghezza, b + altezza, 0.025)) return GRIGLIA[r][c];
      }
    }
    return BIANCO;
  }
  // Due "anelli" del calendario
  for (const ax of [0.33, 0.67]) {
    if (dentro(u, v, ax - 0.03, 0.14, ax + 0.03, 0.27, 0.03)) return BIANCO;
  }
  return BLU;
}

// ---------------------------------------------------------------- Disegno con bordi morbidi

function disegna(lato, opzioni) {
  const pixel = Buffer.alloc(lato * lato * 4);
  const campioni = 4;
  for (let py = 0; py < lato; py++) {
    for (let px = 0; px < lato; px++) {
      const somma = [0, 0, 0, 0];
      for (let sy = 0; sy < campioni; sy++) {
        for (let sx = 0; sx < campioni; sx++) {
          const c = coloreIn((px + (sx + 0.5) / campioni) / lato, (py + (sy + 0.5) / campioni) / lato, opzioni);
          // Media "pesata" sulla trasparenza, così i bordi non diventano scuri.
          somma[0] += c[0] * c[3]; somma[1] += c[1] * c[3]; somma[2] += c[2] * c[3]; somma[3] += c[3];
        }
      }
      const i = (py * lato + px) * 4;
      const alfa = somma[3] / (campioni * campioni);
      pixel[i] = somma[3] ? Math.round(somma[0] / somma[3]) : 0;
      pixel[i + 1] = somma[3] ? Math.round(somma[1] / somma[3]) : 0;
      pixel[i + 2] = somma[3] ? Math.round(somma[2] / somma[3]) : 0;
      pixel[i + 3] = Math.round(alfa);
    }
  }
  return pixel;
}

// ---------------------------------------------------------------- Formato PNG

// Tabella per il CRC32, il "controllo" che ogni blocco PNG porta con sé.
const TABELLA_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(dati) {
  let c = 0xffffffff;
  for (const byte of dati) c = TABELLA_CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Un blocco PNG: lunghezza, tipo, dati, CRC. */
function blocco(tipo, dati) {
  const lunghezza = Buffer.alloc(4); lunghezza.writeUInt32BE(dati.length);
  const corpo = Buffer.concat([Buffer.from(tipo, 'ascii'), dati]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(corpo));
  return Buffer.concat([lunghezza, corpo, crc]);
}

function png(lato, pixel) {
  const intestazione = Buffer.alloc(13);
  intestazione.writeUInt32BE(lato, 0);
  intestazione.writeUInt32BE(lato, 4);
  intestazione[8] = 8;  // 8 bit per canale
  intestazione[9] = 6;  // RGBA
  // Ogni riga di pixel è preceduta da un byte "filtro" (0 = nessuno).
  const righe = Buffer.alloc(lato * (lato * 4 + 1));
  for (let y = 0; y < lato; y++) {
    righe[y * (lato * 4 + 1)] = 0;
    pixel.copy(righe, y * (lato * 4 + 1) + 1, y * lato * 4, (y + 1) * lato * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), // firma PNG
    blocco('IHDR', intestazione),
    blocco('IDAT', deflateSync(righe, { level: 9 })),
    blocco('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------- Le icone

const ICONE = [
  // nome file, lato, opzioni
  ['icona-192.png', 192, { pieno: false, scala: 1 }],          // Android, normale
  ['icona-512.png', 512, { pieno: false, scala: 1 }],
  ['icona-maskable-512.png', 512, { pieno: true, scala: 0.78 }], // Android, ritagliata dal sistema
  ['apple-touch-icon.png', 180, { pieno: true, scala: 0.9 }],    // iPhone (niente trasparenza)
  ['favicon-48.png', 48, { pieno: false, scala: 1 }],           // scheda del browser
];

mkdirSync(CARTELLA, { recursive: true });
for (const [nome, lato, opzioni] of ICONE) {
  writeFileSync(join(CARTELLA, nome), png(lato, disegna(lato, opzioni)));
  console.log(`icone/${nome}  (${lato}×${lato})`);
}
