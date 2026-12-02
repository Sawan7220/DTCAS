/**
 * math-utils.js
 * Core mathematical utilities: PRNG, Box-Muller Gaussian RNG, complex arithmetic,
 * error functions, theoretical BER/outage formulas, Cholesky decomposition,
 * and statistical confidence intervals.
 */

/**
 * Mulberry32 deterministic PRNG for reproducible Monte Carlo comparisons.
 * @param {number} seed
 * @returns {() => number} Uniform [0, 1) generator
 */
export function createRng(seed = Date.now()) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Box-Muller Gaussian sampler returning standard normal N(0, 1) pairs efficiently.
 * @param {() => number} rng
 */
export function createGaussianGenerator(rng = Math.random) {
  let spare = null;
  return function randn() {
    if (spare !== null) {
      const val = spare;
      spare = null;
      return val;
    }
    let u = 0;
    let v = 0;
    while (u <= 1e-12) u = rng();
    v = rng();
    const mag = Math.sqrt(-2.0 * Math.log(u));
    spare = mag * Math.sin(2.0 * Math.PI * v);
    return mag * Math.cos(2.0 * Math.PI * v);
  };
}

/** Complex number helpers */
export function cAdd(a, b) {
  return { re: a.re + b.re, im: a.im + b.im };
}

export function cSub(a, b) {
  return { re: a.re - b.re, im: a.im - b.im };
}

export function cMul(a, b) {
  return {
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re
  };
}

export function cConj(a) {
  return { re: a.re, im: -a.im };
}

export function cAbs2(a) {
  return a.re * a.re + a.im * a.im;
}

export function cAbs(a) {
  return Math.hypot(a.re, a.im);
}

export function cScale(a, s) {
  return { re: a.re * s, im: a.im * s };
}

export function cDivReal(a, d) {
  return { re: a.re / d, im: a.im / d };
}

export function cDiv(a, b) {
  const denom = b.re * b.re + b.im * b.im;
  if (denom < 1e-18) return { re: 0, im: 0 };
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom
  };
}

/**
 * Complementary error function erfc(x) using Abramowitz & Stegun 7.1.26 approximation
 * (max error < 1.5e-7).
 * @param {number} x
 * @returns {number}
 */
export function erfc(x) {
  if (x < 0) return 2 - erfc(-x);
  const t = 1 / (1 + 0.3275911 * x);
  const poly =
    t *
    (0.254829592 +
      t *
        (-0.284496736 +
          t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  return poly * Math.exp(-x * x);
}

/**
 * Standard normal tail probability Q(x) = 0.5 * erfc(x / sqrt(2)).
 * @param {number} x
 * @returns {number}
 */
export function qFunc(x) {
  return 0.5 * erfc(x / Math.SQRT2);
}

export function dbToLinear(db) {
  return Math.pow(10, db / 10);
}

export function linearToDb(val) {
  if (val <= 0) return -Infinity;
  return 10 * Math.log10(val);
}

/**
 * Binomial coefficient C(n, k).
 */
export function nCr(n, k) {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  let res = 1;
  for (let i = 1; i <= Math.min(k, n - k); i++) {
    res = (res * (n - i + 1)) / i;
  }
  return res;
}

/**
 * Cholesky decomposition of a symmetric positive-definite matrix A = L * L^T.
 * @param {number[][]} matrix
 * @returns {number[][]} Lower triangular matrix L
 */
export function cholesky(matrix) {
  const n = matrix.length;
  const L = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = 0;
      for (let k = 0; k < j; k++) {
        sum += L[i][k] * L[j][k];
      }
      if (i === j) {
        const diag = Math.max(matrix[i][i] - sum, 1e-12);
        L[i][j] = Math.sqrt(diag);
      } else {
        L[i][j] = (matrix[i][j] - sum) / L[j][j];
      }
    }
  }
  return L;
}

/**
 * Builds exponential correlation matrix R_{ij} = rho^|i-j| and returns Cholesky factor.
 * @param {number} n
 * @param {number} rho
 * @returns {number[][]}
 */
export function buildCorrelationCholesky(n, rho) {
  const clampedRho = Math.max(-0.98, Math.min(0.98, rho));
  const R = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (__, j) => Math.pow(clampedRho, Math.abs(i - j)))
  );
  return cholesky(R);
}

/**
 * Theoretical BER in AWGN for BPSK, QPSK, and Gray-coded 16-QAM vs Eb/N0 (dB).
 */
export function theoreticalAwgnBer(snrDb, modulation) {
  const ebN0 = dbToLinear(snrDb);
  if (modulation === 'BPSK' || modulation === 'QPSK') {
    return qFunc(Math.sqrt(2 * ebN0));
  }
  if (modulation === '16-QAM') {
    const a = Math.sqrt((2 * ebN0) / 5);
    return (3 / 8) * erfc(a) + (1 / 4) * erfc(3 * a) - (1 / 8) * erfc(5 * a);
  }
  return null;
}

/**
 * Theoretical BPSK BER in i.i.d. Rayleigh fading with N-branch MRC.
 * For N=1, reduces to 0.5 * (1 - sqrt(ebN0 / (1 + ebN0))).
 */
export function theoreticalRayleighMrcBpskBer(snrDb, branches = 1) {
  const ebN0 = dbToLinear(snrDb);
  const mu = Math.sqrt(ebN0 / (1 + ebN0));
  const p = (1 - mu) / 2;
  let sum = 0;
  for (let k = 0; k < branches; k++) {
    sum += nCr(branches - 1 + k, k) * Math.pow((1 + mu) / 2, k);
  }
  return Math.pow(p, branches) * sum;
}

/**
 * Theoretical Rayleigh outage probability P(gamma < gammaTh) for SC and MRC.
 * @param {number} avgSnrDb Average branch SNR in dB
 * @param {number} thresholdDb Outage threshold in dB
 * @param {number} branches N
 * @param {'SC'|'MRC'} combining
 */
export function theoreticalRayleighOutage(avgSnrDb, thresholdDb, branches = 1, combining = 'MRC') {
  const avgGamma = dbToLinear(avgSnrDb);
  const th = dbToLinear(thresholdDb);
  const ratio = th / avgGamma;
  if (combining === 'SC') {
    return Math.pow(1 - Math.exp(-ratio), branches);
  }
  let tailSum = 0;
  let term = 1;
  for (let k = 0; k < branches; k++) {
    if (k > 0) term *= ratio / k;
    tailSum += term;
  }
  return Math.max(0, Math.min(1, 1 - Math.exp(-ratio) * tailSum));
}

/**
 * Computes 95% Wilson score confidence interval & zero-error upper bound.
 * When errors === 0, uses Rule of Three (3 / n) as 95% upper bound.
 */
export function computeBerConfidence(errors, total) {
  if (total <= 0) {
    return { ber: null, ciLow: 0, ciHigh: 1, upperBound95: 1, zeroErrors: true };
  }
  if (errors === 0) {
    const upperBound95 = Math.min(1, 3 / total);
    return {
      ber: 0,
      ciLow: 0,
      ciHigh: upperBound95,
      upperBound95,
      zeroErrors: true
    };
  }
  const p = errors / total;
  const z = 1.96;
  const z2 = z * z;
  const denom = 1 + z2 / total;
  const center = (p + z2 / (2 * total)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total)) / denom;
  return {
    ber: p,
    ciLow: Math.max(0, center - margin),
    ciHigh: Math.min(1, center + margin),
    upperBound95: Math.min(1, center + margin),
    zeroErrors: false
  };
}
