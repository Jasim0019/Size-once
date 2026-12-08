/**
 * SIZEONCE — Shared Subpage Interactions (Navigation, Calculator, Converter, Brand Form)
 * Preserves core architecture without external dependencies.
 */

document.addEventListener('DOMContentLoaded', () => {
  // 1. Mobile Navigation Drawer Toggle
  const mobileMenuBtn = document.getElementById('mobile-menu-toggle');
  const mobileDrawer = document.getElementById('mobile-nav-drawer');

  if (mobileMenuBtn && mobileDrawer) {
    mobileMenuBtn.addEventListener('click', () => {
      const isOpen = mobileMenuBtn.getAttribute('aria-expanded') === 'true';
      mobileMenuBtn.setAttribute('aria-expanded', String(!isOpen));
      mobileDrawer.hidden = isOpen;
      mobileDrawer.classList.toggle('is-open', !isOpen);
    });

    mobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
        mobileDrawer.hidden = true;
        mobileDrawer.classList.remove('is-open');
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !mobileDrawer.hidden) {
        mobileMenuBtn.setAttribute('aria-expanded', 'false');
        mobileDrawer.hidden = true;
        mobileDrawer.classList.remove('is-open');
      }
    });
  }

  // 2. Reveal Observer for Subpage Cards
  const revealItems = document.querySelectorAll('.reveal');
  if (revealItems.length > 0) {
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-revealed');
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.08 }
      );
      revealItems.forEach((el) => observer.observe(el));
    } else {
      revealItems.forEach((el) => el.classList.add('is-revealed'));
    }
  }

  // 3. Clothing Size Calculator (/clothing-size-calculator)
  const calcForm = document.getElementById('seo-calculator-form');
  if (calcForm) {
    const cUnitCm = document.getElementById('calc-unit-cm');
    const cUnitIn = document.getElementById('calc-unit-in');
    const cHeight = document.getElementById('calc-height');
    const cChest = document.getElementById('calc-chest');
    const cWaist = document.getElementById('calc-waist');
    const cShoulders = document.getElementById('calc-shoulders');
    const cFitPref = document.getElementById('calc-fit-pref');

    const resBadge = document.getElementById('calc-result-letter');
    const resSummary = document.getElementById('calc-result-summary');
    const resEu = document.getElementById('calc-res-eu');
    const resUsUk = document.getElementById('calc-res-usuk');
    const resIndia = document.getElementById('calc-res-in');
    const resBlock = document.getElementById('calc-res-block');

    let unit = 'cm';
    const toCm = (v) => Math.round(v * 2.54);
    const toIn = (v) => Math.round((v / 2.54) * 10) / 10;

    // Load saved measurements if user already used the main profile demo
    try {
      const saved = localStorage.getItem('sizeonce_measurements');
      if (saved) {
        const m = JSON.parse(saved);
        if (m.height && cHeight) cHeight.value = m.height;
        if (m.chest && cChest) cChest.value = m.chest;
        if (m.waist && cWaist) cWaist.value = m.waist;
        if (m.shoulders && cShoulders) cShoulders.value = m.shoulders;
      }
    } catch (e) {}

    function computeCalculator() {
      const rawH = parseFloat(cHeight.value) || 170;
      const rawC = parseFloat(cChest.value) || 96;
      const rawW = parseFloat(cWaist.value) || 82;
      const rawS = parseFloat(cShoulders.value) || 44;

      const chestCm = unit === 'in' ? toCm(rawC) : rawC;
      const waistCm = unit === 'in' ? toCm(rawW) : rawW;
      const shouldersCm = unit === 'in' ? toCm(rawS) : rawS;
      const heightCm = unit === 'in' ? toCm(rawH) : rawH;
      const pref = cFitPref ? cFitPref.value : 'regular';

      // Save for syncing with homepage /#interactive-demo
      try {
        localStorage.setItem(
          'sizeonce_measurements',
          JSON.stringify({ height: heightCm, chest: chestCm, waist: waistCm, shoulders: shouldersCm })
        );
      } catch (e) {}

      // Fit preference offset in cm
      const offset = pref === 'tailored' ? -2 : pref === 'relaxed' ? 3 : 0;
      const effectiveChest = chestCm + offset;

      let alpha = 'M';
      let eu = '48';
      let usUk = '38';
      let india = '40';

      if (effectiveChest < 89 && waistCm < 75) {
        alpha = 'XS';
        eu = '44';
        usUk = '34';
        india = '36';
      } else if (effectiveChest <= 94 && waistCm <= 80) {
        alpha = 'S';
        eu = '46';
        usUk = '36';
        india = '38';
      } else if (effectiveChest <= 100 && waistCm <= 86) {
        alpha = 'M';
        eu = '48–50';
        usUk = '38–40';
        india = '40';
      } else if (effectiveChest <= 107 && waistCm <= 93) {
        alpha = 'L';
        eu = '52';
        usUk = '42';
        india = '42';
      } else {
        alpha = 'XL';
        eu = '54–56';
        usUk = '44–46';
        india = '44';
      }

      if (resBadge) resBadge.textContent = alpha;
      if (resEu) resEu.textContent = `EU ${eu}`;
      if (resUsUk) resUsUk.textContent = `US/UK ${usUk}`;
      if (resIndia) resIndia.textContent = `IN ${india}`;
      if (resBlock) resBlock.textContent = pref.charAt(0).toUpperCase() + pref.slice(1);
      if (resSummary) {
        resSummary.textContent = `Based on chest ${chestCm} cm, waist ${waistCm} cm, and shoulders ${shouldersCm} cm with a ${pref} drape preference. Individual brands may shift ±1 letter depending on pattern ease.`;
      }
    }

    function switchCalcUnit(nextUnit) {
      if (unit === nextUnit) return;
      unit = nextUnit;
      if (cUnitCm) cUnitCm.classList.toggle('active', unit === 'cm');
      if (cUnitIn) cUnitIn.classList.toggle('active', unit === 'in');

      [cHeight, cChest, cWaist, cShoulders].forEach((input) => {
        if (!input) return;
        const val = parseFloat(input.value);
        if (!isNaN(val)) {
          input.value = unit === 'in' ? toIn(val) : toCm(val);
        }
      });

      document.querySelectorAll('.calc-unit-suffix').forEach((el) => {
        el.textContent = unit;
      });

      computeCalculator();
    }

    if (cUnitCm) cUnitCm.addEventListener('click', () => switchCalcUnit('cm'));
    if (cUnitIn) cUnitIn.addEventListener('click', () => switchCalcUnit('in'));
    [cHeight, cChest, cWaist, cShoulders, cFitPref].forEach((el) => {
      if (el) el.addEventListener('input', computeCalculator);
    });

    computeCalculator();
  }

  // 4. International Size Converter Tabs (/international-size-converter)
  const converterTabs = document.querySelectorAll('.converter-tab-btn');
  const converterPanels = document.querySelectorAll('.converter-panel');
  if (converterTabs.length > 0 && converterPanels.length > 0) {
    converterTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const targetId = tab.dataset.panel;
        converterTabs.forEach((t) => {
          t.classList.remove('active');
          t.setAttribute('aria-selected', 'false');
        });
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');

        converterPanels.forEach((panel) => {
          panel.hidden = panel.id !== targetId;
        });
      });
    });
  }

  // 5. B2B Inquiry Form on /for-fashion-brands (optional Supabase persistence)
  const subBrandForm = document.getElementById('subpage-brand-demo-form');
  const subBrandFeedback = document.getElementById('subpage-brand-feedback');
  if (subBrandForm && subBrandFeedback) {
    subBrandForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const emailInput = document.getElementById('subpage-brand-email');
      const companyInput = document.getElementById('subpage-brand-company');
      const email = emailInput ? emailInput.value.trim() : '';
      const company = companyInput ? companyInput.value.trim() : '';
      if (!email) return;

      const note = company ? `B2B Inquiry (${company})` : 'B2B Inquiry (/for-fashion-brands)';
      let savedToCloud = false;

      try {
        const sbUrl = localStorage.getItem('sizeonce_sb_url') || '';
        const sbKey = localStorage.getItem('sizeonce_sb_key') || '';
        if (sbUrl && sbKey && window.supabase) {
          const client = window.supabase.createClient(sbUrl, sbKey);
          const { error } = await client.from('brand_demo_requests').insert([{ work_email: email, notes: note }]);
          if (!error) savedToCloud = true;
        }
      } catch (err) {
        // Fallback silently to local confirmation
      }

      subBrandFeedback.textContent = savedToCloud
        ? `✓ Inquiry submitted and recorded for ${email}.`
        : `✓ Inquiry received for ${email}. Connect Supabase on the home dashboard if you want automatic cloud storage.`;
      subBrandFeedback.className = 'form-feedback success';
      subBrandForm.reset();
    });
  }
});
