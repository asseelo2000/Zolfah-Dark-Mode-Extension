/**
 * Zolfah — Color Utilities
 * HSL/RGB/Hex conversion, relative luminance, WCAG contrast ratios,
 * and color manipulation for the dark mode engine.
 * 
 * All internal color representation uses HSL for predictable
 * lightness/contrast math. Display uses hex/RGB.
 */

const ZoColorUtils = (() => {
  'use strict';

  // ─── Conversion Functions ─────────────────────────────────

  /**
   * Parse any CSS color string to {r, g, b, a} (0-255 range, a 0-1)
   */
  function parseColor(colorStr) {
    if (!colorStr || colorStr === 'transparent') {
      return { r: 0, g: 0, b: 0, a: 0 };
    }

    // Hex
    const hexMatch = colorStr.match(/^#([0-9a-f]{3,8})$/i);
    if (hexMatch) {
      return hexToRgb(colorStr);
    }

    // rgb/rgba
    const rgbMatch = colorStr.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)/);
    if (rgbMatch) {
      return {
        r: parseInt(rgbMatch[1]),
        g: parseInt(rgbMatch[2]),
        b: parseInt(rgbMatch[3]),
        a: rgbMatch[4] !== undefined ? parseFloat(rgbMatch[4]) : 1
      };
    }

    // hsl/hsla
    const hslMatch = colorStr.match(/hsla?\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*(?:,\s*([\d.]+))?\s*\)/);
    if (hslMatch) {
      const rgb = hslToRgb(
        parseFloat(hslMatch[1]),
        parseFloat(hslMatch[2]),
        parseFloat(hslMatch[3])
      );
      return { ...rgb, a: hslMatch[4] !== undefined ? parseFloat(hslMatch[4]) : 1 };
    }

    // Named colors fallback via canvas
    try {
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.fillStyle = colorStr;
      const hex = ctx.fillStyle;
      return hexToRgb(hex);
    } catch {
      return { r: 0, g: 0, b: 0, a: 1 };
    }
  }

  /**
   * Hex string to {r, g, b, a}
   */
  function hexToRgb(hex) {
    hex = hex.replace('#', '');
    if (hex.length === 3) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    if (hex.length === 4) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2] + hex[3] + hex[3];
    }
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    const a = hex.length === 8 ? parseInt(hex.substring(6, 8), 16) / 255 : 1;
    return { r, g, b, a };
  }

  /**
   * {r, g, b} to hex string
   */
  function rgbToHex(r, g, b) {
    const toHex = (n) => {
      const h = Math.round(Math.max(0, Math.min(255, n))).toString(16);
      return h.length === 1 ? '0' + h : h;
    };
    return '#' + toHex(r) + toHex(g) + toHex(b);
  }

  /**
   * RGB (0-255) to HSL (h: 0-360, s: 0-100, l: 0-100)
   */
  function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const diff = max - min;
    const sum = max + min;

    let h = 0;
    let s = 0;
    const l = sum / 2;

    if (diff !== 0) {
      s = l > 0.5 ? diff / (2 - sum) : diff / sum;

      switch (max) {
        case r: h = ((g - b) / diff + (g < b ? 6 : 0)) / 6; break;
        case g: h = ((b - r) / diff + 2) / 6; break;
        case b: h = ((r - g) / diff + 4) / 6; break;
      }
    }

    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100)
    };
  }

  /**
   * HSL (h: 0-360, s: 0-100, l: 0-100) to RGB (0-255)
   */
  function hslToRgb(h, s, l) {
    h /= 360;
    s /= 100;
    l /= 100;

    let r, g, b;

    if (s === 0) {
      r = g = b = l;
    } else {
      const hue2rgb = (p, q, t) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };

      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;

      r = hue2rgb(p, q, h + 1 / 3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1 / 3);
    }

    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255)
    };
  }

  /**
   * Convert any color format to HSL
   */
  function toHsl(colorStr) {
    const { r, g, b } = parseColor(colorStr);
    return rgbToHsl(r, g, b);
  }

  /**
   * Convert HSL to hex string
   */
  function hslToHex(h, s, l) {
    const { r, g, b } = hslToRgb(h, s, l);
    return rgbToHex(r, g, b);
  }

  // ─── Luminance & Contrast ────────────────────────────────

  /**
   * Relative luminance per WCAG 2.x
   * @param {number} r - 0–255
   * @param {number} g - 0–255
   * @param {number} b - 0–255
   * @returns {number} 0–1
   */
  function relativeLuminance(r, g, b) {
    const [rs, gs, bs] = [r, g, b].map(c => {
      c = c / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
  }

  /**
   * WCAG contrast ratio between two RGB colors
   * @returns {number} 1–21
   */
  function contrastRatio(rgb1, rgb2) {
    const l1 = relativeLuminance(rgb1.r, rgb1.g, rgb1.b);
    const l2 = relativeLuminance(rgb2.r, rgb2.g, rgb2.b);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  /**
   * Check WCAG compliance level
   * @returns {{ ratio: number, aa: boolean, aaa: boolean, aaLarge: boolean, aaaLarge: boolean }}
   */
  function checkWcagCompliance(fgColor, bgColor) {
    const fg = parseColor(fgColor);
    const bg = parseColor(bgColor);
    const ratio = contrastRatio(fg, bg);

    return {
      ratio: Math.round(ratio * 100) / 100,
      aa: ratio >= 4.5,
      aaa: ratio >= 7,
      aaLarge: ratio >= 3,
      aaaLarge: ratio >= 4.5
    };
  }

  /**
   * Find the nearest compliant color by adjusting lightness
   * Preserves hue and saturation as much as possible
   * @param {string} fgColor - foreground color to adjust
   * @param {string} bgColor - background color (fixed)
   * @param {number} targetRatio - minimum contrast ratio (default 4.5 for AA)
   * @returns {string} adjusted hex color
   */
  function fixToCompliant(fgColor, bgColor, targetRatio = 4.5) {
    const fg = parseColor(fgColor);
    const bg = parseColor(bgColor);
    const fgHsl = rgbToHsl(fg.r, fg.g, fg.b);
    const bgLum = relativeLuminance(bg.r, bg.g, bg.b);

    // Try adjusting lightness in both directions, pick the closest
    let bestColor = null;
    let bestDist = Infinity;

    for (let l = 0; l <= 100; l++) {
      const testRgb = hslToRgb(fgHsl.h, fgHsl.s, l);
      const testLum = relativeLuminance(testRgb.r, testRgb.g, testRgb.b);
      const lighter = Math.max(testLum, bgLum);
      const darker = Math.min(testLum, bgLum);
      const ratio = (lighter + 0.05) / (darker + 0.05);

      if (ratio >= targetRatio) {
        const dist = Math.abs(l - fgHsl.l);
        if (dist < bestDist) {
          bestDist = dist;
          bestColor = rgbToHex(testRgb.r, testRgb.g, testRgb.b);
        }
      }
    }

    return bestColor || fgColor;
  }

  // ─── Color Manipulation ──────────────────────────────────

  /**
   * Darken a color by a percentage (0-100)
   */
  function darken(colorStr, amount) {
    const hsl = toHsl(colorStr);
    hsl.l = Math.max(0, hsl.l - amount);
    return hslToHex(hsl.h, hsl.s, hsl.l);
  }

  /**
   * Lighten a color by a percentage (0-100)
   */
  function lighten(colorStr, amount) {
    const hsl = toHsl(colorStr);
    hsl.l = Math.min(100, hsl.l + amount);
    return hslToHex(hsl.h, hsl.s, hsl.l);
  }

  /**
   * Shift the hue of a color (0-360)
   */
  function shiftHue(colorStr, degrees) {
    const hsl = toHsl(colorStr);
    hsl.h = (hsl.h + degrees + 360) % 360;
    return hslToHex(hsl.h, hsl.s, hsl.l);
  }

  /**
   * Warm shift: shift hue towards warm tones and reduce blue
   */
  function warmShift(colorStr, intensity) {
    const hsl = toHsl(colorStr);
    // Shift towards warm (reduce blue component)
    const warmHue = (hsl.h + intensity * 0.3) % 360;
    const warmSat = Math.min(100, hsl.s + intensity * 0.2);
    return hslToHex(warmHue, warmSat, hsl.l);
  }

  /**
   * Check if a color is "near-gray" (low saturation)
   */
  function isNearGray(colorStr, threshold = 10) {
    const hsl = toHsl(colorStr);
    return hsl.s <= threshold;
  }

  /**
   * Check if a color is "near-black"
   */
  function isNearBlack(colorStr, threshold = 15) {
    const hsl = toHsl(colorStr);
    return hsl.l <= threshold;
  }

  /**
   * Check if a color is "near-white"
   */
  function isNearWhite(colorStr, threshold = 85) {
    const hsl = toHsl(colorStr);
    return hsl.l >= threshold;
  }

  /**
   * Get the perceived brightness (0-255)
   */
  function perceivedBrightness(colorStr) {
    const { r, g, b } = parseColor(colorStr);
    return (r * 299 + g * 587 + b * 114) / 1000;
  }

  /**
   * Invert a color
   */
  function invert(colorStr) {
    const { r, g, b } = parseColor(colorStr);
    return rgbToHex(255 - r, 255 - g, 255 - b);
  }

  /**
   * Mix two colors by a ratio (0 = color1, 1 = color2)
   */
  function mix(color1Str, color2Str, ratio = 0.5) {
    const c1 = parseColor(color1Str);
    const c2 = parseColor(color2Str);
    return rgbToHex(
      Math.round(c1.r + (c2.r - c1.r) * ratio),
      Math.round(c1.g + (c2.g - c1.g) * ratio),
      Math.round(c1.b + (c2.b - c1.b) * ratio)
    );
  }

  /**
   * Apply a luminance curve value to a color
   * @param {string} colorStr - input color
   * @param {number} mappedL - target lightness (0-100) from curve LUT
   * @returns {string} hex color with adjusted lightness
   */
  function applyLuminanceCurve(colorStr, mappedL) {
    const hsl = toHsl(colorStr);
    return hslToHex(hsl.h, hsl.s, mappedL);
  }

  // ─── Public API ──────────────────────────────────────────

  return {
    parseColor,
    hexToRgb,
    rgbToHex,
    rgbToHsl,
    hslToRgb,
    toHsl,
    hslToHex,
    relativeLuminance,
    contrastRatio,
    checkWcagCompliance,
    fixToCompliant,
    darken,
    lighten,
    shiftHue,
    warmShift,
    isNearGray,
    isNearBlack,
    isNearWhite,
    perceivedBrightness,
    invert,
    mix,
    applyLuminanceCurve
  };
})();

// Make available in content script context
if (typeof window !== 'undefined') {
  window.ZoColorUtils = ZoColorUtils;
}
