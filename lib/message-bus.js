/**
 * Zolfah — Message Bus
 * Typed message passing between extension contexts
 * (service worker, content scripts, popup, options page).
 * 
 * Pattern: { type: string, payload: any, respondTo?: string }
 */

const ZoMessageBus = (() => {
  'use strict';

  // ─── Message Types ───────────────────────────────────────

  const MSG = {
    // Toggle & state
    TOGGLE_DARK_MODE: 'TOGGLE_DARK_MODE',
    GET_STATE: 'GET_STATE',
    STATE_CHANGED: 'STATE_CHANGED',

    // Settings
    UPDATE_SETTINGS: 'UPDATE_SETTINGS',
    GET_SETTINGS: 'GET_SETTINGS',
    SETTINGS_RESPONSE: 'SETTINGS_RESPONSE',
    RESET_SETTINGS: 'RESET_SETTINGS',

    // Templates
    APPLY_TEMPLATE: 'APPLY_TEMPLATE',
    GET_TEMPLATES: 'GET_TEMPLATES',
    TEMPLATES_RESPONSE: 'TEMPLATES_RESPONSE',
    SAVE_CUSTOM_TEMPLATE: 'SAVE_CUSTOM_TEMPLATE',
    CYCLE_TEMPLATES: 'CYCLE_TEMPLATES',

    // Element picker
    TOGGLE_ELEMENT_PICKER: 'TOGGLE_ELEMENT_PICKER',
    SAVE_ELEMENT_OVERRIDE: 'SAVE_ELEMENT_OVERRIDE',
    DELETE_ELEMENT_OVERRIDE: 'DELETE_ELEMENT_OVERRIDE',
    GET_ELEMENT_OVERRIDES: 'GET_ELEMENT_OVERRIDES',

    // Content preservation
    UPDATE_PRESERVATION: 'UPDATE_PRESERVATION',
    GET_PRESERVATION: 'GET_PRESERVATION',

    // Curve editor
    UPDATE_CURVE: 'UPDATE_CURVE',
    GET_CURVE: 'GET_CURVE',

    // Smart features
    AUTO_THEME_SITE: 'AUTO_THEME_SITE',
    TOGGLE_READING_MODE: 'TOGGLE_READING_MODE',
    GET_PAGE_PALETTE: 'GET_PAGE_PALETTE',
    PAGE_PALETTE_RESPONSE: 'PAGE_PALETTE_RESPONSE',

    // Adaptive
    UPDATE_TIME_SCHEDULE: 'UPDATE_TIME_SCHEDULE',
    SESSION_TICK: 'SESSION_TICK',
    EYE_STRAIN_ADJUST: 'EYE_STRAIN_ADJUST',

    // Accessibility
    GET_CONTRAST_INFO: 'GET_CONTRAST_INFO',
    APPLY_CVD_SIMULATION: 'APPLY_CVD_SIMULATION',
    TOGGLE_DYSLEXIA_FONT: 'TOGGLE_DYSLEXIA_FONT',

    // Power user
    APPLY_CUSTOM_CSS: 'APPLY_CUSTOM_CSS',
    EXPORT_ALL: 'EXPORT_ALL',
    IMPORT_ALL: 'IMPORT_ALL',

    // UX
    TOGGLE_HUD: 'TOGGLE_HUD',
    TOGGLE_SPLIT_PREVIEW: 'TOGGLE_SPLIT_PREVIEW',
    BRIGHTNESS_NUDGE: 'BRIGHTNESS_NUDGE',

    // History
    UNDO: 'UNDO',
    REDO: 'REDO',
    SAVE_SNAPSHOT: 'SAVE_SNAPSHOT',

    // Sync
    SYNC_STATUS: 'SYNC_STATUS',
    FORCE_SYNC: 'FORCE_SYNC'
  };

  // ─── Send to Background (from popup or content) ─────────

  /**
   * Send message to background service worker
   * @param {string} type - Message type from MSG
   * @param {*} payload - Message data
   * @returns {Promise<*>} Response from background
   */
  function sendToBackground(type, payload = {}) {
    return new Promise((resolve, reject) => {
      try {
        chrome.runtime.sendMessage({ type, payload }, (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            resolve(response);
          }
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  // ─── Send to Content Script (from popup or background) ──

  /**
   * Send message to active tab's content script
   * @param {string} type - Message type from MSG
   * @param {*} payload - Message data
   * @param {number} [tabId] - Specific tab ID, or null for active tab
   * @returns {Promise<*>} Response from content script
   */
  async function sendToContent(type, payload = {}, tabId = null) {
    if (!tabId) {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) throw new Error('No active tab found');
      tabId = tab.id;
    }

    return new Promise((resolve, reject) => {
      try {
        chrome.tabs.sendMessage(tabId, { type, payload }, (response) => {
          if (chrome.runtime.lastError) {
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            resolve(response);
          }
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  // ─── Listen for Messages ─────────────────────────────────

  /**
   * Register a message handler
   * @param {Object<string, Function>} handlers - Map of type -> handler function
   */
  function listen(handlers) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      const { type, payload } = message;
      const handler = handlers[type];

      if (handler) {
        try {
          const result = handler(payload, sender);

          // Support async handlers
          if (result instanceof Promise) {
            result
              .then(res => sendResponse(res))
              .catch(err => sendResponse({ error: err.message }));
            return true; // Keep channel open for async
          }

          sendResponse(result);
        } catch (err) {
          sendResponse({ error: err.message });
        }
      }

      return true; // Keep channel open
    });
  }

  // ─── Broadcast to All Content Scripts ────────────────────

  /**
   * Send message to all tabs' content scripts
   * @param {string} type - Message type
   * @param {*} payload - Message data
   */
  async function broadcast(type, payload = {}) {
    const tabs = await chrome.tabs.query({});
    const promises = tabs.map(tab => {
      return chrome.tabs.sendMessage(tab.id, { type, payload }).catch(() => {
        // Silently ignore tabs where content script isn't injected
      });
    });
    await Promise.allSettled(promises);
  }

  // ─── Public API ──────────────────────────────────────────

  return {
    MSG,
    sendToBackground,
    sendToContent,
    listen,
    broadcast
  };
})();

// Make available globally
if (typeof window !== 'undefined') {
  window.ZoMessageBus = ZoMessageBus;
}
