# DTCAS – Complete B.Tech Final-Year Project Report

---

## 1. Title Page

**Project Title:** DTCAS – Diversity Technique Comparison & Analysis System  
**Subtitle:** Interactive Simulation and Performance Evaluation of Wireless Communication Diversity Techniques  
**Program:** Bachelor of Technology (B.Tech) – Computer Science / Electronics & Communication Engineering  
**Technology Stack:** HTML5, CSS3, ES6+ JavaScript, Web Workers, Chart.js, jsPDF, LocalStorage, Node.js Unit Testing  

---

## 2. Abstract

Multipath propagation in wireless communication channels produces severe small-scale signal fading, causing single-antenna links (SISO) to suffer high Bit Error Rates (BER) and frequent communication outages. **DTCAS (Diversity Technique Comparison & Analysis System)** is an interactive, browser-based simulation and educational platform designed to analyze, visualize, and mathematically benchmark five primary diversity techniques: **Time Diversity**, **Frequency Diversity**, **Space Diversity** (Selection Combining, Equal Gain Combining, and Maximum Ratio Combining), **Polarization Diversity**, and **MIMO Alamouti Space-Time Block Coding ($2\times 1$ and $2\times 2$)**. Built with a modular ES6+ Monte Carlo digital signal processing engine running inside non-blocking Web Workers, DTCAS simulates BPSK, QPSK, and 16-QAM transmissions across AWGN, Rayleigh, and Rician channels with configurable branch correlation and statistical confidence bounds. All theoretical assertions are validated against analytical formulas through automated unit tests.

---

## 3. Introduction

Modern wireless standards—including 4G LTE, 5G New Radio, Wi-Fi 6/7, satellite links, and massive IoT—must deliver high reliability over hostile radio environments filled with reflectors and scatterers. Unlike AWGN wireline channels where BER drops exponentially with SNR, Rayleigh fading channels exhibit an inverse $1/\text{SNR}$ error decay. Diversity techniques supply multiple independently fading signal replicas so that the probability of simultaneous deep fades decreases exponentially ($p^L$). DTCAS bridges abstract textbook mathematics and real-time engineering experimentation.

---

## 4. Problem Statement

Engineering students and practitioners often struggle to connect analytical diversity equations (such as Rayleigh MRC BER or Alamouti orthogonality) with practical system trade-offs involving antenna count, code-rate loss, branch correlation, XPD, and outage probability. Existing tools are either expensive proprietary suites (MATLAB toolboxes) or static visualizers that rely on hardcoded curves rather than genuine baseband Monte Carlo computation.

---

## 5. Objectives

1. Design a modular, zero-backend web platform capable of running real-time wireless DSP simulations locally in any modern browser.
2. Implement accurate complex-baseband BPSK, QPSK, and 16-QAM modulation/demodulation over AWGN, Rayleigh, and Rician channels.
3. Mathematically model and compare Time, Frequency, Space (SC, EGC, MRC), Polarization (XPD), and MIMO Alamouti STBC diversity.
4. Provide interactive Chart.js analytics, animated visual transmission pipelines, side-by-side comparison matrices, a 32-question assessment module, and CSV/PDF/PNG reporting.
5. Validate numerical outputs against closed-form analytical BER formulas via automated unit tests.

---

## 6. Existing System

- **Proprietary Desktop Simulators (MATLAB / Simulink, LabVIEW):** Powerful, but require costly licenses, heavy installations, and lack integrated web-based educational walkthroughs, quizzes, and instant browser dashboards.
- **Static Educational Webpages:** Display pre-drawn plots or toy animations without real Monte Carlo Gaussian sampling, channel correlation, or statistical error bounds.

---

## 7. Proposed System

DTCAS provides a self-contained, responsive dark-navy engineering dashboard executing real Monte Carlo simulations off the main UI thread via Web Workers. Every metric—BER, SER, 95% confidence bounds, outage probability, effective combined SNR, and constellation scatter—is derived mathematically from simulated complex symbols. Results persist in LocalStorage and export directly to CSV, PDF, and PNG.

---

## 8. Literature Review

- **Alamouti (1998)** introduced a simple two-branch transmit diversity STBC achieving full diversity order $2$ at rate $1$ with linear ML decoding.
- **Proakis & Salehi (2008)** and **Goldsmith (2005)** formulated closed-form Rayleigh BER expressions for $N$-branch MRC and SC, demonstrating the transition from $1/\gamma$ to $1/\gamma^N$ error decay.
- **Tse & Viswanath (2005)** formalized the Diversity–Multiplexing Tradeoff distinguishing spatial diversity (reliability) from spatial multiplexing (throughput).
- **Cho & Yoon (2002)** derived exact Gray-coded square $M$-QAM BER expressions used to verify 16-QAM AWGN accuracy.

---

## 9. System Requirements

### Hardware Requirements
- Dual-core processor or higher, 4 GB RAM minimum, standard display (responsive from mobile 360px to 4K desktop).

### Software Requirements
- Modern browser (Chrome, Edge, Firefox, Safari) with ES6 module and Web Worker support.
- VS Code with Live Server extension (or Python/Node HTTP server) for local hosting.
- Node.js v18+ (optional, for running `npm test` automated unit tests).

---

## 10. Software Architecture

DTCAS strictly decouples mathematical DSP modules from DOM/UI controllers:
- **Pure DSP Layer (`js/math-utils.js`, `js/modulation.js`, `js/channels.js`, `js/diversity.js`, `js/mimo.js`, `js/simulation-engine.js`):** Zero DOM dependencies; runs identically in Browser Web Workers and Node.js test runners.
- **Worker Layer (`js/simulation-worker.js`):** Executes large Monte Carlo sweeps asynchronously with progress updates and cancellation.
- **Presentation & Analytics Layer (`js/dashboard.js`, `js/theory.js`, `js/diversity-ui.js`, `js/simulator.js`, `js/comparison.js`, `js/analytics.js`, `js/charts.js`):** Renders interactive UI, HTML5 Canvas physics animations, and Chart.js plots.
- **Assessment & Persistence Layer (`js/quiz.js`, `js/reports.js`, `js/storage.js`):** Handles 32-question testing, LocalStorage history, and CSV/PDF generation.

---

## 11. Block Diagrams

```
[Random Bits] -> [Modulator (BPSK/QPSK/16-QAM)] -> [Diversity Encoder / Mapper]
                                                              |
[Recovered Bits] <- [Hard Demodulator] <- [SC/EGC/MRC/Alamouti Combiner] <- [Channel + AWGN]
```

---

## 12. Mathematical Methodology

Detailed equations are documented in [`methodology.md`](./methodology.md), covering unit energy normalization ($E_s = 1$), noise standard deviation $\sigma = \sqrt{1/(2 k E_b/N_0)}$, Cholesky correlation factorization $R = L L^T$, SC ($\gamma_{\text{SC}} = \max \gamma_i$), MRC ($\gamma_{\text{MRC}} = \sum \gamma_i$), Alamouti orthogonal decoding, and Wilson / Rule-of-Three confidence bounds.

---

## 13. Diversity Techniques Explanation

1. **Time Diversity:** Interleaves symbols over $L$ slots spaced $> T_c$; saves hardware, costs $1/L$ rate.
2. **Frequency Diversity:** Spreads replicas across $L$ sub-bands spaced $> B_c$; handles stationary channels, consumes $L\times$ spectrum.
3. **Space Diversity:** Multiple receive antennas spaced $\ge \lambda/2$; preserves full rate $1$ and adds array gain under MRC.
4. **Polarization Diversity:** Co-located orthogonal V/H feeds; zero spacing needed, bounded to 2 branches and affected by XPD.
5. **MIMO Alamouti STBC:** 2 Tx antennas transmit orthogonal space-time blocks at full rate $1$, yielding diversity order $2 N_r$ without Tx CSI.

---

## 14. Simulation Implementation

Users configure SNR start/end/step, modulation, channel model, Rician $K$, branch count, combining method, correlation $\rho$, XPD, and bit count. The Web Worker iterates over SNR points using seeded Mulberry32 PRNG + Box-Muller Gaussian sampling, streaming progress to the UI.

---

## 15. Results and Analysis

- **AWGN vs. Fading:** Rayleigh SISO exhibits a slow linear log-log decay, requiring ~24 dB for $10^{-3}$ BER in BPSK, whereas AWGN achieves $10^{-3}$ near 6.8 dB.
- **Combining Comparison:** Across 2 and 4 receive antennas, MRC consistently achieves the lowest BER and outage probability, followed closely by EGC, then SC.
- **Alamouti $2\times 1$ vs. $1\times 2$ MRC:** Both exhibit identical diversity slope (order 2), separated by the expected 3 dB power-split offset.
- **Correlation Impact:** Increasing $\rho$ from $0$ to $0.9$ degrades 4-branch MRC toward single-branch performance.

---

## 16. Testing

Automated tests in `tests/simulation.test.mjs` verify 12 mathematical invariants via `node --test`:
1. AWGN BPSK BER vs. $Q(\sqrt{2 E_b/N_0})$.
2. AWGN QPSK and 16-QAM BER vs. analytical equations.
3. Rayleigh SISO BPSK BER vs. exact formula.
4. Rayleigh 2-Rx and 4-Rx MRC BER vs. closed-form MRC expression.
5. Monotonic BER improvement with increasing SNR.
6. All 5 diversity techniques outperforming SISO in Rayleigh fading.
7. Exact SC branch selection and MRC $\gamma_1 + \gamma_2$ summation.
8. Lossless noiseless Alamouti $2\times 1$ and $2\times 2$ symbol recovery.
9. Rician $K=0$ equivalence to Rayleigh and large-$K$ convergence to AWGN.
10. Branch correlation degradation under $\rho = 0.9$.
11. Zero-error Rule-of-Three upper bound ($3/N$).
12. Lossless modulation/demodulation round-trips.

---

## 17. Advantages

- Pure mathematical simulation with zero hardcoded fake results.
- Responsive glassmorphic engineering UI running offline in any browser.
- Non-blocking Web Worker architecture with cancellation and reproducibility.
- Comprehensive educational workflow (theory + interactive labs + quiz + PDF reports).

---

## 18. Limitations

- Flat symbol-by-symbol fading model (no inter-symbol interference multipath tap equalizer).
- Ideal receiver Channel State Information (CSI) assumed for coherent combining.
- Large bit counts at very high SNR ($> 24$ dB with 4-Rx MRC) require $> 10^6$ bits to observe bit errors directly; DTCAS addresses this transparently via Rule-of-Three upper bounds.

---

## 19. Future Scope

- Add OFDM + cyclic prefix for explicit frequency-selective tapped-delay-line simulation.
- Add LDPC / Polar / Turbo forward error correction (FEC) coding gain comparison.
- Extend MIMO module to $4\times 4$ Spatial Multiplexing (ZF / MMSE / Sphere Decoding) and Massive MIMO beamforming.
- Add imperfect CSI (channel estimation error) modeling.

---

## 20. Conclusion

DTCAS successfully demonstrates how diversity techniques mathematically and physically overcome multipath fading in wireless communications. By unifying verified Monte Carlo DSP computation with interactive visualization, comparison matrices, assessments, and exportable reports, the system serves as a complete B.Tech capstone engineering platform.

---

## 21. References

See [`references.md`](./references.md).
