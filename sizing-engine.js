/**
 * SIZEONCE — Measurement-Based Clothing Sizing Algorithm
 *
 * Calculates recommended sizes dynamically by comparing:
 *   - Customer body measurements (cm-normalized)
 *   - Clothing category construction & stretch mechanics
 *   - Selected Fit Type ease allowance (Slim, Regular, Relaxed, Loose, Oversized)
 *   - Actual finished garment measurements of each size row in the active chart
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
  const VALID_FITS = ['slim', 'regular', 'relaxed', 'loose', 'oversized'];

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
   * Height and weight never substitute for body circumferences.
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

    if (payload.height !== undefined && payload.height !== null && payload.height !== '') {
      const hCm = toCm(payload.height, unit);
      const hLim = Charts.MEASUREMENT_LIMITS_CM.height;
      if (hCm === null || hCm < hLim.min || hCm > hLim.max) {
        errors.height = `Height must be between ${fromCm(hLim.min, unit)} and ${fromCm(hLim.max, unit)} ${unit}.`;
      } else {
        normalizedCm.height = hCm;
      }
    }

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

    if (normalizedCm.chest && normalizedCm.waist && normalizedCm.waist > normalizedCm.chest + 20) {
      warnings.push('Your entered waist is significantly larger than chest — double-check your tape positions or evaluate lower-body categories separately.');
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors,
      warnings,
      normalizedCm
    };
  }

  function getEaseWindow(spec, fitKey, metric) {
    if (['sleeve', 'inseam', 'outseam'].includes(metric)) {
      return [-1.5, 0.5, 2.5]; // Length tolerance relative to body length
    }
    const groupTable = Charts.FIT_EASE_BY_GROUP[spec.easeGroup] || Charts.FIT_EASE_BY_GROUP.upper_knit;
    const fitEase = groupTable[fitKey] || groupTable.regular;
    if (Array.isArray(fitEase[metric])) {
      return fitEase[metric];
    }
    if (metric === 'neck') return [1.0, 1.8, 2.6];
    const primaryFallback = fitEase.chest || fitEase.waist || [6, 8.5, 11];
    return primaryFallback;
  }

  /**
   * Evaluates a single metric against every chart size row using finished garment dimensions + target ease.
   */
  function evaluateMetricGarmentMatch(rows, spec, fitKey, metric, bodyCm) {
    const validRows = rows
      .map((row, idx) => ({
        row,
        idx,
        garmentVal: row.garment && Number.isFinite(Number(row.garment[metric])) ? Number(row.garment[metric]) : null
      }))
      .filter((item) => item.garmentVal !== null);

    if (validRows.length === 0) return null;

    const [minEase, idealEase, maxEase] = getEaseWindow(spec, fitKey, metric);
    const targetGarmentCm = bodyCm + idealEase;

    let bestItem = validRows[0];
    let smallestPenalty = Infinity;

    for (const item of validRows) {
      const actualEase = item.garmentVal - bodyCm;
      let penalty;
      if (actualEase < minEase) {
        penalty = (minEase - actualEase) * 2.8;
      } else if (actualEase > maxEase) {
        penalty = (actualEase - maxEase) * 1.6;
      } else {
        penalty = Math.abs(actualEase - idealEase) * 0.25;
      }
      if (penalty < smallestPenalty) {
        smallestPenalty = penalty;
        bestItem = item;
      }
    }

    const firstGarment = validRows[0].garmentVal;
    const lastGarment = validRows[validRows.length - 1].garmentVal;
    const actualEase = Math.round((bestItem.garmentVal - bodyCm) * 10) / 10;

    let relation = 'within_ease';
    if (bodyCm + minEase < firstGarment - 2) {
      relation = 'below_chart';
    } else if (bodyCm + minEase > lastGarment + 1.5) {
      relation = 'above_chart';
    } else if (actualEase < minEase || actualEase > maxEase) {
      relation = 'borderline_ease';
    }

    return {
      metric,
      bodyCm,
      targetGarmentCm: Math.round(targetGarmentCm * 10) / 10,
      easeWindow: [minEase, idealEase, maxEase],
      bestRowIndex: bestItem.idx,
      bestSize: bestItem.row.size,
      garmentValBest: bestItem.garmentVal,
      actualEase,
      relation
    };
  }

  /**
   * Core measurement-based size solver across all active garment metrics for a given Fit Type.
   */
  function solveSizeForFit(rows, spec, fitKey, normalizedCm, metricWeights, activeFields) {
    const evaluatedMetrics = [];
    for (const metric of activeFields) {
      const valCm = normalizedCm[metric];
      if (valCm === undefined) continue;
      const ev = evaluateMetricGarmentMatch(rows, spec, fitKey, metric, valCm);
      if (ev) evaluatedMetrics.push(ev);
    }

    if (evaluatedMetrics.length === 0) return null;

    const scores = rows.map((row, idx) => {
      let totalPenalty = 0;
      let totalWeight = 0;
      let hasCriticalUnderEase = false;
      let outsideEaseCount = 0;

      for (const m of evaluatedMetrics) {
        const garmentDim = row.garment && Number.isFinite(Number(row.garment[m.metric]))
          ? Number(row.garment[m.metric])
          : null;
        if (garmentDim === null) continue;

        const baseW = metricWeights[m.metric] || 1.0;
        const [minEase, idealEase, maxEase] = m.easeWindow;
        const actualEase = garmentDim - m.bodyCm;

        // Optional waist on non-tailored upper garments only restricts if snug/under-ease
        let w = baseW;
        if (spec.group === 'upper' && spec.id !== 'blazers' && m.metric === 'waist' && actualEase >= minEase) {
          w = 0.25;
        }

        let penalty = 0;
        if (actualEase < minEase) {
          const deficit = minEase - actualEase;
          penalty = deficit * 2.8;
          if (!(spec.group === 'upper' && spec.id !== 'blazers' && m.metric === 'waist')) {
            outsideEaseCount++;
          }
          if (['chest', 'waist', 'hips', 'shoulders'].includes(m.metric) && (actualEase < 0 || deficit > 1.8)) {
            hasCriticalUnderEase = true;
          }
        } else if (actualEase > maxEase) {
          const excess = actualEase - maxEase;
          penalty = excess * 1.65;
          if (!(spec.group === 'upper' && spec.id !== 'blazers' && m.metric === 'waist')) {
            outsideEaseCount++;
          }
        } else {
          penalty = Math.abs(actualEase - idealEase) * 0.25;
        }

        totalPenalty += penalty * w;
        totalWeight += w;
      }

      return {
        idx,
        size: row.size,
        score: totalWeight > 0 ? totalPenalty / totalWeight : totalPenalty,
        hasCriticalUnderEase,
        outsideEaseCount
      };
    });

    scores.sort((a, b) => a.score - b.score);

    let chosen = scores[0];

    // If top-ranked size would pull tightly below minimum ease on woven/denim/primary torso,
    // step up one size if the next size removes critical under-ease with acceptable drape.
    if (chosen.hasCriticalUnderEase) {
      const safeLarger = scores.find((s) => !s.hasCriticalUnderEase && s.idx > chosen.idx && s.idx <= chosen.idx + 1);
      if (safeLarger && (safeLarger.score - chosen.score <= 6.5 || spec.stretchFactor !== 'knit')) {
        chosen = safeLarger;
      }
    }

    // Runner-up size for alternative suggestion if close
    const runnerUp = scores.find((s) => s.idx !== chosen.idx);
    const scoreMargin = runnerUp ? runnerUp.score - chosen.score : 99;

    return {
      chosenIdx: chosen.idx,
      size: chosen.size,
      score: Math.round(chosen.score * 100) / 100,
      hasCriticalUnderEase: chosen.hasCriticalUnderEase,
      outsideEaseCount: chosen.outsideEaseCount,
      runnerUpSize: runnerUp ? runnerUp.size : null,
      runnerUpIdx: runnerUp ? runnerUp.idx : null,
      scoreMargin: Math.round(scoreMargin * 100) / 100,
      evaluatedMetrics,
      scores
    };
  }

  /**
   * Main recommendation entrypoint.
   */
  function recommendSize(payload, customCharts = []) {
    const unit = payload.unit === 'in' ? 'in' : 'cm';
    const gender = ['men', 'women', 'unisex'].includes(payload.gender) ? payload.gender : 'unisex';
    const categoryId = payload.category || 't-shirts';
    const fitPrefKey = VALID_FITS.includes(payload.fitPreference) ? payload.fitPreference : 'regular';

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

    const metricWeights = {
      chest: 3.0,
      waist: spec.group === 'lower' ? 3.2 : 1.5,
      hips: spec.group === 'lower' || spec.group === 'full' ? 2.6 : 1.0,
      shoulders: spec.stretchFactor === 'woven' || spec.stretchFactor === 'tailored_woven' ? 2.4 : 1.4,
      neck: 1.5,
      sleeve: 0.7,
      inseam: 0.6,
      outseam: 0.5
    };

    const activeFields = [...spec.requiredFields, ...spec.optionalFields];
    const selectedSolve = solveSizeForFit(rows, spec, fitPrefKey, validation.normalizedCm, metricWeights, activeFields);

    if (!selectedSolve) {
      return {
        ok: false,
        errors: { general: 'No compatible garment dimensions found in the selected chart.' },
        warnings: validation.warnings
      };
    }

    // Recalculate dynamically for ALL 5 fit types using actual garment measurements
    const fitBreakdown = VALID_FITS.map((fk) => {
      const fMeta = Charts.FIT_PREFERENCES[fk];
      const fSolve = solveSizeForFit(rows, spec, fk, validation.normalizedCm, metricWeights, activeFields);
      const driver = fSolve.evaluatedMetrics.find((m) => ['chest', 'waist', 'hips'].includes(m.metric)) || fSolve.evaluatedMetrics[0];
      return {
        id: fk,
        label: fMeta.label,
        size: fSolve.size,
        easeRangeCm: `${driver.easeWindow[0]}–${driver.easeWindow[2]} cm`,
        idealEaseCm: driver.easeWindow[1],
        shortRule: fMeta.shortRule,
        isSelected: fk === fitPrefKey
      };
    });

    const recommendedRow = rows[selectedSolve.chosenIdx];
    const evaluatedMetrics = selectedSolve.evaluatedMetrics;
    const primaryDriver = evaluatedMetrics.find((m) => ['chest', 'waist', 'hips'].includes(m.metric)) || evaluatedMetrics[0];

    // Discrepancies & boundaries across restricting primary metrics
    // (Trim waist on non-tailored upper garments is only flagged if waist demands a larger size than chest)
    const chestMetric = evaluatedMetrics.find((m) => m.metric === 'chest');
    const primaryMetrics = evaluatedMetrics.filter((m) => {
      if (!['chest', 'waist', 'hips', 'shoulders'].includes(m.metric)) return false;
      if (spec.group === 'upper' && spec.id !== 'blazers' && m.metric === 'waist' && chestMetric) {
        return m.bestRowIndex > chestMetric.bestRowIndex;
      }
      return true;
    });
    const metricIndices = primaryMetrics.map((m) => m.bestRowIndex);
    const indexSpread = metricIndices.length > 1 ? Math.max(...metricIndices) - Math.min(...metricIndices) : 0;

    const belowChart = evaluatedMetrics.some((m) => m.relation === 'below_chart');
    const aboveChart = evaluatedMetrics.some((m) => m.relation === 'above_chart');
    const isBetweenSizes = selectedSolve.scoreMargin <= 1.25 || primaryMetrics.some((m) => m.relation === 'borderline_ease');

    const discrepancyNotes = [];
    if (indexSpread >= 1) {
      const splitList = primaryMetrics
        .map((m) => `${Charts.MEASUREMENT_LIMITS_CM[m.metric].label} matches ${m.bestSize}`)
        .join(', ');
      discrepancyNotes.push(`Measurement split across dimensions (${splitList}). ${spec.fitNote}`);
    }
    if (aboveChart) {
      discrepancyNotes.push(`Required garment dimension exceeds the largest size (${rows[rows.length - 1].size}) in this chart. Result is an upper-bound estimate.`);
    }
    if (belowChart) {
      discrepancyNotes.push(`Body + ${fitPref.label} ease falls below the smallest size (${rows[0].size}) in this chart. Result is a lower-bound estimate.`);
    }

    // Qualitative Fit Confidence (High / Medium / Low) from objective ease & margin signals
    let fitConfidence = 'High';
    let confidenceReason = 'All primary measurements fall inside the target garment ease window with a clear margin.';

    if (aboveChart || belowChart || selectedSolve.hasCriticalUnderEase || indexSpread >= 2) {
      fitConfidence = 'Low';
      confidenceReason = aboveChart || belowChart
        ? 'Measurements fall outside the active chart boundaries for this fit.'
        : selectedSolve.hasCriticalUnderEase
          ? 'Garment ease remains below recommended minimum for one or more primary body dimensions.'
          : 'Significant proportion spread (2+ sizes apart) between chest/shoulders and waist/hips.';
    } else if (isBetweenSizes || indexSpread === 1 || selectedSolve.outsideEaseCount > 0) {
      fitConfidence = 'Medium';
      confidenceReason = selectedSolve.scoreMargin <= 2.2
        ? `Measurements sit between ${recommendedRow.size} and ${selectedSolve.runnerUpSize}; consider ${selectedSolve.runnerUpSize} if you prefer slightly more or less room.`
        : 'Minor proportion variance across dimensions or edge-of-window garment ease.';
    }

    // Alternative size if between sizes or split across metrics
    let alternativeSize = null;
    if (selectedSolve.runnerUpSize && (selectedSolve.scoreMargin <= 3.5 || indexSpread >= 1 || selectedSolve.outsideEaseCount > 0)) {
      alternativeSize = selectedSolve.runnerUpSize;
    }

    let status = 'exact_match';
    if (aboveChart) status = 'above_chart';
    else if (belowChart) status = 'below_chart';
    else if (indexSpread >= 1) status = 'discrepancy_adjusted';
    else if (isBetweenSizes) status = 'between_sizes';

    // Detailed measurement comparison against recommended size's actual garment dimensions
    const measurementsComparison = evaluatedMetrics.map((m) => {
      const lim = Charts.MEASUREMENT_LIMITS_CM[m.metric];
      const recGarmentCm = recommendedRow.garment && Number.isFinite(Number(recommendedRow.garment[m.metric]))
        ? Number(recommendedRow.garment[m.metric])
        : null;
      const measuredEaseCm = recGarmentCm !== null ? Math.round((recGarmentCm - m.bodyCm) * 10) / 10 : null;
      const [minE, , maxE] = m.easeWindow;

      let easeStatus = 'Matches target ease';
      if (measuredEaseCm === null) {
        easeStatus = 'Not listed in chart';
      } else if (m.relation === 'above_chart') {
        easeStatus = 'Exceeds largest chart garment';
      } else if (m.relation === 'below_chart') {
        easeStatus = 'Smaller than smallest chart garment';
      } else if (measuredEaseCm < minE) {
        easeStatus = `Snug (${measuredEaseCm >= 0 ? '+' : ''}${measuredEaseCm} cm vs ${minE} cm min ease)`;
      } else if (measuredEaseCm > maxE) {
        easeStatus = `Roomier (+${measuredEaseCm} cm vs ${maxE} cm max ease)`;
      }

      return {
        metric: m.metric,
        label: lim ? lim.label : m.metric,
        bodyValueDisplay: `${fromCm(m.bodyCm, unit)} ${unit}`,
        bodyCm: m.bodyCm,
        garmentValueCm: recGarmentCm,
        garmentValueDisplay: recGarmentCm !== null ? `${fromCm(recGarmentCm, unit)} ${unit}` : 'N/A',
        actualEaseCm: measuredEaseCm,
        actualEaseDisplay: measuredEaseCm !== null ? `${measuredEaseCm >= 0 ? '+' : ''}${fromCm(measuredEaseCm, unit)} ${unit}` : '—',
        targetEaseDisplay: `${fromCm(minE, unit)} to ${fromCm(maxE, unit)} ${unit}`,
        recommendedRangeDisplay: Array.isArray(recommendedRow[m.metric])
          ? `${fromCm(recommendedRow[m.metric][0], unit)}–${fromCm(recommendedRow[m.metric][1], unit)} ${unit}`
          : (recGarmentCm !== null ? `${fromCm(recGarmentCm, unit)} ${unit} garment` : 'Not in chart'),
        individualSize: m.bestSize,
        relation: m.relation,
        easeStatus
      };
    });

    const driverGarmentCm = recommendedRow.garment && recommendedRow.garment[primaryDriver.metric];
    const driverEaseCm = driverGarmentCm ? Math.round((driverGarmentCm - primaryDriver.bodyCm) * 10) / 10 : null;
    const driverLabel = Charts.MEASUREMENT_LIMITS_CM[primaryDriver.metric]?.label || primaryDriver.metric;

    const summaryParts = [
      `Recommended ${recommendedRow.size} in ${fitPref.label} for ${spec.label} (${chart.brandName}).`,
      driverGarmentCm
        ? `At ${fromCm(primaryDriver.bodyCm, unit)} ${unit} ${driverLabel.toLowerCase()}, your target ${fitPref.label} garment measurement is ~${fromCm(primaryDriver.targetGarmentCm, unit)} ${unit} (+${fromCm(primaryDriver.easeWindow[1], unit)} ${unit} ease). Size ${recommendedRow.size} measures ${fromCm(driverGarmentCm, unit)} ${unit} (${driverEaseCm >= 0 ? '+' : ''}${fromCm(driverEaseCm, unit)} ${unit} ease).`
        : '',
      confidenceReason,
      ...discrepancyNotes
    ].filter(Boolean);

    return {
      ok: true,
      recommendedSize: recommendedRow.size,
      alternativeSize,
      fitConfidence,
      confidenceReason,
      status,
      gender,
      category: spec,
      fitPreference: fitPref,
      garmentEase: {
        metric: primaryDriver.metric,
        minEaseCm: primaryDriver.easeWindow[0],
        targetEaseCm: primaryDriver.easeWindow[1],
        maxEaseCm: primaryDriver.easeWindow[2],
        actualEaseCm: driverEaseCm,
        targetGarmentDisplay: `${fromCm(primaryDriver.targetGarmentCm, unit)} ${unit}`,
        actualGarmentDisplay: driverGarmentCm ? `${fromCm(driverGarmentCm, unit)} ${unit}` : 'N/A'
      },
      unit,
      chartSource: {
        id: chart.id,
        brandName: chart.brandName,
        source: chart.source,
        isEstimate: Boolean(chart.isEstimate)
      },
      internationalEquivalents: recommendedRow.intl || {},
      fitBreakdown,
      measurementsComparison,
      discrepancyNotes,
      explanation: summaryParts.join(' '),
      brandDifferenceNote: 'Actual garment measurements differ across brands and fit silhouettes. SizeOnce compares your body dimensions plus fit-specific ease directly against each chart rather than using fixed letter conversions.',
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
