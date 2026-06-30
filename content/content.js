/**
 * Zolfah — Content Script Entry Point
 * Initializes the dark mode engine, listens for messages,
 * and coordinates all content-side features.
 */

(() => {
  'use strict';

  // Prevent double-injection
  if (window.__zolfahInitialized) return;
  window.__zolfahInitialized = true;

  // ─── State ──────────────────────────────────────────────

  let currentSettings = null;
  let isEnabled = true;
  let hostname = window.location.hostname;

  // ─── Initialization ─────────────────────────────────────

  async function init() {
    try {
      // Request settings from background
      const settings = await ZoMessageBus.sendToBackground(
        ZoMessageBus.MSG.GET_SETTINGS,
        { hostname }
      );

      if (settings && !settings.error) {
        currentSettings = settings;
        isEnabled = settings.enabled;

        if (isEnabled) {
          ZoDarkEngine.init(settings);
          ZoDarkEngine.apply();
        }
      }
    } catch (err) {
      console.warn('[Zolfah] Init failed, using defaults:', err.message);
      // Use defaults if background isn't ready yet
      currentSettings = { ...ZoStorage.DEFAULT_GLOBAL_SETTINGS };
      if (currentSettings.enabled) {
        ZoDarkEngine.init(currentSettings);
        ZoDarkEngine.apply();
      }
    }
  }

  // ─── Message Handling ───────────────────────────────────

  ZoMessageBus.listen({
    [ZoMessageBus.MSG.TOGGLE_DARK_MODE]: (payload) => {
      isEnabled = payload.enabled;
      if (isEnabled) {
        ZoDarkEngine.init(currentSettings);
        ZoDarkEngine.apply();
      } else {
        ZoDarkEngine.remove();
      }
      return { success: true };
    },

    [ZoMessageBus.MSG.STATE_CHANGED]: (payload) => {
      if (payload.enabled !== undefined) {
        isEnabled = payload.enabled;
        if (isEnabled) {
          ZoDarkEngine.init(currentSettings);
          ZoDarkEngine.apply();
        } else {
          ZoDarkEngine.remove();
        }
      }
      return { success: true };
    },

    [ZoMessageBus.MSG.UPDATE_SETTINGS]: (payload) => {
      const { settings } = payload;
      currentSettings = { ...currentSettings, ...settings };
      if (isEnabled) {
        ZoDarkEngine.updateSettings(currentSettings);
      }
      return { success: true };
    },

    [ZoMessageBus.MSG.SETTINGS_RESPONSE]: (payload) => {
      currentSettings = payload;
      if (isEnabled) {
        ZoDarkEngine.updateSettings(currentSettings);
      }
      return { success: true };
    },

    [ZoMessageBus.MSG.APPLY_TEMPLATE]: (payload) => {
      currentSettings = { ...currentSettings, ...payload };
      if (isEnabled) {
        ZoDarkEngine.updateSettings(currentSettings);
      }
      return { success: true };
    },

    [ZoMessageBus.MSG.CYCLE_TEMPLATES]: async () => {
      const templateIds = ZoTemplateSchema.getBuiltInTemplateIds();
      const currentIdx = templateIds.indexOf(currentSettings.activeTemplateId);
      const nextIdx = (currentIdx + 1) % templateIds.length;
      const nextTemplate = ZoTemplateSchema.getBuiltInTemplate(templateIds[nextIdx]);

      if (nextTemplate) {
        const newSettings = {
          activeTemplateId: nextTemplate.id,
          bgDarkness: nextTemplate.bgDarkness,
          bgColor: nextTemplate.bgColor,
          textColor: nextTemplate.textColor,
          textBrightness: nextTemplate.textBrightness,
          linkColorUnvisited: nextTemplate.linkColorUnvisited,
          linkColorVisited: nextTemplate.linkColorVisited,
          borderContrast: nextTemplate.borderContrast,
          borderColor: nextTemplate.borderColor,
          curvePoints: nextTemplate.curvePoints,
          curvePreset: nextTemplate.curvePreset,
          warmthShift: nextTemplate.warmthShift || 0
        };

        currentSettings = { ...currentSettings, ...newSettings };
        ZoDarkEngine.updateSettings(currentSettings);

        // Save to background
        ZoMessageBus.sendToBackground(ZoMessageBus.MSG.UPDATE_SETTINGS, {
          hostname,
          settings: newSettings
        }).catch(() => {});
      }

      return { templateId: currentSettings.activeTemplateId };
    },

    [ZoMessageBus.MSG.TOGGLE_ELEMENT_PICKER]: () => {
      if (typeof ZoElementPicker !== 'undefined') {
        ZoElementPicker.toggle();
      }
      return { success: true };
    },

    [ZoMessageBus.MSG.TOGGLE_READING_MODE]: () => {
      if (typeof ZoReadingMode !== 'undefined') {
        ZoReadingMode.toggle();
      }
      return { success: true };
    },

    [ZoMessageBus.MSG.TOGGLE_HUD]: () => {
      if (typeof ZoHUD !== 'undefined') {
        ZoHUD.toggle();
      }
      return { success: true };
    },

    [ZoMessageBus.MSG.TOGGLE_SPLIT_PREVIEW]: () => {
      if (typeof ZoSplitPreview !== 'undefined') {
        ZoSplitPreview.toggle();
      }
      return { success: true };
    },

    [ZoMessageBus.MSG.BRIGHTNESS_NUDGE]: (payload) => {
      const { direction, step } = payload;
      const delta = direction === 'up' ? step : -step;
      const newDarkness = Math.max(0, Math.min(100, (currentSettings.bgDarkness || 85) + delta));
      currentSettings.bgDarkness = newDarkness;

      if (isEnabled) {
        ZoDarkEngine.updateSettings(currentSettings);
      }

      ZoMessageBus.sendToBackground(ZoMessageBus.MSG.UPDATE_SETTINGS, {
        hostname,
        settings: { bgDarkness: newDarkness }
      }).catch(() => {});

      return { bgDarkness: newDarkness };
    },

    [ZoMessageBus.MSG.GET_PAGE_PALETTE]: () => {
      if (typeof ZoPaletteExtractor !== 'undefined') {
        return ZoPaletteExtractor.extractPalette();
      }
      return { colors: [] };
    },

    [ZoMessageBus.MSG.APPLY_CVD_SIMULATION]: (payload) => {
      if (typeof ZoCVDSimulation !== 'undefined') {
        ZoCVDSimulation.apply(payload.type);
      }
      return { success: true };
    },

    [ZoMessageBus.MSG.TOGGLE_DYSLEXIA_FONT]: (payload) => {
      currentSettings.dyslexiaFontEnabled = payload.enabled;
      ZoDarkEngine.updateSettings(currentSettings);
      return { success: true };
    },

    [ZoMessageBus.MSG.APPLY_CUSTOM_CSS]: (payload) => {
      currentSettings.customCss = payload.css;
      ZoDarkEngine.updateSettings(currentSettings);
      return { success: true };
    },

    [ZoMessageBus.MSG.EYE_STRAIN_ADJUST]: () => {
      if (currentSettings.eyeStrainEnabled) {
        // Gradual warmth increase
        ZoDarkEngine.applyEyeStrainAdjustment();
      }
      return { success: true };
    },

    [ZoMessageBus.MSG.SESSION_TICK]: (payload) => {
      if (currentSettings.timeOfDayEnabled && payload.timeProgress !== undefined) {
        ZoDarkEngine.applyTimeTransition(payload.timeProgress);
      }
      return { success: true };
    },

    [ZoMessageBus.MSG.GET_STATE]: () => {
      return {
        enabled: isEnabled,
        hostname,
        settings: currentSettings
      };
    }
  });

  // ─── Start ──────────────────────────────────────────────

  // Init when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  console.log('[Zolfah] Content script loaded');
})();
