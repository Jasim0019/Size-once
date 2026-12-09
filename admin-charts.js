/**
 * SIZEONCE — Admin Size Chart Management Module
 * Authorized administrators (listed in public.admin_users) can create, validate,
 * edit, enable/disable, and delete brand size charts & international mappings.
 *
 * Ordinary users are denied both by UI authorization checks and PostgreSQL RLS.
 * Works in Browser and exports validateChartPayload in Node.js for unit tests.
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SizeOnceAdmin = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /**
   * Strictly validates a brand size chart payload before publishing to Supabase.
   */
  function validateChartPayload(payload) {
    const errors = [];
    if (!payload || typeof payload !== 'object') {
      return { valid: false, errors: ['Chart payload must be a JSON object.'] };
    }

    const brand = String(payload.brand_name || '').trim();
    if (brand.length < 2 || brand.length > 80) {
      errors.push('Brand name must be between 2 and 80 characters.');
    }

    const gender = payload.gender;
    if (!['men', 'women', 'unisex'].includes(gender)) {
      errors.push('Gender must be one of: men, women, unisex.');
    }

    const category = String(payload.category || '').trim();
    if (!category) {
      errors.push('Clothing category is required.');
    }

    const rows = payload.chart_rows;
    if (!Array.isArray(rows) || rows.length === 0) {
      errors.push('At least one size row is required in chart_rows.');
      return { valid: false, errors };
    }

    const seenSizes = new Set();
    const numericDims = ['chest', 'waist', 'hips', 'shoulders', 'neck', 'sleeve', 'inseam', 'outseam'];

    rows.forEach((row, idx) => {
      const label = String(row.size || '').trim();
      if (!label) {
        errors.push(`Row ${idx + 1}: missing size label (e.g. M).`);
      } else if (seenSizes.has(label.toUpperCase())) {
        errors.push(`Row ${idx + 1}: duplicate size label "${label}".`);
      } else {
        seenSizes.add(label.toUpperCase());
      }

      let hasAtLeastOneMetric = false;
      for (const dim of numericDims) {
        if (row.garment && row.garment[dim] !== undefined && row.garment[dim] !== null) {
          hasAtLeastOneMetric = true;
          const gv = Number(row.garment[dim]);
          if (!Number.isFinite(gv) || gv <= 0) {
            errors.push(`Row "${label || idx + 1}": garment.${dim} must be a positive number.`);
          }
        }
        if (row[dim] === undefined || row[dim] === null) continue;
        hasAtLeastOneMetric = true;
        if (!Array.isArray(row[dim]) || row[dim].length !== 2) {
          errors.push(`Row "${label || idx + 1}": ${dim} must be a [minCm, maxCm] pair.`);
          continue;
        }
        const lo = Number(row[dim][0]);
        const hi = Number(row[dim][1]);
        if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo <= 0 || hi <= 0 || lo > hi) {
          errors.push(`Row "${label || idx + 1}": ${dim} range [${row[dim][0]}, ${row[dim][1]}] must have 0 < min <= max.`);
        }
      }

      if (!hasAtLeastOneMetric) {
        errors.push(`Row "${label || idx + 1}": must include at least one measurement range (e.g. chest or waist).`);
      }

      if (!row.intl || typeof row.intl !== 'object' || (!row.intl.IN && !row.intl.US && !row.intl.UK && !row.intl.EU && !row.intl.AU)) {
        errors.push(`Row "${label || idx + 1}": provide international mappings (IN, US, UK, EU, AU).`);
      }
    });

    return {
      valid: errors.length === 0,
      errors
    };
  }

  // Browser DOM Controller
  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      const sbUrl = localStorage.getItem('sizeonce_sb_url') || '';
      const sbKey = localStorage.getItem('sizeonce_sb_key') || '';
      let supabaseClient = null;
      let currentUser = null;
      let isAdmin = false;
      let editingChartId = null;

      const gateNotice = document.getElementById('admin-auth-gate');
      const adminPanel = document.getElementById('admin-workspace');
      const authStatus = document.getElementById('admin-auth-status');
      const loginForm = document.getElementById('admin-login-form');
      const logoutBtn = document.getElementById('admin-logout-btn');

      const chartForm = document.getElementById('admin-chart-form');
      const brandInput = document.getElementById('admin-brand-name');
      const categorySelect = document.getElementById('admin-category');
      const genderSelect = document.getElementById('admin-gender');
      const sourceInput = document.getElementById('admin-source-notes');
      const activeCheck = document.getElementById('admin-is-active');
      const rowsJsonInput = document.getElementById('admin-rows-json');
      const formFeedback = document.getElementById('admin-form-feedback');
      const chartsList = document.getElementById('admin-charts-list');
      const resetFormBtn = document.getElementById('admin-reset-btn');

      const DEFAULT_ROWS_TEMPLATE = [
        { size: 'S', chest: [90, 95], waist: [76, 81], shoulders: [42, 44], intl: { IN: '38', US: 'S (36)', UK: 'S (36)', EU: '46', AU: 'S' } },
        { size: 'M', chest: [96, 101], waist: [82, 87], shoulders: [44, 46], intl: { IN: '40', US: 'M (38)', UK: 'M (38)', EU: '48', AU: 'M' } },
        { size: 'L', chest: [102, 108], waist: [88, 94], shoulders: [46, 48.5], intl: { IN: '42', US: 'L (42)', UK: 'L (42)', EU: '52', AU: 'L' } }
      ];

      if (rowsJsonInput && !rowsJsonInput.value.trim()) {
        rowsJsonInput.value = JSON.stringify(DEFAULT_ROWS_TEMPLATE, null, 2);
      }

      if (window.SizeOnceCharts && categorySelect) {
        Object.values(window.SizeOnceCharts.CATEGORY_SPECS).forEach((spec) => {
          const opt = document.createElement('option');
          opt.value = spec.id;
          opt.textContent = `${spec.label} (${spec.groupLabel})`;
          categorySelect.appendChild(opt);
        });
      }

      function escapeHtml(str) {
        return String(str || '').replace(/[&<>"']/g, (m) => ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#039;'
        }[m]));
      }

      const AUTHORIZED_ADMIN_EMAIL = 'shaikjasim412@gmail.com';

      async function verifyAdminAndLoad() {
        isAdmin = false;
        if (!supabaseClient) {
          if (authStatus) authStatus.textContent = 'Supabase URL & Anon Key not connected. Connect on Home or Fit Finder first.';
          if (gateNotice) gateNotice.hidden = false;
          if (adminPanel) adminPanel.hidden = true;
          return;
        }

        const { data } = await supabaseClient.auth.getSession();
        currentUser = data?.session?.user || null;

        if (!currentUser) {
          if (authStatus) authStatus.textContent = `Sign in with authorized admin email (${AUTHORIZED_ADMIN_EMAIL}).`;
          if (gateNotice) gateNotice.hidden = false;
          if (adminPanel) adminPanel.hidden = true;
          if (logoutBtn) logoutBtn.hidden = true;
          return;
        }

        if (logoutBtn) logoutBtn.hidden = false;

        const signedEmail = (currentUser.email || '').trim().toLowerCase();
        if (signedEmail !== AUTHORIZED_ADMIN_EMAIL) {
          if (authStatus) authStatus.textContent = `Access denied for ${currentUser.email}. Admin Size Charts is restricted exclusively to ${AUTHORIZED_ADMIN_EMAIL}.`;
          if (gateNotice) gateNotice.hidden = false;
          if (adminPanel) adminPanel.hidden = true;
          return;
        }

        const { data: adminRow } = await supabaseClient
          .from('admin_users')
          .select('user_id, email')
          .eq('user_id', currentUser.id)
          .maybeSingle();

        isAdmin = Boolean(
          adminRow &&
          adminRow.user_id &&
          (adminRow.email || '').trim().toLowerCase() === AUTHORIZED_ADMIN_EMAIL
        );

        if (!isAdmin) {
          if (authStatus) authStatus.textContent = `Signed in as ${currentUser.email} — pending public.admin_users authorization in Supabase SQL Editor.`;
          if (gateNotice) gateNotice.hidden = false;
          if (adminPanel) adminPanel.hidden = true;
          return;
        }

        if (authStatus) authStatus.textContent = `Authorized Administrator: ${currentUser.email}`;
        if (gateNotice) gateNotice.hidden = true;
        if (adminPanel) adminPanel.hidden = false;
        await fetchCharts();
      }

      async function fetchCharts() {
        if (!supabaseClient || !isAdmin || !chartsList) return;
        const { data, error } = await supabaseClient
          .from('size_charts')
          .select('*')
          .order('updated_at', { ascending: false });

        if (error) {
          chartsList.innerHTML = `<p class="ff-empty-note">${escapeHtml(error.message)}</p>`;
          return;
        }

        if (!data || data.length === 0) {
          chartsList.innerHTML = '<p class="ff-empty-note">No custom brand charts published yet. Create one using the form above.</p>';
          return;
        }

        chartsList.innerHTML = data.map((c) => `
          <div class="ff-saved-item">
            <div>
              <strong>${escapeHtml(c.brand_name)}</strong>
              <span class="ff-req-badge ${c.is_active ? 'is-req' : 'is-opt'}">${c.is_active ? 'Enabled' : 'Disabled'}</span>
              <div class="ff-saved-meta">${escapeHtml(c.gender.toUpperCase())} • ${escapeHtml(c.category)} • ${Array.isArray(c.chart_rows) ? c.chart_rows.length : 0} sizes • ${escapeHtml(c.source_notes || 'No notes')}</div>
            </div>
            <div class="ff-saved-actions">
              <button type="button" class="preset-btn admin-toggle-btn" data-id="${escapeHtml(c.id)}" data-active="${c.is_active}">${c.is_active ? 'Disable' : 'Enable'}</button>
              <button type="button" class="preset-btn admin-edit-btn" data-id="${escapeHtml(c.id)}">Edit</button>
              <button type="button" class="btn-remove-brand admin-delete-btn" data-id="${escapeHtml(c.id)}">Delete</button>
            </div>
          </div>
        `).join('');

        chartsList.querySelectorAll('.admin-edit-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            const chart = data.find((x) => x.id === btn.dataset.id);
            if (!chart) return;
            editingChartId = chart.id;
            if (brandInput) brandInput.value = chart.brand_name;
            if (categorySelect) categorySelect.value = chart.category;
            if (genderSelect) genderSelect.value = chart.gender;
            if (sourceInput) sourceInput.value = chart.source_notes || '';
            if (activeCheck) activeCheck.checked = Boolean(chart.is_active);
            if (rowsJsonInput) rowsJsonInput.value = JSON.stringify(chart.chart_rows, null, 2);
            if (formFeedback) formFeedback.textContent = `Editing "${chart.brand_name}" — save to publish updates.`;
          });
        });

        chartsList.querySelectorAll('.admin-toggle-btn').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const nextState = btn.dataset.active !== 'true';
            await supabaseClient
              .from('size_charts')
              .update({ is_active: nextState, updated_at: new Date().toISOString() })
              .eq('id', btn.dataset.id);
            await fetchCharts();
          });
        });

        chartsList.querySelectorAll('.admin-delete-btn').forEach((btn) => {
          btn.addEventListener('click', async () => {
            await supabaseClient.from('size_charts').delete().eq('id', btn.dataset.id);
            await fetchCharts();
          });
        });
      }

      if (sbUrl && sbKey && window.supabase) {
        supabaseClient = window.supabase.createClient(sbUrl, sbKey);
      }

      const sbForm = document.getElementById('admin-sb-form');
      const sbUrlInput = document.getElementById('admin-sb-url');
      const sbKeyInput = document.getElementById('admin-sb-key');
      if (sbUrlInput) sbUrlInput.value = sbUrl || 'https://wcrelgjlifcqgmzjeqpp.supabase.co';
      if (sbKeyInput && sbKey) sbKeyInput.value = sbKey;

      if (sbForm) {
        sbForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const nextUrl = sbUrlInput.value.trim();
          const nextKey = sbKeyInput.value.trim();
          localStorage.setItem('sizeonce_sb_url', nextUrl);
          localStorage.setItem('sizeonce_sb_key', nextKey);
          if (window.supabase && nextUrl && nextKey) {
            supabaseClient = window.supabase.createClient(nextUrl, nextKey);
          }
          await verifyAdminAndLoad();
        });
      }

      const adminLoginFeedback = document.getElementById('admin-login-feedback');
      const adminEmailInput = document.getElementById('admin-email');
      const adminPasswordInput = document.getElementById('admin-password');

      function clearAdminLoginInputs() {
        if (adminEmailInput && document.activeElement !== adminEmailInput) {
          adminEmailInput.value = '';
        }
        if (adminPasswordInput && document.activeElement !== adminPasswordInput) {
          adminPasswordInput.value = '';
        }
      }
      clearAdminLoginInputs();
      setTimeout(clearAdminLoginInputs, 60);

      if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!supabaseClient) return;
          const email = adminEmailInput ? adminEmailInput.value.trim() : '';
          const password = adminPasswordInput ? adminPasswordInput.value : '';
          if (email.toLowerCase() !== AUTHORIZED_ADMIN_EMAIL) {
            const msg = `Access denied. Only ${AUTHORIZED_ADMIN_EMAIL} can log into Admin Size Charts.`;
            if (adminLoginFeedback) adminLoginFeedback.textContent = msg;
            if (authStatus) authStatus.textContent = msg;
            return;
          }
          if (adminLoginFeedback) adminLoginFeedback.textContent = 'Logging in...';
          const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
          if (error) {
            if (adminLoginFeedback) adminLoginFeedback.textContent = error.message;
            if (authStatus) authStatus.textContent = error.message;
            return;
          }
          clearAdminLoginInputs();
          if (adminLoginFeedback) adminLoginFeedback.textContent = '';
          await verifyAdminAndLoad();
        });
      }

      if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
          if (!supabaseClient) return;
          await supabaseClient.auth.signOut();
          clearAdminLoginInputs();
          currentUser = null;
          isAdmin = false;
          await verifyAdminAndLoad();
        });
      }

      if (resetFormBtn) {
        resetFormBtn.addEventListener('click', () => {
          editingChartId = null;
          if (chartForm) chartForm.reset();
          if (rowsJsonInput) rowsJsonInput.value = JSON.stringify(DEFAULT_ROWS_TEMPLATE, null, 2);
          if (formFeedback) formFeedback.textContent = '';
        });
      }

      if (chartForm) {
        chartForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!supabaseClient || !isAdmin) {
            if (formFeedback) formFeedback.textContent = 'Unauthorized: administrator authorization required.';
            return;
          }

          let parsedRows;
          try {
            parsedRows = JSON.parse(rowsJsonInput.value);
          } catch (err) {
            if (formFeedback) formFeedback.textContent = `Invalid JSON in chart_rows: ${err.message}`;
            return;
          }

          const payload = {
            brand_name: brandInput.value.trim(),
            category: categorySelect.value,
            gender: genderSelect.value,
            source_notes: sourceInput.value.trim(),
            is_active: activeCheck ? activeCheck.checked : true,
            chart_rows: parsedRows,
            created_by: currentUser.id,
            updated_at: new Date().toISOString()
          };

          const validation = validateChartPayload(payload);
          if (!validation.valid) {
            if (formFeedback) formFeedback.textContent = `Validation failed: ${validation.errors.join(' ')}`;
            return;
          }

          const resp = editingChartId
            ? await supabaseClient.from('size_charts').update(payload).eq('id', editingChartId)
            : await supabaseClient.from('size_charts').insert([payload]);

          if (resp.error) {
            if (formFeedback) formFeedback.textContent = resp.error.message;
            return;
          }

          editingChartId = null;
          if (formFeedback) formFeedback.textContent = '✓ Size chart validated and published to database.';
          await fetchCharts();
        });
      }

      verifyAdminAndLoad();
    });
  }

  return {
    validateChartPayload
  };
}));
