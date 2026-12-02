/**
 * simulation-worker.js
 * Web Worker executing Monte Carlo sweeps off the main UI thread.
 */

import { simulatePoint, simulateSweep } from './simulation-engine.js';

let cancelRequested = false;

self.addEventListener('message', (event) => {
  const { type, jobId, payload } = event.data || {};

  if (type === 'cancel') {
    cancelRequested = true;
    return;
  }

  if (type === 'runSweep') {
    cancelRequested = false;
    try {
      const result = simulateSweep(payload, {
        onProgress: (progress) => {
          self.postMessage({ type: 'progress', jobId, progress });
        },
        shouldCancel: () => cancelRequested
      });
      self.postMessage({ type: 'complete', jobId, result });
    } catch (err) {
      self.postMessage({ type: 'error', jobId, error: err.message || String(err) });
    }
  } else if (type === 'runCompareBatch') {
    cancelRequested = false;
    try {
      const { configs } = payload;
      const results = [];
      const totalConfigs = configs.length;
      for (let c = 0; c < totalConfigs; c++) {
        if (cancelRequested) {
          self.postMessage({ type: 'complete', jobId, result: { cancelled: true, results } });
          return;
        }
        const sweep = simulateSweep(configs[c], {
          onProgress: (p) => {
            const overall = Math.round(((c + p.completed / p.total) / totalConfigs) * 100);
            self.postMessage({
              type: 'progress',
              jobId,
              progress: {
                percent: overall,
                label: `Simulating ${configs[c].label || configs[c].technique} (${p.completed}/${p.total} SNR pts)`
              }
            });
          },
          shouldCancel: () => cancelRequested
        });
        results.push({ label: configs[c].label || configs[c].technique, ...sweep });
      }
      self.postMessage({ type: 'complete', jobId, result: { cancelled: false, results } });
    } catch (err) {
      self.postMessage({ type: 'error', jobId, error: err.message || String(err) });
    }
  } else if (type === 'runPoint') {
    try {
      const point = simulatePoint(payload);
      self.postMessage({ type: 'complete', jobId, result: point });
    } catch (err) {
      self.postMessage({ type: 'error', jobId, error: err.message || String(err) });
    }
  }
});
