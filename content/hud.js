/**
 * Zolfah — Floating Quick-Adjust HUD
 * A draggable, dismissible mini control overlay on the page itself.
 * Shadow DOM isolated to avoid CSS conflicts.
 */

const ZoHUD = (() => {
  'use strict';

  let isActive = false;
  let hudHost = null;
  let shadowRoot = null;
  let isDragging = false;
  let dragOffset = { x: 0, y: 0 };
  let position = { x: 20, y: 20 };
  let autoDismissTimer = null;

  function toggle() {
    if (isActive) {
      hide();
    } else {
      show();
    }
  }

  function show() {
    if (isActive) return;
    isActive = true;

    hudHost = document.createElement('div');
    hudHost.id = 'zolfah-hud-host';
    hudHost.style.cssText = `
      all: initial !important;
      position: fixed !important;
      top: ${position.y}px !important;
      left: ${position.x}px !important;
      z-index: 2147483646 !important;
      pointer-events: auto !important;
      background: transparent !important;
      border: none !important;
      padding: 0 !important;
      margin: 0 !important;
      opacity: 1 !important;
      visibility: visible !important;
      display: block !important;
    `;

    shadowRoot = hudHost.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = getHUDStyles();
    shadowRoot.appendChild(style);

    const container = document.createElement('div');
    container.className = 'zo-hud';
    container.innerHTML = getHUDHTML();
    shadowRoot.appendChild(container);

    document.body.appendChild(hudHost);

    setupHUDEvents(container);
    startAutoDismiss();
  }

  function hide() {
    if (!isActive) return;
    isActive = false;
    clearAutoDismiss();
    if (hudHost) {
      hudHost.remove();
      hudHost = null;
      shadowRoot = null;
    }
  }

  function setupHUDEvents(container) {
    // Drag handle
    const handle = container.querySelector('.zo-hud__handle');
    if (handle) {
      handle.addEventListener('mousedown', (e) => {
        isDragging = true;
        const rect = hudHost.getBoundingClientRect();
        dragOffset.x = e.clientX - rect.left;
        dragOffset.y = e.clientY - rect.top;
        e.preventDefault();
      });
    }

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      position.x = e.clientX - dragOffset.x;
      position.y = e.clientY - dragOffset.y;
      hudHost.style.left = position.x + 'px';
      hudHost.style.top = position.y + 'px';
    });

    document.addEventListener('mouseup', () => {
      isDragging = false;
    });

    // Close button
    const closeBtn = container.querySelector('.zo-hud__close');
    if (closeBtn) {
      closeBtn.addEventListener('click', hide);
    }

    // Brightness slider
    const brightnessSlider = container.querySelector('#zo-hud-brightness');
    if (brightnessSlider) {
      brightnessSlider.addEventListener('input', () => {
        const value = parseInt(brightnessSlider.value);
        ZoMessageBus.sendToBackground(ZoMessageBus.MSG.UPDATE_SETTINGS, {
          hostname: window.location.hostname,
          settings: { bgDarkness: value }
        }).catch(() => {});

        if (typeof ZoDarkEngine !== 'undefined') {
          ZoDarkEngine.updateSettings({ bgDarkness: value });
        }

        const label = container.querySelector('#zo-hud-brightness-val');
        if (label) label.textContent = value + '%';

        resetAutoDismiss();
      });
    }

    // Template cycle
    const cycleBtn = container.querySelector('#zo-hud-cycle');
    if (cycleBtn) {
      cycleBtn.addEventListener('click', () => {
        ZoMessageBus.sendToContent(ZoMessageBus.MSG.CYCLE_TEMPLATES, {});
        resetAutoDismiss();
      });
    }

    // Full settings
    const fullBtn = container.querySelector('#zo-hud-full');
    if (fullBtn) {
      fullBtn.addEventListener('click', () => {
        chrome.runtime.sendMessage({ type: 'OPEN_POPUP' });
      });
    }

    // Reset auto-dismiss on interaction
    container.addEventListener('mouseenter', clearAutoDismiss);
    container.addEventListener('mouseleave', startAutoDismiss);
  }

  function startAutoDismiss() {
    clearAutoDismiss();
    autoDismissTimer = setTimeout(hide, 30000); // 30 seconds
  }

  function clearAutoDismiss() {
    if (autoDismissTimer) {
      clearTimeout(autoDismissTimer);
      autoDismissTimer = null;
    }
  }

  function resetAutoDismiss() {
    clearAutoDismiss();
    startAutoDismiss();
  }

  function getHUDStyles() {
    return `
      .zo-hud {
        background: rgba(13, 13, 20, 0.95);
        border: 1px solid rgba(110, 168, 254, 0.15);
        border-radius: 14px;
        padding: 10px 14px;
        font-family: 'Inter', -apple-system, sans-serif;
        backdrop-filter: blur(20px);
        box-shadow: 0 8px 32px rgba(0,0,0,0.4);
        min-width: 200px;
        animation: hudFadeIn 0.3s ease;
      }
      @keyframes hudFadeIn {
        from { opacity: 0; transform: scale(0.95) translateY(5px); }
        to { opacity: 1; transform: scale(1) translateY(0); }
      }
      .zo-hud__header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
      }
      .zo-hud__handle {
        display: flex;
        align-items: center;
        gap: 6px;
        cursor: grab;
        flex: 1;
      }
      .zo-hud__handle:active { cursor: grabbing; }
      .zo-hud__title {
        font-size: 12px;
        font-weight: 700;
        background: linear-gradient(135deg, #6EA8FE, #B4A7D6);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
      }
      .zo-hud__close {
        width: 20px;
        height: 20px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: none;
        border: none;
        color: #6A6A82;
        cursor: pointer;
        border-radius: 4px;
        font-size: 14px;
        transition: all 0.15s;
      }
      .zo-hud__close:hover {
        color: #F87171;
        background: rgba(248,113,113,0.1);
      }
      .zo-hud__control {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 6px;
      }
      .zo-hud__label {
        font-size: 11px;
        color: #9898B0;
        min-width: 50px;
      }
      .zo-hud__slider {
        flex: 1;
        -webkit-appearance: none;
        height: 4px;
        border-radius: 2px;
        background: #1A1A2E;
        outline: none;
        cursor: pointer;
      }
      .zo-hud__slider::-webkit-slider-thumb {
        -webkit-appearance: none;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: #6EA8FE;
        border: 2px solid #0D0D14;
        cursor: pointer;
      }
      .zo-hud__value {
        font-size: 11px;
        color: #6EA8FE;
        min-width: 30px;
        text-align: right;
        font-variant-numeric: tabular-nums;
      }
      .zo-hud__actions {
        display: flex;
        gap: 6px;
        margin-top: 6px;
      }
      .zo-hud__btn {
        flex: 1;
        padding: 5px 8px;
        font-size: 10px;
        font-weight: 600;
        border: 1px solid rgba(255,255,255,0.08);
        border-radius: 6px;
        cursor: pointer;
        color: #9898B0;
        background: rgba(255,255,255,0.04);
        font-family: inherit;
        transition: all 0.15s;
      }
      .zo-hud__btn:hover {
        color: #F0F0F8;
        background: rgba(255,255,255,0.08);
        border-color: rgba(255,255,255,0.15);
      }
    `;
  }

  function getHUDHTML() {
    return `
      <div class="zo-hud__header">
        <div class="zo-hud__handle">
          <span class="zo-hud__title">⬤ Zolfah</span>
        </div>
        <button class="zo-hud__close">✕</button>
      </div>
      <div class="zo-hud__control">
        <span class="zo-hud__label">Darkness</span>
        <input type="range" class="zo-hud__slider" id="zo-hud-brightness" min="0" max="100" value="85">
        <span class="zo-hud__value" id="zo-hud-brightness-val">85%</span>
      </div>
      <div class="zo-hud__actions">
        <button class="zo-hud__btn" id="zo-hud-cycle">⟳ Theme</button>
        <button class="zo-hud__btn" id="zo-hud-full">⚙ Settings</button>
      </div>
    `;
  }

  return {
    toggle,
    show,
    hide,
    isActive: () => isActive
  };
})();

if (typeof window !== 'undefined') {
  window.ZoHUD = ZoHUD;
}
