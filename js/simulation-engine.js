/**
 * simulation-engine.js
 * Pure JavaScript Monte Carlo wireless simulation engine (zero DOM dependencies).
 * Runs in both browser Web Workers and Node.js unit tests.
 */

import { computeNoiseSigma, createChannelSampler, sampleComplexNoise } from './channels.js';
import { applyPolarizationXpd, combineBranches, resolveDiversityConfig } from './diversity.js';
import {
  cAdd,
  cMul,
  cScale,
  computeBerConfidence,
  createGaussianGenerator,
  createRng,
  dbToLinear,
  linearToDb,
  theoreticalAwgnBer,
  theoreticalRayleighMrcBpskBer,
  theoreticalRayleighOutage
} from './math-utils.js';
import { processAlamoutiPair } from './mimo.js';
import {
  MODULATION_META,
  countErrors,
  demodulateSymbols,
  generateBits,
  modulateBits
} from './modulation.js';

/**
 * Simulates a single SNR point using Monte Carlo trials.
 *
 * @param {Object} params
 * @param {number} params.snrDb Eb/N0 in dB
 * @param {'BPSK'|'QPSK'|'16-QAM'} params.modulation
 * @param {'AWGN'|'Rayleigh'|'Rician'} params.channelModel
 * @param {'None'|'Time'|'Frequency'|'Space'|'Polarization'|'MIMO'} params.technique
 * @param {'SC'|'EGC'|'MRC'} params.combining
 * @param {number} params.antennas 1, 2, or 4
 * @param {number} params.numBits Number of information bits
 * @param {number} params.ricianK Linear Rician K-factor
 * @param {number} params.correlation Branch correlation coefficient [0, 0.98]
 * @param {number} params.xpdDb Cross-polarization discrimination in dB (Polarization only)
 * @param {number} params.outageThresholdDb Target SNR threshold for outage probability (dB)
 * @param {number} params.seed Deterministic PRNG seed (ensures fair comparisons across techniques)
 * @param {number} params.maxSamples Number of constellation/waveform samples to retain for UI
 */
export function simulatePoint(params) {
  const {
    snrDb = 10,
    modulation = 'QPSK',
    channelModel = 'Rayleigh',
    technique = 'Space',
    combining = 'MRC',
    antennas = 2,
    numBits = 20000,
    ricianK = 3,
    correlation = 0,
    xpdDb = 3,
    outageThresholdDb = 5,
    seed = 42,
    maxSamples = 180
  } = params;

  const modMeta = MODULATION_META[modulation];
  if (!modMeta) throw new Error(`Invalid modulation: ${modulation}`);

  const divCfg = resolveDiversityConfig({
    technique,
    antennas,
    combining,
    correlation,
    xpdDb
  });

  const rng = createRng(seed);
  const randn = createGaussianGenerator(rng);

  const txBits = generateBits(numBits, modMeta.bitsPerSymbol, rng);
  const txSymbols = modulateBits(txBits, modulation);
  const numSymbols = txSymbols.length;

  const sigma = computeNoiseSigma(snrDb, modMeta.bitsPerSymbol);
  const sampleChannel = createChannelSampler({
    channelModel,
    branches: divCfg.branches,
    ricianK,
    correlation: divCfg.effectiveCorrelation,
    randn
  });

  const rxSymbols = new Array(numSymbols);
  const thresholdLinear = dbToLinear(outageThresholdDb);
  const avgEbN0Linear = dbToLinear(snrDb);
  let outageCount = 0;
  let sumEffGain2 = 0;
  let sumBranch0Gain2 = 0;

  const sampleConstellation = [];
  const sampleSignalTrace = [];
  const sampleStride = Math.max(1, Math.floor(numSymbols / maxSamples));

  if (divCfg.technique === 'MIMO') {
    const rxAnt = divCfg.rxAntennas;
    const totalPairs = Math.floor(numSymbols / 2);
    const hasOddTail = numSymbols % 2 === 1;

    for (let p = 0; p < totalPairs; p++) {
      const idx = p * 2;
      const s1 = txSymbols[idx];
      const s2 = txSymbols[idx + 1];
      const hVec = sampleChannel();
      const noiseSlots = Array.from({ length: rxAnt }, () => [
        sampleComplexNoise(randn, sigma),
        sampleComplexNoise(randn, sigma)
      ]);

      const res = processAlamoutiPair(s1, s2, hVec, noiseSlots, rxAnt);
      rxSymbols[idx] = res.s1Hat;
      rxSymbols[idx + 1] = res.s2Hat;

      const instSnr = res.effGain2 * avgEbN0Linear;
      if (instSnr < thresholdLinear) outageCount += 2;
      sumEffGain2 += res.effGain2 * 2;
      sumBranch0Gain2 += (hVec[0].re * hVec[0].re + hVec[0].im * hVec[0].im) * 2;

      if (idx % sampleStride === 0 && sampleConstellation.length < maxSamples) {
        sampleConstellation.push({ re: res.s1Hat.re, im: res.s1Hat.im, txRe: s1.re, txIm: s1.im });
        sampleSignalTrace.push({
          idx,
          rawGainDb: linearToDb(hVec[0].re * hVec[0].re + hVec[0].im * hVec[0].im),
          combinedGainDb: linearToDb(res.effGain2)
        });
      }
    }

    if (hasOddTail) {
      // Last single symbol uses first antenna pair with equal Alamouti power split
      const last = numSymbols - 1;
      const sLast = txSymbols[last];
      const hVec = sampleChannel();
      const nLast = Array.from({ length: rxAnt }, () => [
        sampleComplexNoise(randn, sigma),
        sampleComplexNoise(randn, sigma)
      ]);
      const res = processAlamoutiPair(sLast, { re: 0, im: 0 }, hVec, nLast, rxAnt);
      rxSymbols[last] = res.s1Hat;
      if (res.effGain2 * avgEbN0Linear < thresholdLinear) outageCount += 1;
      sumEffGain2 += res.effGain2;
      sumBranch0Gain2 += hVec[0].re * hVec[0].re + hVec[0].im * hVec[0].im;
    }
  } else {
    const N = divCfg.branches;
    const y = new Array(N);

    for (let i = 0; i < numSymbols; i++) {
      const s = txSymbols[i];
      let hVec = sampleChannel();
      if (divCfg.technique === 'Polarization') {
        hVec = applyPolarizationXpd(hVec, xpdDb);
      }

      const scaledS = divCfg.txScale === 1 ? s : cScale(s, divCfg.txScale);
      for (let b = 0; b < N; b++) {
        const noise = sampleComplexNoise(randn, sigma);
        y[b] = cAdd(cMul(hVec[b], scaledS), noise);
      }

      const combined = combineBranches(y, hVec, divCfg.combining, divCfg.txScale);
      rxSymbols[i] = combined.equalized;

      const instSnr = combined.effGain2 * avgEbN0Linear;
      if (instSnr < thresholdLinear) outageCount++;
      sumEffGain2 += combined.effGain2;
      sumBranch0Gain2 += combined.branchPowers[0];

      if (i % sampleStride === 0 && sampleConstellation.length < maxSamples) {
        sampleConstellation.push({
          re: combined.equalized.re,
          im: combined.equalized.im,
          txRe: s.re,
          txIm: s.im
        });
        sampleSignalTrace.push({
          idx: i,
          rawGainDb: linearToDb(Math.max(combined.branchPowers[0], 1e-9)),
          combinedGainDb: linearToDb(Math.max(combined.effGain2, 1e-9))
        });
      }
    }
  }

  const rxBits = demodulateSymbols(rxSymbols, modulation);
  const { bitErrors, symbolErrors, totalBits, totalSymbols } = countErrors(
    txBits,
    rxBits,
    modMeta.bitsPerSymbol
  );

  const berStats = computeBerConfidence(bitErrors, totalBits);
  const serStats = computeBerConfidence(symbolErrors, totalSymbols);
  const outageProbability = outageCount / numSymbols;
  const avgEffectiveGain = sumEffGain2 / numSymbols;
  const avgBranch0Gain = sumBranch0Gain2 / numSymbols;
  const effectiveSnrDb = snrDb + linearToDb(Math.max(avgEffectiveGain, 1e-12));

  // Reference theoretical BER where closed-form exists
  let theoreticalBer = null;
  if (channelModel === 'AWGN' && (divCfg.technique === 'None' || divCfg.technique === 'Time' || divCfg.technique === 'Frequency' || divCfg.technique === 'MIMO' || divCfg.branches === 1)) {
    theoreticalBer = theoreticalAwgnBer(snrDb, modulation);
  } else if (
    channelModel === 'Rayleigh' &&
    modulation === 'BPSK' &&
    correlation === 0 &&
    (divCfg.technique === 'None' || (divCfg.technique === 'Space' && (divCfg.combining === 'MRC' || divCfg.combining === 'None')))
  ) {
    theoreticalBer = theoreticalRayleighMrcBpskBer(snrDb, divCfg.branches);
  }

  return {
    snrDb,
    modulation,
    channelModel,
    technique: divCfg.technique,
    combining: divCfg.combining,
    antennas,
    branches: divCfg.branches,
    rateFactor: divCfg.rateFactor,
    ricianK,
    correlation,
    xpdDb: divCfg.technique === 'Polarization' ? xpdDb : null,
    outageThresholdDb,
    totalBits,
    totalSymbols,
    bitErrors,
    symbolErrors,
    ber: berStats.ber,
    berCiLow: berStats.ciLow,
    berCiHigh: berStats.ciHigh,
    berUpperBound95: berStats.upperBound95,
    zeroBitErrors: berStats.zeroErrors,
    ser: serStats.ber,
    serUpperBound95: serStats.upperBound95,
    zeroSymbolErrors: serStats.zeroErrors,
    outageProbability,
    theoreticalOutage:
      channelModel === 'Rayleigh' && correlation === 0 && (divCfg.technique === 'Space' || divCfg.technique === 'None')
        ? theoreticalRayleighOutage(
            snrDb,
            outageThresholdDb,
            divCfg.branches,
            divCfg.combining === 'SC' ? 'SC' : 'MRC'
          )
        : null,
    avgEffectiveGain,
    avgBranch0Gain,
    effectiveSnrDb,
    diversityGainDb: linearToDb(Math.max(avgEffectiveGain, 1e-12)),
    theoreticalBer,
    summary: divCfg.summary,
    sampleConstellation,
    sampleSignalTrace
  };
}

/**
 * Runs a full SNR sweep from snrStart to snrEnd (inclusive) for one configuration.
 * Supports progress reporting and cancellation callback.
 */
export function simulateSweep(config, { onProgress, shouldCancel } = {}) {
  const snrStart = config.snrStart ?? 0;
  const snrEnd = config.snrEnd ?? 20;
  const snrStep = config.snrStep ?? 2;
  const baseSeed = config.seed ?? 1337;

  const snrPoints = [];
  for (let s = snrStart; s <= snrEnd + 1e-9; s += snrStep) {
    snrPoints.push(Number(s.toFixed(2)));
  }

  const points = [];
  for (let idx = 0; idx < snrPoints.length; idx++) {
    if (shouldCancel && shouldCancel()) {
      return { cancelled: true, points, config };
    }
    const snrDb = snrPoints[idx];
    const pointResult = simulatePoint({
      ...config,
      snrDb,
      seed: baseSeed + idx * 7919
    });
    points.push(pointResult);
    if (onProgress) {
      onProgress({
        completed: idx + 1,
        total: snrPoints.length,
        percent: Math.round(((idx + 1) / snrPoints.length) * 100),
        latestPoint: pointResult
      });
    }
  }

  return {
    cancelled: false,
    timestamp: new Date().toISOString(),
    config,
    points
  };
}
