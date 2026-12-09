/**
 * SIZEONCE FIT FINDER — Interactive Calculator Controller, Visual Guide & Auth Profiles
 * Powers /clothing-size-calculator using sizing-charts.js and sizing-engine.js.
 */

document.addEventListener('DOMContentLoaded', () => {
  const Charts = window.SizeOnceCharts;
  const Engine = window.SizeOnceEngine;
  if (!Charts || !Engine) return;

  const CATEGORIES_ORDER = [
    { group: 'UPPER BODY', items: ['t-shirts', 'shirts', 'polo-shirts', 'hoodies', 'sweatshirts', 'jackets', 'blazers'] },
    { group: 'LOWER BODY', items: ['jeans', 'trousers', 'shorts'] },
    { group: 'FULL BODY', items: ['dresses', 'jumpsuits'] }
  ];

  const MEASUREMENT_GUIDE_DATA = {
    chest: {
      title: 'Chest / Bust Circumference',
      location: 'Fullest horizontal line across chest & shoulder blades',
      steps: [
        'Stand straight with arms relaxed naturally at your sides.',
        'Wrap a soft tape measure under your armpits across the fullest chest or bust apex.',
        'Keep the tape parallel to the floor and read after a normal exhale.'
      ],
      mistakes: 'Avoid puffing out your chest, slouching shoulders forward, or pulling the tape tight enough to indent fabric or skin.',
      svgId: 'guide-marker-chest'
    },
    waist: {
      title: 'Natural Waist Circumference',
      location: 'Narrowest torso crease above navel & below lower ribs',
      steps: [
        'Tilt your torso gently sideways to locate the natural crease above your hip bone.',
        'Wrap the tape evenly around that crease — typically 2–3 cm above the belly button.',
        'Hold one finger lightly behind the tape so breathing stays comfortable.'
      ],
      mistakes: 'Do not suck in your stomach, and avoid measuring low on the hip bone unless specifically checking low-rise jeans.',
      svgId: 'guide-marker-waist'
    },
    hips: {
      title: 'Hips / Seat Circumference',
      location: 'Widest point around upper thighs & seat',
      steps: [
        'Stand with heels together and feet flat.',
        'Locate the widest projection around your hips and seat (roughly 18–22 cm below waist).',
        'Keep the measuring tape level all the way around in a mirror.'
      ],
      mistakes: 'Avoid measuring across bulky pockets or belts, and ensure the back of the tape does not dip lower than the front.',
      svgId: 'guide-marker-hips'
    },
    shoulders: {
      title: 'Shoulder Width (Bi-acromial)',
      location: 'Outer bony tip of left shoulder to right shoulder across upper back',
      steps: [
        'Wear a fitted tee so you can locate the acromion bone corner at each shoulder edge.',
        'Ask a friend or use a mirror to measure horizontally across the upper back curvature.',
        'Follow the natural slight curve across the base of the neck between both bone tips.'
      ],
      mistakes: 'Do not measure straight across the front collarbone or drop down onto the upper bicep muscles.',
      svgId: 'guide-marker-shoulders'
    },
    neck: {
      title: 'Neck Circumference (Collar)',
      location: 'Lower base of neck where a dress shirt collar sits',
      steps: [
        'Wrap the tape gently around the base of your neck just above the collarbone.',
        'Slide two fingers inside the tape loop for breathable button comfort.'
      ],
      mistakes: 'Avoid pulling tight high up on the throat — formal collars sit lower where neck width is slightly wider.',
      svgId: 'guide-marker-neck'
    },
    sleeve: {
      title: 'Sleeve Length',
      location: 'Outer shoulder tip down along slightly bent arm to wrist bone',
      steps: [
        'Place your hand lightly on your hip with elbow softly bent.',
        'Measure from the outer shoulder seam tip over the elbow down to the wrist bone.'
      ],
      mistakes: 'Measuring with your arm pinned rigid vertically shortens sleeve length by 2–3 cm when you move.',
      svgId: 'guide-marker-sleeve'
    },
    inseam: {
      title: 'Inseam Length',
      location: 'Upper inner crotch seam straight down to ankle bone',
      steps: [
        'Stand barefoot with feet slightly apart, OR lay a well-fitting pair of trousers completely flat.',
        'Measure from the crotch seam junction down the inside of the leg to your preferred hem point.'
      ],
      mistakes: 'Do not curve along your knee; keep the tape plumb straight.',
      svgId: 'guide-marker-inseam'
    },
    outseam: {
      title: 'Outseam Length',
      location: 'Natural waistband edge down outside leg to hem',
      steps: [
        'Anchor the tape at the height where your trousers or shorts sit on the waist.',
        'Drop straight down the outer hip and thigh to your ankle (or desired knee length for shorts).'
      ],
      mistakes: 'Starting from high natural waist for low-rise jeans exaggerates outseam length.',
      svgId: 'guide-marker-outseam'
    }
  };

  const state = {
    gender: 'men',
    category: 't-shirts',
    fitPreference: 'regular',
    unit: 'cm',
    selectedChartId: 'standard',
    customCharts: [],
    supabaseClient: null,
    user: null,
    isAdmin: false,
    editingProfileId: null,
    lastResult: null,
    measurements: {
      height: 172,
      weight: '',
      age: '',
      chest: 96,
      waist: 82,
      hips: 98,
      shoulders: 44,
      neck: 39,
      sleeve: 64,
      inseam: 80,
      outseam: 104
    }
  };

  // DOM References
  const categorySelect = document.getElementById('ff-category');
  const fitRadios = document.querySelectorAll('input[name="ff-fit"]');
  const genderButtons = document.querySelectorAll('.ff-gender-btn');
  const unitBtnCm = document.getElementById('ff-unit-cm');
  const unitBtnIn = document.getElementById('ff-unit-in');
  const chartSelect = document.getElementById('ff-chart-select');

  const inputHeight = document.getElementById('ff-height');
  const inputWeight = document.getElementById('ff-weight');
  const inputAge = document.getElementById('ff-age');

  const dynamicFieldsContainer = document.getElementById('ff-dynamic-fields');
  const categoryNoteEl = document.getElementById('ff-category-note');
  const fitDescEl = document.getElementById('ff-fit-desc');
  const formErrorsBanner = document.getElementById('ff-form-errors');

  const formEl = document.getElementById('ff-calculator-form');
  const btnCalculate = document.getElementById('ff-btn-calculate');
  const btnChangeMeasurements = document.getElementById('ff-btn-change');
  const btnRecalculate = document.getElementById('ff-btn-recalculate');
  const btnViewChart = document.getElementById('ff-btn-view-chart');
  const btnSaveProfile = document.getElementById('ff-btn-save-profile');

  const resultSection = document.getElementById('ff-results-section');
  const resultEmptyState = document.getElementById('ff-results-empty');
  const resultContent = document.getElementById('ff-results-content');

  const guideButtons = document.querySelectorAll('.ff-guide-tab');
  const guideTitle = document.getElementById('guide-detail-title');
  const guideLocation = document.getElementById('guide-detail-location');
  const guideSteps = document.getElementById('guide-detail-steps');
  const guideMistakes = document.getElementById('guide-detail-mistakes');

  // Auth & Profile DOM
  const authStatusText = document.getElementById('ff-auth-status-text');
  const btnOpenAuthModal = document.getElementById('ff-btn-open-auth');
  const btnOpenCloudSettings = document.getElementById('ff-btn-cloud-settings');
  const btnSignOut = document.getElementById('ff-btn-signout');
  const savedProfilesList = document.getElementById('ff-saved-profiles-list');
  const adminPortalLink = document.getElementById('ff-admin-link');

  const authModal = document.getElementById('ff-auth-modal');
  const btnCloseAuthModal = document.getElementById('ff-btn-close-auth');
  const authForm = document.getElementById('ff-auth-form');
  const authModeTabs = document.querySelectorAll('.ff-auth-tab');
  const authSubmitBtn = document.getElementById('ff-auth-submit');
  const authFeedback = document.getElementById('ff-auth-feedback');
  let authMode = 'signin';

  const sbSettingsModal = document.getElementById('ff-sb-modal');
  const btnCloseSbModal = document.getElementById('ff-btn-close-sb');
  const sbSettingsForm = document.getElementById('ff-sb-form');

  const chartModal = document.getElementById('ff-chart-modal');
  const btnCloseChartModal = document.getElementById('ff-btn-close-chart');
  const chartModalTitle = document.getElementById('ff-chart-modal-title');
  const chartModalSource = document.getElementById('ff-chart-modal-source');
  const chartModalBody = document.getElementById('ff-chart-modal-body');

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (m) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    }[m]));
  }

  function showToast(msg) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.remove(), 250);
    }, 3200);
  }

  // Populate Categorized <select> cleanly
  function populateCategories() {
    if (!categorySelect) return;
    categorySelect.innerHTML = '';
    for (const group of CATEGORIES_ORDER) {
      const optgroup = document.createElement('optgroup');
      optgroup.label = group.group;
      for (const catId of group.items) {
        const spec = Charts.CATEGORY_SPECS[catId];
        if (!spec) continue;
        const opt = document.createElement('option');
        opt.value = spec.id;
        opt.textContent = spec.label;
        optgroup.appendChild(opt);
      }
      categorySelect.appendChild(optgroup);
    }
    categorySelect.value = state.category;
  }

  // Render dynamic body measurement inputs based on selected category
  function renderMeasurementInputs() {
    if (!dynamicFieldsContainer) return;
    const spec = Charts.CATEGORY_SPECS[state.category] || Charts.CATEGORY_SPECS['t-shirts'];
    const fields = [...spec.requiredFields, ...spec.optionalFields];

    const tooltips = {
      chest: state.gender === 'women' || spec.group === 'full'
        ? 'Measure horizontally around the fullest bust line.'
        : 'Measure horizontally under armpits across fullest chest.',
      waist: 'Measure around your narrowest natural torso crease above navel.',
      hips: 'Measure around widest point of seat and upper hips.',
      shoulders: 'Measure across upper back from left to right bony shoulder tip.',
      neck: 'Measure gently around the base of your neck with 2-finger ease.',
      sleeve: 'From outer shoulder tip over slightly bent elbow to wrist.',
      inseam: 'Crotch seam straight down inner leg to ankle.',
      outseam: 'Waistband line down outside leg to hem.'
    };

    const labels = {
      chest: (state.gender === 'women' || spec.id === 'dresses') ? 'Bust Circumference' : 'Chest Circumference',
      waist: 'Waist Circumference',
      hips: 'Hip / Seat Circumference',
      shoulders: 'Shoulder Width',
      neck: 'Neck Circumference (Collar)',
      sleeve: 'Sleeve Length',
      inseam: 'Inseam Length',
      outseam: 'Outseam Length'
    };

    dynamicFieldsContainer.innerHTML = '';

    fields.forEach((fieldKey) => {
      const isRequired = spec.requiredFields.includes(fieldKey);
      const lim = Charts.MEASUREMENT_LIMITS_CM[fieldKey];
      const minDisp = Engine.fromCm(lim.min, state.unit);
      const maxDisp = Engine.fromCm(lim.max, state.unit);
      const valCm = state.measurements[fieldKey];
      const valDisp = valCm !== '' && valCm !== null && valCm !== undefined
        ? Engine.fromCm(parseFloat(valCm), state.unit)
        : '';

      const wrap = document.createElement('div');
      wrap.className = 'ff-field-card';
      wrap.innerHTML = `
        <div class="ff-field-head">
          <label for="ff-input-${fieldKey}" class="ff-field-label">
            ${escapeHtml(labels[fieldKey] || lim.label)}
            <span class="ff-req-badge ${isRequired ? 'is-req' : 'is-opt'}">${isRequired ? 'Required' : 'Optional'}</span>
          </label>
          <button type="button" class="ff-help-trigger" data-guide="${fieldKey}" title="${escapeHtml(tooltips[fieldKey] || '')}">
            How to measure?
          </button>
        </div>
        <div class="ff-input-row">
          <input
            type="number"
            id="ff-input-${fieldKey}"
            data-field="${fieldKey}"
            class="calc-input ff-body-input"
            value="${valDisp}"
            min="${minDisp}"
            max="${maxDisp}"
            step="0.1"
            placeholder="e.g. ${Engine.fromCm(Math.round((lim.min + lim.max) / 2), state.unit)}"
          />
          <span class="ff-unit-pill">${state.unit}</span>
        </div>
        <div class="ff-field-meta">
          <span>Range: ${minDisp}–${maxDisp} ${state.unit}</span>
          <span class="ff-field-error" id="ff-err-${fieldKey}" role="alert"></span>
        </div>
      `;
      dynamicFieldsContainer.appendChild(wrap);
    });

    // Attach listeners to newly built inputs and inline guide triggers
    dynamicFieldsContainer.querySelectorAll('.ff-body-input').forEach((input) => {
      input.addEventListener('input', (e) => {
        const fk = e.target.dataset.field;
        const val = e.target.value.trim();
        state.measurements[fk] = val === '' ? '' : Engine.toCm(parseFloat(val), state.unit);
        clearFieldError(fk);
        if (state.lastResult && val !== '') runCalculation(false);
      });
      input.addEventListener('focus', (e) => {
        selectMeasurementGuide(e.target.dataset.field);
      });
    });

    dynamicFieldsContainer.querySelectorAll('.ff-help-trigger').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.guide;
        selectMeasurementGuide(key);
        const guideSec = document.getElementById('visual-measurement-guide');
        if (guideSec) guideSec.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    if (categoryNoteEl) {
      categoryNoteEl.textContent = spec.fitNote;
    }

    // Update top guide highlight to first required metric of active category
    if (spec.requiredFields.length > 0 && MEASUREMENT_GUIDE_DATA[spec.requiredFields[0]]) {
      selectMeasurementGuide(spec.requiredFields[0]);
    }

    populateChartSelect();
  }

  function clearFieldError(fieldKey) {
    const errEl = document.getElementById(`ff-err-${fieldKey}`);
    if (errEl) errEl.textContent = '';
  }

  function populateChartSelect() {
    if (!chartSelect) return;
    const prev = chartSelect.value || state.selectedChartId;
    chartSelect.innerHTML = `
      <option value="standard">Standard Documented Baseline (ISO / ASTM / BIS Reference)</option>
      <option value="block:tailored:ZARA">Illustrative Brand — Zara Tailored Block</option>
      <option value="block:athletic:H&M">Illustrative Brand — H&amp;M Fitted Athletic Block</option>
      <option value="block:oversized:BRAND C">Illustrative Brand — Oversized Boxy Streetwear Block</option>
      <option value="block:classic:CLASSIC HERITAGE">Illustrative Brand — Generous Classic Heritage Block</option>
    `;

    const matchingCustom = state.customCharts.filter(
      (c) => c.is_active !== false && (c.category === state.category || c.category === 'all') && (c.gender === state.gender || c.gender === 'unisex')
    );

    matchingCustom.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = `${c.brand_name} (${c.gender.toUpperCase()} Official Chart)`;
      chartSelect.appendChild(opt);
    });

    const stillExists = [...chartSelect.options].some((o) => o.value === prev);
    chartSelect.value = stillExists ? prev : 'standard';
    state.selectedChartId = chartSelect.value;
  }

  function switchUnit(nextUnit) {
    if (state.unit === nextUnit) return;
    state.unit = nextUnit;
    if (unitBtnCm) unitBtnCm.classList.toggle('active', nextUnit === 'cm');
    if (unitBtnIn) unitBtnIn.classList.toggle('active', nextUnit === 'in');

    // Update height input visually
    if (inputHeight) {
      const hCm = state.measurements.height;
      inputHeight.value = hCm ? Engine.fromCm(hCm, nextUnit) : '';
      inputHeight.min = Engine.fromCm(Charts.MEASUREMENT_LIMITS_CM.height.min, nextUnit);
      inputHeight.max = Engine.fromCm(Charts.MEASUREMENT_LIMITS_CM.height.max, nextUnit);
    }
    const hUnitSpan = document.getElementById('ff-height-unit');
    if (hUnitSpan) hUnitSpan.textContent = nextUnit;

    renderMeasurementInputs();
    if (state.lastResult) runCalculation(false);
  }

  function updateFitDescription() {
    if (!fitDescEl) return;
    const fp = Charts.FIT_PREFERENCES[state.fitPreference];
    if (fp) {
      const spec = Charts.CATEGORY_SPECS[state.category];
      const groupTable = Charts.FIT_EASE_BY_GROUP[spec.easeGroup] || Charts.FIT_EASE_BY_GROUP.upper_knit;
      const fitEase = groupTable[state.fitPreference] || groupTable.regular;
      const mainEase = fitEase.chest || fitEase.waist || [6, 8.5, 11];
      fitDescEl.textContent = `${fp.description} Recommended ease for ${spec.label}: +${mainEase[0]} to +${mainEase[2]} cm (+${Engine.fromCm(mainEase[0], 'in')} to +${Engine.fromCm(mainEase[2], 'in')} in) over body.`;
    }
  }

  // Visual Measurement Guide Controller
  function selectMeasurementGuide(metricKey) {
    const info = MEASUREMENT_GUIDE_DATA[metricKey] || MEASUREMENT_GUIDE_DATA.chest;
    guideButtons.forEach((btn) => {
      const active = btn.dataset.guideKey === metricKey;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    if (guideTitle) guideTitle.textContent = info.title;
    if (guideLocation) guideLocation.textContent = info.location;
    if (guideSteps) {
      guideSteps.innerHTML = info.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('');
    }
    if (guideMistakes) guideMistakes.textContent = info.mistakes;

    // Toggle SVG markers
    document.querySelectorAll('.ff-svg-marker').forEach((g) => {
      g.classList.toggle('is-active', g.id === info.svgId);
    });
  }

  // Calculation Execution & Results Rendering
  function runCalculation(scrollToResult = true) {
    if (formErrorsBanner) {
      formErrorsBanner.hidden = true;
      formErrorsBanner.textContent = '';
    }
    document.querySelectorAll('.ff-field-error').forEach((el) => (el.textContent = ''));

    // Read fresh user info values
    if (inputHeight) {
      const hRaw = inputHeight.value.trim();
      state.measurements.height = hRaw === '' ? '' : Engine.toCm(parseFloat(hRaw), state.unit);
    }
    if (inputWeight) state.measurements.weight = inputWeight.value.trim();
    if (inputAge) state.measurements.age = inputAge.value.trim();

    const payload = {
      gender: state.gender,
      category: state.category,
      fitPreference: state.fitPreference,
      unit: state.unit,
      selectedChartId: state.selectedChartId,
      height: state.measurements.height ? Engine.fromCm(state.measurements.height, state.unit) : '',
      weight: state.measurements.weight,
      age: state.measurements.age,
      measurements: {}
    };

    const spec = Charts.CATEGORY_SPECS[state.category];
    [...spec.requiredFields, ...spec.optionalFields].forEach((fk) => {
      const valCm = state.measurements[fk];
      payload.measurements[fk] = valCm !== '' && valCm !== null && valCm !== undefined
        ? Engine.fromCm(valCm, state.unit)
        : '';
    });

    const result = Engine.recommendSize(payload, state.customCharts);

    if (!result.ok) {
      Object.entries(result.errors || {}).forEach(([k, msg]) => {
        const errSpan = document.getElementById(`ff-err-${k}`);
        if (errSpan) errSpan.textContent = msg;
      });
      if (formErrorsBanner) {
        const firstErr = Object.values(result.errors || {})[0] || 'Check highlighted measurement fields.';
        formErrorsBanner.textContent = firstErr;
        formErrorsBanner.hidden = false;
      }
      return;
    }

    state.lastResult = result;
    renderResultPanel(result);

    if (scrollToResult && resultSection) {
      resultSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function renderResultPanel(res) {
    if (resultEmptyState) resultEmptyState.hidden = true;
    if (resultContent) resultContent.hidden = false;

    const elSize = document.getElementById('ff-res-size');
    const elCat = document.getElementById('ff-res-category');
    const elFit = document.getElementById('ff-res-fit');
    const elAlt = document.getElementById('ff-res-alt');
    const elConfidence = document.getElementById('ff-res-confidence');
    const elStatusPill = document.getElementById('ff-res-status-pill');
    const elChartName = document.getElementById('ff-res-chart-name');
    const elChartSource = document.getElementById('ff-res-chart-source');
    const elExplanation = document.getElementById('ff-res-explanation');
    const elBrandDiff = document.getElementById('ff-res-brand-diff');
    const elIntlGrid = document.getElementById('ff-res-intl-grid');
    const elCompBody = document.getElementById('ff-res-comparison-body');
    const elWarnings = document.getElementById('ff-res-warnings');

    if (elSize) elSize.textContent = res.recommendedSize;
    if (elCat) elCat.textContent = `${res.gender.toUpperCase()} • ${res.category.label}`;
    if (elFit) {
      elFit.textContent = `${res.fitPreference.label} (Target ease: +${Engine.fromCm(res.garmentEase.minEaseCm, res.unit)} to +${Engine.fromCm(res.garmentEase.maxEaseCm, res.unit)} ${res.unit})`;
    }
    if (elAlt) {
      elAlt.textContent = res.alternativeSize
        ? `Alternative Size: ${res.alternativeSize} (${res.confidenceReason})`
        : res.confidenceReason;
    }

    if (elConfidence) {
      const conf = res.fitConfidence || 'Medium';
      elConfidence.textContent = `Fit Confidence: ${conf}`;
      elConfidence.className = `ff-confidence-badge is-${conf.toLowerCase()}`;
    }

    const statusLabels = {
      exact_match: 'Within Ease Window',
      between_sizes: 'Between Two Sizes',
      discrepancy_adjusted: 'Dimension Split Adjusted',
      below_chart: 'Below Chart Estimate',
      above_chart: 'Above Chart Estimate'
    };
    if (elStatusPill) {
      elStatusPill.textContent = `${res.chartSource.isEstimate ? 'Reference • ' : 'Official Chart • '}${statusLabels[res.status] || ''}`;
    }

    if (elChartName) elChartName.textContent = res.chartSource.brandName;
    if (elChartSource) elChartSource.textContent = res.chartSource.source;
    if (elExplanation) elExplanation.textContent = res.explanation;
    if (elBrandDiff) elBrandDiff.textContent = res.brandDifferenceNote;

    if (elWarnings) {
      if (res.warnings && res.warnings.length > 0) {
        elWarnings.hidden = false;
        elWarnings.textContent = res.warnings.join(' ');
      } else {
        elWarnings.hidden = true;
      }
    }

    const elFitBreakdown = document.getElementById('ff-res-fit-breakdown');
    if (elFitBreakdown && Array.isArray(res.fitBreakdown)) {
      elFitBreakdown.innerHTML = res.fitBreakdown.map((fb) => `
        <button type="button" class="ff-fit-break-card ${fb.isSelected ? 'is-selected' : ''}" data-fit-switch="${escapeHtml(fb.id)}" aria-pressed="${fb.isSelected ? 'true' : 'false'}">
          <span class="micro-label">${escapeHtml(fb.label)}</span>
          <strong class="ff-fit-break-size">${escapeHtml(fb.size)}</strong>
          <span class="ff-fit-break-note">${escapeHtml(fb.shortRule)}</span>
        </button>
      `).join('');

      elFitBreakdown.querySelectorAll('.ff-fit-break-card').forEach((cardBtn) => {
        cardBtn.addEventListener('click', () => {
          const nextFit = cardBtn.dataset.fitSwitch;
          state.fitPreference = nextFit;
          fitRadios.forEach((r) => {
            r.checked = r.value === nextFit;
          });
          updateFitDescription();
          runCalculation(false);
        });
      });
    }

    if (elIntlGrid) {
      const regions = [
        { code: 'IN', name: 'India' },
        { code: 'US', name: 'United States' },
        { code: 'UK', name: 'United Kingdom' },
        { code: 'EU', name: 'European Union' },
        { code: 'AU', name: 'Australia' }
      ];
      elIntlGrid.innerHTML = regions.map((r) => `
        <div class="ff-intl-chip">
          <span class="micro-label">${r.code} • ${r.name}</span>
          <strong>${escapeHtml(res.internationalEquivalents[r.code] || 'Varies by label')}</strong>
        </div>
      `).join('');
    }

    if (elCompBody) {
      elCompBody.innerHTML = res.measurementsComparison.map((m) => `
        <tr>
          <td><strong>${escapeHtml(m.label)}</strong></td>
          <td>${escapeHtml(m.bodyValueDisplay)}</td>
          <td>${escapeHtml(m.garmentValueDisplay)}</td>
          <td>${escapeHtml(m.actualEaseDisplay)}</td>
          <td><span class="ff-table-size-pill">${escapeHtml(m.individualSize)}</span></td>
          <td>${escapeHtml(m.easeStatus)}</td>
        </tr>
      `).join('');
    }
  }

  function formatRelationText(relation, deltaCm, unit) {
    if (relation === 'within') return 'Inside chart interval';
    const dDisp = Engine.fromCm(Math.abs(deltaCm), unit);
    if (relation === 'below_chart') return `${dDisp} ${unit} below chart minimum`;
    if (relation === 'above_chart') return `${dDisp} ${unit} above chart maximum`;
    return `${deltaCm > 0 ? '+' : '-'}${dDisp} ${unit} from range edge`;
  }

  function openChartModal() {
    if (!chartModal || !chartModalBody) return;
    const chart = Charts.resolveChart(state.gender, state.category, state.customCharts, state.selectedChartId);
    if (chartModalTitle) chartModalTitle.textContent = chart.brandName;
    if (chartModalSource) chartModalSource.textContent = chart.source;

    const spec = Charts.CATEGORY_SPECS[state.category];
    const cols = [...spec.requiredFields, ...spec.optionalFields].filter((c) => chart.rows.some((r) => (r.garment && r.garment[c] !== undefined) || Array.isArray(r[c])));

    const headerCells = cols.map((c) => `<th>Garment ${escapeHtml(Charts.MEASUREMENT_LIMITS_CM[c]?.label || c)} (${state.unit})</th>`).join('');
    const rowsHtml = chart.rows.map((r) => {
      const metricCells = cols.map((c) => {
        const gVal = r.garment && r.garment[c];
        if (gVal !== undefined && gVal !== null) {
          const rangeText = Array.isArray(r[c]) ? ` <span style="color:var(--text-muted);font-size:0.75rem;">(body ${Engine.fromCm(r[c][0], state.unit)}–${Engine.fromCm(r[c][1], state.unit)})</span>` : '';
          return `<td><strong>${Engine.fromCm(Number(gVal), state.unit)}</strong>${rangeText}</td>`;
        }
        if (Array.isArray(r[c])) {
          return `<td>${Engine.fromCm(r[c][0], state.unit)}–${Engine.fromCm(r[c][1], state.unit)}</td>`;
        }
        return '<td>—</td>';
      }).join('');
      const isRec = state.lastResult && state.lastResult.recommendedSize === r.size;
      return `
        <tr class="${isRec ? 'active-matched-row' : ''}">
          <td><strong>${escapeHtml(r.size)}</strong>${isRec ? ' <span class="micro-label">(MATCH)</span>' : ''}</td>
          ${metricCells}
          <td>IN ${escapeHtml(r.intl?.IN || '—')} / US ${escapeHtml(r.intl?.US || '—')} / UK ${escapeHtml(r.intl?.UK || '—')} / EU ${escapeHtml(r.intl?.EU || '—')} / AU ${escapeHtml(r.intl?.AU || '—')}</td>
        </tr>
      `;
    }).join('');

    chartModalBody.innerHTML = `
      <table class="converter-table">
        <thead>
          <tr>
            <th>Size</th>
            ${headerCells}
            <th>Regional Equivalents</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;
    chartModal.classList.add('is-open');
    chartModal.setAttribute('aria-hidden', 'false');
  }

  // Supabase Client, Auth, Saved Profiles & Active Custom Charts
  function initSupabaseIntegration() {
    const url = localStorage.getItem('sizeonce_sb_url') || '';
    const key = localStorage.getItem('sizeonce_sb_key') || '';
    const sbUrlInput = document.getElementById('ff-sb-url');
    const sbKeyInput = document.getElementById('ff-sb-key');
    if (sbUrlInput) sbUrlInput.value = url;
    if (sbKeyInput) sbKeyInput.value = key;

    if (url && key && window.supabase) {
      try {
        state.supabaseClient = window.supabase.createClient(url, key);
        state.supabaseClient.auth.onAuthStateChange((event) => {
          if (event === 'PASSWORD_RECOVERY') {
            openAuthWithMode('update_password');
            showToast('Verified reset link. Enter your new password below.');
          }
        });
        checkAuthSession();
        loadActiveBrandCharts();
      } catch (err) {
        console.warn('Supabase init error:', err);
        updateAuthUI();
      }
    } else {
      updateAuthUI();
    }
  }

  async function checkAuthSession() {
    if (!state.supabaseClient) return;
    const { data } = await state.supabaseClient.auth.getSession();
    state.user = data?.session?.user || null;
    await checkAdminRole();
    updateAuthUI();
    if (state.user) {
      await loadSavedProfiles();
    } else {
      renderSavedProfiles([]);
    }
  }

  const AUTHORIZED_ADMIN_EMAIL = 'shaikjasim412@gmail.com';

  async function checkAdminRole() {
    state.isAdmin = false;
    if (!state.supabaseClient || !state.user) return;
    const userEmail = (state.user.email || '').trim().toLowerCase();
    if (userEmail !== AUTHORIZED_ADMIN_EMAIL) {
      state.isAdmin = false;
      return;
    }
    try {
      const { data } = await state.supabaseClient
        .from('admin_users')
        .select('user_id, email')
        .eq('user_id', state.user.id)
        .maybeSingle();
      state.isAdmin = Boolean(
        data &&
        data.user_id &&
        (data.email || '').trim().toLowerCase() === AUTHORIZED_ADMIN_EMAIL
      );
    } catch (e) {
      state.isAdmin = false;
    }
  }

  async function loadActiveBrandCharts() {
    if (!state.supabaseClient) return;
    try {
      const { data, error } = await state.supabaseClient
        .from('size_charts')
        .select('*')
        .eq('is_active', true);
      if (!error && Array.isArray(data)) {
        state.customCharts = data;
        populateChartSelect();
      }
    } catch (e) {}
  }

  function updateAuthUI() {
    if (authStatusText) {
      if (!state.supabaseClient) {
        authStatusText.textContent = 'Connect Cloud Project to Sign In';
      } else if (state.user) {
        authStatusText.textContent = `Signed in: ${state.user.email}${state.isAdmin ? ' (Admin)' : ''}`;
      } else {
        authStatusText.textContent = 'Guest Session (Measurements not stored remotely)';
      }
    }
    if (btnOpenAuthModal) btnOpenAuthModal.hidden = Boolean(state.user);
    if (btnSignOut) {
      btnSignOut.hidden = !state.user;
      btnSignOut.style.display = state.user ? 'inline-flex' : 'none';
    }
    if (adminPortalLink) {
      const showAdmin = Boolean(
        state.isAdmin &&
        state.user &&
        (state.user.email || '').trim().toLowerCase() === AUTHORIZED_ADMIN_EMAIL
      );
      adminPortalLink.hidden = !showAdmin;
      adminPortalLink.style.display = showAdmin ? 'inline-flex' : 'none';
    }
  }

  async function saveCurrentProfile() {
    const profileNameInput = document.getElementById('ff-profile-name');
    const profileName = (profileNameInput && profileNameInput.value.trim()) || `${state.gender.toUpperCase()} ${Charts.CATEGORY_SPECS[state.category].label} Profile`;

    if (!state.supabaseClient) {
      showToast('Connect Supabase settings first to store cloud profiles.');
      if (sbSettingsModal) {
        sbSettingsModal.classList.add('is-open');
        sbSettingsModal.setAttribute('aria-hidden', 'false');
      }
      return;
    }

    if (!state.user) {
      showToast('Sign in to save private measurements to your profile.');
      openAuthWithMode('signin');
      return;
    }

    const numOrNull = (v) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v));

    const row = {
      user_id: state.user.id,
      profile_name: profileName,
      gender: state.gender,
      unit: state.unit,
      height: numOrNull(state.measurements.height),
      weight: numOrNull(state.measurements.weight),
      age: numOrNull(state.measurements.age),
      chest: numOrNull(state.measurements.chest),
      waist: numOrNull(state.measurements.waist),
      hips: numOrNull(state.measurements.hips),
      shoulders: numOrNull(state.measurements.shoulders),
      neck: numOrNull(state.measurements.neck),
      sleeve: numOrNull(state.measurements.sleeve),
      inseam: numOrNull(state.measurements.inseam),
      outseam: numOrNull(state.measurements.outseam),
      updated_at: new Date().toISOString()
    };

    try {
      let resp;
      if (state.editingProfileId) {
        resp = await state.supabaseClient
          .from('saved_fit_profiles')
          .update(row)
          .eq('id', state.editingProfileId)
          .eq('user_id', state.user.id);
      } else {
        resp = await state.supabaseClient.from('saved_fit_profiles').insert([row]);
      }

      if (resp.error) throw resp.error;
      showToast(state.editingProfileId ? 'Updated saved size profile.' : 'Saved measurements to private profile.');
      state.editingProfileId = null;
      if (profileNameInput) profileNameInput.value = '';
      await loadSavedProfiles();
    } catch (err) {
      showToast(`Could not save profile: ${err.message}`);
    }
  }

  async function loadSavedProfiles() {
    if (!state.supabaseClient || !state.user) return;
    try {
      const { data, error } = await state.supabaseClient
        .from('saved_fit_profiles')
        .select('*')
        .eq('user_id', state.user.id)
        .order('updated_at', { ascending: false });
      if (error) throw error;
      renderSavedProfiles(data || []);
    } catch (err) {
      renderSavedProfiles([]);
    }
  }

  function renderSavedProfiles(profiles) {
    if (!savedProfilesList) return;
    if (!state.user) {
      savedProfilesList.innerHTML = '<p class="ff-empty-note">Sign in to create, update, reuse, or delete private saved body measurement profiles. Anonymous calculations are never uploaded automatically.</p>';
      return;
    }
    if (profiles.length === 0) {
      savedProfilesList.innerHTML = '<p class="ff-empty-note">No saved profiles yet. Enter measurements and click "Save My Size Profile" after calculating.</p>';
      return;
    }

    savedProfilesList.innerHTML = profiles.map((p) => `
      <div class="ff-saved-item">
        <div>
          <strong>${escapeHtml(p.profile_name)}</strong>
          <div class="ff-saved-meta">${escapeHtml(p.gender.toUpperCase())} • Chest ${p.chest ?? '—'} cm • Waist ${p.waist ?? '—'} cm • Hips ${p.hips ?? '—'} cm</div>
        </div>
        <div class="ff-saved-actions">
          <button type="button" class="preset-btn ff-load-profile" data-id="${escapeHtml(p.id)}">Load</button>
          <button type="button" class="preset-btn ff-edit-profile" data-id="${escapeHtml(p.id)}">Edit</button>
          <button type="button" class="btn-remove-brand ff-del-profile" data-id="${escapeHtml(p.id)}">Delete</button>
        </div>
      </div>
    `).join('');

    savedProfilesList.querySelectorAll('.ff-load-profile, .ff-edit-profile').forEach((btn) => {
      btn.addEventListener('click', () => {
        const prof = profiles.find((x) => x.id === btn.dataset.id);
        if (!prof) return;
        applyProfileToForm(prof);
        state.editingProfileId = btn.classList.contains('ff-edit-profile') ? prof.id : null;
        const nameEl = document.getElementById('ff-profile-name');
        if (nameEl) nameEl.value = prof.profile_name;
        showToast(btn.classList.contains('ff-edit-profile') ? `Editing "${prof.profile_name}" — save to update.` : `Loaded "${prof.profile_name}".`);
        runCalculation(true);
      });
    });

    savedProfilesList.querySelectorAll('.ff-del-profile').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!state.supabaseClient || !state.user) return;
        const { error } = await state.supabaseClient
          .from('saved_fit_profiles')
          .delete()
          .eq('id', btn.dataset.id)
          .eq('user_id', state.user.id);
        if (!error) {
          showToast('Deleted saved profile.');
          await loadSavedProfiles();
        }
      });
    });
  }

  function applyProfileToForm(p) {
    state.gender = p.gender || 'men';
    genderButtons.forEach((b) => b.classList.toggle('active', b.dataset.gender === state.gender));
    state.unit = p.unit === 'in' ? 'in' : 'cm';
    if (unitBtnCm) unitBtnCm.classList.toggle('active', state.unit === 'cm');
    if (unitBtnIn) unitBtnIn.classList.toggle('active', state.unit === 'in');

    ['height', 'weight', 'age', 'chest', 'waist', 'hips', 'shoulders', 'neck', 'sleeve', 'inseam', 'outseam'].forEach((k) => {
      state.measurements[k] = p[k] !== null && p[k] !== undefined ? p[k] : '';
    });

    if (inputHeight) inputHeight.value = state.measurements.height ? Engine.fromCm(state.measurements.height, state.unit) : '';
    if (inputWeight) inputWeight.value = state.measurements.weight || '';
    if (inputAge) inputAge.value = state.measurements.age || '';
    renderMeasurementInputs();
  }

  // Bind UI Events
  genderButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.gender = btn.dataset.gender;
      genderButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      renderMeasurementInputs();
      updateFitDescription();
      if (state.lastResult) runCalculation(false);
    });
  });

  if (categorySelect) {
    categorySelect.addEventListener('change', (e) => {
      state.category = e.target.value;
      renderMeasurementInputs();
      updateFitDescription();
      if (state.lastResult) runCalculation(false);
    });
  }

  fitRadios.forEach((radio) => {
    radio.addEventListener('change', (e) => {
      if (e.target.checked) {
        state.fitPreference = e.target.value;
        updateFitDescription();
        if (state.lastResult) runCalculation(false);
      }
    });
  });

  if (chartSelect) {
    chartSelect.addEventListener('change', (e) => {
      state.selectedChartId = e.target.value;
      if (state.lastResult) runCalculation(false);
    });
  }

  if (unitBtnCm) unitBtnCm.addEventListener('click', () => switchUnit('cm'));
  if (unitBtnIn) unitBtnIn.addEventListener('click', () => switchUnit('in'));

  if (formEl) {
    formEl.addEventListener('submit', (e) => {
      e.preventDefault();
      runCalculation(true);
    });
  }
  if (btnRecalculate) btnRecalculate.addEventListener('click', () => runCalculation(false));
  if (btnChangeMeasurements) {
    btnChangeMeasurements.addEventListener('click', () => {
      if (formEl) formEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  if (btnViewChart) btnViewChart.addEventListener('click', openChartModal);
  if (btnSaveProfile) btnSaveProfile.addEventListener('click', saveCurrentProfile);

  guideButtons.forEach((btn) => {
    btn.addEventListener('click', () => selectMeasurementGuide(btn.dataset.guideKey));
  });

  // Modals close/open listeners
  if (btnCloseChartModal && chartModal) {
    btnCloseChartModal.addEventListener('click', () => {
      chartModal.classList.remove('is-open');
      chartModal.setAttribute('aria-hidden', 'true');
    });
  }

  const authTitleEl = document.getElementById('ff-auth-title');
  const authSubtitleEl = document.getElementById('ff-auth-subtitle');
  const authTabsWrap = document.getElementById('ff-auth-tabs');
  const authEmailField = document.getElementById('ff-auth-email-field');
  const authPasswordField = document.getElementById('ff-auth-password-field');
  const authPasswordLabel = document.getElementById('ff-auth-password-label');
  const authEmailInput = document.getElementById('ff-auth-email');
  const authPasswordInput = document.getElementById('ff-auth-password');
  const btnForgotPassword = document.getElementById('ff-btn-forgot-password');
  const authSwitchRow = document.getElementById('ff-auth-switch-row');
  const authSwitchPrompt = document.getElementById('ff-auth-switch-prompt');
  const btnAuthSwitch = document.getElementById('ff-btn-auth-switch');

  function clearAuthInputs() {
    if (authEmailInput && document.activeElement !== authEmailInput) {
      authEmailInput.value = '';
    }
    if (authPasswordInput && document.activeElement !== authPasswordInput) {
      authPasswordInput.value = '';
    }
  }
  clearAuthInputs();
  setTimeout(clearAuthInputs, 60);

  function setAuthMode(mode) {
    if (['signup', 'reset', 'update_password'].includes(mode)) {
      authMode = mode;
    } else {
      authMode = 'signin';
    }

    if (authTabsWrap) authTabsWrap.hidden = authMode === 'update_password';
    authModeTabs.forEach((t) => t.classList.toggle('active', t.dataset.mode === authMode));

    const showEmail = authMode !== 'update_password';
    const showPassword = authMode !== 'reset';

    if (authEmailField) authEmailField.hidden = !showEmail;
    if (authEmailInput) {
      authEmailInput.required = showEmail;
      authEmailInput.disabled = !showEmail;
    }

    if (authPasswordField) authPasswordField.hidden = !showPassword;
    if (authPasswordInput) {
      authPasswordInput.required = showPassword;
      authPasswordInput.disabled = !showPassword;
      authPasswordInput.autocomplete = 'new-password';
      authPasswordInput.placeholder = authMode === 'update_password'
        ? 'Enter new password (min 6 characters)'
        : 'Enter your password';
    }
    if (authPasswordLabel) {
      authPasswordLabel.textContent = authMode === 'update_password' ? 'New Password' : 'Password';
    }

    if (btnForgotPassword) btnForgotPassword.hidden = authMode !== 'signin';

    if (authMode === 'signup') {
      if (authTitleEl) authTitleEl.textContent = 'New User Registration';
      if (authSubtitleEl) authSubtitleEl.textContent = 'Create a new account with your email and password to save private size profiles.';
      if (authSubmitBtn) authSubmitBtn.textContent = 'Create Account & Login';
      if (authSwitchRow) authSwitchRow.hidden = false;
      if (authSwitchPrompt) authSwitchPrompt.textContent = 'Already have an account?';
      if (btnAuthSwitch) btnAuthSwitch.textContent = 'Back to Login';
    } else if (authMode === 'reset') {
      if (authTitleEl) authTitleEl.textContent = 'Forgot Password';
      if (authSubtitleEl) authSubtitleEl.textContent = 'Enter your registered email address and we will send a password reset link.';
      if (authSubmitBtn) authSubmitBtn.textContent = 'Send Reset Link';
      if (authSwitchRow) authSwitchRow.hidden = false;
      if (authSwitchPrompt) authSwitchPrompt.textContent = 'Remembered your password?';
      if (btnAuthSwitch) btnAuthSwitch.textContent = 'Back to Login';
    } else if (authMode === 'update_password') {
      if (authTitleEl) authTitleEl.textContent = 'Set New Password';
      if (authSubtitleEl) authSubtitleEl.textContent = 'Enter a new password for your SizeOnce account.';
      if (authSubmitBtn) authSubmitBtn.textContent = 'Save New Password';
      if (authSwitchRow) authSwitchRow.hidden = true;
    } else {
      if (authTitleEl) authTitleEl.textContent = 'Login to SizeOnce';
      if (authSubtitleEl) authSubtitleEl.textContent = 'Enter your email and password to access your private saved measurement profiles.';
      if (authSubmitBtn) authSubmitBtn.textContent = 'Login';
      if (authSwitchRow) authSwitchRow.hidden = false;
      if (authSwitchPrompt) authSwitchPrompt.textContent = 'New to SizeOnce?';
      if (btnAuthSwitch) btnAuthSwitch.textContent = 'Create New User';
    }

    if (authFeedback) authFeedback.textContent = '';
  }

  function openAuthWithMode(mode) {
    if (!state.supabaseClient) {
      showToast('Connect Supabase Project URL & Anon Key first.');
      if (sbSettingsModal) {
        sbSettingsModal.classList.add('is-open');
        sbSettingsModal.setAttribute('aria-hidden', 'false');
      }
      return;
    }
    clearAuthInputs();
    setAuthMode(mode);
    if (authModal) {
      authModal.classList.add('is-open');
      authModal.setAttribute('aria-hidden', 'false');
    }
  }

  if (btnOpenAuthModal) btnOpenAuthModal.addEventListener('click', () => openAuthWithMode('signin'));
  if (btnForgotPassword) btnForgotPassword.addEventListener('click', () => setAuthMode('reset'));
  if (btnAuthSwitch) {
    btnAuthSwitch.addEventListener('click', () => {
      setAuthMode(authMode === 'signin' ? 'signup' : 'signin');
    });
  }

  authModeTabs.forEach((tab) => {
    tab.addEventListener('click', () => setAuthMode(tab.dataset.mode));
  });

  if (btnCloseAuthModal && authModal) {
    btnCloseAuthModal.addEventListener('click', () => {
      clearAuthInputs();
      authModal.classList.remove('is-open');
      authModal.setAttribute('aria-hidden', 'true');
    });
  }

  if (authForm) {
    authForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.supabaseClient) return;
      const email = authEmailInput ? authEmailInput.value.trim() : '';
      const password = authPasswordInput ? authPasswordInput.value : '';

      if (authMode === 'reset') {
        if (!email) {
          if (authFeedback) authFeedback.textContent = 'Please enter your email address.';
          return;
        }
        if (authFeedback) authFeedback.textContent = 'Sending password reset link...';
        const redirectTo = `${window.location.origin}/clothing-size-calculator`;
        const { error } = await state.supabaseClient.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) {
          if (authFeedback) authFeedback.textContent = error.message;
          return;
        }
        if (authPasswordInput) authPasswordInput.value = '';
        if (authFeedback) {
          authFeedback.textContent = `Password reset link sent to ${email}. Open the email link to set a new password.`;
        }
        showToast(`Reset link sent to ${email}`);
        return;
      }

      if (authMode === 'update_password') {
        if (!password || password.length < 6) {
          if (authFeedback) authFeedback.textContent = 'New password must be at least 6 characters.';
          return;
        }
        if (authFeedback) authFeedback.textContent = 'Updating password...';
        const { error } = await state.supabaseClient.auth.updateUser({ password });
        if (error) {
          if (authFeedback) authFeedback.textContent = error.message;
          return;
        }
        clearAuthInputs();
        if (authModal) {
          authModal.classList.remove('is-open');
          authModal.setAttribute('aria-hidden', 'true');
        }
        showToast('Password updated successfully.');
        await checkAuthSession();
        return;
      }

      if (authMode === 'signup') {
        if (authFeedback) authFeedback.textContent = 'Creating new account...';
        const { data, error } = await state.supabaseClient.auth.signUp({ email, password });
        if (error) {
          if (authFeedback) authFeedback.textContent = error.message;
          return;
        }
        if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          if (authFeedback) authFeedback.textContent = 'This email is already registered. Switch to the Login tab.';
          return;
        }
        if (!data?.session) {
          if (authFeedback) {
            authFeedback.textContent = 'New user created! Disable "Confirm email" in Supabase Auth -> Sign In / Providers -> Email for immediate login, or confirm your email.';
          }
          return;
        }
        clearAuthInputs();
        if (authModal) {
          authModal.classList.remove('is-open');
          authModal.setAttribute('aria-hidden', 'true');
        }
        showToast(`New user registered & logged in: ${email}`);
        await checkAuthSession();
        return;
      }

      if (authFeedback) authFeedback.textContent = 'Logging in...';
      const { error } = await state.supabaseClient.auth.signInWithPassword({ email, password });
      if (error) {
        if (authFeedback) authFeedback.textContent = error.message;
        return;
      }

      clearAuthInputs();
      if (authModal) {
        authModal.classList.remove('is-open');
        authModal.setAttribute('aria-hidden', 'true');
      }
      showToast(`Logged in as ${email}`);
      await checkAuthSession();
    });
  }

  if (btnSignOut) {
    btnSignOut.addEventListener('click', async () => {
      if (!state.supabaseClient) return;
      await state.supabaseClient.auth.signOut();
      clearAuthInputs();
      state.user = null;
      state.isAdmin = false;
      updateAuthUI();
      renderSavedProfiles([]);
      showToast('Signed out.');
    });
  }

  if (btnOpenCloudSettings && sbSettingsModal) {
    btnOpenCloudSettings.addEventListener('click', () => {
      sbSettingsModal.classList.add('is-open');
      sbSettingsModal.setAttribute('aria-hidden', 'false');
    });
  }
  if (btnCloseSbModal && sbSettingsModal) {
    btnCloseSbModal.addEventListener('click', () => {
      sbSettingsModal.classList.remove('is-open');
      sbSettingsModal.setAttribute('aria-hidden', 'true');
    });
  }
  if (sbSettingsForm) {
    sbSettingsForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const url = document.getElementById('ff-sb-url').value.trim();
      const key = document.getElementById('ff-sb-key').value.trim();
      try {
        localStorage.setItem('sizeonce_sb_url', url);
        localStorage.setItem('sizeonce_sb_key', key);
      } catch (err) {}
      if (sbSettingsModal) {
        sbSettingsModal.classList.remove('is-open');
        sbSettingsModal.setAttribute('aria-hidden', 'true');
      }
      initSupabaseIntegration();
      showToast('Updated Supabase connection settings.');
    });
  }

  // Initialize UI & Run Initial Measurement-Based Recommendation
  populateCategories();
  renderMeasurementInputs();
  updateFitDescription();
  selectMeasurementGuide('chest');
  initSupabaseIntegration();
  runCalculation(false);
});
