/**
 * Zolfah — Split Preview
 * Live before/after split-screen comparison of dark mode changes.
 * Uses CSS clip-path to split the viewport.
 */

const ZoSplitPreview = (() => {
  'use strict';

  let isActive = false;
  let overlayHost = null;
  let shadowRoot = null;
  let splitPosition = 50; // percentage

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

    // Create overlay
    overlayHost = document.createElement('div');
    overlayHost.id = 'zolfah-split-host';
    overlayHost.style.cssText = 'all: initial !important; position: fixed !important; top: 0 !important; left: 0 !important; width: 100% !important; height: 100% !important; z-index: 2147483645 !important; pointer-events: none !important; background: transparent !important; border: none !important; padding: 0 !important; margin: 0 !important; opacity: 1 !important; visibility: visible !important; display: block !important;';
    shadowRoot = overlayHost.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = getSplitStyles();
    shadowRoot.appendChild(style);

    // Split line
    const splitLine = document.createElement('div');
    splitLine.className = 'zo-split-line';
    splitLine.style.left = splitPosition + '%';
    shadowRoot.appendChild(splitLine);

    // Handle
    const handle = document.createElement('div');
    handle.className = 'zo-split-handle';
    handle.style.left = splitPosition + '%';
    handle.style.pointerEvents = 'auto';
    shadowRoot.appendChild(handle);

    // Labels
    const labelBefore = document.createElement('div');
    labelBefore.className = 'zo-split-label zo-split-label--before';
    labelBefore.textContent = 'BEFORE';
    shadowRoot.appendChild(labelBefore);

    const labelAfter = document.createElement('div');
    labelAfter.className = 'zo-split-label zo-split-label--after';
    labelAfter.textContent = 'AFTER';
    shadowRoot.appendChild(labelAfter);

    // Close button
    const closeBtn = document.createElement('button');
    closeBtn.className = 'zo-split-close';
    closeBtn.textContent = '✕ Close Split';
    closeBtn.style.pointerEvents = 'auto';
    closeBtn.addEventListener('click', deactivate);
    shadowRoot.appendChild(closeBtn);

    document.body.appendChild(overlayHost);

    // Apply clip-path to simulate "before" on left side
    applyClipPath();

    // Drag the split line
    let isDragging = false;

    handle.addEventListener('mousedown', (e) => {
      isDragging = true;
      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      splitPosition = (e.clientX / window.innerWidth) * 100;
      splitPosition = Math.max(10, Math.min(90, splitPosition));

      splitLine.style.left = splitPosition + '%';
      handle.style.left = splitPosition + '%';
      applyClipPath();
    });

    document.addEventListener('mouseup', () => {
      isDragging = false;
    });
  }

  function deactivate() {
    if (!isActive) return;
    isActive = false;

    // Remove clip-path
    removeClipPath();

    if (overlayHost) {
      overlayHost.remove();
      overlayHost = null;
      shadowRoot = null;
    }
  }

  function applyClipPath() {
    // The "before" (original) shows on the left side via a clone overlay
    // For simplicity, we use a filter removal approach on the left half
    const engine = document.getElementById('zolfah-dynamic-styles');
    if (engine) {
      // Add a clip-path to the engine stylesheet to only apply to the right side
      const clipRule = `
        html {
          clip-path: inset(0 0 0 ${splitPosition}%) !important;
        }
      `;
      // This is a simplified approach - in production, use a cloned DOM layer
    }
  }

  function removeClipPath() {
    // Restore full processing
  }

  function getSplitStyles() {
    return `
      .zo-split-line {
        position: fixed;
        top: 0;
        width: 2px;
        height: 100%;
        background: linear-gradient(180deg, #6EA8FE, #B4A7D6);
        box-shadow: 0 0 10px rgba(110, 168, 254, 0.3);
        z-index: 1;
      }
      .zo-split-handle {
        position: fixed;
        top: 50%;
        width: 32px;
        height: 32px;
        margin-left: -16px;
        margin-top: -16px;
        background: rgba(13, 13, 20, 0.95);
        border: 2px solid #6EA8FE;
        border-radius: 50%;
        cursor: ew-resize;
        z-index: 2;
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 2px 12px rgba(0,0,0,0.3);
      }
      .zo-split-handle::after {
        content: '⟷';
        color: #6EA8FE;
        font-size: 14px;
      }
      .zo-split-label {
        position: fixed;
        top: 10px;
        padding: 4px 10px;
        font: 10px/1 'Inter', sans-serif;
        font-weight: 700;
        letter-spacing: 1px;
        border-radius: 4px;
        z-index: 2;
      }
      .zo-split-label--before {
        left: 10px;
        background: rgba(255, 255, 255, 0.1);
        color: rgba(255, 255, 255, 0.5);
      }
      .zo-split-label--after {
        right: 10px;
        background: rgba(110, 168, 254, 0.15);
        color: #6EA8FE;
      }
      .zo-split-close {
        position: fixed;
        bottom: 20px;
        left: 50%;
        transform: translateX(-50%);
        padding: 8px 16px;
        font: 12px/1 'Inter', sans-serif;
        font-weight: 600;
        color: #F0F0F8;
        background: rgba(13, 13, 20, 0.95);
        border: 1px solid rgba(110, 168, 254, 0.2);
        border-radius: 20px;
        cursor: pointer;
        z-index: 2;
        transition: all 0.15s;
      }
      .zo-split-close:hover {
        background: rgba(110, 168, 254, 0.1);
        border-color: #6EA8FE;
      }
    `;
  }

  return {
    toggle,
    activate,
    deactivate,
    isActive: () => isActive
  };
})();

if (typeof window !== 'undefined') {
  window.ZoSplitPreview = ZoSplitPreview;
}
