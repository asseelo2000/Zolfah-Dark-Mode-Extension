/**
 * Zolfah — Cubic Spline Interpolation
 * Used for the contrast curve editor to smoothly interpolate
 * between control points for luminance mapping.
 */

const ZoSpline = (() => {
  'use strict';

  /**
   * Natural cubic spline interpolation
   * @param {Array<{x: number, y: number}>} points - Control points sorted by x
   * @returns {Function} Interpolation function: f(x) -> y
   */
  function createCubicSpline(points) {
    if (!points || points.length < 2) {
      return (x) => x; // Identity
    }

    // Sort by x
    const sorted = [...points].sort((a, b) => a.x - b.x);
    const n = sorted.length - 1;

    if (n === 0) return () => sorted[0].y;

    // For 2 points, use linear interpolation
    if (n === 1) {
      const [p0, p1] = sorted;
      const slope = (p1.y - p0.y) / (p1.x - p0.x);
      return (x) => {
        if (x <= p0.x) return p0.y;
        if (x >= p1.x) return p1.y;
        return p0.y + slope * (x - p0.x);
      };
    }

    // Extract x and y arrays
    const xs = sorted.map(p => p.x);
    const ys = sorted.map(p => p.y);

    // Compute h[i] = x[i+1] - x[i]
    const h = [];
    for (let i = 0; i < n; i++) {
      h[i] = xs[i + 1] - xs[i];
      if (h[i] === 0) h[i] = 0.001; // Avoid division by zero
    }

    // Setup tridiagonal system for natural spline
    const alpha = new Array(n + 1).fill(0);
    for (let i = 1; i < n; i++) {
      alpha[i] = (3 / h[i]) * (ys[i + 1] - ys[i]) - (3 / h[i - 1]) * (ys[i] - ys[i - 1]);
    }

    // Solve tridiagonal system
    const l = new Array(n + 1).fill(0);
    const mu = new Array(n + 1).fill(0);
    const z = new Array(n + 1).fill(0);
    const c = new Array(n + 1).fill(0);
    const b = new Array(n).fill(0);
    const d = new Array(n).fill(0);

    l[0] = 1;

    for (let i = 1; i < n; i++) {
      l[i] = 2 * (xs[i + 1] - xs[i - 1]) - h[i - 1] * mu[i - 1];
      if (l[i] === 0) l[i] = 0.001;
      mu[i] = h[i] / l[i];
      z[i] = (alpha[i] - h[i - 1] * z[i - 1]) / l[i];
    }

    l[n] = 1;

    // Back substitution
    for (let j = n - 1; j >= 0; j--) {
      c[j] = z[j] - mu[j] * c[j + 1];
      b[j] = (ys[j + 1] - ys[j]) / h[j] - h[j] * (c[j + 1] + 2 * c[j]) / 3;
      d[j] = (c[j + 1] - c[j]) / (3 * h[j]);
    }

    // Return interpolation function
    return (x) => {
      // Clamp to range
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n]) return ys[n];

      // Find interval
      let i = 0;
      for (let j = 0; j < n; j++) {
        if (x >= xs[j] && x <= xs[j + 1]) {
          i = j;
          break;
        }
      }

      const dx = x - xs[i];
      const result = ys[i] + b[i] * dx + c[i] * dx * dx + d[i] * dx * dx * dx;

      return Math.max(0, Math.min(255, result));
    };
  }

  /**
   * Generate a lookup table (LUT) from a spline function
   * @param {Function} splineFn - Spline interpolation function
   * @param {number} size - LUT size (default 256 for 8-bit luminance)
   * @returns {Uint8Array} LUT mapping input luminance -> output luminance
   */
  function generateLUT(splineFn, size = 256) {
    const lut = new Uint8Array(size);
    for (let i = 0; i < size; i++) {
      lut[i] = Math.round(Math.max(0, Math.min(255, splineFn(i))));
    }
    return lut;
  }

  /**
   * Generate LUT from control points
   * @param {Array<{x: number, y: number}>} points
   * @returns {Uint8Array}
   */
  function generateLUTFromPoints(points) {
    const splineFn = createCubicSpline(points);
    return generateLUT(splineFn);
  }

  // ─── Preset Curves ──────────────────────────────────────

  const PRESETS = {
    'linear': [
      { x: 0, y: 0 },
      { x: 255, y: 255 }
    ],
    's-curve': [
      { x: 0, y: 0 },
      { x: 64, y: 30 },
      { x: 192, y: 225 },
      { x: 255, y: 255 }
    ],
    'flat': [
      { x: 0, y: 20 },
      { x: 128, y: 128 },
      { x: 255, y: 235 }
    ],
    'crushed-shadows': [
      { x: 0, y: 0 },
      { x: 50, y: 5 },
      { x: 128, y: 60 },
      { x: 255, y: 255 }
    ]
  };

  /**
   * Get preset curve points by name
   */
  function getPreset(name) {
    return PRESETS[name] ? [...PRESETS[name].map(p => ({ ...p }))] : null;
  }

  /**
   * Get all preset names
   */
  function getPresetNames() {
    return Object.keys(PRESETS);
  }

  // ─── Public API ──────────────────────────────────────────

  return {
    createCubicSpline,
    generateLUT,
    generateLUTFromPoints,
    PRESETS,
    getPreset,
    getPresetNames
  };
})();

if (typeof window !== 'undefined') {
  window.ZoSpline = ZoSpline;
}
