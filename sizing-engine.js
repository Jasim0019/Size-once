/**
 * SIZEONCE — Reusable Universal Clothing Sizing Algorithm
 *
 * Evaluates anthropometric measurements (normalized in cm) against documented
 * international standard size charts or admin-configured brand charts.
 *
 * Works in both Browser (window.SizeOnceEngine) and Node.js (module.exports).
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const charts = require('./sizing-charts');
    module.exports = factory(charts);
  } else {
    root.SizeOnceEngine = factory(root.SizeOnceCharts);
  }
}(typeof self !== 'undefined' ? self : this, function (Charts) {
  'use strict';

  const INCH_TO_CM = 2.54;

  function toCm(value, unit) {
    if (value === null || value === undefined || value === '') return null;
    const num = typeof value === 'number' ? value : parseFloat(value);
    if (!Number.isFinite(num)) return null;
    return unit === 'in' ? Math.round(num * INCH_TO_CM * 100) / 100 : Math.round(num * 100) / 100;
  }

  function fromCm(valueCm, unit) {
    if (valueCm === null || valueCm === undefined || !Number.isFinite(valueCm)) return null;
    return unit === 'in' ? Math.round((valueCm / INCH_TO_CM) * 10) / 10 : Math.round(valueCm * 10) / 10;
  }

  function getActiveFieldList(categoryId) {
    const spec = Charts.CATEGORY_SPECS[categoryId] || Charts.CATEGORY_SPECS['t-shirts'];
    return {
      spec,
      allFields: [...spec.requiredFields, ...spec.optionalFields]
    };
  }

  /**
   * Validates raw user inputs according to the selected garment category & unit.
   * Height and weight are optional context and never replace missing body dimensions.
   */
  function validateInput(payload) {
    const unit = payload.unit === 'in' ? 'in' : 'cm';
    const categoryId = payload.category || 't-shirts';
    const spec = Charts.CATEGORY_SPECS[categoryId];

    if (!spec) {
      return {
        valid: false,
        errors: { category: 'Please select a valid clothing category.' },
        normalizedCm: {}
      };
    }

    const errors = {};
    const warnings = [];
    const normalizedCm = {};

    const raw = payload.measurements || {};

    // Height validation (required in UI User Info, validated cleanly if provided)
    if (payload.height !== undefined && payload.height !== null && payload.height !== '') {
      const hCm = toCm(payload.height, unit);
      const hLim = Charts.MEASUREMENT_LIMITS_CM.height;
      if (hCm === null || hCm < hLim.min || hCm > hLim.max) {
        errors.height = `Height must be between ${fromCm(hLim.min, unit)} and ${fromCm(hLim.max, unit)} ${unit}.`;
      } else {
        normalizedCm.height = hCm;
      }
    }

    // Optional Weight (kg) & Age
    if (payload.weight !== undefined && payload.weight !== null && payload.weight !== '') {
      const w = parseFloat(payload.weight);
      if (!Number.isFinite(w) || w < 32 || w > 220) {
        errors.weight = 'Weight must be between 32 and 220 kg.';
      }
    }
    if (payload.age !== undefined && payload.age !== null && payload.age !== '') {
      const a = parseFloat(payload.age);
      if (!Number.isFinite(a) || a < 13 || a > 110) {
        errors.age = 'Please enter an age between 13 and 110.';
      }
    }

    // Validate required and optional body measurements for selected category
    const activeFields = new Set([...spec.requiredFields, ...spec.optionalFields]);

    for (const field of activeFields) {
      const rawVal = raw[field];
      const isReq = spec.requiredFields.includes(field);
      const lim = Charts.MEASUREMENT_LIMITS_CM[field];

      if (rawVal === undefined || rawVal === null || rawVal === '') {
        if (isReq) {
          errors[field] = `${lim ? lim.label : field} is required for ${spec.label}.`;
        }
        continue;
      }

      const valCm = toCm(rawVal, unit);
      if (valCm === null || valCm <= 0) {
        errors[field] = `Enter a valid positive number for ${lim ? lim.label : field}.`;
        continue;
      }

      if (lim && (valCm < lim.min || valCm > lim.max)) {
        errors[field] = `${lim.label} should be between ${fromCm(lim.min, unit)} and ${fromCm(lim.max, unit)} ${unit}.`;
        continue;
      }

      normalizedCm[field] = valCm;
    }

    // Sanity proportion check (soft warning, does not block)
    if (normalizedCm.chest && normalizedCm.waist && normalizedCm.waist > normalizedCm.chest + 20) {
      warnings.push('Your entered waist is significantly larger than chest — double-check your tape positions or compare upper vs lower categories separately.');
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
      warnings,
      normalizedCm
    };
  }

  /**
   * Computes single-dimension match against all rows in a chart.
   */
  function evaluateMetricAcrossRows(rows, metricKey, valueCm) {
    const validRows = rows
      .map((row, idx) => ({ row, idx, range: row[metricKey] }))
      .filter((item) => Array.isArray(item.range) && item.range.length === 2);

    if (validRows.length === 0) return null;

    const minChart = validRows[0].range[0];
    const maxChart = validRows[validRows.length - 1].range[1];

    let exactIndex = -1;
    let closestIndex = 0;
    let smallestDist = Infinity;

    for (let i = 0; i < validRows.length; i++) {
      const [lo, hi] = validRows[i].range;
      const mid = (lo + hi) / 2;
      if (valueCm >= lo && valueCm <= hi) {
        exactIndex = i;
        closestIndex = i;
        smallestDist = 0;
        break;
      }
      const dist = valueCm < lo ? lo - valueCm : valueCm - hi;
      if (dist < smallestDist || (dist === smallestDist && Math.abs(valueCm - mid) < Math.abs(valueCm - (validRows[closestIndex].range[0] + validRows[closestIndex].range[1]) / 2))) {
        smallestDist = dist;
        closestIndex = i;
      }
    }

    const chosen = validRows[closestIndex];
    const [lo, hi] = chosen.range;
    let relation = 'within';
    let deltaCm = 0;
    let nearBoundary = false;

    if (valueCm < minChart) {
      relation = 'below_chart';
      deltaCm = Math.round((valueCm - minChart) * 10) / 10;
    } else if (valueCm > maxChart) {
      relation = 'above_chart';
      deltaCm = Math.round((valueCm - maxChart) * 10) / 10;
    } else if (exactIndex === -1) {
      relation = 'between_sizes';
      deltaCm = valueCm < lo ? Math.round((valueCm - lo) * 10) / 10 : Math.round((valueCm - hi) * 10) / 10;
    } else if (hi - valueCm <= 1.2 || valueCm - lo <= 1.2) {
      nearBoundary = true;
    }

    return {
      metric: metricKey,
      valueCm,
      bestRowIndex: chosen.idx,
      bestSize: chosen.row.size,
      rangeCm: [lo, hi],
      relation,
      nearBoundary,
      deltaCm
    };
  }

  /**
   * Main recommendation entrypoint.
   */
  function recommendSize(payload, customCharts = []) {
    const unit = payload.unit === 'in' ? 'in' : 'cm';
    const gender = ['men', 'women', 'unisex'].includes(payload.gender) ? payload.gender : 'unisex';
    const categoryId = payload.category || 't-shirts';
    const fitPrefKey = ['slim', 'regular', 'relaxed', 'oversized'].includes(payload.fitPreference)
      ? payload.fitPreference
      : 'regular';

    const validation = validateInput(payload);
    if (!validation.valid) {
      return {
        ok: false,
        errors: validation.errors,
        warnings: validation.warnings
      };
    }

    const spec = Charts.CATEGORY_SPECS[categoryId];
    const fitPref = Charts.FIT_PREFERENCES[fitPrefKey];
    const chart = Charts.resolveChart(gender, categoryId, customCharts, payload.selectedChartId);
    const rows = chart.rows;

    // Prioritize circumference metrics that control garment construction
    const metricWeights = {
      chest: 3.0,
      waist: spec.group === 'lower' ? 3.0 : 1.5,
      hips: spec.group === 'lower' || spec.group === 'full' ? 2.5 : 1.0,
      shoulders: spec.stretchFactor === 'woven' || spec.stretchFactor === 'tailored_woven' ? 2.2 : 1.3,
      neck: 1.4,
      sleeve: 0.7,
      inseam: 0.5,
      outseam: 0.5
    };

    const evaluatedMetrics = [];
    const activeFields = [...spec.requiredFields, ...spec.optionalFields];

    for (const metric of activeFields) {
      const valCm = validation.normalizedCm[metric];
      if (valCm === undefined) continue;
      const evalRes = evaluateMetricAcrossRows(rows, metric, valCm);
      if (evalRes) {
        evaluatedMetrics.push(evalRes);
      }
    }

    if (evaluatedMetrics.length === 0) {
      return {
        ok: false,
        errors: { general: 'No matching dimensions found for the selected chart.' },
        warnings: validation.warnings
      };
    }

    // Score each row across all evaluated metrics
    const rowScores = rows.map((row, idx) => {
      let totalPenalty = 0;
      let totalWeight = 0;
      let hasCriticalUnderfit = false;

      for (const m of evaluatedMetrics) {
        const range = row[m.metric];
        if (!Array.isArray(range)) continue;
        const w = metricWeights[m.metric] || 1.0;
        const [lo, hi] = range;
        const mid = (lo + hi) / 2;

        let penalty = 0;
        if (m.valueCm < lo) {
          penalty = (lo - m.valueCm) * 1.4;
        } else if (m.valueCm > hi) {
          // Under-sizing is much more restrictive than slight roominess, especially on woven/denim
          const restrictFactor = (m.metric === 'chest' || m.metric === 'waist' || m.metric === 'hips' || m.metric === 'shoulders') ? 2.2 : 1.3;
          penalty = (m.valueCm - hi) * restrictFactor;
          if (['chest', 'waist', 'hips', 'shoulders'].includes(m.metric) && m.valueCm - hi > 1.5) {
            hasCriticalUnderfit = true;
          }
        } else {
          penalty = Math.abs(m.valueCm - mid) * 0.15;
        }

        totalPenalty += penalty * w;
        totalWeight += w;
      }

      return {
        idx,
        size: row.size,
        score: totalWeight > 0 ? totalPenalty / totalWeight : totalPenalty,
        hasCriticalUnderfit
      };
    });

    rowScores.sort((a, b) => a.score - b.score);

    let primaryIdx = rowScores[0].idx;
    let bodyMatchedSize = rows[primaryIdx].size;

    // If strict woven/full-body item has critical underfit on chest/hips/shoulders, prefer sizing up if next row eliminates underfit
    const nonUnderfitCandidate = rowScores.find((r) => !r.hasCriticalUnderfit);
    if (
      (spec.stretchFactor === 'woven' || spec.stretchFactor === 'tailored_woven' || spec.stretchFactor === 'denim') &&
      rowScores[0].hasCriticalUnderfit &&
      nonUnderfitCandidate &&
      nonUnderfitCandidate.idx > primaryIdx &&
      nonUnderfitCandidate.idx <= primaryIdx + 1
    ) {
      primaryIdx = nonUnderfitCandidate.idx;
      bodyMatchedSize = rows[primaryIdx].size;
    }

    // Apply Fit Preference via Garment Ease Allowance (without falsifying body measurements)
    const primaryDriver = evaluatedMetrics.find((m) => ['chest', 'waist', 'hips'].includes(m.metric)) || evaluatedMetrics[0];
    const chartPrimaryRange = rows[primaryIdx][primaryDriver.metric];
    const standardEase = spec.baseGarmentEaseCm;
    const desiredEase = Math.max(0, standardEase + fitPref.easeDeltaCm);
    const targetGarmentDimCm = Math.round((primaryDriver.valueCm + desiredEase) * 10) / 10;
    const currentRowGarmentMidCm = chartPrimaryRange
      ? Math.round((((chartPrimaryRange[0] + chartPrimaryRange[1]) / 2) + standardEase) * 10) / 10
      : null;

    let finalIdx = primaryIdx;
    let fitShiftReason = '';

    if (fitPrefKey === 'slim' && primaryDriver.relation === 'within' && primaryIdx > 0) {
      // Only suggest sizing down if close to lower boundary of current row
      if (chartPrimaryRange && primaryDriver.valueCm - chartPrimaryRange[0] <= 2.0 && spec.stretchFactor !== 'woven') {
        finalIdx = primaryIdx - 1;
        fitShiftReason = `Your ${primaryDriver.metric} sits near the lower end of ${rows[primaryIdx].size}. For a closer Slim Fit (${desiredEase} cm target garment ease vs ${standardEase} cm standard), ${rows[finalIdx].size} is recommended.`;
      } else {
        fitShiftReason = `${rows[primaryIdx].size} matches your body profile; choose a label's Slim Fit cut in ${rows[primaryIdx].size} rather than sizing down to keep shoulder seams aligned.`;
      }
    } else if ((fitPrefKey === 'relaxed' || fitPrefKey === 'oversized') && finalIdx < rows.length - 1) {
      const upperDiff = chartPrimaryRange ? chartPrimaryRange[1] - primaryDriver.valueCm : 3;
      const shouldSizeUp = fitPrefKey === 'oversized' || upperDiff <= 2.5;
      if (shouldSizeUp) {
        finalIdx = Math.min(rows.length - 1, primaryIdx + 1);
        fitShiftReason = `Your body dimensions match ${rows[primaryIdx].size}, and sizing up to ${rows[finalIdx].size} achieves ${desiredEase} cm total garment ease for your ${fitPref.label} preference without altering body specs.`;
      } else {
        fitShiftReason = `${rows[primaryIdx].size} already gives sufficient garment ease (${standardEase} cm base allowance) because your measurement sits comfortably below the upper limit.`;
      }
    } else {
      fitShiftReason = `${fitPref.label} aligns with standard pattern ease (${desiredEase} cm total garment allowance for ${spec.label}).`;
    }

    const recommendedRow = rows[finalIdx];

    // Determine sensible alternative size
    let alternativeSize = null;
    if (finalIdx !== primaryIdx) {
      alternativeSize = rows[primaryIdx].size;
    } else if (primaryDriver.nearBoundary || primaryDriver.relation === 'between_sizes') {
      const midpoint = chartPrimaryRange ? (chartPrimaryRange[0] + chartPrimaryRange[1]) / 2 : primaryDriver.valueCm;
      if (primaryDriver.valueCm >= midpoint && finalIdx < rows.length - 1) {
        alternativeSize = rows[finalIdx + 1].size;
      } else if (finalIdx > 0) {
        alternativeSize = rows[finalIdx - 1].size;
      }
    } else if (evaluatedMetrics.some((m) => m.bestRowIndex !== finalIdx)) {
      const differing = evaluatedMetrics.find((m) => m.bestRowIndex !== finalIdx && ['chest', 'waist', 'hips', 'shoulders'].includes(m.metric));
      if (differing) alternativeSize = differing.bestSize;
    }

    // Discrepancy checks across body measurements
    const primarySizesByMetric = evaluatedMetrics.filter((m) => ['chest', 'waist', 'hips', 'shoulders'].includes(m.metric));
    const uniqueSizes = [...new Set(primarySizesByMetric.map((m) => m.bestSize))];
    const discrepancyNotes = [];

    if (uniqueSizes.length > 1) {
      const breakdownStr = primarySizesByMetric
        .map((m) => `${Charts.MEASUREMENT_LIMITS_CM[m.metric].label} -> ${m.bestSize}`)
        .join(', ');
      discrepancyNotes.push(
        `Multi-measurement split detected (${breakdownStr}). ${spec.fitNote}`
      );
    }

    // Out-of-chart & between-sizes flags
    const belowChart = evaluatedMetrics.some((m) => m.relation === 'below_chart');
    const aboveChart = evaluatedMetrics.some((m) => m.relation === 'above_chart');
    const betweenSizes = evaluatedMetrics.some((m) => m.relation === 'between_sizes' || m.nearBoundary);

    let status = 'exact_match';
    if (aboveChart) status = 'above_chart';
    else if (belowChart) status = 'below_chart';
    else if (discrepancyNotes.length > 0) status = 'discrepancy_adjusted';
    else if (betweenSizes) status = 'between_sizes';

    if (aboveChart) {
      discrepancyNotes.push(`One or more measurements exceed the largest documented size (${rows[rows.length - 1].size}) in this chart. Result is an upper-bound estimate; verify a brand-specific extended size chart.`);
    }
    if (belowChart) {
      discrepancyNotes.push(`One or more measurements fall below the smallest documented size (${rows[0].size}) in this chart. Result is a lower-bound estimate.`);
    }
    if (betweenSizes && !aboveChart && !belowChart) {
      discrepancyNotes.push(`Your measurements fall between standard grade intervals or near a threshold; consider ${alternativeSize || recommendedRow.size} depending on preferred ease.`);
    }

    // Build clear comparison array
    const measurementsComparison = evaluatedMetrics.map((m) => {
      const lim = Charts.MEASUREMENT_LIMITS_CM[m.metric];
      const recRange = recommendedRow[m.metric];
      return {
        metric: m.metric,
        label: lim ? lim.label : m.metric,
        bodyValueDisplay: `${fromCm(m.valueCm, unit)} ${unit}`,
        bodyCm: m.valueCm,
        recommendedRangeDisplay: Array.isArray(recRange)
          ? `${fromCm(recRange[0], unit)}–${fromCm(recRange[1], unit)} ${unit}`
          : 'Not in chart',
        individualSize: m.bestSize,
        relation: m.relation,
        deltaCm: m.deltaCm
      };
    });

    const summaryExplanation = [
      `Primary body dimensions align closest with ${bodyMatchedSize} in ${chart.brandName}.`,
      fitShiftReason,
      ...discrepancyNotes
    ].filter(Boolean).join(' ');

    return {
      ok: true,
      recommendedSize: recommendedRow.size,
      bodyMatchedSize,
      alternativeSize,
      status,
      gender,
      category: spec,
      fitPreference: fitPref,
      garmentEase: {
        metric: primaryDriver.metric,
        standardEaseCm: standardEase,
        targetEaseCm: desiredEase,
        targetGarmentDisplay: `${fromCm(targetGarmentDimCm, unit)} ${unit}`,
        chartGarmentDisplay: currentRowGarmentMidCm ? `${fromCm(currentRowGarmentMidCm, unit)} ${unit}` : 'N/A'
      },
      unit,
      chartSource: {
        id: chart.id,
        brandName: chart.brandName,
        source: chart.source,
        isEstimate: Boolean(chart.isEstimate)
      },
      internationalEquivalents: recommendedRow.intl || {},
      measurementsComparison,
      discrepancyNotes,
      explanation: summaryExplanation,
      brandDifferenceNote: 'International letter and numerical tags vary significantly across retailers due to proprietary fit blocks, vanity sizing, and fabric elastane content. Compare garment centimeter ranges when switching brands.',
      warnings: validation.warnings,
      chartRows: rows
    };
  }

  return {
    toCm,
    fromCm,
    getActiveFieldList,
    validateInput,
    recommendSize
  };
}));
