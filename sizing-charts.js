/**
 * SIZEONCE — Documented Garment Size Charts, Fit Ease Allowances & Brand Blocks
 *
 * Uses actual finished garment dimensions (cm) alongside body reference ranges so
 * recommendations are computed dynamically from:
 *   1. User body measurements (chest, waist, hips, shoulders, neck, sleeve, inseam, outseam, height, weight)
 *   2. Garment category
 *   3. Selected Fit Type (Slim, Regular, Relaxed, Loose, Oversized) and its ease allowance
 *   4. Actual garment measurements of the chosen size chart / brand
 *
 * Baseline intervals align with ISO 8559-2:2017 / EN 13402, ASTM D5585 / D6240, and BIS IS 10015.
 * Works in both Browser (window.SizeOnceCharts) and Node.js (module.exports).
 */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SizeOnceCharts = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /**
   * 5 Supported Fit Types with distinct comfort ease profiles.
   */
  const FIT_PREFERENCES = {
    slim: {
      id: 'slim',
      label: 'Slim Fit',
      easeDeltaCm: 3.5,
      shortRule: 'Close body silhouette, minimal excess ease',
      description: 'Targets close-fitting garment proportions with minimal allowance beyond your body circumference so lines stay contoured.'
    },
    regular: {
      id: 'regular',
      label: 'Regular Fit',
      easeDeltaCm: 8.5,
      shortRule: 'Standard balanced daily allowance',
      description: 'Targets balanced everyday garment ease for comfortable mobility without extra bagginess.'
    },
    relaxed: {
      id: 'relaxed',
      label: 'Relaxed Fit',
      easeDeltaCm: 13.5,
      shortRule: 'Noticeably roomier chest & torso drape',
      description: 'Adds extra breathing space across chest, waist, and hips for casual layering and soft movement.'
    },
    loose: {
      id: 'loose',
      label: 'Loose Fit',
      easeDeltaCm: 18.5,
      shortRule: 'Generous wide drape & airflow room',
      description: 'Targets wide cut garment volume well beyond your body measurements for relaxed streetwear or warm-weather drape.'
    },
    oversized: {
      id: 'oversized',
      label: 'Oversized Fit',
      easeDeltaCm: 24.5,
      shortRule: 'Maximum boxy silhouette & dropped shoulder volume',
      description: 'Requires substantial excess chest and shoulder garment width for an intentional oversized streetwear silhouette.'
    }
  };

  /**
   * Category-specific ease allowance targets (garment measurement minus body measurement, in cm).
   * Grouped by garment construction & fabric mechanics.
   */
  const FIT_EASE_BY_GROUP = {
    upper_knit: {
      slim:      { chest: [1, 3.5, 6],   waist: [2, 4.5, 7],   shoulders: [-1, 0.5, 1.5], hips: [1, 3.5, 6] },
      regular:   { chest: [6, 8.5, 11],  waist: [6, 9, 12],    shoulders: [0.5, 1.5, 3],  hips: [5, 8, 11] },
      relaxed:   { chest: [11, 13.5, 16],waist: [11, 14, 17],  shoulders: [1.5, 3, 4.5],  hips: [10, 13, 16] },
      loose:     { chest: [16, 19, 22],  waist: [16, 19, 23],  shoulders: [3, 4.5, 6.5],  hips: [15, 18, 22] },
      oversized: { chest: [22, 26, 32],  waist: [22, 26, 32],  shoulders: [5, 7.5, 11],   hips: [20, 24, 30] }
    },
    upper_fleece: {
      slim:      { chest: [4, 6.5, 9],   waist: [4, 7, 10],    shoulders: [0, 1, 2.2] },
      regular:   { chest: [9, 12, 15],   waist: [9, 12, 16],   shoulders: [1, 2.2, 3.5] },
      relaxed:   { chest: [15, 18, 21],  waist: [15, 18, 22],  shoulders: [2.5, 4, 5.5] },
      loose:     { chest: [20, 23.5, 27],waist: [20, 23, 27],  shoulders: [4, 5.5, 7.5] },
      oversized: { chest: [26, 30, 36],  waist: [25, 29, 36],  shoulders: [6, 8.5, 12] }
    },
    upper_shirt: {
      slim:      { chest: [3, 5, 7.5],   waist: [3, 5.5, 8],   shoulders: [-0.5, 0.8, 2], neck: [0.8, 1.5, 2.2] },
      regular:   { chest: [8, 10.5, 13], waist: [8, 11, 14],   shoulders: [0.8, 1.8, 3],  neck: [1.0, 1.8, 2.6] },
      relaxed:   { chest: [13, 15.5, 18],waist: [13, 16, 19],  shoulders: [1.8, 3, 4.5],  neck: [1.2, 2.0, 3.0] },
      loose:     { chest: [18, 21, 24],  waist: [18, 21, 25],  shoulders: [3, 4.5, 6.5],  neck: [1.2, 2.2, 3.2] },
      oversized: { chest: [24, 28, 34],  waist: [24, 28, 34],  shoulders: [5, 7.5, 11],   neck: [1.5, 2.5, 3.5] }
    },
    upper_outerwear: {
      slim:      { chest: [6, 9, 12],    waist: [6, 9, 12],    shoulders: [0.5, 1.5, 2.5] },
      regular:   { chest: [11, 14, 17],  waist: [11, 14, 18],  shoulders: [1.5, 2.8, 4] },
      relaxed:   { chest: [17, 20, 23],  waist: [17, 20, 24],  shoulders: [2.8, 4.2, 6] },
      loose:     { chest: [22, 25.5, 29],waist: [22, 25.5, 30],shoulders: [4.2, 6, 8] },
      oversized: { chest: [28, 32, 38],  waist: [28, 32, 38],  shoulders: [6, 8.5, 12] }
    },
    lower_pants: {
      slim:      { waist: [0, 1.5, 3],   hips: [1, 3, 5] },
      regular:   { waist: [2, 3.8, 6],   hips: [4, 6.5, 9] },
      relaxed:   { waist: [4.5, 6.5, 9], hips: [8, 11, 14] },
      loose:     { waist: [7, 9.5, 12.5],hips: [13, 16.5, 21] },
      oversized: { waist: [10, 13, 17],  hips: [18, 23, 29] }
    },
    full_dress: {
      slim:      { chest: [1, 3, 5],     waist: [1, 3, 5.5],   hips: [2, 4, 6.5],    shoulders: [-0.5, 0.5, 1.5] },
      regular:   { chest: [5, 7.5, 10.5],waist: [5, 7.5, 11],  hips: [6, 9, 12.5],   shoulders: [0.5, 1.5, 2.8] },
      relaxed:   { chest: [10, 13, 16],  waist: [10, 13, 17],  hips: [12, 15.5, 19], shoulders: [1.5, 2.8, 4.2] },
      loose:     { chest: [16, 19, 23],  waist: [16, 19.5, 24],hips: [18, 21.5, 26], shoulders: [3, 4.5, 6] },
      oversized: { chest: [22, 26, 32],  waist: [22, 26, 33],  hips: [24, 28, 35],   shoulders: [4.5, 7, 10] }
    }
  };

  /**
   * 12 Clothing Categories across Upper, Lower, and Full Body.
   */
  const CATEGORY_SPECS = {
    't-shirts': {
      id: 't-shirts',
      label: 'T-shirts',
      group: 'upper',
      groupLabel: 'Upper Body',
      chartKey: 'upper_knit',
      easeGroup: 'upper_knit',
      requiredFields: ['chest'],
      optionalFields: ['shoulders', 'waist', 'sleeve'],
      baseGarmentEaseCm: 8,
      stretchFactor: 'knit',
      fitNote: 'Knit jersey stretch allows light waist flexibility; chest garment width and shoulder seam alignment govern primary fit.'
    },
    'shirts': {
      id: 'shirts',
      label: 'Shirts',
      group: 'upper',
      groupLabel: 'Upper Body',
      chartKey: 'upper_shirt',
      easeGroup: 'upper_shirt',
      requiredFields: ['chest', 'shoulders'],
      optionalFields: ['waist', 'neck', 'sleeve'],
      baseGarmentEaseCm: 10,
      stretchFactor: 'woven',
      fitNote: 'Woven shirting has minimal stretch. Garment chest, shoulder yoke, and buttoned collar allowance prevent placket pulling.'
    },
    'polo-shirts': {
      id: 'polo-shirts',
      label: 'Polo shirts',
      group: 'upper',
      groupLabel: 'Upper Body',
      chartKey: 'upper_knit',
      easeGroup: 'upper_knit',
      requiredFields: ['chest', 'shoulders'],
      optionalFields: ['waist', 'sleeve'],
      baseGarmentEaseCm: 8,
      stretchFactor: 'knit',
      fitNote: 'Pique knit offers moderate give at chest while shoulder seams and collar stay structured.'
    },
    'hoodies': {
      id: 'hoodies',
      label: 'Hoodies',
      group: 'upper',
      groupLabel: 'Upper Body',
      chartKey: 'upper_knit',
      easeGroup: 'upper_fleece',
      requiredFields: ['chest'],
      optionalFields: ['shoulders', 'waist', 'sleeve'],
      baseGarmentEaseCm: 12,
      stretchFactor: 'fleece',
      fitNote: 'Fleece hoodies include extra room to layer comfortably over base tees.'
    },
    'sweatshirts': {
      id: 'sweatshirts',
      label: 'Sweatshirts',
      group: 'upper',
      groupLabel: 'Upper Body',
      chartKey: 'upper_knit',
      easeGroup: 'upper_fleece',
      requiredFields: ['chest'],
      optionalFields: ['shoulders', 'waist', 'sleeve'],
      baseGarmentEaseCm: 12,
      stretchFactor: 'fleece',
      fitNote: 'Crewneck sweatshirts balance chest layering ease with rib-knit hem length.'
    },
    'jackets': {
      id: 'jackets',
      label: 'Jackets',
      group: 'upper',
      groupLabel: 'Upper Body',
      chartKey: 'upper_outerwear',
      easeGroup: 'upper_outerwear',
      requiredFields: ['chest', 'shoulders'],
      optionalFields: ['waist', 'sleeve'],
      baseGarmentEaseCm: 14,
      stretchFactor: 'woven',
      fitNote: 'Outerwear requires internal ease to clear mid-layers like shirts and sweaters.'
    },
    'blazers': {
      id: 'blazers',
      label: 'Blazers',
      group: 'upper',
      groupLabel: 'Upper Body',
      chartKey: 'upper_outerwear',
      easeGroup: 'upper_outerwear',
      requiredFields: ['chest', 'shoulders', 'waist'],
      optionalFields: ['sleeve'],
      baseGarmentEaseCm: 14,
      stretchFactor: 'tailored_woven',
      fitNote: 'Tailored blazers rely on clean shoulder padding alignment, lapel closure, and waist suppression.'
    },
    'jeans': {
      id: 'jeans',
      label: 'Jeans',
      group: 'lower',
      groupLabel: 'Lower Body',
      chartKey: 'lower_pants',
      easeGroup: 'lower_pants',
      requiredFields: ['waist', 'hips'],
      optionalFields: ['inseam', 'outseam'],
      baseGarmentEaseCm: 3,
      stretchFactor: 'denim',
      fitNote: 'Denim waistband ease stays tight relative to tops; hip/seat ease determines thigh comfort across Slim vs Loose cuts.'
    },
    'trousers': {
      id: 'trousers',
      label: 'Trousers',
      group: 'lower',
      groupLabel: 'Lower Body',
      chartKey: 'lower_pants',
      easeGroup: 'lower_pants',
      requiredFields: ['waist', 'hips'],
      optionalFields: ['inseam', 'outseam'],
      baseGarmentEaseCm: 4,
      stretchFactor: 'woven',
      fitNote: 'Woven trousers sit at the waist and require sufficient seat ease so pockets lie flat.'
    },
    'shorts': {
      id: 'shorts',
      label: 'Shorts',
      group: 'lower',
      groupLabel: 'Lower Body',
      chartKey: 'lower_shorts',
      easeGroup: 'lower_pants',
      requiredFields: ['waist', 'hips'],
      optionalFields: ['outseam'],
      baseGarmentEaseCm: 4,
      stretchFactor: 'woven',
      fitNote: 'Shorts fit depends on waistband circumference, hip ease, and preferred outseam hem length.'
    },
    'dresses': {
      id: 'dresses',
      label: 'Dresses',
      group: 'full',
      groupLabel: 'Full Body',
      chartKey: 'full_dress',
      easeGroup: 'full_dress',
      requiredFields: ['chest', 'waist', 'hips'],
      optionalFields: ['shoulders'],
      baseGarmentEaseCm: 7,
      stretchFactor: 'woven',
      fitNote: 'Full-body dresses balance bust, waist, and hip garment measurements simultaneously.'
    },
    'jumpsuits': {
      id: 'jumpsuits',
      label: 'Jumpsuits',
      group: 'full',
      groupLabel: 'Full Body',
      chartKey: 'full_dress',
      easeGroup: 'full_dress',
      requiredFields: ['chest', 'waist', 'hips'],
      optionalFields: ['shoulders', 'inseam'],
      baseGarmentEaseCm: 8,
      stretchFactor: 'woven',
      fitNote: 'Jumpsuits combine bodice circumference, hip room, and leg inseam drop.'
    }
  };

  const MEASUREMENT_LIMITS_CM = {
    height: { min: 130, max: 225, label: 'Height' },
    weight: { min: 32, max: 220, label: 'Weight (kg)', unitOverride: 'kg' },
    age: { min: 13, max: 110, label: 'Age (years)', unitOverride: 'yrs' },
    chest: { min: 68, max: 155, label: 'Chest / Bust' },
    waist: { min: 52, max: 145, label: 'Waist' },
    hips: { min: 70, max: 160, label: 'Hips' },
    shoulders: { min: 32, max: 68, label: 'Shoulder Width' },
    neck: { min: 29, max: 52, label: 'Neck Circumference' },
    sleeve: { min: 50, max: 78, label: 'Sleeve Length' },
    inseam: { min: 60, max: 102, label: 'Inseam' },
    outseam: { min: 28, max: 128, label: 'Outseam' }
  };

  /**
   * Standard Garment Size Charts (finished garment measurements in cm + body reference intervals).
   */
  const STANDARD_CHARTS = {
    men: {
      upper_knit: {
        id: 'std-men-upper-knit',
        brandName: 'Standard Baseline (Men Knit Tops)',
        source: 'ISO 8559-2 / ASTM D6240 / BIS IS 10015 standard garment grade estimate',
        isEstimate: true,
        rows: [
          { size: 'XS', garment: { chest: 94, waist: 90, shoulders: 42, hips: 92, sleeve: 60 }, chest: [84, 89], waist: [70, 75], shoulders: [40, 42], sleeve: [59, 61], intl: { IN: '36', US: 'XS (34)', UK: 'XS (34)', EU: '44', AU: 'XS' } },
          { size: 'S', garment: { chest: 100, waist: 96, shoulders: 44, hips: 98, sleeve: 62 }, chest: [90, 95], waist: [76, 81], shoulders: [42, 44], sleeve: [61, 63], intl: { IN: '38', US: 'S (36)', UK: 'S (36)', EU: '46', AU: 'S' } },
          { size: 'M', garment: { chest: 107, waist: 102, shoulders: 46, hips: 105, sleeve: 64 }, chest: [96, 101], waist: [82, 87], shoulders: [44, 46], sleeve: [63, 65], intl: { IN: '40', US: 'M (38–40)', UK: 'M (38–40)', EU: '48–50', AU: 'M' } },
          { size: 'L', garment: { chest: 114, waist: 109, shoulders: 48.5, hips: 112, sleeve: 66 }, chest: [102, 108], waist: [88, 94], shoulders: [46, 48.5], sleeve: [65, 67], intl: { IN: '42', US: 'L (42)', UK: 'L (42)', EU: '52', AU: 'L' } },
          { size: 'XL', garment: { chest: 122, waist: 117, shoulders: 51, hips: 120, sleeve: 67.5 }, chest: [109, 116], waist: [95, 102], shoulders: [48.5, 51], sleeve: [66, 68.5], intl: { IN: '44', US: 'XL (44)', UK: 'XL (44)', EU: '54', AU: 'XL' } },
          { size: 'XXL', garment: { chest: 131, waist: 126, shoulders: 53.5, hips: 128, sleeve: 69 }, chest: [117, 125], waist: [103, 111], shoulders: [51, 53.5], sleeve: [67.5, 70], intl: { IN: '46', US: 'XXL (46)', UK: 'XXL (46)', EU: '56–58', AU: 'XXL' } }
        ]
      },
      upper_shirt: {
        id: 'std-men-upper-shirt',
        brandName: 'Standard Baseline (Men Woven Shirts)',
        source: 'ISO 8559-2 / BIS Collar & Finished Shirt Garment Reference Estimate',
        isEstimate: true,
        rows: [
          { size: 'XS', garment: { chest: 96, waist: 90, shoulders: 42.5, neck: 37, sleeve: 60.5 }, chest: [84, 89], waist: [70, 75], shoulders: [40, 42], neck: [35.5, 36.5], sleeve: [59, 61], intl: { IN: '36 / XS', US: '14–14.5" (XS)', UK: '14–14.5" (XS)', EU: '36–37 cm (44)', AU: 'XS' } },
          { size: 'S', garment: { chest: 102, waist: 96, shoulders: 44.5, neck: 39, sleeve: 62.5 }, chest: [90, 95], waist: [76, 81], shoulders: [42, 44], neck: [37, 38], sleeve: [61, 63], intl: { IN: '38 / S', US: '15" (S)', UK: '15" (S)', EU: '38 cm (46)', AU: 'S' } },
          { size: 'M', garment: { chest: 109, waist: 103, shoulders: 46.5, neck: 40.5, sleeve: 64.5 }, chest: [96, 101], waist: [82, 87], shoulders: [44, 46], neck: [39, 40], sleeve: [63, 65], intl: { IN: '40 / M', US: '15.5" (M)', UK: '15.5" (M)', EU: '39–40 cm (48)', AU: 'M' } },
          { size: 'L', garment: { chest: 116, waist: 110, shoulders: 49, neck: 42.5, sleeve: 66.5 }, chest: [102, 108], waist: [88, 94], shoulders: [46, 48.5], neck: [41, 42], sleeve: [65, 67], intl: { IN: '42 / L', US: '16–16.5" (L)', UK: '16–16.5" (L)', EU: '41–42 cm (52)', AU: 'L' } },
          { size: 'XL', garment: { chest: 124, waist: 118, shoulders: 51.5, neck: 44.5, sleeve: 68 }, chest: [109, 116], waist: [95, 102], shoulders: [48.5, 51], neck: [43, 44], sleeve: [66, 68.5], intl: { IN: '44 / XL', US: '17" (XL)', UK: '17" (XL)', EU: '43–44 cm (54)', AU: 'XL' } },
          { size: 'XXL', garment: { chest: 133, waist: 127, shoulders: 54, neck: 46.5, sleeve: 69.5 }, chest: [117, 125], waist: [103, 111], shoulders: [51, 53.5], neck: [45, 46.5], sleeve: [67.5, 70], intl: { IN: '46 / XXL', US: '17.5–18" (XXL)', UK: '17.5–18" (XXL)', EU: '45–46 cm (56)', AU: 'XXL' } }
        ]
      },
      upper_outerwear: {
        id: 'std-men-outerwear',
        brandName: 'Standard Baseline (Men Outerwear & Blazers)',
        source: 'ISO 8559-2 Tailored Outerwear Finished Garment Grade Estimate',
        isEstimate: true,
        rows: [
          { size: '36 / XS', garment: { chest: 101, waist: 94, shoulders: 44, sleeve: 61.5 }, chest: [86, 91], waist: [72, 77], shoulders: [41, 43], sleeve: [60, 62], intl: { IN: '36 (XS)', US: '36R (XS)', UK: '36R (XS)', EU: '46', AU: '36 / XS' } },
          { size: '38 / S', garment: { chest: 107, waist: 100, shoulders: 46, sleeve: 63 }, chest: [92, 96], waist: [78, 82], shoulders: [43, 45], sleeve: [61.5, 63.5], intl: { IN: '38 (S)', US: '38R (S)', UK: '38R (S)', EU: '48', AU: '38 / S' } },
          { size: '40 / M', garment: { chest: 113, waist: 106, shoulders: 48, sleeve: 64.5 }, chest: [97, 102], waist: [83, 88], shoulders: [45, 47], sleeve: [63, 65], intl: { IN: '40 (M)', US: '40R (M)', UK: '40R (M)', EU: '50', AU: '40 / M' } },
          { size: '42 / L', garment: { chest: 119, waist: 112, shoulders: 50, sleeve: 66 }, chest: [103, 108], waist: [89, 95], shoulders: [47, 49], sleeve: [64.5, 66.5], intl: { IN: '42 (L)', US: '42R (L)', UK: '42R (L)', EU: '52', AU: '42 / L' } },
          { size: '44 / XL', garment: { chest: 126, waist: 119, shoulders: 52, sleeve: 67.5 }, chest: [109, 115], waist: [96, 102], shoulders: [49, 51], sleeve: [66, 68], intl: { IN: '44 (XL)', US: '44R (XL)', UK: '44R (XL)', EU: '54', AU: '44 / XL' } },
          { size: '46 / XXL', garment: { chest: 134, waist: 127, shoulders: 54.5, sleeve: 69 }, chest: [116, 123], waist: [103, 110], shoulders: [51, 53.5], sleeve: [67.5, 69.5], intl: { IN: '46 (XXL)', US: '46R (XXL)', UK: '46R (XXL)', EU: '56', AU: '46 / XXL' } }
        ]
      },
      lower_pants: {
        id: 'std-men-lower-pants',
        brandName: 'Standard Baseline (Men Jeans & Trousers)',
        source: 'ISO 8559-2 Waistband & Hip Garment Measurements',
        isEstimate: true,
        rows: [
          { size: '28 (XS)', garment: { waist: 75, hips: 94, inseam: 78.5, outseam: 102 }, waist: [70, 74], hips: [86, 90], inseam: [76, 81], outseam: [99, 105], intl: { IN: '28', US: '28', UK: '28', EU: '44', AU: '28 / XS' } },
          { size: '30 (S)', garment: { waist: 80, hips: 99, inseam: 79.5, outseam: 103 }, waist: [75, 79], hips: [91, 95], inseam: [77, 82], outseam: [100, 106], intl: { IN: '30', US: '30', UK: '30', EU: '46', AU: '30 / S' } },
          { size: '32 (M)', garment: { waist: 85, hips: 104, inseam: 80.5, outseam: 105 }, waist: [80, 84], hips: [96, 100], inseam: [78, 83], outseam: [102, 108], intl: { IN: '32', US: '32', UK: '32', EU: '48', AU: '32 / M' } },
          { size: '34 (L)', garment: { waist: 90.5, hips: 110, inseam: 81.5, outseam: 106 }, waist: [85, 89], hips: [101, 105], inseam: [79, 84], outseam: [103, 109], intl: { IN: '34', US: '34', UK: '34', EU: '50', AU: '34 / L' } },
          { size: '36 (XL)', garment: { waist: 96, hips: 116, inseam: 82, outseam: 107 }, waist: [90, 95], hips: [106, 111], inseam: [79, 85], outseam: [104, 110], intl: { IN: '36', US: '36', UK: '36', EU: '52', AU: '36 / XL' } },
          { size: '38 (XXL)', garment: { waist: 103, hips: 123, inseam: 83, outseam: 108 }, waist: [96, 102], hips: [112, 117], inseam: [80, 86], outseam: [105, 111], intl: { IN: '38', US: '38', UK: '38', EU: '54', AU: '38 / XXL' } }
        ]
      },
      lower_shorts: {
        id: 'std-men-lower-shorts',
        brandName: 'Standard Baseline (Men Shorts)',
        source: 'ISO 8559-2 Finished Waist & Hip Shorts Intervals',
        isEstimate: true,
        rows: [
          { size: 'XS (28)', garment: { waist: 75, hips: 94, outseam: 45 }, waist: [70, 74], hips: [86, 90], outseam: [43, 47], intl: { IN: '28 / XS', US: '28 / XS', UK: '28 / XS', EU: '44', AU: 'XS' } },
          { size: 'S (30)', garment: { waist: 80, hips: 99, outseam: 47 }, waist: [75, 79], hips: [91, 95], outseam: [45, 49], intl: { IN: '30 / S', US: '30 / S', UK: '30 / S', EU: '46', AU: 'S' } },
          { size: 'M (32)', garment: { waist: 85, hips: 104, outseam: 48 }, waist: [80, 84], hips: [96, 100], outseam: [46, 50], intl: { IN: '32 / M', US: '32 / M', UK: '32 / M', EU: '48', AU: 'M' } },
          { size: 'L (34)', garment: { waist: 90.5, hips: 110, outseam: 49 }, waist: [85, 89], hips: [101, 105], outseam: [47, 51], intl: { IN: '34 / L', US: '34 / L', UK: '34 / L', EU: '50', AU: 'L' } },
          { size: 'XL (36)', garment: { waist: 96, hips: 116, outseam: 50 }, waist: [90, 95], hips: [106, 111], outseam: [48, 52], intl: { IN: '36 / XL', US: '36 / XL', UK: '36 / XL', EU: '52', AU: 'XL' } },
          { size: 'XXL (38)', garment: { waist: 103, hips: 123, outseam: 51 }, waist: [96, 102], hips: [112, 117], outseam: [49, 53], intl: { IN: '38 / XXL', US: '38 / XXL', UK: '38 / XXL', EU: '54', AU: 'XXL' } }
        ]
      }
    },

    women: {
      upper_knit: {
        id: 'std-women-upper-knit',
        brandName: 'Standard Baseline (Women Tops & Knitwear)',
        source: 'ASTM D5585 / EN 13402 Missy Finished Garment Reference Estimate',
        isEstimate: true,
        rows: [
          { size: 'XS', garment: { chest: 88, waist: 71, shoulders: 38, sleeve: 57 }, chest: [78, 83], waist: [61, 66], shoulders: [36, 37.5], sleeve: [56, 58], intl: { IN: 'XS (32)', US: '0–2 (XS)', UK: '4–6 (XS)', EU: '32–34', AU: '4–6' } },
          { size: 'S', garment: { chest: 94, waist: 77, shoulders: 39.5, sleeve: 58.5 }, chest: [84, 89], waist: [67, 72], shoulders: [37.5, 39], sleeve: [57.5, 59.5], intl: { IN: 'S (34)', US: '4–6 (S)', UK: '8–10 (S)', EU: '36–38', AU: '8–10' } },
          { size: 'M', garment: { chest: 101, waist: 84, shoulders: 41.5, sleeve: 60 }, chest: [90, 96], waist: [73, 79], shoulders: [39, 40.5], sleeve: [59, 61], intl: { IN: 'M (36–38)', US: '8–10 (M)', UK: '12–14 (M)', EU: '40–42', AU: '12–14' } },
          { size: 'L', garment: { chest: 109, waist: 92, shoulders: 43, sleeve: 61 }, chest: [97, 104], waist: [80, 87], shoulders: [40.5, 42.5], sleeve: [60, 62], intl: { IN: 'L (40–42)', US: '12–14 (L)', UK: '16–18 (L)', EU: '44–46', AU: '16–18' } },
          { size: 'XL', garment: { chest: 117, waist: 100, shoulders: 45, sleeve: 62 }, chest: [105, 113], waist: [88, 96], shoulders: [42.5, 44.5], sleeve: [61, 63], intl: { IN: 'XL (44)', US: '16–18 (XL)', UK: '20–22 (XL)', EU: '48–50', AU: '20–22' } },
          { size: 'XXL', garment: { chest: 126, waist: 109, shoulders: 47, sleeve: 63 }, chest: [114, 122], waist: [97, 106], shoulders: [44.5, 46.5], sleeve: [62, 64], intl: { IN: 'XXL (46)', US: '20 (XXL)', UK: '24 (XXL)', EU: '52', AU: '24' } }
        ]
      },
      upper_shirt: {
        id: 'std-women-upper-shirt',
        brandName: 'Standard Baseline (Women Woven Shirts)',
        source: 'ASTM D5585 / EN 13402 Tailored Women Shirt Garment Estimate',
        isEstimate: true,
        rows: [
          { size: 'XS', garment: { chest: 90, waist: 73, shoulders: 38.5, neck: 35, sleeve: 57 }, chest: [78, 83], waist: [61, 66], shoulders: [36, 37.5], neck: [33, 34.5], sleeve: [56, 58], intl: { IN: 'XS (32)', US: '0–2 (XS)', UK: '4–6 (XS)', EU: '32–34', AU: '4–6' } },
          { size: 'S', garment: { chest: 96, waist: 79, shoulders: 40, neck: 36.5, sleeve: 58.5 }, chest: [84, 89], waist: [67, 72], shoulders: [37.5, 39], neck: [34.5, 36], sleeve: [57.5, 59.5], intl: { IN: 'S (34)', US: '4–6 (S)', UK: '8–10 (S)', EU: '36–38', AU: '8–10' } },
          { size: 'M', garment: { chest: 103, waist: 86, shoulders: 41.5, neck: 38.5, sleeve: 60 }, chest: [90, 96], waist: [73, 79], shoulders: [39, 40.5], neck: [36, 37.5], sleeve: [59, 61], intl: { IN: 'M (36–38)', US: '8–10 (M)', UK: '12–14 (M)', EU: '40–42', AU: '12–14' } },
          { size: 'L', garment: { chest: 111, waist: 94, shoulders: 43.5, neck: 40.5, sleeve: 61 }, chest: [97, 104], waist: [80, 87], shoulders: [40.5, 42.5], neck: [38, 39.5], sleeve: [60, 62], intl: { IN: 'L (40–42)', US: '12–14 (L)', UK: '16–18 (L)', EU: '44–46', AU: '16–18' } },
          { size: 'XL', garment: { chest: 119, waist: 102, shoulders: 45.5, neck: 42.5, sleeve: 62 }, chest: [105, 113], waist: [88, 96], shoulders: [42.5, 44.5], neck: [40, 41.5], sleeve: [61, 63], intl: { IN: 'XL (44)', US: '16–18 (XL)', UK: '20–22 (XL)', EU: '48–50', AU: '20–22' } },
          { size: 'XXL', garment: { chest: 128, waist: 111, shoulders: 47.5, neck: 44.5, sleeve: 63 }, chest: [114, 122], waist: [97, 106], shoulders: [44.5, 46.5], neck: [42, 43.5], sleeve: [62, 64], intl: { IN: 'XXL (46)', US: '20 (XXL)', UK: '24 (XXL)', EU: '52', AU: '24' } }
        ]
      },
      upper_outerwear: {
        id: 'std-women-outerwear',
        brandName: 'Standard Baseline (Women Jackets & Blazers)',
        source: 'ASTM D5585 / EN 13402 Women Outerwear Garment Estimate',
        isEstimate: true,
        rows: [
          { size: 'XS (UK 6)', garment: { chest: 95, waist: 78, shoulders: 39.5, sleeve: 58 }, chest: [79, 83], waist: [62, 66], shoulders: [36.5, 38], sleeve: [57, 59], intl: { IN: 'XS', US: '2', UK: '6', EU: '34', AU: '6' } },
          { size: 'S (UK 8–10)', garment: { chest: 101, waist: 84, shoulders: 41, sleeve: 59 }, chest: [84, 89], waist: [67, 72], shoulders: [38, 39.5], sleeve: [58, 60], intl: { IN: 'S', US: '4–6', UK: '8–10', EU: '36–38', AU: '8–10' } },
          { size: 'M (UK 12–14)', garment: { chest: 107, waist: 90, shoulders: 42.5, sleeve: 60.5 }, chest: [90, 96], waist: [73, 79], shoulders: [39.5, 41], sleeve: [59.5, 61.5], intl: { IN: 'M', US: '8–10', UK: '12–14', EU: '40–42', AU: '12–14' } },
          { size: 'L (UK 16)', garment: { chest: 114, waist: 97, shoulders: 44.5, sleeve: 61.5 }, chest: [97, 104], waist: [80, 87], shoulders: [41, 43], sleeve: [60.5, 62.5], intl: { IN: 'L', US: '12–14', UK: '16–18', EU: '44–46', AU: '16–18' } },
          { size: 'XL (UK 20)', garment: { chest: 123, waist: 106, shoulders: 46.5, sleeve: 62.5 }, chest: [105, 113], waist: [88, 96], shoulders: [43, 45], sleeve: [61.5, 63.5], intl: { IN: 'XL', US: '16–18', UK: '20–22', EU: '48–50', AU: '20–22' } }
        ]
      },
      lower_pants: {
        id: 'std-women-lower-pants',
        brandName: 'Standard Baseline (Women Jeans & Trousers)',
        source: 'ASTM D5585 / EN 13402 Women Waist & Hip Garment Measurements',
        isEstimate: true,
        rows: [
          { size: '24 / XS', garment: { waist: 66, hips: 93, inseam: 75.5, outseam: 99 }, waist: [60, 64], hips: [85, 89], inseam: [73, 78], outseam: [96, 102], intl: { IN: '24–25 (XS)', US: '0–2', UK: '4–6', EU: '32–34', AU: '4–6' } },
          { size: '26–27 / S', garment: { waist: 71, hips: 99, inseam: 76.5, outseam: 100 }, waist: [65, 70], hips: [90, 95], inseam: [74, 79], outseam: [97, 103], intl: { IN: '26–27 (S)', US: '4–6', UK: '8–10', EU: '36–38', AU: '8–10' } },
          { size: '28–29 / M', garment: { waist: 77.5, hips: 105.5, inseam: 77.5, outseam: 102 }, waist: [71, 77], hips: [96, 102], inseam: [75, 80], outseam: [99, 105], intl: { IN: '28–29 (M)', US: '8–10', UK: '12–14', EU: '40–42', AU: '12–14' } },
          { size: '30–32 / L', garment: { waist: 85, hips: 113, inseam: 78.5, outseam: 103 }, waist: [78, 85], hips: [103, 110], inseam: [76, 81], outseam: [100, 106], intl: { IN: '30–32 (L)', US: '12–14', UK: '16–18', EU: '44–46', AU: '16–18' } },
          { size: '33–35 / XL', garment: { waist: 94, hips: 122, inseam: 79, outseam: 104 }, waist: [86, 95], hips: [111, 119], inseam: [76, 82], outseam: [101, 107], intl: { IN: '33–35 (XL)', US: '16–18', UK: '20–22', EU: '48–50', AU: '20–22' } }
        ]
      },
      lower_shorts: {
        id: 'std-women-lower-shorts',
        brandName: 'Standard Baseline (Women Shorts)',
        source: 'ASTM D5585 / EN 13402 Women Shorts Garment Estimate',
        isEstimate: true,
        rows: [
          { size: 'XS', garment: { waist: 66, hips: 93, outseam: 33 }, waist: [60, 64], hips: [85, 89], outseam: [30, 36], intl: { IN: 'XS', US: '0–2', UK: '4–6', EU: '32–34', AU: '4–6' } },
          { size: 'S', garment: { waist: 71, hips: 99, outseam: 34 }, waist: [65, 70], hips: [90, 95], outseam: [31, 37], intl: { IN: 'S', US: '4–6', UK: '8–10', EU: '36–38', AU: '8–10' } },
          { size: 'M', garment: { waist: 77.5, hips: 105.5, outseam: 35 }, waist: [71, 77], hips: [96, 102], outseam: [32, 38], intl: { IN: 'M', US: '8–10', UK: '12–14', EU: '40–42', AU: '12–14' } },
          { size: 'L', garment: { waist: 85, hips: 113, outseam: 36 }, waist: [78, 85], hips: [103, 110], outseam: [33, 39], intl: { IN: 'L', US: '12–14', UK: '16–18', EU: '44–46', AU: '16–18' } },
          { size: 'XL', garment: { waist: 94, hips: 122, outseam: 37 }, waist: [86, 95], hips: [111, 119], outseam: [34, 40], intl: { IN: 'XL', US: '16–18', UK: '20–22', EU: '48–50', AU: '20–22' } }
        ]
      },
      full_dress: {
        id: 'std-women-full-dress',
        brandName: 'Standard Baseline (Dresses & Jumpsuits)',
        source: 'ASTM D5585 / EN 13402 Women Full-Body Garment Estimate',
        isEstimate: true,
        rows: [
          { size: 'XS (UK 6)', garment: { chest: 88, waist: 71, hips: 96, shoulders: 38, inseam: 75 }, chest: [78, 83], waist: [61, 66], hips: [85, 89], shoulders: [36, 37.5], inseam: [73, 77], intl: { IN: 'XS (32)', US: '0–2', UK: '4–6', EU: '32–34', AU: '4–6' } },
          { size: 'S (UK 8–10)', garment: { chest: 94, waist: 77, hips: 102, shoulders: 39.5, inseam: 76 }, chest: [84, 89], waist: [67, 72], hips: [90, 95], shoulders: [37.5, 39], inseam: [74, 78], intl: { IN: 'S (34)', US: '4–6', UK: '8–10', EU: '36–38', AU: '8–10' } },
          { size: 'M (UK 12–14)', garment: { chest: 100.5, waist: 83.5, hips: 108, shoulders: 41.5, inseam: 77 }, chest: [90, 96], waist: [73, 79], hips: [96, 102], shoulders: [39, 40.5], inseam: [75, 79], intl: { IN: 'M (36–38)', US: '8–10', UK: '12–14', EU: '40–42', AU: '12–14' } },
          { size: 'L (UK 16)', garment: { chest: 108, waist: 91, hips: 115.5, shoulders: 43, inseam: 77.5 }, chest: [97, 104], waist: [80, 87], hips: [103, 110], shoulders: [40.5, 42.5], inseam: [75, 80], intl: { IN: 'L (40–42)', US: '12–14', UK: '16–18', EU: '44–46', AU: '16–18' } },
          { size: 'XL (UK 20)', garment: { chest: 116.5, waist: 99.5, hips: 124, shoulders: 45, inseam: 78.5 }, chest: [105, 113], waist: [88, 96], hips: [111, 119], shoulders: [42.5, 44.5], inseam: [76, 81], intl: { IN: 'XL (44)', US: '16–18', UK: '20–22', EU: '48–50', AU: '20–22' } },
          { size: 'XXL (UK 24)', garment: { chest: 125.5, waist: 109, hips: 133, shoulders: 47, inseam: 79 }, chest: [114, 122], waist: [97, 106], hips: [120, 128], shoulders: [44.5, 46.5], inseam: [76, 81], intl: { IN: 'XXL (46)', US: '20', UK: '24', EU: '52', AU: '24' } }
        ]
      }
    },

    unisex: {
      upper_knit: {
        id: 'std-unisex-upper-knit',
        brandName: 'Standard Baseline (Unisex Apparel)',
        source: 'ISO 8559-2 Unisex Finished Garment Reference Estimate',
        isEstimate: true,
        rows: [
          { size: 'XS', garment: { chest: 93, waist: 88, shoulders: 41.5, sleeve: 59 }, chest: [82, 87], waist: [68, 74], shoulders: [39, 41], sleeve: [58, 60], intl: { IN: 'XS (36)', US: 'XS', UK: 'XS', EU: '42–44', AU: 'XS' } },
          { size: 'S', garment: { chest: 99, waist: 95, shoulders: 43.5, sleeve: 61 }, chest: [88, 94], waist: [75, 80], shoulders: [41, 43.5], sleeve: [60, 62], intl: { IN: 'S (38)', US: 'S', UK: 'S', EU: '46', AU: 'S' } },
          { size: 'M', garment: { chest: 106, waist: 102, shoulders: 46, sleeve: 63 }, chest: [95, 101], waist: [81, 87], shoulders: [43.5, 46], sleeve: [62, 64.5], intl: { IN: 'M (40)', US: 'M', UK: 'M', EU: '48–50', AU: 'M' } },
          { size: 'L', garment: { chest: 113, waist: 109, shoulders: 48.5, sleeve: 65 }, chest: [102, 108], waist: [88, 94], shoulders: [46, 48.5], sleeve: [64, 66.5], intl: { IN: 'L (42)', US: 'L', UK: 'L', EU: '52', AU: 'L' } },
          { size: 'XL', garment: { chest: 121, waist: 117, shoulders: 51, sleeve: 67 }, chest: [109, 116], waist: [95, 102], shoulders: [48.5, 51], sleeve: [66, 68.5], intl: { IN: 'XL (44)', US: 'XL', UK: 'XL', EU: '54', AU: 'XL' } },
          { size: 'XXL', garment: { chest: 129, waist: 125, shoulders: 53.5, sleeve: 68.5 }, chest: [117, 125], waist: [103, 111], shoulders: [51, 53.5], sleeve: [67.5, 70], intl: { IN: 'XXL (46)', US: 'XXL', UK: 'XXL', EU: '56–58', AU: 'XXL' } }
        ]
      }
    }
  };

  /**
   * Illustrative Garment Size Charts by Brand Pattern Block.
   * Each block has distinct finished garment measurements per size (XS..XL),
   * enabling genuine measurement-based multi-brand & multi-fit recommendations.
   */
  const BRAND_BLOCK_CHARTS = {
    tailored: {
      label: 'European Tailored Block',
      rows: [
        { size: 'XS', garment: { chest: 93, waist: 84, shoulders: 42, hips: 91 }, chest: [84, 88], waist: [70, 75], shoulders: [40, 42], hips: [85, 89], intl: { IN: '36', US: 'XS', UK: 'XS', EU: '44', AU: 'XS' } },
        { size: 'S',  garment: { chest: 99, waist: 90, shoulders: 44, hips: 97 }, chest: [89, 93], waist: [76, 80], shoulders: [42, 44], hips: [90, 95], intl: { IN: '38', US: 'S', UK: 'S', EU: '46', AU: 'S' } },
        { size: 'M',  garment: { chest: 105, waist: 96, shoulders: 45.8, hips: 103 }, chest: [94, 99], waist: [81, 86], shoulders: [44, 46], hips: [96, 101], intl: { IN: '40', US: 'M', UK: 'M', EU: '48–50', AU: 'M' } },
        { size: 'L',  garment: { chest: 112, waist: 103, shoulders: 48, hips: 110 }, chest: [100, 106], waist: [87, 93], shoulders: [46, 48.5], hips: [102, 108], intl: { IN: '42', US: 'L', UK: 'L', EU: '52', AU: 'L' } },
        { size: 'XL', garment: { chest: 120, waist: 111, shoulders: 50.5, hips: 118 }, chest: [107, 115], waist: [94, 102], shoulders: [48.5, 51], hips: [109, 117], intl: { IN: '44', US: 'XL', UK: 'XL', EU: '54', AU: 'XL' } },
        { size: 'XXL',garment: { chest: 129, waist: 120, shoulders: 53, hips: 126 }, chest: [116, 124], waist: [103, 112], shoulders: [51, 53.5], hips: [118, 126], intl: { IN: '46', US: 'XXL', UK: 'XXL', EU: '56', AU: 'XXL' } }
      ]
    },
    athletic: {
      label: 'Fitted Athletic Cut',
      rows: [
        { size: 'XS', garment: { chest: 90, waist: 82, shoulders: 41, hips: 89 }, chest: [81, 85], waist: [68, 72], shoulders: [39, 40.5], hips: [83, 87], intl: { IN: '36', US: 'XS', UK: 'XS', EU: '44', AU: 'XS' } },
        { size: 'S',  garment: { chest: 95, waist: 87, shoulders: 42.5, hips: 94 }, chest: [86, 90], waist: [73, 77], shoulders: [40.5, 42.5], hips: [88, 93], intl: { IN: '38', US: 'S', UK: 'S', EU: '46', AU: 'S' } },
        { size: 'M',  garment: { chest: 100, waist: 92, shoulders: 44.2, hips: 99 }, chest: [91, 95], waist: [78, 81], shoulders: [42.5, 44], hips: [94, 98], intl: { IN: '40', US: 'M', UK: 'M', EU: '48', AU: 'M' } },
        { size: 'L',  garment: { chest: 107, waist: 98, shoulders: 46.5, hips: 106 }, chest: [96, 103], waist: [82, 89], shoulders: [44.5, 47], hips: [99, 105], intl: { IN: '42', US: 'L', UK: 'L', EU: '50–52', AU: 'L' } },
        { size: 'XL', garment: { chest: 115, waist: 106, shoulders: 49, hips: 114 }, chest: [104, 112], waist: [90, 98], shoulders: [47, 49.5], hips: [106, 114], intl: { IN: '44', US: 'XL', UK: 'XL', EU: '54', AU: 'XL' } },
        { size: 'XXL',garment: { chest: 124, waist: 115, shoulders: 51.5, hips: 122 }, chest: [113, 121], waist: [99, 108], shoulders: [50, 52], hips: [115, 123], intl: { IN: '46', US: 'XXL', UK: 'XXL', EU: '56', AU: 'XXL' } }
      ]
    },
    oversized: {
      label: 'Relaxed Boxy / Oversized Block',
      rows: [
        { size: 'XS', garment: { chest: 104, waist: 101, shoulders: 46.5, hips: 103 }, chest: [84, 91], waist: [70, 77], shoulders: [40, 43], hips: [86, 93], intl: { IN: '36', US: 'XS', UK: 'XS', EU: '44', AU: 'XS' } },
        { size: 'S',  garment: { chest: 111, waist: 108, shoulders: 49, hips: 110 }, chest: [92, 98], waist: [78, 84], shoulders: [43, 45.5], hips: [94, 100], intl: { IN: '38', US: 'S', UK: 'S', EU: '46', AU: 'S' } },
        { size: 'M',  garment: { chest: 119, waist: 116, shoulders: 51.5, hips: 118 }, chest: [99, 106], waist: [85, 91], shoulders: [45.5, 48], hips: [101, 108], intl: { IN: '40', US: 'M', UK: 'M', EU: '48–50', AU: 'M' } },
        { size: 'L',  garment: { chest: 127, waist: 124, shoulders: 54, hips: 126 }, chest: [107, 114], waist: [92, 99], shoulders: [48.5, 51], hips: [109, 116], intl: { IN: '42', US: 'L', UK: 'L', EU: '52', AU: 'L' } },
        { size: 'XL', garment: { chest: 136, waist: 132, shoulders: 56.5, hips: 134 }, chest: [115, 123], waist: [100, 109], shoulders: [51.5, 54], hips: [117, 125], intl: { IN: '44', US: 'XL', UK: 'XL', EU: '54', AU: 'XL' } }
      ]
    },
    classic: {
      label: 'Generous Classic Heritage Block',
      rows: [
        { size: 'XS', garment: { chest: 96, waist: 91, shoulders: 43, hips: 95 }, chest: [84, 89], waist: [71, 76], shoulders: [40, 42.5], hips: [86, 91], intl: { IN: '36', US: 'XS', UK: 'XS', EU: '44', AU: 'XS' } },
        { size: 'S',  garment: { chest: 103, waist: 98, shoulders: 45, hips: 102 }, chest: [90, 96], waist: [77, 83], shoulders: [42.5, 44.5], hips: [92, 98], intl: { IN: '38', US: 'S', UK: 'S', EU: '46', AU: 'S' } },
        { size: 'M',  garment: { chest: 110, waist: 105, shoulders: 47.5, hips: 109 }, chest: [97, 103], waist: [84, 90], shoulders: [45, 47], hips: [99, 105], intl: { IN: '40', US: 'M', UK: 'M', EU: '48–50', AU: 'M' } },
        { size: 'L',  garment: { chest: 118, waist: 113, shoulders: 50, hips: 117 }, chest: [104, 111], waist: [91, 98], shoulders: [47.5, 49.5], hips: [106, 113], intl: { IN: '42', US: 'L', UK: 'L', EU: '52', AU: 'L' } },
        { size: 'XL', garment: { chest: 127, waist: 122, shoulders: 52.5, hips: 126 }, chest: [112, 120], waist: [99, 108], shoulders: [50, 52.5], hips: [114, 122], intl: { IN: '44', US: 'XL', UK: 'XL', EU: '54', AU: 'XL' } }
      ]
    }
  };

  /**
   * Ensures every chart row exposes a `garment` measurements object.
   * If a custom admin chart omits `garment`, derives finished garment numbers from body midpoints + category base ease.
   */
  function normalizeChartRows(rawRows, spec) {
    if (!Array.isArray(rawRows)) return [];
    const baseEase = spec ? spec.baseGarmentEaseCm : 8;
    const isLower = spec && spec.group === 'lower';

    return rawRows.map((row) => {
      if (row.garment && typeof row.garment === 'object') {
        return row;
      }
      const derived = {};
      if (Array.isArray(row.chest)) derived.chest = Math.round(((row.chest[0] + row.chest[1]) / 2 + baseEase) * 10) / 10;
      if (Array.isArray(row.waist)) derived.waist = Math.round(((row.waist[0] + row.waist[1]) / 2 + (isLower ? 3.5 : baseEase)) * 10) / 10;
      if (Array.isArray(row.hips)) derived.hips = Math.round(((row.hips[0] + row.hips[1]) / 2 + (isLower ? 6.5 : baseEase)) * 10) / 10;
      if (Array.isArray(row.shoulders)) derived.shoulders = Math.round(((row.shoulders[0] + row.shoulders[1]) / 2 + 1.5) * 10) / 10;
      if (Array.isArray(row.neck)) derived.neck = Math.round(((row.neck[0] + row.neck[1]) / 2 + 1.5) * 10) / 10;
      if (Array.isArray(row.sleeve)) derived.sleeve = Math.round(((row.sleeve[0] + row.sleeve[1]) / 2) * 10) / 10;
      if (Array.isArray(row.inseam)) derived.inseam = Math.round(((row.inseam[0] + row.inseam[1]) / 2) * 10) / 10;
      if (Array.isArray(row.outseam)) derived.outseam = Math.round(((row.outseam[0] + row.outseam[1]) / 2) * 10) / 10;

      return { ...row, garment: derived };
    });
  }

  /**
   * Resolves active size chart for (gender, categoryId, customCharts, selectedChartId)
   * OR resolves an illustrative Brand Block chart if `selectedChartId` starts with `block:`.
   */
  function resolveChart(gender, categoryId, customCharts, selectedChartId) {
    const spec = CATEGORY_SPECS[categoryId] || CATEGORY_SPECS['t-shirts'];
    const normGender = ['men', 'women', 'unisex'].includes(gender) ? gender : 'unisex';

    if (typeof selectedChartId === 'string' && selectedChartId.startsWith('block:')) {
      const parts = selectedChartId.split(':');
      const blockKey = parts[1] || 'tailored';
      const brandLabel = parts[2] || 'Brand Block';
      const block = BRAND_BLOCK_CHARTS[blockKey] || BRAND_BLOCK_CHARTS.tailored;
      // Scale block onto pants/shorts nicely if category is lower-body
      if (spec.group === 'lower') {
        const lowerBase = (STANDARD_CHARTS[normGender] && STANDARD_CHARTS[normGender][spec.chartKey]) || STANDARD_CHARTS.men.lower_pants;
        const blockShift = blockKey === 'athletic' ? -2 : blockKey === 'oversized' ? 4 : blockKey === 'classic' ? 2 : 0;
        const shiftedRows = lowerBase.rows.map((r) => ({
          ...r,
          garment: {
            ...r.garment,
            waist: r.garment?.waist ? r.garment.waist + blockShift * 0.5 : undefined,
            hips: r.garment?.hips ? r.garment.hips + blockShift : undefined
          }
        }));
        return {
          id: selectedChartId,
          brandName: `${brandLabel} (${block.label})`,
          source: `Illustrative ${brandLabel} pattern block (${block.label})`,
          isEstimate: true,
          rows: normalizeChartRows(shiftedRows, spec)
        };
      }

      return {
        id: selectedChartId,
        brandName: `${brandLabel} (${block.label})`,
        source: `Illustrative ${brandLabel} garment block (${block.label})`,
        isEstimate: true,
        rows: normalizeChartRows(block.rows, spec)
      };
    }

    if (Array.isArray(customCharts) && customCharts.length > 0 && selectedChartId && selectedChartId !== 'standard') {
      const chosen = customCharts.find(
        (c) => String(c.id) === String(selectedChartId) && c.is_active !== false
      );
      if (chosen && Array.isArray(chosen.chart_rows) && chosen.chart_rows.length > 0) {
        return {
          id: chosen.id,
          brandName: chosen.brand_name,
          source: chosen.source_notes || `Admin-managed chart for ${chosen.brand_name}`,
          isEstimate: false,
          isCustomBrand: true,
          rows: normalizeChartRows(chosen.chart_rows, spec)
        };
      }
    }

    const genderCharts = STANDARD_CHARTS[normGender] || STANDARD_CHARTS.unisex;
    const picked = genderCharts[spec.chartKey] || STANDARD_CHARTS.men[spec.chartKey] || STANDARD_CHARTS.women[spec.chartKey] || STANDARD_CHARTS.unisex.upper_knit;
    return {
      ...picked,
      rows: normalizeChartRows(picked.rows, spec)
    };
  }

  return {
    FIT_PREFERENCES,
    FIT_EASE_BY_GROUP,
    CATEGORY_SPECS,
    MEASUREMENT_LIMITS_CM,
    STANDARD_CHARTS,
    BRAND_BLOCK_CHARTS,
    normalizeChartRows,
    resolveChart
  };
}));
