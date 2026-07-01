/**
 * Zolfah — Element Picker
 * Visual point-and-click tool for selecting page elements
 * and applying per-element color overrides.
 * Rendered as a Shadow DOM isolated overlay.
 */

const ZoElementPicker = (() => {
  'use strict';

  let isActive = false;
  let overlayHost = null;
  let shadowRoot = null;
  let highlightBox = null;
  let tooltipEl = null;
  let miniPanel = null;
  let selectedElement = null;

  // ─── Toggle ─────────────────────────────────────────────

  function toggle() {
    if (isActive) {
      deactivate();
    } else {
      activate();
    }
  }

  // ─── Activate ──────────────────────────────────────────

  function activate() {
    if (isActive) return;
    isActive = true;

    // Create Shadow DOM host
    overlayHost = document.createElement('div');
    overlayHost.id = 'zolfah-picker-host';
    overlayHost.style.cssText = 'all: initial !important; position: fixed !important; top: 0 !important; left: 0 !important; width: 100% !important; height: 100% !important; z-index: 2147483647 !important; pointer-events: none !important; background: transparent !important; border: none !important; padding: 0 !important; margin: 0 !important; opacity: 1 !important; visibility: visible !important; display: block !important;';
    shadowRoot = overlayHost.attachShadow({ mode: 'closed' });

    // Inject styles into shadow
    const style = document.createElement('style');
    style.textContent = getPickerStyles();
    shadowRoot.appendChild(style);

    // Highlight box
    highlightBox = document.createElement('div');
    highlightBox.className = 'zo-picker-highlight';
    shadowRoot.appendChild(highlightBox);

    // Tooltip
    tooltipEl = document.createElement('div');
    tooltipEl.className = 'zo-picker-tooltip';
    shadowRoot.appendChild(tooltipEl);

    // Mini panel (hidden initially)
    miniPanel = document.createElement('div');
    miniPanel.className = 'zo-picker-panel';
    miniPanel.style.display = 'none';
    miniPanel.innerHTML = getMiniPanelHTML();
    shadowRoot.appendChild(miniPanel);

    document.body.appendChild(overlayHost);

    // Event listeners
    document.addEventListener('mousemove', onMouseMove, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKeyDown, true);

    // Change cursor
    document.documentElement.style.cursor = 'crosshair';
  }

  // ─── Deactivate ────────────────────────────────────────

  function deactivate() {
    if (!isActive) return;
    isActive = false;

    document.removeEventListener('mousemove', onMouseMove, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKeyDown, true);

    if (overlayHost) {
      overlayHost.remove();
      overlayHost = null;
      shadowRoot = null;
    }

    document.documentElement.style.cursor = '';
    selectedElement = null;
  }

  // ─── Mouse Move Handler ────────────────────────────────

  function onMouseMove(e) {
    if (!isActive || miniPanel?.style.display !== 'none') return;

    const target = document.elementFromPoint(e.clientX, e.clientY);
    if (!target || target === overlayHost || overlayHost?.contains(target)) return;

    // Ignore our own elements
    if (target.closest('#zolfah-picker-host') || target.closest('#zolfah-hud-host')) return;

    const rect = target.getBoundingClientRect();

    // Update highlight
    if (highlightBox) {
      highlightBox.style.display = 'block';
      highlightBox.style.top = rect.top + 'px';
      highlightBox.style.left = rect.left + 'px';
      highlightBox.style.width = rect.width + 'px';
      highlightBox.style.height = rect.height + 'px';
    }

    // Update tooltip
    if (tooltipEl) {
      const tag = target.tagName.toLowerCase();
      const id = target.id ? `#${target.id}` : '';
      const classes = target.className && typeof target.className === 'string'
        ? '.' + target.className.trim().split(/\s+/).slice(0, 3).join('.')
        : '';

      tooltipEl.textContent = `${tag}${id}${classes}`;
      tooltipEl.style.display = 'block';

      // Position tooltip above element
      let tooltipTop = rect.top - 30;
      if (tooltipTop < 0) tooltipTop = rect.bottom + 5;
      tooltipEl.style.top = tooltipTop + 'px';
      tooltipEl.style.left = Math.max(5, rect.left) + 'px';
    }

    selectedElement = target;
  }

  // ─── Click Handler ─────────────────────────────────────

  function onClick(e) {
    if (!isActive) return;

    // Do not intercept clicks that originate inside the picker shadow DOM
    if (e.target === overlayHost || (overlayHost && overlayHost.contains(e.target))) {
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();

    if (!selectedElement) return;

    // Show mini panel
    showMiniPanel(selectedElement);
  }

  // ─── Key Handler ───────────────────────────────────────

  function onKeyDown(e) {
    if (e.key === 'Escape') {
      if (miniPanel?.style.display !== 'none') {
        miniPanel.style.display = 'none';
        highlightBox.style.display = 'none';
      } else {
        deactivate();
      }
    }
  }

  // ─── Mini Panel ────────────────────────────────────────

  function showMiniPanel(element) {
    if (!miniPanel) return;

    const rect = element.getBoundingClientRect();
    const computed = window.getComputedStyle(element);

    // Position panel
    let panelTop = rect.bottom + 10;
    let panelLeft = rect.left;

    // Keep in viewport
    if (panelTop + 200 > window.innerHeight) {
      panelTop = rect.top - 210;
    }
    if (panelLeft + 260 > window.innerWidth) {
      panelLeft = window.innerWidth - 265;
    }

    miniPanel.style.top = Math.max(5, panelTop) + 'px';
    miniPanel.style.left = Math.max(5, panelLeft) + 'px';
    miniPanel.style.display = 'block';
    miniPanel.style.pointerEvents = 'auto';

    // Pre-fill current colors
    const bgInput = miniPanel.querySelector('#zo-pick-bg');
    const textInput = miniPanel.querySelector('#zo-pick-text');
    const borderInput = miniPanel.querySelector('#zo-pick-border');
    const selectorDisplay = miniPanel.querySelector('#zo-pick-selector');

    const selector = generateSelector(element);
    if (selectorDisplay) selectorDisplay.textContent = selector;

    // Parse current computed colors
    if (bgInput) {
      try {
        const rgb = ZoColorUtils.parseColor(computed.backgroundColor);
        bgInput.value = ZoColorUtils.rgbToHex(rgb.r, rgb.g, rgb.b);
      } catch { bgInput.value = '#1A1A2E'; }
    }

    if (textInput) {
      try {
        const rgb = ZoColorUtils.parseColor(computed.color);
        textInput.value = ZoColorUtils.rgbToHex(rgb.r, rgb.g, rgb.b);
      } catch { textInput.value = '#E0E0E0'; }
    }

    if (borderInput) {
      try {
        const rgb = ZoColorUtils.parseColor(computed.borderColor);
        borderInput.value = ZoColorUtils.rgbToHex(rgb.r, rgb.g, rgb.b);
      } catch { borderInput.value = '#333344'; }
    }

    // Setup panel buttons
    setupPanelEvents(element, selector);
  }

  function setupPanelEvents(element, selector) {
    const applyBtn = miniPanel.querySelector('#zo-pick-apply');
    const excludeBtn = miniPanel.querySelector('#zo-pick-exclude');
    const cancelBtn = miniPanel.querySelector('#zo-pick-cancel');

    // Remove old listeners by cloning
    if (applyBtn) {
      const newApply = applyBtn.cloneNode(true);
      applyBtn.parentNode.replaceChild(newApply, applyBtn);
      newApply.addEventListener('click', () => {
        const override = {
          selector,
          properties: {
            bg: miniPanel.querySelector('#zo-pick-bg').value,
            text: miniPanel.querySelector('#zo-pick-text').value,
            border: miniPanel.querySelector('#zo-pick-border').value
          },
          excludeFromDark: false
        };
        saveOverride(override);
        miniPanel.style.display = 'none';
        highlightBox.style.display = 'none';
      });
    }

    if (excludeBtn) {
      const newExclude = excludeBtn.cloneNode(true);
      excludeBtn.parentNode.replaceChild(newExclude, excludeBtn);
      newExclude.addEventListener('click', () => {
        const override = { selector, excludeFromDark: true };
        saveOverride(override);
        miniPanel.style.display = 'none';
        highlightBox.style.display = 'none';
      });
    }

    if (cancelBtn) {
      const newCancel = cancelBtn.cloneNode(true);
      cancelBtn.parentNode.replaceChild(newCancel, cancelBtn);
      newCancel.addEventListener('click', () => {
        miniPanel.style.display = 'none';
        highlightBox.style.display = 'none';
      });
    }
  }

  // ─── Save Override ─────────────────────────────────────

  async function saveOverride(override) {
    try {
      await ZoMessageBus.sendToBackground(ZoMessageBus.MSG.SAVE_ELEMENT_OVERRIDE, {
        hostname: window.location.hostname,
        override
      });
      // Re-apply engine
      if (typeof ZoDarkEngine !== 'undefined') {
        const settings = ZoDarkEngine.getSettings();
        const overrides = settings.elementOverrides || [];
        const idx = overrides.findIndex(o => o.selector === override.selector);
        if (idx >= 0) {
          overrides[idx] = override;
        } else {
          overrides.push(override);
        }
        ZoDarkEngine.updateSettings({ elementOverrides: overrides });
      }
    } catch (err) {
      console.warn('[Zolfah] Failed to save override:', err);
    }
  }

  // ─── Selector Generation ──────────────────────────────

  function generateSelector(element) {
    try {
      // Priority: id > data-* > stable class combo > nth-child
      if (element.id) {
        return `#${CSS.escape(element.id)}`;
      }

      // Check for data attributes
      if (element.attributes) {
        for (const attr of element.attributes) {
          if (attr.name.startsWith('data-') && attr.name !== 'data-zolfah') {
            return `[${attr.name}="${CSS.escape(attr.value)}"]`;
          }
        }
      }

      // Class-based selector
      if (element.className && typeof element.className === 'string') {
        const classes = element.className.trim().split(/\s+/).filter(c => {
          // Filter out dynamic/generated classes
          return c.length > 2 && !/^[a-z]{1,2}\d{3,}$/i.test(c) && !/^css-/.test(c);
        });

        if (classes.length > 0) {
          try {
            const selector = element.tagName.toLowerCase() + '.' + classes.slice(0, 3).map(CSS.escape).join('.');
            // Verify it matches only expected elements
            const matches = document.querySelectorAll(selector);
            if (matches.length <= 5) {
              return selector;
            }
          } catch (err) {
            // Ignore syntax errors in querySelectorAll and fall back
          }
        }
      }

      // Fallback: nth-child path
      const path = [];
      let current = element;
      while (current && current !== document.body && current !== document.documentElement) {
        const parent = current.parentElement;
        if (!parent) break;

        if (current.id) {
          path.unshift(`#${CSS.escape(current.id)}`);
          break;
        }

        const index = Array.from(parent.children).indexOf(current) + 1;
        path.unshift(`${current.tagName.toLowerCase()}:nth-child(${index})`);
        current = parent;
      }

      return path.join(' > ') || element.tagName.toLowerCase();
    } catch (e) {
      console.warn('[Zolfah] generateSelector error:', e);
      return element.tagName.toLowerCase();
    }
  }

  // ─── Styles ────────────────────────────────────────────

  function getPickerStyles() {
    return `
      .zo-picker-highlight {
        position: fixed;
        pointer-events: none;
        border: 2px solid #6EA8FE;
        background: rgba(110, 168, 254, 0.08);
        border-radius: 3px;
        transition: all 0.1s ease;
        z-index: 1;
        display: none;
      }
      .zo-picker-tooltip {
        position: fixed;
        pointer-events: none;
        padding: 3px 8px;
        font: 11px 'SF Mono', 'Consolas', monospace;
        color: #E0E0E0;
        background: rgba(13, 13, 20, 0.95);
        border: 1px solid rgba(110, 168, 254, 0.3);
        border-radius: 4px;
        z-index: 2;
        display: none;
        max-width: 300px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .zo-picker-panel {
        position: fixed;
        width: 250px;
        padding: 12px;
        background: rgba(13, 13, 20, 0.98);
        border: 1px solid rgba(110, 168, 254, 0.2);
        border-radius: 10px;
        z-index: 3;
        font-family: 'Inter', -apple-system, sans-serif;
        backdrop-filter: blur(20px);
        box-shadow: 0 8px 32px rgba(0,0,0,0.5);
      }
      .zo-picker-panel__title {
        font-size: 12px;
        font-weight: 600;
        color: #F0F0F8;
        margin-bottom: 8px;
      }
      .zo-picker-panel__selector {
        font: 10px 'SF Mono', monospace;
        color: #6EA8FE;
        margin-bottom: 10px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .zo-picker-field {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 6px;
      }
      .zo-picker-field label {
        font-size: 11px;
        color: #9898B0;
        min-width: 50px;
      }
      .zo-picker-field input[type="color"] {
        width: 28px;
        height: 24px;
        border: 1px solid rgba(255,255,255,0.1);
        border-radius: 4px;
        cursor: pointer;
        background: none;
        padding: 0;
      }
      .zo-picker-field input[type="color"]::-webkit-color-swatch-wrapper {
        padding: 1px;
      }
      .zo-picker-field input[type="color"]::-webkit-color-swatch {
        border: none;
        border-radius: 3px;
      }
      .zo-picker-actions {
        display: flex;
        gap: 6px;
        margin-top: 10px;
      }
      .zo-picker-btn {
        flex: 1;
        padding: 6px 8px;
        font-size: 11px;
        font-weight: 600;
        border: none;
        border-radius: 6px;
        cursor: pointer;
        font-family: inherit;
        transition: all 0.15s;
      }
      .zo-picker-btn--apply {
        background: linear-gradient(135deg, #6EA8FE, #B4A7D6);
        color: white;
      }
      .zo-picker-btn--apply:hover {
        box-shadow: 0 2px 12px rgba(110,168,254,0.3);
      }
      .zo-picker-btn--exclude {
        background: rgba(248,113,113,0.1);
        color: #F87171;
        border: 1px solid rgba(248,113,113,0.2);
      }
      .zo-picker-btn--exclude:hover {
        background: rgba(248,113,113,0.2);
      }
      .zo-picker-btn--cancel {
        background: rgba(255,255,255,0.05);
        color: #9898B0;
        border: 1px solid rgba(255,255,255,0.1);
      }
      .zo-picker-btn--cancel:hover {
        background: rgba(255,255,255,0.1);
      }
    `;
  }

  function getMiniPanelHTML() {
    return `
      <div class="zo-picker-panel__title">Element Override</div>
      <div class="zo-picker-panel__selector" id="zo-pick-selector">—</div>
      <div class="zo-picker-field">
        <label>Bg</label>
        <input type="color" id="zo-pick-bg" value="#1A1A2E">
      </div>
      <div class="zo-picker-field">
        <label>Text</label>
        <input type="color" id="zo-pick-text" value="#E0E0E0">
      </div>
      <div class="zo-picker-field">
        <label>Border</label>
        <input type="color" id="zo-pick-border" value="#333344">
      </div>
      <div class="zo-picker-actions">
        <button class="zo-picker-btn zo-picker-btn--apply" id="zo-pick-apply">Apply</button>
        <button class="zo-picker-btn zo-picker-btn--exclude" id="zo-pick-exclude">Exclude</button>
        <button class="zo-picker-btn zo-picker-btn--cancel" id="zo-pick-cancel">✕</button>
      </div>
    `;
  }

  // ─── Public API ──────────────────────────────────────────

  return {
    toggle,
    activate,
    deactivate,
    isActive: () => isActive
  };
})();

if (typeof window !== 'undefined') {
  window.ZoElementPicker = ZoElementPicker;
}
