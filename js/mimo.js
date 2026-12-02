/**
 * mimo.js
 * Alamouti Space-Time Block Coding (STBC) for 2×1 MISO and 2×2 MIMO.
 *
 * Alamouti 2-slot encoding matrix for symbol pair (s1, s2), scaled by 1/sqrt(2)
 * so total transmit power per time slot across the 2 Tx antennas equals Es = 1:
 *
 *   Slot 1: Tx1 ->  s1 / sqrt(2),   Tx2 ->  s2 / sqrt(2)
 *   Slot 2: Tx1 -> -s2* / sqrt(2),  Tx2 ->  s1* / sqrt(2)
 *
 * Quasi-static channel over 2 symbol intervals: h_{tx, rx} constant across slots 1 & 2.
 */

import { cAbs2, cAdd, cConj, cDivReal, cMul, cScale, cSub } from './math-utils.js';

const INV_SQRT2 = 1 / Math.SQRT2;

/**
 * Encodes a pair of complex symbols (s1, s2) into the 2×2 Alamouti STBC matrix.
 * Returns slot1: [tx1, tx2], slot2: [tx1, tx2] (with 1/sqrt(2) power normalization).
 */
export function encodeAlamoutiPair(s1, s2) {
  return {
    slot1: [cScale(s1, INV_SQRT2), cScale(s2, INV_SQRT2)],
    slot2: [cScale({ re: -s2.re, im: s2.im }, INV_SQRT2), cScale(cConj(s1), INV_SQRT2)]
  };
}

/**
 * Simulates one Alamouti pair (s1, s2) through a 2×rxAntennas channel.
 *
 * @param {{re:number, im:number}} s1
 * @param {{re:number, im:number}} s2
 * @param {Array<{re:number, im:number}>} hFlattened Channel coefficients length 2*rxAntennas:
 *        for rxAntennas=1: [h1, h2]
 *        for rxAntennas=2: [h11, h21, h12, h22] (Tx1->Rx1, Tx2->Rx1, Tx1->Rx2, Tx2->Rx2)
 * @param {Array<Array<{re:number, im:number}>>} noiseSlots noiseSlots[rx][slot] (slot 0 and 1)
 * @param {number} rxAntennas 1 or 2
 */
export function processAlamoutiPair(s1, s2, hFlattened, noiseSlots, rxAntennas = 1) {
  const encoded = encodeAlamoutiPair(s1, s2);
  let comb1 = { re: 0, im: 0 };
  let comb2 = { re: 0, im: 0 };
  let totalChannelPow = 0;

  const rxRecords = [];

  for (let rx = 0; rx < rxAntennas; rx++) {
    const h1 = hFlattened[rx * 2];
    const h2 = hFlattened[rx * 2 + 1];
    const n1 = noiseSlots[rx][0];
    const n2 = noiseSlots[rx][1];

    // r1 = h1 * tx1_slot1 + h2 * tx2_slot1 + n1
    const r1 = cAdd(
      cAdd(cMul(h1, encoded.slot1[0]), cMul(h2, encoded.slot1[1])),
      n1
    );
    // r2 = h1 * tx1_slot2 + h2 * tx2_slot2 + n2
    const r2 = cAdd(
      cAdd(cMul(h1, encoded.slot2[0]), cMul(h2, encoded.slot2[1])),
      n2
    );

    // Alamouti linear combiner:
    // s1_tilde = h1* r1 + h2 r2*
    // s2_tilde = h2* r1 - h1 r2*
    const r2Conj = cConj(r2);
    comb1 = cAdd(comb1, cAdd(cMul(cConj(h1), r1), cMul(h2, r2Conj)));
    comb2 = cAdd(comb2, cSub(cMul(cConj(h2), r1), cMul(h1, r2Conj)));

    totalChannelPow += cAbs2(h1) + cAbs2(h2);
    rxRecords.push({ r1, r2, h1, h2 });
  }

  // With 1/sqrt(2) Tx scaling, comb_i = (totalChannelPow / sqrt(2)) * s_i + noise_eff
  // where noise_eff has variance totalChannelPow * N0 => instantaneous SNR gain = totalChannelPow / 2
  const normFactor = Math.max(totalChannelPow * INV_SQRT2, 1e-12);
  const s1Hat = cDivReal(comb1, normFactor);
  const s2Hat = cDivReal(comb2, normFactor);
  const effGain2 = totalChannelPow * 0.5;

  return {
    s1Hat,
    s2Hat,
    effGain2,
    encoded,
    rxRecords
  };
}
