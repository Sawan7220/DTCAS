# Mathematical Methodology & Simulation Conventions

## 1. Signal & Energy Normalization

All digital constellations are normalized to **unit average symbol energy** ($E_s = 1$):

- **BPSK** ($k = 1$ bit/symbol): $s \in \{-1, +1\}$, $E_b = 1$.
- **QPSK** ($k = 2$ bits/symbol, Gray-coded): $s \in \{(\pm 1 \pm j)/\sqrt{2}\}$, $E_b = 1/2$.
- **16-QAM** ($k = 4$ bits/symbol, Gray-coded): $I, Q \in \{-3, -1, +1, +3\}/\sqrt{10}$, $E_b = 1/4$.

## 2. SNR Convention ($E_b / N_0$) and Noise Variance

Given average bit SNR in dB, $\gamma_{b,\text{dB}} = E_b/N_0\text{ (dB)}$:
$$\gamma_b = 10^{\gamma_{b,\text{dB}}/10}, \quad N_0 = \frac{E_b}{\gamma_b} = \frac{1}{k \cdot \gamma_b}$$

Complex AWGN samples are circularly symmetric $n = n_I + j n_Q \sim \mathcal{CN}(0, N_0)$, where independent real and imaginary components are generated via Box-Muller with standard deviation:
$$\sigma = \sqrt{\frac{N_0}{2}} = \sqrt{\frac{1}{2 k \gamma_b}}$$

## 3. Channel Models

- **AWGN:** $h_i = 1 + j0$.
- **Rayleigh Fading:** $h_i = (g_I + j g_Q)/\sqrt{2}$ with $g_I, g_Q \sim \mathcal{N}(0,1)$, yielding $\mathbb{E}[|h_i|^2] = 1$.
- **Rician Fading ($K$-factor):**
  $$h_i = \sqrt{\frac{K}{K+1}} + \sqrt{\frac{1}{K+1}} \frac{g_I + j g_Q}{\sqrt{2}}$$
  satisfying $\mathbb{E}[|h_i|^2] = 1$.
- **Branch Correlation ($\rho$):** Exponential correlation matrix $R_{ij} = \rho^{|i-j|}$ factored via Cholesky decomposition $R = L L^T$ so $\mathbf{h}_{\text{diff}} = L \mathbf{z}$.

## 4. Diversity Models & Fair Comparison Rules

1. **Space Diversity ($N$ Rx antennas):** Full rate $1$; each antenna captures independent signal + independent noise ($N_0$), giving diversity order $N$ and coherent array gain $N$ under MRC.
2. **Time / Frequency Diversity ($L$ blocks/sub-bands):** Total transmitted symbol energy is conserved across $L$ repetitions ($s_l = s/\sqrt{L}$), giving diversity order $L$, net rate $1/L$, and zero artificial power boost in AWGN.
3. **Polarization Diversity (2 branches):** Models V and H branches with Cross-Polarization Discrimination $\text{XPD}_{\text{dB}}$ attenuating the cross-polar branch by $10^{-\text{XPD}/20}$.
4. **MIMO Alamouti STBC ($2\times 1$ and $2\times 2$):** Transmits two symbols over two slots with total slot power normalized by $1/\sqrt{2}$ per Tx antenna, achieving full rate $1$ and diversity order $2 N_r$.

## 5. Statistical Uncertainty & Zero-Error Bounds

- **95% Wilson Score Confidence Interval** is computed for non-zero observed bit errors.
- **Zero-Error Upper Bound:** When $0$ bit errors occur in $N$ simulated bits, DTCAS never claims true $\text{BER} = 0$. Instead, it reports the Rule-of-Three 95% upper confidence bound $\text{BER} < 3/N$.

## 6. Documented Limitations

- Assumes flat, symbol-by-symbol quasi-static block fading (for Alamouti, constant over 2 symbol slots).
- Assumes ideal Channel State Information (CSI) at the receiver for coherent combining and equalization.
- Does not model nonlinear RF impairments (PA clipping, carrier frequency offset, or phase noise).
