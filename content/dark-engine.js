/**
 * Zolfah — Dark Mode Engine
 * Core CSS injection engine that applies dark mode to web pages.
 * Uses CSS custom properties injected via a single stylesheet.
 * Handles MutationObserver for dynamic content (SPAs, infinite scroll).
 * Batches style recalculations via requestAnimationFrame.
 */

const ZoDarkEngine = (() => {
  'use strict';

  // ─── State ──────────────────────────────────────────────

  let settings = null;
  let styleElement = null;
  let customCssElement = null;
  let dyslexiaStyleElement = null;
  let customFontStyleElement = null;
  let observer = null;
  let isActive = false;
  let rafPending = false;
  let lut = null; // Luminance lookup table from curve
  let sessionStartTime = Date.now();
  let eyeStrainLevel = 0;

  const STYLE_ID = 'zolfah-dynamic-styles';
  const CUSTOM_CSS_ID = 'zolfah-custom-css';
  const DYSLEXIA_CSS_ID = 'zolfah-dyslexia-css';
  const CUSTOM_FONT_CSS_ID = 'zolfah-custom-font-css';
  const PROCESSED_ATTR = 'data-zolfah';

  // ─── Initialization ─────────────────────────────────────

  function init(newSettings) {
    settings = { ...newSettings };

    // Generate LUT from curve points
    if (settings.curvePoints && typeof ZoSpline !== 'undefined') {
      lut = ZoSpline.generateLUTFromPoints(settings.curvePoints);
    }
  }

  // ─── Apply Dark Mode ───────────────────────────────────

  function apply() {
    if (isActive) {
      updateStyles();
      return;
    }

    isActive = true;
    createStyleElement();
    updateStyles();
    startObserver();
  }

  // ─── Remove Dark Mode ──────────────────────────────────

  function remove() {
    isActive = false;
    stopObserver();

    if (styleElement) {
      styleElement.remove();
      styleElement = null;
    }
    if (customCssElement) {
      customCssElement.remove();
      customCssElement = null;
    }
    if (dyslexiaStyleElement) {
      dyslexiaStyleElement.remove();
      dyslexiaStyleElement = null;
    }
    if (customFontStyleElement) {
      customFontStyleElement.remove();
      customFontStyleElement = null;
    }

    // Remove processed attributes
    document.querySelectorAll(`[${PROCESSED_ATTR}]`).forEach(el => {
      el.removeAttribute(PROCESSED_ATTR);
    });
  }

  // ─── Update Settings ───────────────────────────────────

  function updateSettings(newSettings) {
    settings = { ...settings, ...newSettings };

    // Regenerate LUT if curve changed
    if (newSettings.curvePoints && typeof ZoSpline !== 'undefined') {
      lut = ZoSpline.generateLUTFromPoints(newSettings.curvePoints);
    }

    if (isActive) {
      scheduleUpdate();
    }
  }

  // ─── Style Generation ──────────────────────────────────

  function createStyleElement() {
    if (styleElement) return;

    styleElement = document.createElement('style');
    styleElement.id = STYLE_ID;
    styleElement.setAttribute('data-zolfah-engine', 'true');

    // Insert at start of head to allow page styles to still cascade
    const head = document.head || document.documentElement;
    head.insertBefore(styleElement, head.firstChild);
  }

  function updateStyles() {
    if (!styleElement || !settings) return;

    const css = generateCSS();
    styleElement.textContent = css;

    // Handle custom CSS
    updateCustomCSS();

    // Handle dyslexia font
    updateDyslexiaStyles();

    // Handle custom font
    updateCustomFontStyles();
  }

  function scheduleUpdate() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      updateStyles();
    });
  }

  // ─── CSS Generation ────────────────────────────────────

  function generateCSS() {
    const s = settings;
    const bgDarkness = s.bgDarkness / 100;
    const borderContrast = s.borderContrast / 100;

    // Calculate background color from darkness level
    const bgHsl = typeof ZoColorUtils !== 'undefined'
      ? ZoColorUtils.toHsl(s.bgColor || '#1A1A2E')
      : { h: 240, s: 20, l: 12 };

    // Apply darkness level to lightness
    const effectiveBgL = Math.max(0, bgHsl.l * (1 - bgDarkness * 0.8));
    const bgColor = `hsl(${bgHsl.h}, ${bgHsl.s}%, ${effectiveBgL}%)`;

    // Surface variants
    const bgLighter1 = `hsl(${bgHsl.h}, ${bgHsl.s}%, ${effectiveBgL + 3}%)`;
    const bgLighter2 = `hsl(${bgHsl.h}, ${bgHsl.s}%, ${effectiveBgL + 6}%)`;
    const bgLighter3 = `hsl(${bgHsl.h}, ${bgHsl.s}%, ${effectiveBgL + 10}%)`;

    // Border color
    const borderL = effectiveBgL + (borderContrast * 25);
    const borderColor = `hsl(${bgHsl.h}, ${Math.max(0, bgHsl.s - 5)}%, ${Math.min(100, borderL)}%)`;

    // Warmth shift
    const warmth = s.warmthShift || 0;
    const warmFilter = warmth > 0
      ? `sepia(${Math.min(warmth * 2, 80)}%) saturate(${100 + warmth}%)`
      : '';

    // Image treatment
    let imgFilter = 'none';
    switch (s.imageTreatment) {
      case 'dimmed': imgFilter = 'brightness(0.8)'; break;
      case 'inverted': imgFilter = 'invert(1) hue-rotate(180deg)'; break;
      case 'grayscale': imgFilter = 'grayscale(1)'; break;
      default: imgFilter = 'none';
    }

    // Image preservation
    const preserveImg = s.preserveImages !== false;
    const preserveVideo = s.preserveVideo !== false;
    const preserveBgImg = s.preserveBgImages !== false;

    const finalImgFilter = preserveImg ? 'none' : imgFilter;
    const finalVideoFilter = preserveVideo ? 'none' : imgFilter;

    // Code block treatment
    const codeAware = s.contentAwareCode !== false;

    return `
/* ═══ Zolfah Dark Mode Engine ═══ */

/* CSS Custom Properties */
:root {
  --zolfah-bg: ${bgColor};
  --zolfah-bg-light: ${bgLighter1};
  --zolfah-bg-lighter: ${bgLighter2};
  --zolfah-bg-lightest: ${bgLighter3};
  --zolfah-text: ${s.textColor};
  --zolfah-link: ${s.linkColorUnvisited};
  --zolfah-link-visited: ${s.linkColorVisited};
  --zolfah-border: ${borderColor};
  --zolfah-img-filter: ${finalImgFilter};
  --zolfah-video-filter: ${finalVideoFilter};
}

/* ─── Global Overrides ─────────────────────────────────── */

html {
  background-color: var(--zolfah-bg) !important;
  color: var(--zolfah-text) !important;
  color-scheme: dark !important;
  ${warmFilter ? `filter: ${warmFilter};` : ''}
}

body {
  background-color: var(--zolfah-bg) !important;
  color: var(--zolfah-text) !important;
}

/* ─── Text Elements ────────────────────────────────────── */

h1, h2, h3, h4, h5, h6,
p, span, li, td, th, dt, dd,
label, legend, figcaption, caption,
blockquote, cite, q,
address, time, small, strong, em, b, i, u,
summary, details,
.text, [class*="text"], [class*="title"], [class*="heading"],
[class*="label"], [class*="description"], [class*="content"] {
  color: var(--zolfah-text) !important;
  ${s.textStrokeWidth > 0 ? `-webkit-text-stroke: ${s.textStrokeWidth}px ${s.textStrokeColor || s.bgColor || '#1A1A2E'} !important;` : ''}
}

/* ─── Links ────────────────────────────────────────────── */

a, a * {
  color: var(--zolfah-link) !important;
  ${s.textStrokeWidth > 0 ? `-webkit-text-stroke: ${s.textStrokeWidth}px ${s.textStrokeColor || s.bgColor || '#1A1A2E'} !important;` : ''}
}

a:visited, a:visited * {
  color: var(--zolfah-link-visited) !important;
  ${s.textStrokeWidth > 0 ? `-webkit-text-stroke: ${s.textStrokeWidth}px ${s.textStrokeColor || s.bgColor || '#1A1A2E'} !important;` : ''}
}

/* ─── Backgrounds ──────────────────────────────────────── */

div, section, article, aside, main, nav, header, footer,
form, fieldset, table, thead, tbody, tfoot, tr,
.card, [class*="card"], [class*="container"], [class*="wrapper"],
[class*="panel"], [class*="sidebar"], [class*="modal"],
[class*="dropdown"], [class*="menu"], [class*="popup"],
[class*="dialog"], [class*="drawer"], [class*="overlay"],
[class*="banner"], [class*="hero"], [class*="section"],
[class*="box"], [class*="block"], [class*="widget"] {
  background-color: var(--zolfah-bg) !important;
  color: var(--zolfah-text) !important;
}

/* Slightly elevated surfaces */
[class*="card"], [class*="modal"], [class*="popup"],
[class*="dropdown"], [class*="menu"], [class*="dialog"],
[class*="drawer"], [class*="tooltip"] {
  background-color: var(--zolfah-bg-light) !important;
}

/* Even more elevated */
[class*="header"], [class*="navbar"], [class*="toolbar"],
[class*="appbar"], [class*="topbar"] {
  background-color: var(--zolfah-bg-lighter) !important;
}

/* ─── Borders ──────────────────────────────────────────── */

div, section, article, aside, main, nav, header, footer,
table, th, td, tr, hr, fieldset,
input, textarea, select, button,
[class*="border"], [class*="divider"], [class*="separator"] {
  border-color: var(--zolfah-border) !important;
}

hr {
  background-color: var(--zolfah-border) !important;
  color: var(--zolfah-border) !important;
}

/* ─── Form Elements ────────────────────────────────────── */

input, textarea, select, button {
  background-color: var(--zolfah-bg-light) !important;
  color: var(--zolfah-text) !important;
  border-color: var(--zolfah-border) !important;
}

input::placeholder, textarea::placeholder {
  color: var(--zolfah-text) !important;
  opacity: 0.4 !important;
}

/* ─── Images & Media ──────────────────────────────────── */

img:not([data-zolfah-exclude]) {
  filter: var(--zolfah-img-filter) !important;
}

video:not([data-zolfah-exclude]),
canvas:not([data-zolfah-exclude]) {
  filter: var(--zolfah-video-filter) !important;
}

/* SVG elements */
svg:not([data-zolfah-exclude]) {
  color: var(--zolfah-text) !important;
}

/* Background images preservation */
${preserveBgImg ? `
[style*="background-image"]:not([data-zolfah-exclude]) {
  /* Preserve background images but add overlay */
}
` : `
[style*="background-image"]:not([data-zolfah-exclude]) {
  filter: brightness(0.7) !important;
}
`}

/* ─── Code Blocks ──────────────────────────────────────── */
${codeAware ? `
pre, code, .highlight, .code-block,
[class*="code"], [class*="syntax"], [class*="hljs"],
[class*="prism"], [class*="CodeMirror"],
[class*="monaco"] {
  background-color: var(--zolfah-bg-lighter) !important;
  /* Preserve syntax highlighting by not overriding child colors */
}

pre code, pre span, code span,
.highlight span, .hljs span,
[class*="token"], [class*="hljs-"] {
  /* Don't override — preserve syntax highlighting */
  color: unset !important;
}

pre, pre code {
  background-color: var(--zolfah-bg-lightest) !important;
  border-color: var(--zolfah-border) !important;
}
` : ''}

/* ─── Scrollbars ───────────────────────────────────────── */

::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}

::-webkit-scrollbar-track {
  background: var(--zolfah-bg) !important;
}

::-webkit-scrollbar-thumb {
  background: var(--zolfah-bg-lightest) !important;
  border-radius: 5px;
  border: 2px solid var(--zolfah-bg) !important;
}

::-webkit-scrollbar-thumb:hover {
  background: var(--zolfah-border) !important;
}

/* ─── Selection ────────────────────────────────────────── */

::selection {
  background: ${s.linkColorUnvisited}33 !important;
  color: ${s.textColor} !important;
}

/* ─── Shadow overrides ────────────────────────────────── */

[style*="box-shadow"] {
  box-shadow: none !important;
}

/* ─── Iframes ──────────────────────────────────────────── */
${s.contentAwareIframes ? '' : `
iframe:not([data-zolfah-exclude]) {
  opacity: 0.9;
  /* Cross-origin iframes cannot be styled directly */
}
`}

/* ─── Element Overrides ────────────────────────────────── */
${generateElementOverrides()}

`.trim();
  }

  // ─── Element Overrides CSS ─────────────────────────────

  function generateElementOverrides() {
    if (!settings || !settings.elementOverrides) return '';

    return settings.elementOverrides.map(override => {
      if (override.excludeFromDark) {
        return `${override.selector} { all: revert !important; }`;
      }

      let rules = [];
      if (override.properties) {
        if (override.properties.bg) rules.push(`background-color: ${override.properties.bg} !important`);
        if (override.properties.text) rules.push(`color: ${override.properties.text} !important`);
        if (override.properties.border) rules.push(`border-color: ${override.properties.border} !important`);
      }

      return rules.length > 0 ? `${override.selector} { ${rules.join('; ')}; }` : '';
    }).filter(Boolean).join('\n');
  }

  // ─── Custom CSS ────────────────────────────────────────

  function updateCustomCSS() {
    if (!settings.customCss) {
      if (customCssElement) {
        customCssElement.remove();
        customCssElement = null;
      }
      return;
    }

    if (!customCssElement) {
      customCssElement = document.createElement('style');
      customCssElement.id = CUSTOM_CSS_ID;
      document.head.appendChild(customCssElement);
    }

    customCssElement.textContent = `
/* ═══ Zolfah Custom CSS ═══ */
${settings.customCss}
`;
  }

  // ─── Dyslexia Font ────────────────────────────────────

  function updateDyslexiaStyles() {
    if (!settings.dyslexiaFontEnabled) {
      if (dyslexiaStyleElement) {
        dyslexiaStyleElement.remove();
        dyslexiaStyleElement = null;
      }
      return;
    }

    if (!dyslexiaStyleElement) {
      dyslexiaStyleElement = document.createElement('style');
      dyslexiaStyleElement.id = DYSLEXIA_CSS_ID;
      document.head.appendChild(dyslexiaStyleElement);
    }

    const fontUrl = chrome.runtime.getURL('assets/fonts/OpenDyslexic-Regular.woff2');
    const letterSpacing = settings.dyslexiaLetterSpacing || 0.05;
    const lineHeight = settings.dyslexiaLineHeight || 1.8;

    dyslexiaStyleElement.textContent = `
@font-face {
  font-family: 'ZolfahDyslexic';
  src: url('${fontUrl}') format('woff2');
  font-weight: normal;
  font-style: normal;
}

body, p, span, li, td, th, a, label,
article, section, main, div {
  font-family: 'ZolfahDyslexic', sans-serif !important;
  letter-spacing: ${letterSpacing}em !important;
  line-height: ${lineHeight} !important;
}

/* Don't override headings and logos */
h1, h2, h3, h4, h5, h6,
[class*="logo"], [class*="brand"],
code, pre, kbd, samp {
  font-family: inherit !important;
  letter-spacing: inherit !important;
  line-height: inherit !important;
}
`;
  }

  // ─── Custom Font Customization ──────────────────────────

  const SYSTEM_FONTS = [
    'Default', 'Arial', 'Arial Black', 'Comic Sans MS', 'Courier New', 'Georgia', 'Impact',
    'Lucida Console', 'Lucida Sans Unicode', 'Palatino Linotype', 'Tahoma',
    'Times New Roman', 'Trebuchet MS', 'Verdana', 'Segoe UI', 'system-ui',
    '-apple-system', 'BlinkMacSystemFont', 'Courier', 'Garamond', 'Bookman', 'Avant Garde',
    'sans-serif', 'serif', 'monospace'
  ];

  function isSystemFontFamily(name) {
    if (!name) return true;
    return SYSTEM_FONTS.some(f => f.toLowerCase() === name.toLowerCase());
  }

  function updateCustomFontStyles() {
    if (!settings.customFontEnabled || !settings.customFontFamily || settings.customFontFamily === 'Default') {
      if (customFontStyleElement) {
        customFontStyleElement.remove();
        customFontStyleElement = null;
      }
      return;
    }

    if (!customFontStyleElement) {
      customFontStyleElement = document.createElement('style');
      customFontStyleElement.id = CUSTOM_FONT_CSS_ID;
      document.head.appendChild(customFontStyleElement);
    }

    const fontName = settings.customFontFamily;
    const isSystem = isSystemFontFamily(fontName);

    let importRule = '';
    if (!isSystem) {
      const formattedName = fontName.replace(/\s+/g, '+');
      importRule = `@import url('https://fonts.googleapis.com/css2?family=${formattedName}:wght@300;400;500;600;700&display=swap');\n\n`;
    }

    customFontStyleElement.textContent = `
${importRule}
body, p, span, li, td, th, a, label,
article, section, main, div, input, button, select, textarea {
  font-family: '${fontName}', sans-serif !important;
}

h1, h2, h3, h4, h5, h6 {
  font-family: '${fontName}', sans-serif !important;
}

[class*="logo"], [class*="brand"],
code, pre, kbd, samp, .fa, .fab, .far, .fas, .material-icons, [class*="icon"] {
  font-family: inherit !important;
}
`;
  }

  // ─── MutationObserver ──────────────────────────────────

  function startObserver() {
    if (observer) return;

    observer = new MutationObserver((mutations) => {
      let needsUpdate = false;

      for (const mutation of mutations) {
        if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) {
              needsUpdate = true;
              break;
            }
          }
        }
        if (needsUpdate) break;
      }

      if (needsUpdate) {
        scheduleUpdate();
      }
    });

    observer.observe(document.documentElement, {
      childList: true,
      subtree: true
    });
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  // ─── Eye Strain Adjustment ─────────────────────────────

  function applyEyeStrainAdjustment() {
    if (!settings || !settings.eyeStrainEnabled) return;

    const elapsed = (Date.now() - sessionStartTime) / 60000; // minutes
    const threshold = settings.eyeStrainThresholdMinutes || 45;

    if (elapsed > threshold) {
      const overtime = elapsed - threshold;
      // Increase warmth by 1 unit per 5 minutes over threshold, max 30
      eyeStrainLevel = Math.min(30, Math.floor(overtime / 5));

      if (eyeStrainLevel > 0) {
        const currentWarmth = settings.warmthShift || 0;
        const html = document.documentElement;
        const adjustedWarmth = currentWarmth + eyeStrainLevel;
        html.style.filter = `sepia(${Math.min(adjustedWarmth * 2, 80)}%) saturate(${100 + adjustedWarmth}%)`;
      }
    }
  }

  function resetEyeStrain() {
    sessionStartTime = Date.now();
    eyeStrainLevel = 0;
    if (settings) {
      scheduleUpdate(); // Restore normal warmth
    }
  }

  // ─── Time-of-Day Transition ────────────────────────────

  function applyTimeTransition(progress) {
    // progress: 0 = day, 1 = full night
    if (!settings) return;

    const warmthBase = settings.warmthShift || 0;
    const nightWarmth = warmthBase + Math.round(progress * 25);
    const nightDarkness = Math.min(100, (settings.bgDarkness || 85) + Math.round(progress * 10));

    const html = document.documentElement;
    if (progress > 0) {
      html.style.filter = `sepia(${Math.min(nightWarmth * 2, 80)}%) saturate(${100 + nightWarmth}%) brightness(${1 - progress * 0.1})`;
    }
  }

  // ─── Public API ──────────────────────────────────────────

  return {
    init,
    apply,
    remove,
    updateSettings,
    applyEyeStrainAdjustment,
    resetEyeStrain,
    applyTimeTransition,
    isActive: () => isActive,
    getSettings: () => ({ ...settings })
  };
})();

if (typeof window !== 'undefined') {
  window.ZoDarkEngine = ZoDarkEngine;
}
