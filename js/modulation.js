/**
 * modulation.js
 * Digital modulation & demodulation with unit average symbol energy (Es = 1):
 * - BPSK  (k = 1 bit/symbol)
 * - QPSK  (k = 2 bits/symbol, Gray-coded)
 * - 16-QAM (k = 4 bits/symbol, Gray-coded square constellation)
 */

const INV_SQRT2 = 1 / Math.SQRT2;
const INV_SQRT10 = 1 / Math.sqrt(10);

export const MODULATION_META = {
  BPSK: { name: 'BPSK', bitsPerSymbol: 1, order: 2, avgSymbolEnergy: 1 },
  QPSK: { name: 'QPSK', bitsPerSymbol: 2, order: 4, avgSymbolEnergy: 1 },
  '16-QAM': { name: '16-QAM', bitsPerSymbol: 4, order: 16, avgSymbolEnergy: 1 }
};

/**
 * Generates random binary bits (Uint8Array of 0/1).
 * Pads to a multiple of bitsPerSymbol so symbol boundaries stay exact.
 */
export function generateBits(numBits, bitsPerSymbol = 1, rng = Math.random) {
  const paddedLength = Math.ceil(numBits / bitsPerSymbol) * bitsPerSymbol;
  const bits = new Uint8Array(paddedLength);
  for (let i = 0; i < paddedLength; i++) {
    bits[i] = rng() < 0.5 ? 0 : 1;
  }
  return bits;
}

/**
 * Maps two Gray-coded bits to 4-PAM amplitude {-3, -1, +1, +3} / sqrt(10).
 * 00 -> -3, 01 -> -1, 11 -> +1, 10 -> +3
 */
function pam4Map(b0, b1) {
  if (b0 === 0) {
    return (b1 === 0 ? -3 : -1) * INV_SQRT10;
  }
  return (b1 === 1 ? 1 : 3) * INV_SQRT10;
}

/**
 * Hard-decision demapping from equalized 4-PAM level back to 2 Gray-coded bits.
 */
function pam4Demap(val) {
  const scaled = val * Math.sqrt(10);
  if (scaled < -2) return [0, 0];
  if (scaled < 0) return [0, 1];
  if (scaled < 2) return [1, 1];
  return [1, 0];
}

/**
 * Modulates a Uint8Array of bits into an array of complex symbols { re, im }.
 */
export function modulateBits(bits, modulation) {
  const meta = MODULATION_META[modulation];
  if (!meta) throw new Error(`Unsupported modulation: ${modulation}`);
  const k = meta.bitsPerSymbol;
  const numSymbols = Math.floor(bits.length / k);
  const symbols = new Array(numSymbols);

  if (modulation === 'BPSK') {
    for (let i = 0; i < numSymbols; i++) {
      symbols[i] = { re: bits[i] === 0 ? 1 : -1, im: 0 };
    }
  } else if (modulation === 'QPSK') {
    for (let i = 0; i < numSymbols; i++) {
      const idx = i * 2;
      symbols[i] = {
        re: (bits[idx] === 0 ? 1 : -1) * INV_SQRT2,
        im: (bits[idx + 1] === 0 ? 1 : -1) * INV_SQRT2
      };
    }
  } else if (modulation === '16-QAM') {
    for (let i = 0; i < numSymbols; i++) {
      const idx = i * 4;
      symbols[i] = {
        re: pam4Map(bits[idx], bits[idx + 1]),
        im: pam4Map(bits[idx + 2], bits[idx + 3])
      };
    }
  }
  return symbols;
}

/**
 * Demodulates equalized complex symbols back into a Uint8Array of bits.
 */
export function demodulateSymbols(symbols, modulation) {
  const meta = MODULATION_META[modulation];
  if (!meta) throw new Error(`Unsupported modulation: ${modulation}`);
  const k = meta.bitsPerSymbol;
  const out = new Uint8Array(symbols.length * k);

  if (modulation === 'BPSK') {
    for (let i = 0; i < symbols.length; i++) {
      out[i] = symbols[i].re >= 0 ? 0 : 1;
    }
  } else if (modulation === 'QPSK') {
    for (let i = 0; i < symbols.length; i++) {
      const idx = i * 2;
      out[idx] = symbols[i].re >= 0 ? 0 : 1;
      out[idx + 1] = symbols[i].im >= 0 ? 0 : 1;
    }
  } else if (modulation === '16-QAM') {
    for (let i = 0; i < symbols.length; i++) {
      const idx = i * 4;
      const [i0, i1] = pam4Demap(symbols[i].re);
      const [q0, q1] = pam4Demap(symbols[i].im);
      out[idx] = i0;
      out[idx + 1] = i1;
      out[idx + 2] = q0;
      out[idx + 3] = q1;
    }
  }
  return out;
}

/**
 * Counts bit errors and symbol errors between transmitted and recovered bit arrays.
 */
export function countErrors(txBits, rxBits, bitsPerSymbol) {
  const totalBits = Math.min(txBits.length, rxBits.length);
  const totalSymbols = Math.floor(totalBits / bitsPerSymbol);
  let bitErrors = 0;
  let symbolErrors = 0;

  for (let s = 0; s < totalSymbols; s++) {
    let symErr = false;
    const base = s * bitsPerSymbol;
    for (let b = 0; b < bitsPerSymbol; b++) {
      if (txBits[base + b] !== rxBits[base + b]) {
        bitErrors++;
        symErr = true;
      }
    }
    if (symErr) symbolErrors++;
  }
  return { bitErrors, symbolErrors, totalBits, totalSymbols };
}

/**
 * Returns ideal constellation reference points for plotting.
 */
export function getConstellationPoints(modulation) {
  if (modulation === 'BPSK') {
    return [
      { re: 1, im: 0, label: '0' },
      { re: -1, im: 0, label: '1' }
    ];
  }
  if (modulation === 'QPSK') {
    return [
      { re: INV_SQRT2, im: INV_SQRT2, label: '00' },
      { re: -INV_SQRT2, im: INV_SQRT2, label: '10' },
      { re: -INV_SQRT2, im: -INV_SQRT2, label: '11' },
      { re: INV_SQRT2, im: -INV_SQRT2, label: '01' }
    ];
  }
  const pts = [];
  const levels = [
    { b: '00', v: -3 * INV_SQRT10 },
    { b: '01', v: -1 * INV_SQRT10 },
    { b: '11', v: 1 * INV_SQRT10 },
    { b: '10', v: 3 * INV_SQRT10 }
  ];
  for (const xi of levels) {
    for (const xq of levels) {
      pts.push({ re: xi.v, im: xq.v, label: xi.b + xq.b });
    }
  }
  return pts;
}
