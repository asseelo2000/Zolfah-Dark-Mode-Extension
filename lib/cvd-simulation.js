/**
 * Zolfah — CVD (Color Vision Deficiency) Simulation
 * Applies color blindness simulation filters using SVG filter matrices.
 * Based on Brettel et al. simulation model.
 */

const ZoCVDSimulation = (() => {
  'use strict';

  const FILTER_ID = 'zolfah-cvd-filter';
  const STYLE_ID = 'zolfah-cvd-style';

  // CVD simulation matrices (Brettel et al. approach, linearized)
  const MATRICES = {
    protanopia: [
      0.567, 0.433, 0, 0, 0,
      0.558, 0.442, 0, 0, 0,
      0, 0.242, 0.758, 0, 0,
      0, 0, 0, 1, 0
    ],
    deuteranopia: [
      0.625, 0.375, 0, 0, 0,
      0.7, 0.3, 0, 0, 0,
      0, 0.3, 0.7, 0, 0,
      0, 0, 0, 1, 0
    ],
    tritanopia: [
      0.95, 0.05, 0, 0, 0,
      0, 0.433, 0.567, 0, 0,
      0, 0.475, 0.525, 0, 0,
      0, 0, 0, 1, 0
    ]
  };

  let currentType = 'none';

  function apply(type) {
    remove(); // Clean up first

    if (type === 'none' || !type) {
      currentType = 'none';
      return;
    }

    const matrix = MATRICES[type];
    if (!matrix) return;

    currentType = type;

    // Create SVG filter
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.id = FILTER_ID;
    svg.style.cssText = 'position: absolute; width: 0; height: 0; overflow: hidden;';
    svg.setAttribute('aria-hidden', 'true');

    const defs = document.createElementNS(svgNS, 'defs');
    const filter = document.createElementNS(svgNS, 'filter');
    filter.id = 'zolfah-cvd-matrix';

    const feColorMatrix = document.createElementNS(svgNS, 'feColorMatrix');
    feColorMatrix.setAttribute('type', 'matrix');
    feColorMatrix.setAttribute('values', matrix.join(' '));

    filter.appendChild(feColorMatrix);
    defs.appendChild(filter);
    svg.appendChild(defs);
    document.body.appendChild(svg);

    // Apply filter to the page
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      html {
        filter: url(#zolfah-cvd-matrix) !important;
      }
    `;
    document.head.appendChild(style);
  }

  function remove() {
    const existingSvg = document.getElementById(FILTER_ID);
    if (existingSvg) existingSvg.remove();

    const existingStyle = document.getElementById(STYLE_ID);
    if (existingStyle) existingStyle.remove();

    currentType = 'none';
  }

  return {
    apply,
    remove,
    getType: () => currentType
  };
})();

if (typeof window !== 'undefined') {
  window.ZoCVDSimulation = ZoCVDSimulation;
}
