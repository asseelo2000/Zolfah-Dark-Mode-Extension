/**
 * Zolfah — Palette Extractor
 * Extracts dominant colors from a page for auto-suggested themes.
 * Samples computed styles across visible elements and identifies
 * statistically dominant saturated colors (likely brand colors).
 */

const ZoPaletteExtractor = (() => {
  'use strict';

  /**
   * Extract the dominant color palette from the current page
   * @returns {{ colors: Array<{hex: string, hsl: object, frequency: number}>, brandColors: string[] }}
   */
  function extractPalette() {
    const colorMap = new Map();
    const sampleSize = 200;

    // Get visible elements
    const allElements = document.querySelectorAll('*');
    const step = Math.max(1, Math.floor(allElements.length / sampleSize));

    for (let i = 0; i < allElements.length; i += step) {
      const el = allElements[i];
      const rect = el.getBoundingClientRect();

      // Skip invisible elements
      if (rect.width === 0 || rect.height === 0) continue;
      if (rect.bottom < 0 || rect.top > window.innerHeight) continue;

      const computed = window.getComputedStyle(el);
      const bgColor = computed.backgroundColor;
      const textColor = computed.color;

      sampleColor(colorMap, bgColor, rect.width * rect.height);
      sampleColor(colorMap, textColor, 100);
    }

    // Sample logo/header images
    const logos = document.querySelectorAll('img[class*="logo"], img[alt*="logo"], header img, [class*="brand"] img');
    // (Canvas-based image sampling omitted for CORS safety — uses CSS colors instead)

    // Sort by frequency
    const sorted = [...colorMap.entries()]
      .map(([hex, data]) => ({
        hex,
        hsl: data.hsl,
        frequency: data.frequency
      }))
      .sort((a, b) => b.frequency - a.frequency);

    // Identify brand colors (high saturation, not near-black/white/gray)
    const brandColors = sorted
      .filter(c => {
        const { s, l } = c.hsl;
        return s > 25 && l > 15 && l < 85;
      })
      .slice(0, 5)
      .map(c => c.hex);

    return {
      colors: sorted.slice(0, 20),
      brandColors
    };
  }

  function sampleColor(map, colorStr, weight) {
    if (!colorStr || colorStr === 'transparent' || colorStr === 'rgba(0, 0, 0, 0)') return;

    try {
      const rgb = ZoColorUtils.parseColor(colorStr);
      if (rgb.a < 0.1) return; // Skip transparent

      const hex = ZoColorUtils.rgbToHex(rgb.r, rgb.g, rgb.b);
      const hsl = ZoColorUtils.rgbToHsl(rgb.r, rgb.g, rgb.b);

      // Quantize to reduce noise (round to nearest 8)
      const qHex = ZoColorUtils.rgbToHex(
        Math.round(rgb.r / 8) * 8,
        Math.round(rgb.g / 8) * 8,
        Math.round(rgb.b / 8) * 8
      );

      if (map.has(qHex)) {
        map.get(qHex).frequency += weight;
      } else {
        map.set(qHex, { hsl, frequency: weight });
      }
    } catch {
      // Ignore parse errors
    }
  }

  /**
   * Generate a suggested dark theme from extracted brand colors
   */
  function generateSuggestedTheme(brandColors) {
    if (!brandColors || brandColors.length === 0) {
      return null;
    }

    const primary = brandColors[0];
    const secondary = brandColors[1] || ZoColorUtils.shiftHue(primary, 30);

    const primaryHsl = ZoColorUtils.toHsl(primary);

    return {
      id: 'auto-suggested',
      name: 'Auto-Suggested',
      description: 'Generated from site palette',
      bgColor: ZoColorUtils.hslToHex(primaryHsl.h, Math.min(20, primaryHsl.s), 8),
      textColor: '#E0E0E0',
      linkColorUnvisited: primary,
      linkColorVisited: ZoColorUtils.lighten(secondary, 10),
      borderColor: ZoColorUtils.hslToHex(primaryHsl.h, Math.min(15, primaryHsl.s), 18),
      accentPrimary: primary,
      accentSecondary: secondary,
      bgDarkness: 85,
      textBrightness: 85,
      borderContrast: 25,
      imageTreatment: 'untouched',
      curvePreset: 'linear',
      curvePoints: [{ x: 0, y: 0 }, { x: 255, y: 255 }]
    };
  }

  return {
    extractPalette,
    generateSuggestedTheme
  };
})();

if (typeof window !== 'undefined') {
  window.ZoPaletteExtractor = ZoPaletteExtractor;
}
