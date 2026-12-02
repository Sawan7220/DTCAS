/**
 * channels.js
 * Wireless channel models & noise generators:
 * - AWGN
 * - Rayleigh Fading (unit average power E[|h|^2] = 1)
 * - Rician Fading (K-factor controlled LoS + diffuse, unit average power E[|h|^2] = 1)
 * - Correlated multi-branch channel vector generation via Cholesky factor L
 */

import { buildCorrelationCholesky, dbToLinear } from './math-utils.js';

const INV_SQRT2 = 1 / Math.SQRT2;

/**
 * Computes per-dimension Gaussian noise std sigma = sqrt(N0 / 2)
 * where Es = 1, Eb = 1 / k, and ebN0 = 10^(snrDb / 10).
 * @param {number} snrDb Eb/N0 in dB
 * @param {number} bitsPerSymbol k = log2(M)
 * @returns {number}
 */
export function computeNoiseSigma(snrDb, bitsPerSymbol) {
  const ebN0 = dbToLinear(snrDb);
  const n0 = 1 / (bitsPerSymbol * ebN0);
  return Math.sqrt(n0 / 2);
}

/**
 * Generates circularly symmetric complex AWGN sample n ~ CN(0, 2*sigma^2).
 */
export function sampleComplexNoise(randn, sigma) {
  return {
    re: randn() * sigma,
    im: randn() * sigma
  };
}

/**
 * Prepares a reusable channel branch sampler for given channel model, branch count,
 * Rician K-factor (linear), and branch correlation coefficient rho.
 */
export function createChannelSampler({
  channelModel = 'Rayleigh',
  branches = 1,
  ricianK = 3,
  correlation = 0,
  randn
}) {
  const n = Math.max(1, branches);
  const useCorr = n > 1 && Math.abs(correlation) > 1e-6;
  const L = useCorr ? buildCorrelationCholesky(n, correlation) : null;

  const K = Math.max(0, ricianK);
  const losAmp = channelModel === 'Rician' ? Math.sqrt(K / (K + 1)) : 0;
  const diffScale = channelModel === 'Rician' ? Math.sqrt(1 / (K + 1)) : 1;

  // Scratch buffers to avoid per-symbol allocation overhead in tight Monte Carlo loops
  const zRe = new Float64Array(n);
  const zIm = new Float64Array(n);
  const hOut = Array.from({ length: n }, () => ({ re: 1, im: 0 }));

  return function sampleChannelVector() {
    if (channelModel === 'AWGN') {
      for (let i = 0; i < n; i++) {
        hOut[i].re = 1;
        hOut[i].im = 0;
      }
      return hOut;
    }

    for (let i = 0; i < n; i++) {
      zRe[i] = randn() * INV_SQRT2;
      zIm[i] = randn() * INV_SQRT2;
    }

    if (useCorr) {
      for (let i = 0; i < n; i++) {
        let sumRe = 0;
        let sumIm = 0;
        const row = L[i];
        for (let j = 0; j <= i; j++) {
          sumRe += row[j] * zRe[j];
          sumIm += row[j] * zIm[j];
        }
        hOut[i].re = losAmp + diffScale * sumRe;
        hOut[i].im = diffScale * sumIm;
      }
    } else {
      for (let i = 0; i < n; i++) {
        hOut[i].re = losAmp + diffScale * zRe[i];
        hOut[i].im = diffScale * zIm[i];
      }
    }
    return hOut;
  };
}
