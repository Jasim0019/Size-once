/**
 * SIZEONCE — Documented Apparel Size Charts & Category Specifications
 *
 * Baseline body-measurement ranges follow documented international sizing frameworks:
 *  - ISO 8559-2:2017 / EN 13402 (European chest, bust, waist, hip, height, inside-leg intervals)
 *  - ASTM D5585 / ASTM D6240 (US missy & men's body measurement standards)
 *  - BIS IS 10015 / standard Indian chest & collar sizing conventions
 *  - BS EN 13402 / UK & AU numeric size equivalents
 *
 * IMPORTANT: All baseline tables represent general body-measurement reference intervals
 * and garment pattern ease ranges, NOT proprietary measurements of any third-party brand.
 * Individual brands may deviate based on proprietary blocks, vanity sizing, and fabric stretch.
 *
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

  const FIT_PREFERENCES = {
    slim: {
      id: 'slim',
      label: 'Slim Fit',
      easeDeltaCm: -3,
      description: 'Close-to-body silhouette with minimal fabric excess around chest, waist, and sleeves.'
    },
    regular: {
      id: 'regular',
      label: 'Regular Fit',
      easeDeltaCm: 0,
      description: 'Balanced standard pattern ease for unrestricted movement without excess draping.'
    },
    relaxed: {
      id: 'relaxed',
      label: 'Relaxed Fit',
      easeDeltaCm: 4,
      description: 'Additional chest and torso room for breathable layering and casual drape.'
    },
    oversized: {
      id: 'oversized',
      label: 'Oversized Fit',
      easeDeltaCm: 8,
      description: 'Generous boxy cut engineered for dropped shoulders and substantial garment volume.'
    }
  };

  /**
   * Category configuration: controls required/optional inputs and pattern ease per fit type.
   */
  const CATEGORY_SPECS = {
    't-shirts': {
      id: 't-shirts',
      label: 'T-shirts',
      group: 'upper',
      groupLabel: 'Upper Body',
      chartKey: 'upper_knit',
      requiredFields: ['chest'],
      optionalFields: ['shoulders', 'waist', 'sleeve'],
      baseGarmentEaseCm: 6,
      stretchFactor: 'knit',
      fitNote: 'Knit jersey stretch allows slight tolerance at the waist; chest width and shoulder seam alignment govern the primary fit.'
    },
    'shirts': {
      id: 'shirts',
      label: 'Shirts',
      group: 'upper',
      groupLabel: 'Upper Body',
      chartKey: 'upper_shirt',
      requiredFields: ['chest', 'shoulders'],
      optionalFields: ['waist', 'neck', 'sleeve'],
      baseGarmentEaseCm: 9,
      stretchFactor: 'woven',
      fitNote: 'Woven shirting has minimal mechanical stretch. Shoulder seam width, chest button-placket tension, and collar (neck) circumference should not be under-sized.'
    },
    'polo-shirts': {
      id: 'polo-shirts',
      label: 'Polo shirts',
      group: 'upper',
      groupLabel: 'Upper Body',
      chartKey: 'upper_knit',
      requiredFields: ['chest', 'shoulders'],
      optionalFields: ['waist', 'sleeve'],
      baseGarmentEaseCm: 7,
      stretchFactor: 'knit',
      fitNote: 'Pique knit offers moderate give across the chest while the collar placket and shoulder seams remain structured.'
    },
    'hoodies': {
      id: 'hoodies',
      label: 'Hoodies',
      group: 'upper',
      groupLabel: 'Upper Body',
      chartKey: 'upper_knit',
      requiredFields: ['chest'],
      optionalFields: ['shoulders', 'waist', 'sleeve'],
      baseGarmentEaseCm: 12,
      stretchFactor: 'fleece',
      fitNote: 'Heavy fleece includes extra layering allowance over base tees. Check sleeve length if you are taller than average.'
    },
    'sweatshirts': {
      id: 'sweatshirts',
      label: 'Sweatshirts',
      group: 'upper',
      groupLabel: 'Upper Body',
      chartKey: 'upper_knit',
      requiredFields: ['chest'],
      optionalFields: ['shoulders', 'waist', 'sleeve'],
      baseGarmentEaseCm: 11,
      stretchFactor: 'fleece',
      fitNote: 'Crewneck sweatshirts grade similarly to hoodies with moderate ease through the chest and rib-knit hem.'
    },
    'jackets': {
      id: 'jackets',
      label: 'Jackets',
      group: 'upper',
      groupLabel: 'Upper Body',
      chartKey: 'upper_outerwear',
      requiredFields: ['chest', 'shoulders'],
      optionalFields: ['waist', 'sleeve'],
      baseGarmentEaseCm: 14,
      stretchFactor: 'woven',
      fitNote: 'Outerwear requires internal allowance for mid-layers like shirts or knitwear. Shoulder width and armhole clearance are critical.'
    },
    'blazers': {
      id: 'blazers',
      label: 'Blazers',
      group: 'upper',
      groupLabel: 'Upper Body',
      chartKey: 'upper_outerwear',
      requiredFields: ['chest', 'shoulders', 'waist'],
      optionalFields: ['sleeve'],
      baseGarmentEaseCm: 11,
      stretchFactor: 'tailored_woven',
      fitNote: 'Structured tailoring relies on bi-acromial shoulder structure, lapel closure at chest, and natural waist suppression.'
    },
    'jeans': {
      id: 'jeans',
      label: 'Jeans',
      group: 'lower',
      groupLabel: 'Lower Body',
      chartKey: 'lower_pants',
      requiredFields: ['waist', 'hips'],
      optionalFields: ['inseam', 'outseam'],
      baseGarmentEaseCm: 2,
      stretchFactor: 'denim',
      fitNote: 'Rigid denim relies strictly on hip and waistband clearance; stretch denim accommodates small between-size variances. Inseam determines leg break.'
    },
    'trousers': {
      id: 'trousers',
      label: 'Trousers',
      group: 'lower',
      groupLabel: 'Lower Body',
      chartKey: 'lower_pants',
      requiredFields: ['waist', 'hips'],
      optionalFields: ['inseam', 'outseam'],
      baseGarmentEaseCm: 3,
      stretchFactor: 'woven',
      fitNote: 'Tailored trousers sit higher at the natural waist than casual denim and require clean hip drape without pocket flare.'
    },
    'shorts': {
      id: 'shorts',
      label: 'Shorts',
      group: 'lower',
      groupLabel: 'Lower Body',
      chartKey: 'lower_shorts',
      requiredFields: ['waist', 'hips'],
      optionalFields: ['outseam'],
      baseGarmentEaseCm: 3,
      stretchFactor: 'woven',
      fitNote: 'Shorts sizing tracks waist and seat/hip fullness without requiring inseam break.'
    },
    'dresses': {
      id: 'dresses',
      label: 'Dresses',
      group: 'full',
      groupLabel: 'Full Body',
      chartKey: 'full_dress',
      requiredFields: ['chest', 'waist', 'hips'],
      optionalFields: ['shoulders'],
      baseGarmentEaseCm: 5,
      stretchFactor: 'woven',
      fitNote: 'Fitted dresses depend on bust, waist, and hip harmony. When one circumference belongs to a larger size on woven silhouettes, sizing for the largest dimension enables easier tailoring.'
    },
    'jumpsuits': {
      id: 'jumpsuits',
      label: 'Jumpsuits',
      group: 'full',
      groupLabel: 'Full Body',
      chartKey: 'full_dress',
      requiredFields: ['chest', 'waist', 'hips'],
      optionalFields: ['shoulders', 'inseam'],
      baseGarmentEaseCm: 7,
      stretchFactor: 'woven',
      fitNote: 'One-piece jumpsuits combine bodice, hip, and vertical torso rise; check height/inseam alongside chest, waist, and hips.'
    }
  };

  /**
   * Validation limits in centimeters for human anthropometric sanity checks.
   */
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
   * Documented Baseline Size Charts (body measurement intervals in centimeters).
   * Separated by gender ('men', 'women', 'unisex') and chartKey.
   */
  const STANDARD_CHARTS = {
    men: {
      upper_knit: {
        id: 'std-men-upper-knit',
        brandName: 'Standard Baseline (Men Knit Tops)',
        source: 'ISO 8559-2 / ASTM D6240 / BIS IS 10015 general reference estimate',
        isEstimate: true,
        rows: [
          { size: 'XS', chest: [84, 89], waist: [70, 75], shoulders: [40, 42], sleeve: [59, 61], intl: { IN: '36', US: 'XS (34)', UK: 'XS (34)', EU: '44', AU: 'XS' } },
          { size: 'S', chest: [90, 95], waist: [76, 81], shoulders: [42, 44], sleeve: [61, 63], intl: { IN: '38', US: 'S (36)', UK: 'S (36)', EU: '46', AU: 'S' } },
          { size: 'M', chest: [96, 101], waist: [82, 87], shoulders: [44, 46], sleeve: [63, 65], intl: { IN: '40', US: 'M (38–40)', UK: 'M (38–40)', EU: '48–50', AU: 'M' } },
          { size: 'L', chest: [102, 108], waist: [88, 94], shoulders: [46, 48.5], sleeve: [65, 67], intl: { IN: '42', US: 'L (42)', UK: 'L (42)', EU: '52', AU: 'L' } },
          { size: 'XL', chest: [109, 116], waist: [95, 102], shoulders: [48.5, 51], sleeve: [66, 68.5], intl: { IN: '44', US: 'XL (44)', UK: 'XL (44)', EU: '54', AU: 'XL' } },
          { size: 'XXL', chest: [117, 125], waist: [103, 111], shoulders: [51, 53.5], sleeve: [67.5, 70], intl: { IN: '46', US: 'XXL (46)', UK: 'XXL (46)', EU: '56–58', AU: 'XXL' } }
        ]
      },
      upper_shirt: {
        id: 'std-men-upper-shirt',
        brandName: 'Standard Baseline (Men Tailored Shirts)',
        source: 'ISO 8559-2 / BIS Collar & Chest Grade Reference Estimate',
        isEstimate: true,
        rows: [
          { size: 'XS', chest: [84, 89], waist: [70, 75], shoulders: [40, 42], neck: [35.5, 36.5], sleeve: [59, 61], intl: { IN: '36 / XS', US: '14–14.5" (XS)', UK: '14–14.5" (XS)', EU: '36–37 cm (44)', AU: 'XS' } },
          { size: 'S', chest: [90, 95], waist: [76, 81], shoulders: [42, 44], neck: [37, 38], sleeve: [61, 63], intl: { IN: '38 / S', US: '15" (S)', UK: '15" (S)', EU: '38 cm (46)', AU: 'S' } },
          { size: 'M', chest: [96, 101], waist: [82, 87], shoulders: [44, 46], neck: [39, 40], sleeve: [63, 65], intl: { IN: '40 / M', US: '15.5" (M)', UK: '15.5" (M)', EU: '39–40 cm (48)', AU: 'M' } },
          { size: 'L', chest: [102, 108], waist: [88, 94], shoulders: [46, 48.5], neck: [41, 42], sleeve: [65, 67], intl: { IN: '42 / L', US: '16–16.5" (L)', UK: '16–16.5" (L)', EU: '41–42 cm (52)', AU: 'L' } },
          { size: 'XL', chest: [109, 116], waist: [95, 102], shoulders: [48.5, 51], neck: [43, 44], sleeve: [66, 68.5], intl: { IN: '44 / XL', US: '17" (XL)', UK: '17" (XL)', EU: '43–44 cm (54)', AU: 'XL' } },
          { size: 'XXL', chest: [117, 125], waist: [103, 111], shoulders: [51, 53.5], neck: [45, 46.5], sleeve: [67.5, 70], intl: { IN: '46 / XXL', US: '17.5–18" (XXL)', UK: '17.5–18" (XXL)', EU: '45–46 cm (56)', AU: 'XXL' } }
        ]
      },
      upper_outerwear: {
        id: 'std-men-outerwear',
        brandName: 'Standard Baseline (Men Outerwear & Blazers)',
        source: 'ISO 8559-2 / Classic Tailored Chest-Drop Reference Estimate',
        isEstimate: true,
        rows: [
          { size: '36 / XS', chest: [86, 91], waist: [72, 77], shoulders: [41, 43], sleeve: [60, 62], intl: { IN: '36 (XS)', US: '36R (XS)', UK: '36R (XS)', EU: '46', AU: '36 / XS' } },
          { size: '38 / S', chest: [92, 96], waist: [78, 82], shoulders: [43, 45], sleeve: [61.5, 63.5], intl: { IN: '38 (S)', US: '38R (S)', UK: '38R (S)', EU: '48', AU: '38 / S' } },
          { size: '40 / M', chest: [97, 102], waist: [83, 88], shoulders: [45, 47], sleeve: [63, 65], intl: { IN: '40 (M)', US: '40R (M)', UK: '40R (M)', EU: '50', AU: '40 / M' } },
          { size: '42 / L', chest: [103, 108], waist: [89, 95], shoulders: [47, 49], sleeve: [64.5, 66.5], intl: { IN: '42 (L)', US: '42R (L)', UK: '42R (L)', EU: '52', AU: '42 / L' } },
          { size: '44 / XL', chest: [109, 115], waist: [96, 102], shoulders: [49, 51], sleeve: [66, 68], intl: { IN: '44 (XL)', US: '44R (XL)', UK: '44R (XL)', EU: '54', AU: '44 / XL' } },
          { size: '46 / XXL', chest: [116, 123], waist: [103, 110], shoulders: [51, 53.5], sleeve: [67.5, 69.5], intl: { IN: '46 (XXL)', US: '46R (XXL)', UK: '46R (XXL)', EU: '56', AU: '46 / XXL' } }
        ]
      },
      lower_pants: {
        id: 'std-men-lower-pants',
        brandName: 'Standard Baseline (Men Jeans & Trousers)',
        source: 'ISO 8559-2 / Standard Denim & Trouser Waist Intervals',
        isEstimate: true,
        rows: [
          { size: '28 (XS)', waist: [70, 74], hips: [86, 90], inseam: [76, 81], outseam: [99, 105], intl: { IN: '28', US: '28', UK: '28', EU: '44', AU: '28 / XS' } },
          { size: '30 (S)', waist: [75, 79], hips: [91, 95], inseam: [77, 82], outseam: [100, 106], intl: { IN: '30', US: '30', UK: '30', EU: '46', AU: '30 / S' } },
          { size: '32 (M)', waist: [80, 84], hips: [96, 100], inseam: [78, 83], outseam: [102, 108], intl: { IN: '32', US: '32', UK: '32', EU: '48', AU: '32 / M' } },
          { size: '34 (L)', waist: [85, 89], hips: [101, 105], inseam: [79, 84], outseam: [103, 109], intl: { IN: '34', US: '34', UK: '34', EU: '50', AU: '34 / L' } },
          { size: '36 (XL)', waist: [90, 95], hips: [106, 111], inseam: [79, 85], outseam: [104, 110], intl: { IN: '36', US: '36', UK: '36', EU: '52', AU: '36 / XL' } },
          { size: '38 (XXL)', waist: [96, 102], hips: [112, 117], inseam: [80, 86], outseam: [105, 111], intl: { IN: '38', US: '38', UK: '38', EU: '54', AU: '38 / XXL' } }
        ]
      },
      lower_shorts: {
        id: 'std-men-lower-shorts',
        brandName: 'Standard Baseline (Men Shorts)',
        source: 'ISO 8559-2 Standard Waist & Hip Intervals',
        isEstimate: true,
        rows: [
          { size: 'XS (28)', waist: [70, 74], hips: [86, 90], outseam: [43, 47], intl: { IN: '28 / XS', US: '28 / XS', UK: '28 / XS', EU: '44', AU: 'XS' } },
          { size: 'S (30)', waist: [75, 79], hips: [91, 95], outseam: [45, 49], intl: { IN: '30 / S', US: '30 / S', UK: '30 / S', EU: '46', AU: 'S' } },
          { size: 'M (32)', waist: [80, 84], hips: [96, 100], outseam: [46, 50], intl: { IN: '32 / M', US: '32 / M', UK: '32 / M', EU: '48', AU: 'M' } },
          { size: 'L (34)', waist: [85, 89], hips: [101, 105], outseam: [47, 51], intl: { IN: '34 / L', US: '34 / L', UK: '34 / L', EU: '50', AU: 'L' } },
          { size: 'XL (36)', waist: [90, 95], hips: [106, 111], outseam: [48, 52], intl: { IN: '36 / XL', US: '36 / XL', UK: '36 / XL', EU: '52', AU: 'XL' } },
          { size: 'XXL (38)', waist: [96, 102], hips: [112, 117], outseam: [49, 53], intl: { IN: '38 / XXL', US: '38 / XXL', UK: '38 / XXL', EU: '54', AU: 'XXL' } }
        ]
      }
    },

    women: {
      upper_knit: {
        id: 'std-women-upper-knit',
        brandName: 'Standard Baseline (Women Tops & Knitwear)',
        source: 'ASTM D5585 / EN 13402 Missy Reference Estimate',
        isEstimate: true,
        rows: [
          { size: 'XS', chest: [78, 83], waist: [61, 66], shoulders: [36, 37.5], sleeve: [56, 58], intl: { IN: 'XS (32)', US: '0–2 (XS)', UK: '4–6 (XS)', EU: '32–34', AU: '4–6' } },
          { size: 'S', chest: [84, 89], waist: [67, 72], shoulders: [37.5, 39], sleeve: [57.5, 59.5], intl: { IN: 'S (34)', US: '4–6 (S)', UK: '8–10 (S)', EU: '36–38', AU: '8–10' } },
          { size: 'M', chest: [90, 96], waist: [73, 79], shoulders: [39, 40.5], sleeve: [59, 61], intl: { IN: 'M (36–38)', US: '8–10 (M)', UK: '12–14 (M)', EU: '40–42', AU: '12–14' } },
          { size: 'L', chest: [97, 104], waist: [80, 87], shoulders: [40.5, 42.5], sleeve: [60, 62], intl: { IN: 'L (40–42)', US: '12–14 (L)', UK: '16–18 (L)', EU: '44–46', AU: '16–18' } },
          { size: 'XL', chest: [105, 113], waist: [88, 96], shoulders: [42.5, 44.5], sleeve: [61, 63], intl: { IN: 'XL (44)', US: '16–18 (XL)', UK: '20–22 (XL)', EU: '48–50', AU: '20–22' } },
          { size: 'XXL', chest: [114, 122], waist: [97, 106], shoulders: [44.5, 46.5], sleeve: [62, 64], intl: { IN: 'XXL (46)', US: '20 (XXL)', UK: '24 (XXL)', EU: '52', AU: '24' } }
        ]
      },
      upper_shirt: {
        id: 'std-women-upper-shirt',
        brandName: 'Standard Baseline (Women Woven Shirts)',
        source: 'ASTM D5585 / EN 13402 Tailored Bust & Shoulder Intervals',
        isEstimate: true,
        rows: [
          { size: 'XS', chest: [78, 83], waist: [61, 66], shoulders: [36, 37.5], neck: [33, 34.5], sleeve: [56, 58], intl: { IN: 'XS (32)', US: '0–2 (XS)', UK: '4–6 (XS)', EU: '32–34', AU: '4–6' } },
          { size: 'S', chest: [84, 89], waist: [67, 72], shoulders: [37.5, 39], neck: [34.5, 36], sleeve: [57.5, 59.5], intl: { IN: 'S (34)', US: '4–6 (S)', UK: '8–10 (S)', EU: '36–38', AU: '8–10' } },
          { size: 'M', chest: [90, 96], waist: [73, 79], shoulders: [39, 40.5], neck: [36, 37.5], sleeve: [59, 61], intl: { IN: 'M (36–38)', US: '8–10 (M)', UK: '12–14 (M)', EU: '40–42', AU: '12–14' } },
          { size: 'L', chest: [97, 104], waist: [80, 87], shoulders: [40.5, 42.5], neck: [38, 39.5], sleeve: [60, 62], intl: { IN: 'L (40–42)', US: '12–14 (L)', UK: '16–18 (L)', EU: '44–46', AU: '16–18' } },
          { size: 'XL', chest: [105, 113], waist: [88, 96], shoulders: [42.5, 44.5], neck: [40, 41.5], sleeve: [61, 63], intl: { IN: 'XL (44)', US: '16–18 (XL)', UK: '20–22 (XL)', EU: '48–50', AU: '20–22' } },
          { size: 'XXL', chest: [114, 122], waist: [97, 106], shoulders: [44.5, 46.5], neck: [42, 43.5], sleeve: [62, 64], intl: { IN: 'XXL (46)', US: '20 (XXL)', UK: '24 (XXL)', EU: '52', AU: '24' } }
        ]
      },
      upper_outerwear: {
        id: 'std-women-outerwear',
        brandName: 'Standard Baseline (Women Jackets & Blazers)',
        source: 'ASTM D5585 / EN 13402 Women Outerwear Reference Estimate',
        isEstimate: true,
        rows: [
          { size: 'XS (UK 6)', chest: [79, 83], waist: [62, 66], shoulders: [36.5, 38], sleeve: [57, 59], intl: { IN: 'XS', US: '2', UK: '6', EU: '34', AU: '6' } },
          { size: 'S (UK 8–10)', chest: [84, 89], waist: [67, 72], shoulders: [38, 39.5], sleeve: [58, 60], intl: { IN: 'S', US: '4–6', UK: '8–10', EU: '36–38', AU: '8–10' } },
          { size: 'M (UK 12–14)', chest: [90, 96], waist: [73, 79], shoulders: [39.5, 41], sleeve: [59.5, 61.5], intl: { IN: 'M', US: '8–10', UK: '12–14', EU: '40–42', AU: '12–14' } },
          { size: 'L (UK 16)', chest: [97, 104], waist: [80, 87], shoulders: [41, 43], sleeve: [60.5, 62.5], intl: { IN: 'L', US: '12–14', UK: '16–18', EU: '44–46', AU: '16–18' } },
          { size: 'XL (UK 20)', chest: [105, 113], waist: [88, 96], shoulders: [43, 45], sleeve: [61.5, 63.5], intl: { IN: 'XL', US: '16–18', UK: '20–22', EU: '48–50', AU: '20–22' } }
        ]
      },
      lower_pants: {
        id: 'std-women-lower-pants',
        brandName: 'Standard Baseline (Women Jeans & Trousers)',
        source: 'ASTM D5585 / EN 13402 Women Waist & Hip Intervals',
        isEstimate: true,
        rows: [
          { size: '24 / XS', waist: [60, 64], hips: [85, 89], inseam: [73, 78], outseam: [96, 102], intl: { IN: '24–25 (XS)', US: '0–2', UK: '4–6', EU: '32–34', AU: '4–6' } },
          { size: '26–27 / S', waist: [65, 70], hips: [90, 95], inseam: [74, 79], outseam: [97, 103], intl: { IN: '26–27 (S)', US: '4–6', UK: '8–10', EU: '36–38', AU: '8–10' } },
          { size: '28–29 / M', waist: [71, 77], hips: [96, 102], inseam: [75, 80], outseam: [99, 105], intl: { IN: '28–29 (M)', US: '8–10', UK: '12–14', EU: '40–42', AU: '12–14' } },
          { size: '30–32 / L', waist: [78, 85], hips: [103, 110], inseam: [76, 81], outseam: [100, 106], intl: { IN: '30–32 (L)', US: '12–14', UK: '16–18', EU: '44–46', AU: '16–18' } },
          { size: '33–35 / XL', waist: [86, 95], hips: [111, 119], inseam: [76, 82], outseam: [101, 107], intl: { IN: '33–35 (XL)', US: '16–18', UK: '20–22', EU: '48–50', AU: '20–22' } }
        ]
      },
      lower_shorts: {
        id: 'std-women-lower-shorts',
        brandName: 'Standard Baseline (Women Shorts)',
        source: 'ASTM D5585 / EN 13402 Women Waist & Hip Reference Estimate',
        isEstimate: true,
        rows: [
          { size: 'XS', waist: [60, 64], hips: [85, 89], outseam: [30, 36], intl: { IN: 'XS', US: '0–2', UK: '4–6', EU: '32–34', AU: '4–6' } },
          { size: 'S', waist: [65, 70], hips: [90, 95], outseam: [31, 37], intl: { IN: 'S', US: '4–6', UK: '8–10', EU: '36–38', AU: '8–10' } },
          { size: 'M', waist: [71, 77], hips: [96, 102], outseam: [32, 38], intl: { IN: 'M', US: '8–10', UK: '12–14', EU: '40–42', AU: '12–14' } },
          { size: 'L', waist: [78, 85], hips: [103, 110], outseam: [33, 39], intl: { IN: 'L', US: '12–14', UK: '16–18', EU: '44–46', AU: '16–18' } },
          { size: 'XL', waist: [86, 95], hips: [111, 119], outseam: [34, 40], intl: { IN: 'XL', US: '16–18', UK: '20–22', EU: '48–50', AU: '20–22' } }
        ]
      },
      full_dress: {
        id: 'std-women-full-dress',
        brandName: 'Standard Baseline (Dresses & Jumpsuits)',
        source: 'ASTM D5585 / EN 13402 Women Full-Body Bust-Waist-Hip Intervals',
        isEstimate: true,
        rows: [
          { size: 'XS (UK 6)', chest: [78, 83], waist: [61, 66], hips: [85, 89], shoulders: [36, 37.5], inseam: [73, 77], intl: { IN: 'XS (32)', US: '0–2', UK: '4–6', EU: '32–34', AU: '4–6' } },
          { size: 'S (UK 8–10)', chest: [84, 89], waist: [67, 72], hips: [90, 95], shoulders: [37.5, 39], inseam: [74, 78], intl: { IN: 'S (34)', US: '4–6', UK: '8–10', EU: '36–38', AU: '8–10' } },
          { size: 'M (UK 12–14)', chest: [90, 96], waist: [73, 79], hips: [96, 102], shoulders: [39, 40.5], inseam: [75, 79], intl: { IN: 'M (36–38)', US: '8–10', UK: '12–14', EU: '40–42', AU: '12–14' } },
          { size: 'L (UK 16)', chest: [97, 104], waist: [80, 87], hips: [103, 110], shoulders: [40.5, 42.5], inseam: [75, 80], intl: { IN: 'L (40–42)', US: '12–14', UK: '16–18', EU: '44–46', AU: '16–18' } },
          { size: 'XL (UK 20)', chest: [105, 113], waist: [88, 96], hips: [111, 119], shoulders: [42.5, 44.5], inseam: [76, 81], intl: { IN: 'XL (44)', US: '16–18', UK: '20–22', EU: '48–50', AU: '20–22' } },
          { size: 'XXL (UK 24)', chest: [114, 122], waist: [97, 106], hips: [120, 128], shoulders: [44.5, 46.5], inseam: [76, 81], intl: { IN: 'XXL (46)', US: '20', UK: '24', EU: '52', AU: '24' } }
        ]
      }
    },

    unisex: {
      upper_knit: {
        id: 'std-unisex-upper-knit',
        brandName: 'Standard Baseline (Unisex Streetwear & Tops)',
        source: 'ISO 8559-2 Unisex Straight-Block Reference Estimate',
        isEstimate: true,
        rows: [
          { size: 'XS', chest: [82, 87], waist: [68, 74], shoulders: [39, 41], sleeve: [58, 60], intl: { IN: 'XS (36)', US: 'XS', UK: 'XS', EU: '42–44', AU: 'XS' } },
          { size: 'S', chest: [88, 94], waist: [75, 80], shoulders: [41, 43.5], sleeve: [60, 62], intl: { IN: 'S (38)', US: 'S', UK: 'S', EU: '46', AU: 'S' } },
          { size: 'M', chest: [95, 101], waist: [81, 87], shoulders: [43.5, 46], sleeve: [62, 64.5], intl: { IN: 'M (40)', US: 'M', UK: 'M', EU: '48–50', AU: 'M' } },
          { size: 'L', chest: [102, 108], waist: [88, 94], shoulders: [46, 48.5], sleeve: [64, 66.5], intl: { IN: 'L (42)', US: 'L', UK: 'L', EU: '52', AU: 'L' } },
          { size: 'XL', chest: [109, 116], waist: [95, 102], shoulders: [48.5, 51], sleeve: [66, 68.5], intl: { IN: 'XL (44)', US: 'XL', UK: 'XL', EU: '54', AU: 'XL' } },
          { size: 'XXL', chest: [117, 125], waist: [103, 111], shoulders: [51, 53.5], sleeve: [67.5, 70], intl: { IN: 'XXL (46)', US: 'XXL', UK: 'XXL', EU: '56–58', AU: 'XXL' } }
        ]
      }
    }
  };

  /**
   * Resolves the best documented baseline chart for (gender, categoryId),
   * optionally matching an admin-provided custom chart first.
   */
  function resolveChart(gender, categoryId, customCharts, selectedChartId) {
    const spec = CATEGORY_SPECS[categoryId] || CATEGORY_SPECS['t-shirts'];
    const normGender = ['men', 'women', 'unisex'].includes(gender) ? gender : 'unisex';

    if (Array.isArray(customCharts) && customCharts.length > 0) {
      if (selectedChartId && selectedChartId !== 'standard') {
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
            rows: chosen.chart_rows
          };
        }
      }
    }

    const genderCharts = STANDARD_CHARTS[normGender] || STANDARD_CHARTS.unisex;
    if (genderCharts[spec.chartKey]) {
      return genderCharts[spec.chartKey];
    }
    // Fallback cleanly for unisex lower/full or women/men shared specs
    if (STANDARD_CHARTS.men[spec.chartKey]) return STANDARD_CHARTS.men[spec.chartKey];
    if (STANDARD_CHARTS.women[spec.chartKey]) return STANDARD_CHARTS.women[spec.chartKey];
    return STANDARD_CHARTS.unisex.upper_knit;
  }

  return {
    FIT_PREFERENCES,
    CATEGORY_SPECS,
    MEASUREMENT_LIMITS_CM,
    STANDARD_CHARTS,
    resolveChart
  };
}));
