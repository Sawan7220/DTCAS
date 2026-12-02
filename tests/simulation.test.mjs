import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeBerConfidence,
  theoreticalAwgnBer,
  theoreticalRayleighMrcBpskBer
} from '../js/math-utils.js';
import { combineBranches } from '../js/diversity.js';
import { processAlamoutiPair } from '../js/mimo.js';
import { simulatePoint, simulateSweep } from '../js/simulation-engine.js';
import { demodulateSymbols, modulateBits } from '../js/modulation.js';

test('1. AWGN BPSK BER matches theoretical Q(sqrt(2*Eb/N0))', () => {
  for (const snrDb of [2, 5, 8]) {
    const res = simulatePoint({
      snrDb,
      modulation: 'BPSK',
      channelModel: 'AWGN',
      technique: 'None',
      numBits: 120000,
      seed: 101 + snrDb
    });
    const theo = theoreticalAwgnBer(snrDb, 'BPSK');
    const relErr = Math.abs(res.ber - theo) / theo;
    assert.ok(relErr < 0.12, `SNR=${snrDb}dB: sim=${res.ber}, theo=${theo}, relErr=${relErr}`);
  }
});

test('2. AWGN QPSK and 16-QAM BER match theoretical formulas', () => {
  const qpsk = simulatePoint({
    snrDb: 6,
    modulation: 'QPSK',
    channelModel: 'AWGN',
    technique: 'None',
    numBits: 120000,
    seed: 202
  });
  const qpskTheo = theoreticalAwgnBer(6, 'QPSK');
  assert.ok(Math.abs(qpsk.ber - qpskTheo) / qpskTheo < 0.12);

  const qam16 = simulatePoint({
    snrDb: 10,
    modulation: '16-QAM',
    channelModel: 'AWGN',
    technique: 'None',
    numBits: 120000,
    seed: 303
  });
  const qam16Theo = theoreticalAwgnBer(10, '16-QAM');
  assert.ok(Math.abs(qam16.ber - qam16Theo) / qam16Theo < 0.12);
});

test('3. Rayleigh SISO BPSK BER matches theoretical formula', () => {
  for (const snrDb of [4, 10, 14]) {
    const res = simulatePoint({
      snrDb,
      modulation: 'BPSK',
      channelModel: 'Rayleigh',
      technique: 'None',
      numBits: 100000,
      seed: 404 + snrDb
    });
    const theo = theoreticalRayleighMrcBpskBer(snrDb, 1);
    const relErr = Math.abs(res.ber - theo) / theo;
    assert.ok(relErr < 0.12, `Rayleigh SISO SNR=${snrDb}: sim=${res.ber}, theo=${theo}`);
  }
});

test('4. Rayleigh Space MRC (2 & 4 antennas) matches exact theoretical MRC formula', () => {
  const mrc2 = simulatePoint({
    snrDb: 8,
    modulation: 'BPSK',
    channelModel: 'Rayleigh',
    technique: 'Space',
    combining: 'MRC',
    antennas: 2,
    numBits: 120000,
    seed: 505
  });
  const theo2 = theoreticalRayleighMrcBpskBer(8, 2);
  assert.ok(Math.abs(mrc2.ber - theo2) / theo2 < 0.15, `MRC2 sim=${mrc2.ber}, theo=${theo2}`);

  const mrc4 = simulatePoint({
    snrDb: 4,
    modulation: 'BPSK',
    channelModel: 'Rayleigh',
    technique: 'Space',
    combining: 'MRC',
    antennas: 4,
    numBits: 140000,
    seed: 606
  });
  const theo4 = theoreticalRayleighMrcBpskBer(4, 4);
  assert.ok(Math.abs(mrc4.ber - theo4) / theo4 < 0.18, `MRC4 sim=${mrc4.ber}, theo=${theo4}`);
});

test('5. SNR increase reduces BER across sweep', () => {
  const sweep = simulateSweep({
    snrStart: 0,
    snrEnd: 16,
    snrStep: 4,
    modulation: 'QPSK',
    channelModel: 'Rayleigh',
    technique: 'Space',
    combining: 'MRC',
    antennas: 2,
    numBits: 30000,
    seed: 707
  });
  assert.equal(sweep.cancelled, false);
  for (let i = 1; i < sweep.points.length; i++) {
    assert.ok(
      sweep.points[i].ber <= sweep.points[i - 1].ber,
      `Expected BER to decrease with SNR: ${sweep.points[i - 1].ber} -> ${sweep.points[i].ber}`
    );
  }
});

test('6. Independent diversity branches outperform SISO in Rayleigh fading', () => {
  const common = { snrDb: 12, modulation: 'QPSK', channelModel: 'Rayleigh', numBits: 40000, seed: 808 };
  const siso = simulatePoint({ ...common, technique: 'None', antennas: 1 });
  const space2 = simulatePoint({ ...common, technique: 'Space', combining: 'MRC', antennas: 2 });
  const space4 = simulatePoint({ ...common, technique: 'Space', combining: 'MRC', antennas: 4 });
  const time2 = simulatePoint({ ...common, technique: 'Time', combining: 'MRC', antennas: 2 });
  const freq2 = simulatePoint({ ...common, technique: 'Frequency', combining: 'MRC', antennas: 2 });
  const pol = simulatePoint({ ...common, technique: 'Polarization', combining: 'MRC', xpdDb: 2 });
  const mimo2x1 = simulatePoint({ ...common, technique: 'MIMO', antennas: 2 });

  assert.ok(space2.ber < siso.ber);
  assert.ok(space4.ber <= space2.ber);
  assert.ok(time2.ber < siso.ber);
  assert.ok(freq2.ber < siso.ber);
  assert.ok(pol.ber < siso.ber);
  assert.ok(mimo2x1.ber < siso.ber);
});

test('7. MRC and SC mathematical branch combining invariants', () => {
  const h = [
    { re: 0.6, im: 0.8 }, // |h0|^2 = 1.0
    { re: 1.5, im: 0.0 }  // |h1|^2 = 2.25
  ];
  const x = { re: -1, im: 0 };
  const y = [
    { re: -0.6, im: -0.8 },
    { re: -1.5, im: 0.0 }
  ];

  const sc = combineBranches(y, h, 'SC', 1);
  assert.equal(sc.selectedBranch, 1);
  assert.ok(Math.abs(sc.effGain2 - 2.25) < 1e-12);
  assert.ok(Math.abs(sc.equalized.re - (-1)) < 1e-12);

  const mrc = combineBranches(y, h, 'MRC', 1);
  // gamma_MRC = gamma_1 + gamma_2 = 1.0 + 2.25 = 3.25
  assert.ok(Math.abs(mrc.effGain2 - 3.25) < 1e-12);
  assert.ok(Math.abs(mrc.equalized.re - (-1)) < 1e-12);
  assert.ok(Math.abs(mrc.equalized.im) < 1e-12);
});

test('8. Alamouti 2x1 and 2x2 decoding recovers symbols exactly without noise', () => {
  const s1 = { re: 3 / Math.sqrt(10), im: -1 / Math.sqrt(10) };
  const s2 = { re: -1 / Math.sqrt(10), im: 3 / Math.sqrt(10) };
  const h2x1 = [
    { re: 0.7, im: -0.4 },
    { re: -0.3, im: 0.9 }
  ];
  const zeroNoise1 = [[{ re: 0, im: 0 }, { re: 0, im: 0 }]];
  const res2x1 = processAlamoutiPair(s1, s2, h2x1, zeroNoise1, 1);
  assert.ok(Math.hypot(res2x1.s1Hat.re - s1.re, res2x1.s1Hat.im - s1.im) < 1e-12);
  assert.ok(Math.hypot(res2x1.s2Hat.re - s2.re, res2x1.s2Hat.im - s2.im) < 1e-12);

  const h2x2 = [
    { re: 0.5, im: 0.2 },
    { re: -0.8, im: 0.1 },
    { re: 0.3, im: -0.7 },
    { re: 0.6, im: 0.6 }
  ];
  const zeroNoise2 = [
    [{ re: 0, im: 0 }, { re: 0, im: 0 }],
    [{ re: 0, im: 0 }, { re: 0, im: 0 }]
  ];
  const res2x2 = processAlamoutiPair(s1, s2, h2x2, zeroNoise2, 2);
  assert.ok(Math.hypot(res2x2.s1Hat.re - s1.re, res2x2.s1Hat.im - s1.im) < 1e-12);
  assert.ok(Math.hypot(res2x2.s2Hat.re - s2.re, res2x2.s2Hat.im - s2.im) < 1e-12);
});

test('9. Rician K-factor transitions from Rayleigh (K=0) toward AWGN (large K)', () => {
  const k0 = simulatePoint({
    snrDb: 10,
    modulation: 'BPSK',
    channelModel: 'Rician',
    ricianK: 0,
    technique: 'None',
    numBits: 60000,
    seed: 909
  });
  const ray = simulatePoint({
    snrDb: 10,
    modulation: 'BPSK',
    channelModel: 'Rayleigh',
    technique: 'None',
    numBits: 60000,
    seed: 909
  });
  assert.ok(Math.abs(k0.ber - ray.ber) < 1e-12);

  const kHigh = simulatePoint({
    snrDb: 10,
    modulation: 'BPSK',
    channelModel: 'Rician',
    ricianK: 100,
    technique: 'None',
    numBits: 60000,
    seed: 910
  });
  assert.ok(kHigh.ber < ray.ber * 0.1);
});

test('10. Channel correlation degrades diversity performance vs independent branches', () => {
  const uncorr = simulatePoint({
    snrDb: 12,
    modulation: 'QPSK',
    channelModel: 'Rayleigh',
    technique: 'Space',
    combining: 'MRC',
    antennas: 4,
    correlation: 0,
    numBits: 50000,
    seed: 1010
  });
  const corr = simulatePoint({
    snrDb: 12,
    modulation: 'QPSK',
    channelModel: 'Rayleigh',
    technique: 'Space',
    combining: 'MRC',
    antennas: 4,
    correlation: 0.9,
    numBits: 50000,
    seed: 1010
  });
  assert.ok(corr.ber > uncorr.ber);
});

test('11. Zero-error runs report Rule-of-Three 95% upper bound instead of claiming true BER=0', () => {
  const stats = computeBerConfidence(0, 10000);
  assert.equal(stats.zeroErrors, true);
  assert.ok(Math.abs(stats.upperBound95 - 3 / 10000) < 1e-12);

  const highSnr = simulatePoint({
    snrDb: 25,
    modulation: 'BPSK',
    channelModel: 'AWGN',
    technique: 'None',
    numBits: 10000,
    seed: 1111
  });
  assert.equal(highSnr.zeroBitErrors, true);
  assert.ok(highSnr.berUpperBound95 > 0);
});

test('12. Bit->Modulation->Demodulation round-trip is lossless for BPSK, QPSK, 16-QAM', () => {
  const bits = new Uint8Array([0, 1, 1, 0, 0, 0, 1, 1, 1, 0, 0, 1, 0, 1, 1, 1]);
  for (const mod of ['BPSK', 'QPSK', '16-QAM']) {
    const syms = modulateBits(bits, mod);
    const out = demodulateSymbols(syms, mod);
    assert.deepEqual(Array.from(out), Array.from(bits), `Round-trip failed for ${mod}`);
  }
});
