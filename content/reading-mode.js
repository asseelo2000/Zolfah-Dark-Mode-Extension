/**
 * Zolfah — Reading Mode
 * A one-click overlay profile optimized for long-form reading.
 * Uses readability heuristics to detect the main content area.
 */

const ZoReadingMode = (() => {
  'use strict';

  let isActive = false;
  let styleElement = null;
  const STYLE_ID = 'zolfah-reading-mode';

  function toggle() {
    if (isActive) {
      deactivate();
    } else {
      activate();
    }
  }

  function activate() {
    if (isActive) return;
    isActive = true;

    // Detect main content area
    const contentSelector = detectContentArea();

    styleElement = document.createElement('style');
    styleElement.id = STYLE_ID;
    styleElement.textContent = generateReadingCSS(contentSelector);
    document.head.appendChild(styleElement);
  }

  function deactivate() {
    if (!isActive) return;
    isActive = false;

    if (styleElement) {
      styleElement.remove();
      styleElement = null;
    }
  }

  /**
   * Detect the main content area using readability heuristics
   * Similar in spirit to Mozilla's Readability.js
   */
  function detectContentArea() {
    // Try semantic elements first
    const candidates = [
      'article',
      '[role="main"]',
      'main',
      '.article-body',
      '.post-content',
      '.entry-content',
      '.article-content',
      '.story-body',
      '#article-body',
      '#content',
      '.content',
      '.main-content'
    ];

    for (const selector of candidates) {
      const el = document.querySelector(selector);
      if (el && el.textContent.length > 500) {
        return selector;
      }
    }

    // Heuristic: find the element with the most text content
    let bestElement = null;
    let bestScore = 0;

    const checkElements = document.querySelectorAll('div, section, article');
    for (const el of checkElements) {
      // Skip tiny or navigation elements
      const rect = el.getBoundingClientRect();
      if (rect.width < 300 || rect.height < 200) continue;

      const text = el.textContent || '';
      const paragraphs = el.querySelectorAll('p');
      const score = text.length * 0.5 + paragraphs.length * 100;

      // Penalize elements that are likely navigation/sidebars
      const tag = el.tagName.toLowerCase();
      const classes = (el.className || '').toLowerCase();
      if (classes.includes('nav') || classes.includes('sidebar') || classes.includes('footer') || classes.includes('header')) {
        continue;
      }

      if (score > bestScore) {
        bestScore = score;
        bestElement = el;
      }
    }

    if (bestElement) {
      // Generate a selector for it
      if (bestElement.id) return `#${bestElement.id}`;
      if (bestElement.className && typeof bestElement.className === 'string') {
        const firstClass = bestElement.className.trim().split(/\s+/)[0];
        if (firstClass) return `.${firstClass}`;
      }
      return bestElement.tagName.toLowerCase();
    }

    return 'body'; // Fallback
  }

  function generateReadingCSS(contentSelector) {
    return `
/* ═══ Zolfah Reading Mode ═══ */

/* Enhance the main content area */
${contentSelector} {
  max-width: 700px !important;
  margin-left: auto !important;
  margin-right: auto !important;
  font-size: 18px !important;
  line-height: 1.8 !important;
  letter-spacing: 0.01em !important;
}

${contentSelector} p {
  margin-bottom: 1.5em !important;
  font-size: 18px !important;
  line-height: 1.8 !important;
}

${contentSelector} h1 {
  font-size: 2em !important;
  margin-bottom: 0.8em !important;
  line-height: 1.3 !important;
}

${contentSelector} h2 {
  font-size: 1.5em !important;
  margin-top: 1.5em !important;
  margin-bottom: 0.6em !important;
  line-height: 1.4 !important;
}

${contentSelector} h3 {
  font-size: 1.25em !important;
  margin-top: 1.3em !important;
  margin-bottom: 0.5em !important;
}

${contentSelector} img {
  max-width: 100% !important;
  height: auto !important;
  margin: 1em 0 !important;
  border-radius: 8px !important;
}

/* Dim non-content chrome */
nav, [role="navigation"],
aside, [role="complementary"],
footer:not(${contentSelector} footer),
header:not(${contentSelector} header),
[class*="sidebar"], [class*="widget"],
[class*="ad-"], [class*="advertisement"],
[class*="promo"], [class*="banner"],
[class*="related"], [class*="recommend"] {
  opacity: 0.3 !important;
  transition: opacity 0.3s ease !important;
}

nav:hover, [role="navigation"]:hover,
aside:hover, footer:hover, header:hover,
[class*="sidebar"]:hover {
  opacity: 1 !important;
}

/* Reading mode indicator */
body::after {
  content: '📖 Reading Mode';
  position: fixed;
  bottom: 20px;
  right: 20px;
  padding: 6px 12px;
  background: rgba(110, 168, 254, 0.15);
  color: #6EA8FE;
  font: 12px 'Inter', sans-serif;
  border-radius: 20px;
  border: 1px solid rgba(110, 168, 254, 0.2);
  z-index: 999999;
  pointer-events: none;
  animation: readingBadge 0.3s ease;
}

@keyframes readingBadge {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}
    `.trim();
  }

  return {
    toggle,
    activate,
    deactivate,
    isActive: () => isActive
  };
})();

if (typeof window !== 'undefined') {
  window.ZoReadingMode = ZoReadingMode;
}
