/**
 * Zolfah — Robust CSS Selector Generator
 * Generates stable, readable selectors for element picker overrides.
 * Prefers stable attributes over brittle positional selectors.
 */

const ZoSelectorGenerator = (() => {
  'use strict';

  /**
   * Generate a robust CSS selector for an element
   * Priority: id > data-* > aria > stable classes > nth-child path
   * @param {Element} element
   * @returns {string} CSS selector
   */
  function generate(element) {
    if (!element || element === document.documentElement || element === document.body) {
      return element === document.body ? 'body' : 'html';
    }

    // 1. ID (most stable)
    if (element.id) {
      const selector = `#${CSS.escape(element.id)}`;
      if (isUnique(selector)) return selector;
    }

    // 2. data-* attributes
    for (const attr of element.attributes) {
      if (attr.name.startsWith('data-') && attr.name !== 'data-zolfah' && attr.value) {
        const selector = `[${attr.name}="${CSS.escape(attr.value)}"]`;
        if (isUnique(selector)) return selector;
      }
    }

    // 3. aria-label
    const ariaLabel = element.getAttribute('aria-label');
    if (ariaLabel) {
      const selector = `[aria-label="${CSS.escape(ariaLabel)}"]`;
      if (isUnique(selector)) return selector;
    }

    // 4. Stable class combinations
    if (element.className && typeof element.className === 'string') {
      const classes = element.className.trim().split(/\s+/).filter(isStableClass);

      // Try single class
      for (const cls of classes) {
        const selector = `${element.tagName.toLowerCase()}.${CSS.escape(cls)}`;
        if (isUnique(selector)) return selector;
      }

      // Try class pairs
      for (let i = 0; i < classes.length; i++) {
        for (let j = i + 1; j < classes.length; j++) {
          const selector = `${element.tagName.toLowerCase()}.${CSS.escape(classes[i])}.${CSS.escape(classes[j])}`;
          if (isUnique(selector)) return selector;
        }
      }

      // Try with parent context
      const parent = element.parentElement;
      if (parent && classes.length > 0) {
        const parentSelector = getShortSelector(parent);
        if (parentSelector) {
          const selector = `${parentSelector} > ${element.tagName.toLowerCase()}.${CSS.escape(classes[0])}`;
          if (isUnique(selector)) return selector;
        }
      }
    }

    // 5. Nth-child path (fallback)
    return buildNthChildPath(element);
  }

  /**
   * Check if a class name is likely stable (not auto-generated)
   */
  function isStableClass(className) {
    if (!className || className.length < 3) return false;
    // Skip auto-generated classes (hash-like, CSS modules, etc.)
    if (/^[a-z]{1,2}[A-Z]/.test(className)) return false; // camelCase CSS module
    if (/^[a-z]{1,3}\d{4,}/.test(className)) return false; // e.g., "sc12345"
    if (/^css-/.test(className)) return false; // Emotion
    if (/^_[a-z0-9]{5,}$/i.test(className)) return false; // underscore hash
    if (/^[0-9a-f]{8,}$/i.test(className)) return false; // pure hash
    if (/^jsx-/.test(className)) return false; // styled-jsx
    return true;
  }

  /**
   * Get a short selector for context (used for parent reference)
   */
  function getShortSelector(element) {
    if (element.id) return `#${CSS.escape(element.id)}`;
    if (element.className && typeof element.className === 'string') {
      const classes = element.className.trim().split(/\s+/).filter(isStableClass);
      if (classes.length > 0) {
        return `${element.tagName.toLowerCase()}.${CSS.escape(classes[0])}`;
      }
    }
    return null;
  }

  /**
   * Build an nth-child path from body to element
   */
  function buildNthChildPath(element) {
    const path = [];
    let current = element;

    while (current && current !== document.body && current !== document.documentElement) {
      if (current.id) {
        path.unshift(`#${CSS.escape(current.id)}`);
        break;
      }

      const parent = current.parentElement;
      if (!parent) break;

      const index = Array.from(parent.children).indexOf(current) + 1;
      path.unshift(`${current.tagName.toLowerCase()}:nth-child(${index})`);
      current = parent;

      // Limit depth
      if (path.length > 5) break;
    }

    return path.join(' > ');
  }

  /**
   * Check if a selector matches exactly one element
   */
  function isUnique(selector) {
    try {
      return document.querySelectorAll(selector).length === 1;
    } catch {
      return false;
    }
  }

  /**
   * Validate that a selector still matches expected elements
   * @param {string} selector
   * @param {number} expectedCount - expected number of matches
   * @returns {{ valid: boolean, actualCount: number }}
   */
  function validate(selector, expectedCount = 1) {
    try {
      const matches = document.querySelectorAll(selector);
      return {
        valid: matches.length === expectedCount,
        actualCount: matches.length
      };
    } catch {
      return { valid: false, actualCount: 0 };
    }
  }

  return {
    generate,
    validate,
    isStableClass
  };
})();

if (typeof window !== 'undefined') {
  window.ZoSelectorGenerator = ZoSelectorGenerator;
}
