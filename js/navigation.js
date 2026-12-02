/**
 * navigation.js
 * Sidebar routing, mobile drawer, theme toggle, global search index,
 * user preferences modal, and toast notifications.
 */

import { getPreferences, savePreferences } from './storage.js';

const SEARCH_INDEX = [
  { title: 'Dashboard Overview', section: 'dashboard', tags: 'kpi statistics multipath history' },
  { title: 'What is Wireless Communication?', section: 'theory', tags: 'rf carrier modulation spectrum' },
  { title: 'Multipath Propagation & Fading', section: 'theory', tags: 'reflection diffraction scattering rayleigh rician' },
  { title: 'Types of Fading (Flat vs Selective, Slow vs Fast)', section: 'theory', tags: 'coherence bandwidth delay spread doppler' },
  { title: 'Time Diversity (Interleaving & Repetition)', section: 'techniques', tab: 'Time', tags: 'coherence time interleaver coding rate' },
  { title: 'Frequency Diversity (OFDM / Sub-bands)', section: 'techniques', tab: 'Frequency', tags: 'coherence bandwidth frequency selective fhss' },
  { title: 'Space Diversity (SC, EGC, MRC)', section: 'techniques', tab: 'Space', tags: 'receive diversity multiple antennas selection combining maximum ratio' },
  { title: 'Polarization Diversity (V/H & XPD)', section: 'techniques', tab: 'Polarization', tags: 'vertical horizontal orthogonal xpd cross polarization' },
  { title: 'MIMO & Alamouti 2×1 STBC', section: 'techniques', tab: 'MIMO', tags: 'space time block coding spatial multiplexing diversity' },
  { title: 'Monte Carlo Signal Simulator', section: 'simulator', tags: 'bpsk qpsk 16-qam awgn rayleigh rician snr ber ser' },
  { title: 'Visual Signal Transmission Flow', section: 'simulator', tags: 'transmitter encoder channel decoder animation' },
  { title: 'Side-by-Side Performance Comparison', section: 'comparison', tags: 'ber outage complexity diversity gain table' },
  { title: 'Advanced Analytics & 8 Engineering Charts', section: 'analytics', tags: 'chart.js snr ber ser outage png export' },
  { title: 'Real-World Applications (LTE, 5G, Wi-Fi, Satellite, IoT)', section: 'applications', tags: 'lte 5g wifi radar wsn iot satellite' },
  { title: 'Engineering Quiz & Assessment (32 Questions)', section: 'quiz', tags: 'mcq exam test score' },
  { title: 'Reports & Export (CSV, PDF, PNG)', section: 'reports', tags: 'pdf csv download methodology' },
  { title: 'About DTCAS B.Tech Project', section: 'about', tags: 'architecture validation limitations' }
];

let activeSection = 'dashboard';
const sectionCallbacks = new Map();

export function registerSectionHandler(sectionId, fn) {
  sectionCallbacks.set(sectionId, fn);
}

export function navigateTo(sectionId, options = {}) {
  const sections = document.querySelectorAll('.page-section');
  const target = document.getElementById(`section-${sectionId}`);
  if (!target) return;

  sections.forEach((el) => el.classList.remove('active'));
  target.classList.add('active');

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.section === sectionId);
  });

  activeSection = sectionId;

  // Close mobile sidebar
  document.getElementById('sidebar')?.classList.remove('open');
  document.getElementById('sidebar-overlay')?.classList.remove('open');

  const titleEl = document.getElementById('topbar-page-title');
  const activeNavBtn = document.querySelector(`.nav-item[data-section="${sectionId}"]`);
  if (titleEl && activeNavBtn) {
    titleEl.textContent = activeNavBtn.dataset.label || activeNavBtn.textContent.trim();
  }

  if (options.tab && sectionCallbacks.has(sectionId)) {
    sectionCallbacks.get(sectionId)(options);
  } else if (sectionCallbacks.has(sectionId)) {
    sectionCallbacks.get(sectionId)(options);
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

export function getActiveSection() {
  return activeSection;
}

export function showToast(message, durationMs = 3000) {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.25s ease';
    setTimeout(() => toast.remove(), 250);
  }, durationMs);
}

export function applyTheme(theme) {
  document.body.classList.toggle('theme-light', theme === 'light');
  const btn = document.getElementById('theme-toggle-btn');
  if (btn) {
    btn.textContent = theme === 'light' ? '🌙 Dark' : '☀️ Light';
  }
}

export function initNavigation(onPrefsChanged) {
  const prefs = getPreferences();
  applyTheme(prefs.theme);

  // Sidebar items
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigateTo(btn.dataset.section);
    });
  });

  // Mobile menu
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');
  document.getElementById('menu-toggle-btn')?.addEventListener('click', () => {
    sidebar?.classList.toggle('open');
    overlay?.classList.toggle('open');
  });
  overlay?.addEventListener('click', () => {
    sidebar?.classList.remove('open');
    overlay?.classList.remove('open');
  });

  // Theme toggle
  document.getElementById('theme-toggle-btn')?.addEventListener('click', () => {
    const current = getPreferences().theme;
    const next = current === 'light' ? 'dark' : 'light';
    savePreferences({ theme: next });
    applyTheme(next);
    showToast(`Switched to ${next} theme`);
    if (onPrefsChanged) onPrefsChanged(getPreferences());
  });

  // Global search
  const searchInput = document.getElementById('global-search-input');
  const dropdown = document.getElementById('search-results-dropdown');
  if (searchInput && dropdown) {
    const renderSearch = (query) => {
      const q = query.trim().toLowerCase();
      if (!q) {
        dropdown.classList.remove('open');
        dropdown.innerHTML = '';
        return;
      }
      const matches = SEARCH_INDEX.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.tags.toLowerCase().includes(q) ||
          item.section.toLowerCase().includes(q)
      ).slice(0, 8);

      if (matches.length === 0) {
        dropdown.innerHTML = `<div style="padding:12px 14px; font-size:0.84rem; color:var(--text-secondary);">No matching topics found for "${query}".</div>`;
      } else {
        dropdown.innerHTML = matches
          .map(
            (m, i) => `
            <button type="button" class="search-result-item" data-idx="${i}">
              <div style="font-weight:600; font-size:0.86rem;">${m.title}</div>
              <div style="font-size:0.74rem; color:var(--accent-cyan); text-transform:uppercase;">${m.section}</div>
            </button>`
          )
          .join('');
        dropdown.querySelectorAll('.search-result-item').forEach((btn, i) => {
          btn.addEventListener('click', () => {
            const match = matches[i];
            dropdown.classList.remove('open');
            searchInput.value = '';
            navigateTo(match.section, { tab: match.tab, query: q });
          });
        });
      }
      dropdown.classList.add('open');
    };

    searchInput.addEventListener('input', (e) => renderSearch(e.target.value));
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.search-box')) {
        dropdown.classList.remove('open');
      }
    });
  }

  // Preferences Modal
  const prefsModal = document.getElementById('prefs-modal');
  const openPrefsBtn = document.getElementById('open-prefs-btn');
  const closePrefsBtn = document.getElementById('close-prefs-btn');
  const prefsForm = document.getElementById('prefs-form');

  openPrefsBtn?.addEventListener('click', () => {
    const p = getPreferences();
    document.getElementById('pref-default-bits').value = p.defaultBits;
    document.getElementById('pref-outage-thresh').value = p.outageThresholdDb;
    document.getElementById('pref-deterministic-seed').checked = p.deterministicSeed;
    document.getElementById('pref-seed-value').value = p.seedValue;
    prefsModal?.classList.add('open');
  });

  closePrefsBtn?.addEventListener('click', () => prefsModal?.classList.remove('open'));
  prefsModal?.addEventListener('click', (e) => {
    if (e.target === prefsModal) prefsModal.classList.remove('open');
  });

  prefsForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const updated = savePreferences({
      defaultBits: Math.max(1000, Math.min(200000, Number(document.getElementById('pref-default-bits').value) || 20000)),
      outageThresholdDb: Number(document.getElementById('pref-outage-thresh').value) || 5,
      deterministicSeed: document.getElementById('pref-deterministic-seed').checked,
      seedValue: Number(document.getElementById('pref-seed-value').value) || 1337
    });
    prefsModal?.classList.remove('open');
    showToast('Simulation preferences saved');
    if (onPrefsChanged) onPrefsChanged(updated);
  });
}
