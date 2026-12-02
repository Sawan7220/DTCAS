/**
 * charts.js
 * Reusable Chart.js wrapper with clean theme colors, PNG export, and lifecycle cleanup.
 */

const chartRegistry = new Map();

export function renderChart(canvasId, config) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === 'undefined') return null;

  if (chartRegistry.has(canvasId)) {
    chartRegistry.get(canvasId).destroy();
  }

  const instance = new Chart(canvas, config);
  chartRegistry.set(canvasId, instance);
  return instance;
}

export function exportChartAsPng(canvasId, filename = 'dtcas-chart.png') {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return false;
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
  return true;
}

export function getChartDataUrl(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}
