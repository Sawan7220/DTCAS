/**
 * applications.js
 * Real-World Applications Module covering 8 major wireless domains.
 * Explicitly details how modern systems combine multiple diversity techniques.
 */

const APPLICATIONS = [
  {
    name: '4G LTE (Long-Term Evolution)',
    techniques: ['MIMO (SFBC / Spatial)', 'Frequency Diversity (OFDMA)', 'Polarization (±45°)', 'Time Diversity (HARQ)'],
    description:
      'LTE downlinks and uplinks rely on OFDMA/SC-FDMA subcarriers combined with multi-antenna base stations (eNodeB) and user equipment.',
    whyImportant:
      'Urban cellular users move at pedestrian to highway speeds, encountering fast Rayleigh fading and severe frequency-selective multipath.',
    advantages: 'Maintains target BLER across cell edges, boosts downlink reliability via SFBC/Alamouti-style Tx diversity, and recovers packet drops via HARQ time diversity.'
  },
  {
    name: '5G NR (Fifth-Generation New Radio)',
    techniques: ['Massive MIMO', 'Space Diversity', 'Polarization (±45°)', 'Frequency Diversity (Carrier Aggregation)'],
    description:
      '5G NR operates across sub-6 GHz and mmWave bands using large antenna arrays (64T64R) and adaptive beamforming alongside dual-polarized panels.',
    whyImportant:
      'High-frequency mmWave links suffer acute blockage and fading; dense multi-antenna diversity and multi-TRP reception prevent sudden link drops.',
    advantages: 'Supports URLLC (Ultra-Reliable Low-Latency Communication) with 99.999% reliability targets and multi-Gbps throughput.'
  },
  {
    name: 'Wi-Fi (IEEE 802.11n / ac / ax)',
    techniques: ['Space Diversity (MRC / STBC)', 'Frequency Diversity (OFDM)', 'Polarization Diversity'],
    description:
      'Modern indoor Wi-Fi routers deploy 2–8 antennas with OFDM subcarriers, optional Alamouti STBC, and receiver MRC combining.',
    whyImportant:
      'Indoor walls, furniture, and moving people create rich NLoS multipath fading and dead zones.',
    advantages: 'Eliminates indoor dead spots, stabilizes video calls/gaming latency, and sustains higher QAM modulation orders.'
  },
  {
    name: 'Satellite Communication',
    techniques: ['Polarization Diversity (RHCP/LHCP)', 'Time Diversity (Interleaving)', 'Space Diversity (Site Diversity)', 'Frequency Diversity'],
    description:
      'GEO, MEO, and LEO satellite links use circular polarization reuse, deep FEC interleaving, and geographically separated ground gateway sites.',
    whyImportant:
      'Ka/Ku-band signals experience rain fade, ionospheric scintillation, and long propagation delays.',
    advantages: 'Site diversity switches to a clear-sky ground station during heavy rain cells, while dual circular polarization doubles spectral reuse.'
  },
  {
    name: 'Mobile Cellular Voice & Data',
    techniques: ['Space Diversity (2-Rx Handsets)', 'Time Diversity (Turbo/LDPC Interleaving)', 'Polarization'],
    description:
      'Smartphones integrate multiple internal antennas (main + diversity Rx) alongside channel-coded interleaved frames.',
    whyImportant:
      'Handset orientation changes continuously and body shadowing attenuates single-antenna signals unpredictably.',
    advantages: 'Improves dropped-call resistance, battery efficiency (lower required Tx power), and indoor reception.'
  },
  {
    name: 'Radar Systems',
    techniques: ['Frequency Diversity (Frequency Agility)', 'Polarization Diversity (Dual-Pol Radar)', 'Space Diversity (MIMO Radar)'],
    description:
      'Surveillance, weather, and automotive radars transmit across agile carrier frequencies and orthogonal H/V polarizations.',
    whyImportant:
      'Complex targets (aircraft, vehicles, rain droplets) exhibit severe Radar Cross Section (RCS) scintillation (Swerling fading models).',
    advantages: 'Suppresses target glint/fading dropouts, enhances clutter rejection, and classifies precipitation types (dual-pol weather radar).'
  },
  {
    name: 'Wireless Sensor Networks (WSN)',
    techniques: ['Frequency Diversity (Channel Hopping)', 'Time Diversity (Retransmissions)', 'Cooperative Space Diversity'],
    description:
      'Industrial and environmental sensor meshes (e.g., IEEE 802.15.4e TSCH) hop across RF channels and use relay nodes.',
    whyImportant:
      'Factory machinery, metallic reflections, and co-channel Wi-Fi interference can block a fixed narrowband channel.',
    advantages: 'Achieves > 99.9% packet delivery in harsh industrial plants while keeping single-antenna sensor nodes inexpensive.'
  },
  {
    name: 'IoT Devices (NB-IoT, LoRaWAN, BLE)',
    techniques: ['Time Diversity (Repetition Coding)', 'Frequency Diversity (Chirp Spread Spectrum / Hopping)'],
    description:
      'Low-power wide-area IoT nodes are constrained to one compact antenna and tight energy budgets, relying heavily on time repetitions and frequency spreading.',
    whyImportant:
      'Smart meters and underground sensors operate in deep indoor basements (-120 dBm sensitivity regimes) with slow fading.',
    advantages: 'Extends link budget by 10–20 dB without adding multi-antenna RF chains or bulky hardware.'
  }
];

export function renderApplications() {
  const root = document.getElementById('section-applications');
  if (!root) return;

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h1 class="section-title">Real-World Wireless Applications</h1>
        <p class="section-desc">How modern communication standards combine multiple diversity domains to ensure reliability.</p>
      </div>
      <div style="width:260px; max-width:100%;">
        <select id="app-filter-select" class="form-control">
          <option value="All">Filter: All Systems (8)</option>
          <option value="MIMO">Uses MIMO / STBC</option>
          <option value="Space">Uses Space Diversity</option>
          <option value="Frequency">Uses Frequency Diversity</option>
          <option value="Time">Uses Time Diversity</option>
          <option value="Polarization">Uses Polarization Diversity</option>
        </select>
      </div>
    </div>

    <div class="formula-box mb-4">
      <strong>Engineering Note:</strong> Practical systems rarely rely on a single diversity technique exclusively; modern standards combine Space, Polarization, Frequency, and Time diversity jointly across PHY and MAC layers.
    </div>

    <div id="applications-grid" class="grid-2"></div>
  `;

  const renderGrid = (filter) => {
    const grid = document.getElementById('applications-grid');
    if (!grid) return;
    const items = APPLICATIONS.filter(
      (a) => filter === 'All' || a.techniques.some((t) => t.toLowerCase().includes(filter.toLowerCase()))
    );
    grid.innerHTML = items
      .map(
        (app) => `
        <article class="glass-panel">
          <div class="panel-header">
            <h2 class="panel-title" style="color:var(--accent-cyan);">${app.name}</h2>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:12px;">
            ${app.techniques.map((t) => `<span class="badge">${t}</span>`).join('')}
          </div>
          <p style="font-size:0.89rem; margin:0 0 10px;">${app.description}</p>
          <div style="font-size:0.84rem; color:var(--text-secondary); margin-bottom:8px;">
            <strong style="color:var(--accent-amber);">Why Diversity Is Important:</strong> ${app.whyImportant}
          </div>
          <div style="font-size:0.84rem; color:var(--text-secondary);">
            <strong style="color:var(--accent-emerald);">Practical Advantages:</strong> ${app.advantages}
          </div>
        </article>
      `
      )
      .join('');
  };

  renderGrid('All');
  document.getElementById('app-filter-select')?.addEventListener('change', (e) => {
    renderGrid(e.target.value);
  });
}
