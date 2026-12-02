# Presentation Outline, Viva Q&A & Live Demonstration Script

## 1. Project Presentation Outline (10–12 Slides)

1. **Title Slide:** DTCAS – Diversity Technique Comparison & Analysis System.
2. **Problem Motivation:** Multipath propagation, Rayleigh deep fades, and why SISO fails at high reliability.
3. **Project Objectives:** Real Monte Carlo DSP simulation, fair comparison, zero backend, educational platform.
4. **System Architecture:** Modular ES6+ DSP core + Web Worker + Chart.js + jsPDF + LocalStorage.
5. **Channel & Modulation Models:** BPSK, QPSK, 16-QAM ($E_s=1$), AWGN, Rayleigh, Rician $K$-factor, Cholesky correlation.
6. **Diversity Techniques Covered:** Time, Frequency, Space (SC/EGC/MRC), Polarization (XPD), MIMO Alamouti STBC.
7. **Live Demo Slide:** Signal Simulator, Visual Pipeline, and 8 Analytics Charts.
8. **Comparative Findings:** MRC vs. EGC vs. SC; Alamouti $2\times 1$ vs. $1\times 2$ MRC 3 dB offset; Correlation penalty.
9. **Validation & Testing:** 12 automated `node:test` benchmarks matching textbook analytical curves.
10. **Applications, Quiz & Reports:** Real-world standards, 32-Q exam, CSV/PDF export.
11. **Limitations & Future Scope:** Flat fading & ideal CSI assumptions; future OFDM/FEC/Spatial Multiplexing.
12. **Conclusion & Q&A.**

---

## 2. Viva Questions & Model Answers (20 Questions)

1. **Q: Why is diversity needed when we already have transmit power control?**  
   **A:** Increasing transmit power shifts the SISO Rayleigh BER curve linearly (only $1/\text{SNR}$ slope), requiring ~30 dB for $10^{-3}$ BER and wasting battery/causing interference. Diversity changes the *slope* to $1/\text{SNR}^L$, achieving the same BER at dramatically lower power.

2. **Q: Explain the difference between Diversity Gain and Array Gain.**  
   **A:** Diversity gain increases the steepness (slope) of the high-SNR BER curve by supplying $L$ independent paths. Array gain shifts the curve left in SNR by coherently summing received signal power across multiple receive antennas (e.g., $N$-branch Rx MRC gives $10\log_{10}(N)$ dB array gain).

3. **Q: Why is MRC optimal among linear combiners?**  
   **A:** By Cauchy–Schwarz inequality, weighting each branch by $w_i = h_i^*$ maximizes the post-combining SNR to $\gamma_{\text{MRC}} = \sum_{i=1}^N \gamma_i$.

4. **Q: When would an engineer choose Selection Combining (SC) over MRC?**  
   **A:** When hardware cost or power limits the receiver to a single RF demodulation chain, since SC only needs to monitor branch SNRs and switch to the strongest antenna.

5. **Q: Why does Alamouti $2\times 1$ trail $1\times 2$ Rx MRC by 3 dB?**  
   **A:** Both achieve diversity order 2, but Alamouti splits total transmit power equally ($P_t/2$ per Tx antenna) and uses only 1 Rx antenna, whereas $1\times 2$ Rx MRC collects $2\times$ aperture energy across 2 Rx antennas.

6. **Q: How did you verify that your JavaScript simulator is mathematically accurate?**  
   **A:** We wrote 12 automated unit tests in `tests/simulation.test.mjs` comparing Monte Carlo BERs against closed-form analytical equations for AWGN (BPSK/QPSK/16-QAM), Rayleigh SISO, and Rayleigh 2-Rx/4-Rx MRC, plus exact noiseless checks on Alamouti and SC/MRC combining.

7. **Q: How does your simulator avoid freezing the browser during 100,000-bit sweeps?**  
   **A:** All sweeps run inside a dedicated Web Worker (`js/simulation-worker.js`) off the main UI thread, streaming progress events and supporting instant cancellation.

8. **Q: What happens in your simulator if zero bit errors are observed at high SNR?**  
   **A:** Instead of falsely claiming $\text{BER} = 0$, DTCAS reports `0 observed` alongside the Rule-of-Three 95% upper confidence bound ($3/N$) and advises increasing simulated bits.

9. **Q: How are Time and Frequency diversity normalized for fair comparison?**  
   **A:** Per-branch transmit power is scaled by $1/L$ so total transmitted energy per information bit equals SISO, and the net code-rate penalty $1/L$ is explicitly displayed.

10. **Q: What is the difference between Spatial Diversity and Spatial Multiplexing?**  
    **A:** Spatial Diversity transmits redundant space-time coded replicas to minimize BER/outage, while Spatial Multiplexing transmits independent data streams simultaneously to multiply throughput (Mbps).

11. **Q: What is Cross-Polarization Discrimination (XPD)?**  
    **A:** XPD (in dB) measures the average power ratio between the co-polarized signal and the depolarized orthogonal component; higher XPD weakens the secondary polarization branch.

12. **Q: How do you generate correlated Rayleigh fading branches?**  
    **A:** We construct an exponential correlation matrix $R_{ij} = \rho^{|i-j|}$, compute its lower-triangular Cholesky factor $L$ ($L L^T = R$), and multiply i.i.d. complex Gaussian draws by $L$.

13. **Q: How is noise variance calculated for 16-QAM vs BPSK at the same $E_b/N_0$?**  
    **A:** With $E_s = 1$ and $k = \log_2(M)$ bits/symbol, $E_b = 1/k$, so $N_0 = 1/(k \cdot E_b/N_0)$ and per-dimension Gaussian std is $\sigma = \sqrt{N_0/2}$.

14. **Q: What happens when Rician $K = 0$ vs $K \to \infty$?**  
    **A:** $K=0$ eliminates the LoS component and reduces identically to Rayleigh fading; large $K$ makes the channel deterministic, converging to AWGN.

15. **Q: Why does QPSK have the same theoretical BER vs $E_b/N_0$ as BPSK in AWGN?**  
    **A:** Gray-coded QPSK is equivalent to two orthogonal BPSK channels (I and Q), each carrying half the symbol power for one bit, keeping $E_b/N_0$ per bit identical.

16. **Q: What is Outage Probability?**  
    **A:** $P_{\text{out}} = P(\gamma_{\text{inst}} < \gamma_{\text{th}})$, the fraction of channel realizations whose instantaneous post-combining SNR falls below a target threshold $\gamma_{\text{th}}$.

17. **Q: What is the role of Coherence Time ($T_c$) and Coherence Bandwidth ($B_c$)?**  
    **A:** $T_c$ determines the minimum time spacing for Time Diversity; $B_c$ determines the minimum frequency separation for Frequency Diversity.

18. **Q: Why can Polarization Diversity only provide at most 2 branches?**  
    **A:** Far-field electromagnetic plane waves are transverse and possess only two orthogonal polarization basis states (e.g., V/H or RHCP/LHCP).

19. **Q: How does DTCAS persist data without a backend database?**  
    **A:** Using browser `localStorage` (`js/storage.js`) for simulation history, user preferences, favorites, and quiz attempts.

20. **Q: What are the key limitations of the current model?**  
    **A:** Flat quasi-static fading (no frequency-selective ISI taps) and ideal receiver CSI; both are outlined in future scope (OFDM + channel estimation error).

---

## 3. Live Demonstration Script (5 Minutes)

1. **Dashboard (30s):** Show dynamic KPIs, live Multipath animation, Rayleigh deep-fade vs. 4-Rx MRC envelope, and saved history.
2. **Introduction & Theory (45s):** Open the animated `Tx → Channel → Rx` diagram, toggle Reflected/Scattered paths and 2-Branch Combining to show fading mitigation visually.
3. **Diversity Labs (60s):** Open **Space Diversity** (switch 2-Rx vs 4-Rx SC/MRC) and **MIMO** (click "New Random Channel & Noise" in the 2×1 Alamouti step-by-step matrix walkthrough).
4. **Signal Simulator (90s):** Set `Rayleigh`, `QPSK`, `Space`, `4 Antennas`, `MRC`, `20,000 bits`, click **Run Simulation**. Highlight Web Worker progress bar, measured BER + 95% CI, constellation tightening, and visual pipeline animation. Click **Save Results**.
5. **Comparison, Analytics & Export (45s):** Run **Side-by-Side Comparison**, visit **Analytics** to show all 8 Chart.js plots, and download a **PDF Report** from **Reports** containing the real simulated table and chart.
