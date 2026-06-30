/**
 * Zolfah — Readability Heuristics
 * Detects the main content area of a page for reading mode.
 * Similar in spirit to Mozilla's Readability.js.
 */

const ZoReadabilityHeuristics = (() => {
  'use strict';

  /**
   * Find the main content element on the page
   * @returns {Element|null}
   */
  function findMainContent() {
    // Semantic elements first
    const semanticSelectors = [
      'article[role="article"]',
      'article',
      '[role="main"]',
      'main',
      '[itemtype*="Article"]',
      '[itemtype*="BlogPosting"]',
      '[itemtype*="NewsArticle"]'
    ];

    for (const sel of semanticSelectors) {
      const el = document.querySelector(sel);
      if (el && isSubstantialContent(el)) return el;
    }

    // Common class/id patterns
    const patterns = [
      '.article-body', '.article-content', '.article__body',
      '.post-content', '.post-body', '.post__content',
      '.entry-content', '.entry-body',
      '.story-body', '.story-content',
      '#article-body', '#article-content',
      '#content', '.content',
      '.main-content', '#main-content',
      '.page-content', '.page-body',
      '.text-content', '.body-content'
    ];

    for (const sel of patterns) {
      const el = document.querySelector(sel);
      if (el && isSubstantialContent(el)) return el;
    }

    // Heuristic scoring
    return findByScoring();
  }

  /**
   * Find content by scoring elements
   */
  function findByScoring() {
    const candidates = document.querySelectorAll('div, section, article, main');
    let bestEl = null;
    let bestScore = 0;

    for (const el of candidates) {
      const score = scoreElement(el);
      if (score > bestScore) {
        bestScore = score;
        bestEl = el;
      }
    }

    return bestEl;
  }

  /**
   * Score an element for "content-ness"
   */
  function scoreElement(el) {
    let score = 0;

    const rect = el.getBoundingClientRect();
    if (rect.width < 200 || rect.height < 200) return 0;

    // Text content length
    const text = el.textContent || '';
    score += Math.min(text.length, 5000) * 0.1;

    // Paragraph count
    const paragraphs = el.querySelectorAll('p');
    score += paragraphs.length * 50;

    // Average paragraph length
    if (paragraphs.length > 0) {
      const avgLen = [...paragraphs].reduce((sum, p) => sum + (p.textContent || '').length, 0) / paragraphs.length;
      if (avgLen > 80) score += avgLen;
    }

    // Headings (articles usually have headings)
    const headings = el.querySelectorAll('h1, h2, h3');
    score += headings.length * 30;

    // Images (articles often have images)
    const images = el.querySelectorAll('img');
    score += Math.min(images.length, 5) * 20;

    // Penalties
    const classes = (el.className || '').toLowerCase();
    const id = (el.id || '').toLowerCase();
    const combined = classes + ' ' + id;

    // Negative signals
    const negativeTerms = ['nav', 'sidebar', 'footer', 'header', 'menu', 'ad-', 'widget', 'related', 'comment', 'social', 'share'];
    for (const term of negativeTerms) {
      if (combined.includes(term)) score -= 100;
    }

    // Positive signals
    const positiveTerms = ['article', 'content', 'body', 'post', 'entry', 'story', 'text', 'main'];
    for (const term of positiveTerms) {
      if (combined.includes(term)) score += 80;
    }

    // Width penalty (too narrow or too wide)
    if (rect.width < 400) score -= 50;
    if (rect.width > window.innerWidth * 0.95) score -= 30;

    return score;
  }

  /**
   * Check if an element has substantial content
   */
  function isSubstantialContent(el) {
    const text = el.textContent || '';
    const paragraphs = el.querySelectorAll('p');
    return text.length > 500 || paragraphs.length > 3;
  }

  /**
   * Get the selector for the main content area
   */
  function getContentSelector() {
    const content = findMainContent();
    if (!content) return 'body';

    if (content.id) return `#${content.id}`;

    if (content.className && typeof content.className === 'string') {
      const cls = content.className.trim().split(/\s+/)[0];
      if (cls) return `.${cls}`;
    }

    return content.tagName.toLowerCase();
  }

  return {
    findMainContent,
    getContentSelector,
    scoreElement
  };
})();

if (typeof window !== 'undefined') {
  window.ZoReadabilityHeuristics = ZoReadabilityHeuristics;
}
