/**
 * diversity.js
 * Combining algorithms (SC, EGC, MRC) and branch-level diversity models:
 * - No Diversity (SISO)
 * - Space Diversity (Receive SIMO with N=1, 2, 4)
 * - Time Diversity (L time-separated interleaved blocks, normalized total Tx energy)
 * - Frequency Diversity (L frequency sub-bands with coherence-controlled correlation)
 * - Polarization Diversity (2 orthogonal V/H branches with XPD and correlation)
 */

import { cAbs, cAbs2, cAdd, cConj, cDiv, cDivReal, cMul, dbToLinear } from './math-utils.js';

/**
 * Combines received branch signals y[i] = txScale * h[i] * x + n[i]
 * using Selection Combining (SC), Equal Gain Combining (EGC), or Maximum Ratio Combining (MRC).
 *
 * Returns:
 * - equalized: complex symbol estimate x_hat
 * - effGain2: effective instantaneous channel power gain |h_eff|^2 relative to input SNR
 *             (so instantaneous Eb/N0 = effGain2 * avgEbN0)
 * - selectedBranch: index of strongest branch (for SC diagnostics)
 * - branchPowers: array of |h[i]|^2 * txScale^2
 */
export function combineBranches(y, h, method = 'MRC', txScale = 1) {
  const N = y.length;
  const branchPowers = new Array(N);
  for (let i = 0; i < N; i++) {
    branchPowers[i] = cAbs2(h[i]) * txScale * txScale;
  }

  if (N === 1) {
    const hEff = { re: h[0].re * txScale, im: h[0].im * txScale };
    return {
      equalized: cDiv(y[0], hEff),
      effGain2: branchPowers[0],
      selectedBranch: 0,
      branchPowers
    };
  }

  if (method === 'SC') {
    let bestIdx = 0;
    let bestPow = branchPowers[0];
    for (let i = 1; i < N; i++) {
      if (branchPowers[i] > bestPow) {
        bestPow = branchPowers[i];
        bestIdx = i;
      }
    }
    const hBest = { re: h[bestIdx].re * txScale, im: h[bestIdx].im * txScale };
    return {
      equalized: cDiv(y[bestIdx], hBest),
      effGain2: bestPow,
      selectedBranch: bestIdx,
      branchPowers
    };
  }

  if (method === 'EGC') {
    let sumRe = 0;
    let sumIm = 0;
    let sumAmp = 0;
    for (let i = 0; i < N; i++) {
      const mag = cAbs(h[i]);
      if (mag > 1e-12) {
        // Co-phase weight w_i = h_i^* / |h_i|
        const w = { re: h[i].re / mag, im: -h[i].im / mag };
        const wy = cMul(w, y[i]);
        sumRe += wy.re;
        sumIm += wy.im;
        sumAmp += mag * txScale;
      }
    }
    const denom = Math.max(sumAmp, 1e-12);
    // Noise variance sums across N branches: var = N * N0 => effGain2 = (sum(|h_i|*txScale))^2 / N
    const effGain2 = (sumAmp * sumAmp) / N;
    return {
      equalized: { re: sumRe / denom, im: sumIm / denom },
      effGain2,
      selectedBranch: -1,
      branchPowers
    };
  }

  // Default: Maximum Ratio Combining (MRC)
  // w_i = (txScale * h_i)^*
  let numRe = 0;
  let numIm = 0;
  let totalPow = 0;
  for (let i = 0; i < N; i++) {
    const hScaled = { re: h[i].re * txScale, im: h[i].im * txScale };
    const prod = cMul(cConj(hScaled), y[i]);
    numRe += prod.re;
    numIm += prod.im;
    totalPow += branchPowers[i];
  }
  const safePow = Math.max(totalPow, 1e-12);
  return {
    equalized: { re: numRe / safePow, im: numIm / safePow },
    effGain2: totalPow,
    selectedBranch: -1,
    branchPowers
  };
}

/**
 * Applies Cross-Polarization Discrimination (XPD) scaling for Polarization Diversity (2 branches).
 * Branch 0 is co-polar (gain 1); Branch 1 is cross-polar attenuated by XPD (dB).
 * If preserveTotalMeanPower is true, scales both so average total captured power = 2 * E_s (or 1).
 * Here we keep branch 0 at unit mean power and scale branch 1 by 10^(-xpdDb/20) so realistic
 * XPD loss is directly visible relative to 2-antenna co-polarized spatial diversity.
 */
export function applyPolarizationXpd(h, xpdDb = 3) {
  const crossAmp = Math.sqrt(dbToLinear(-Math.max(0, xpdDb)));
  return [
    h[0],
    { re: h[1].re * crossAmp, im: h[1].im * crossAmp }
  ];
}

/**
 * Computes effective diversity configuration details (branch count, tx energy scaling, rate factor,
 * and documented modeling assumptions) for a given technique.
 */
export function resolveDiversityConfig({
  technique = 'Space',
  antennas = 2,
  combining = 'MRC',
  correlation = 0,
  xpdDb = 3
}) {
  switch (technique) {
    case 'None':
      return {
        technique: 'None',
        branches: 1,
        txScale: 1,
        rateFactor: 1,
        effectiveCorrelation: 0,
        combining: 'None',
        summary: 'Single-Input Single-Output (1 Tx, 1 Rx), no diversity.'
      };
    case 'Time': {
      const L = Math.max(2, antennas);
      return {
        technique: 'Time',
        branches: L,
        // Total transmitted symbol energy is conserved across L time repetitions:
        // each slot transmits with amplitude 1/sqrt(L), giving power 1/L per slot.
        txScale: 1 / Math.sqrt(L),
        rateFactor: 1 / L,
        effectiveCorrelation: correlation,
        combining,
        summary: `Repetition over L=${L} interleaved time blocks (rate 1/${L}, total Tx energy conserved).`
      };
    }
    case 'Frequency': {
      const L = Math.max(2, antennas);
      return {
        technique: 'Frequency',
        branches: L,
        txScale: 1 / Math.sqrt(L),
        rateFactor: 1 / L,
        effectiveCorrelation: correlation,
        combining,
        summary: `Transmission over L=${L} frequency sub-bands (rate 1/${L}, correlation ρ=${correlation.toFixed(2)}).`
      };
    }
    case 'Polarization':
      return {
        technique: 'Polarization',
        branches: 2,
        txScale: 1,
        rateFactor: 1,
        effectiveCorrelation: correlation,
        xpdDb,
        combining,
        summary: `Dual-polarized V/H receiver (2 branches, XPD=${xpdDb} dB, ρ=${correlation.toFixed(2)}).`
      };
    case 'MIMO': {
      // 2x1 Alamouti when antennas <= 2, 2x2 Alamouti when antennas >= 4
      const rxAntennas = antennas >= 4 ? 2 : 1;
      return {
        technique: 'MIMO',
        branches: 2 * rxAntennas,
        txAntennas: 2,
        rxAntennas,
        txScale: 1 / Math.SQRT2,
        rateFactor: 1,
        effectiveCorrelation: correlation,
        combining: 'Alamouti STBC',
        summary: `2×${rxAntennas} Alamouti Space-Time Block Coding (full rate 1, diversity order ${2 * rxAntennas}).`
      };
    }
    case 'Space':
    default:
      return {
        technique: 'Space',
        branches: Math.max(1, antennas),
        txScale: 1,
        rateFactor: 1,
        effectiveCorrelation: correlation,
        combining: antennas === 1 ? 'None' : combining,
        summary: `${Math.max(1, antennas)}-antenna Receive Space Diversity with ${antennas === 1 ? 'no combining' : combining}.`
      };
  }
}
