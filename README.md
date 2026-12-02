# DTCAS – Diversity Technique Comparison & Analysis System

**Subtitle:** Interactive Simulation and Performance Evaluation of Wireless Communication Diversity Techniques  
**Category:** B.Tech Computer Science / Communication Engineering Final-Year Project

## Overview

DTCAS is a browser-native wireless communication educational platform and Monte Carlo digital signal processing (DSP) simulator. It models multipath fading channels and compares **Time**, **Frequency**, **Space**, **Polarization**, and **MIMO (Alamouti STBC)** diversity techniques using real complex-baseband numerical simulation—without any paid APIs or external backend servers.

## Key Features

- **Real Monte Carlo DSP Engine (`js/simulation-engine.js`, Web Worker `js/simulation-worker.js`):**
  - Modulation schemes: BPSK, QPSK (Gray-coded), 16-QAM (Gray-coded, $E_s = 1$).
  - Channel models: AWGN, Rayleigh fading, Rician fading (adjustable $K$-factor), and Cholesky-correlated branches ($\rho \in [0, 0.95]$).
  - Combining algorithms: Selection Combining (SC), Equal Gain Combining (EGC), Maximum Ratio Combining (MRC).
  - Diversity techniques: SISO baseline, Time diversity, Frequency diversity, Space diversity (1, 2, 4 Rx), Polarization diversity (2 V/H branches with XPD), and MIMO Alamouti STBC ($2\times 1$ and $2\times 2$).
  - Statistical rigor: 95% Wilson confidence intervals and Rule-of-Three upper bounds ($3/N$) whenever zero bit errors occur.
- **10 Interactive Modules:** Dashboard, Introduction & Theory (animated Tx→Channel→Rx canvas), 5 Diversity Interactive Labs, Signal Simulator + Visual Transmission Animator, Side-by-Side Performance Comparison, 8 Chart.js Analytics plots, Real-World Applications, 32-Question Quiz & Assessment, CSV/PDF/PNG Reports, and About Project.
- **Offline Ready:** Chart.js and jsPDF are bundled locally under `assets/vendor/`.

## How to Run Locally

### Option 1: VS Code Live Server (Recommended)
1. Open the `DTCAS/` folder in VS Code.
2. Right-click `index.html` and select **Open with Live Server**.
3. The application launches in your browser (e.g., `http://127.0.0.1:5500/DTCAS/index.html`).

### Option 2: Local HTTP Server (Python or Node)
```bash
cd DTCAS
python -m http.server 8080
```
Then open `http://localhost:8080` in Chrome, Edge, or Firefox.

## Running Automated Mathematical Unit Tests

Requires Node.js v18+ (verified on Node v24):
```bash
cd DTCAS
npm test
```

## Project Structure

- `index.html` – Application shell and modal containers
- `css/` – Modular stylesheets (`style.css`, `dashboard.css`, `simulator.css`, `responsive.css`)
- `js/` – Independent DSP simulation engine, Web Worker, Chart.js analytics, quiz, reports, and UI modules
- `tests/simulation.test.mjs` – 12 unit tests validating AWGN, Rayleigh, MRC, SC, Alamouti, Rician, correlation, and confidence bounds
- `docs/` – Full 21-section project report, mathematical methodology, viva Q&A, demonstration script, and IEEE references
