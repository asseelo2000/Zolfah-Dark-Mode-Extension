/**
 * Zolfah — Service Worker (Background)
 * Handles message routing, keyboard commands, alarms for time-of-day,
 * and extension lifecycle events. Manifest V3 compliant.
 */

// Import storage and template utilities (available via importScripts in MV3)
importScripts(
  '../lib/storage.js',
  '../lib/template-schema.js',
  '../lib/message-bus.js'
);

// ─── Installation & Lifecycle ──────────────────────────────

chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === 'install') {
    // Initialize default settings
    await ZoStorage.setGlobalSettings(ZoStorage.DEFAULT_GLOBAL_SETTINGS);
    console.log('[Zolfah] Extension installed — defaults initialized');
  } else if (details.reason === 'update') {
    console.log(`[Zolfah] Updated to v${chrome.runtime.getManifest().version}`);
    // Schema migrations happen automatically in storage layer
  }
});

// ─── Keyboard Command Handling ─────────────────────────────

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return;

  switch (command) {
    case 'toggle-dark-mode': {
      const settings = await ZoStorage.getGlobalSettings();
      const newEnabled = !settings.enabled;
      await ZoStorage.updateGlobalSettings({ enabled: newEnabled });
      chrome.tabs.sendMessage(tab.id, {
        type: ZoMessageBus.MSG.TOGGLE_DARK_MODE,
        payload: { enabled: newEnabled }
      }).catch(() => {});
      break;
    }

    case 'cycle-templates': {
      chrome.tabs.sendMessage(tab.id, {
        type: ZoMessageBus.MSG.CYCLE_TEMPLATES,
        payload: {}
      }).catch(() => {});
      break;
    }

    case 'toggle-element-picker': {
      chrome.tabs.sendMessage(tab.id, {
        type: ZoMessageBus.MSG.TOGGLE_ELEMENT_PICKER,
        payload: {}
      }).catch(() => {});
      break;
    }

    case 'toggle-reading-mode': {
      chrome.tabs.sendMessage(tab.id, {
        type: ZoMessageBus.MSG.TOGGLE_READING_MODE,
        payload: {}
      }).catch(() => {});
      break;
    }
  }
});

// ─── Message Handling ──────────────────────────────────────

ZoMessageBus.listen({
  // Get settings for a site
  [ZoMessageBus.MSG.GET_SETTINGS]: async (payload) => {
    const hostname = payload.hostname;
    if (hostname) {
      return await ZoStorage.getEffectiveSettings(hostname);
    }
    return await ZoStorage.getGlobalSettings();
  },

  // Update settings
  [ZoMessageBus.MSG.UPDATE_SETTINGS]: async (payload) => {
    const { hostname, settings } = payload;
    if (hostname) {
      const updated = await ZoStorage.updateSiteSettings(hostname, settings);
      // Record in history
      await ZoStorage.addHistoryEntry(hostname, updated);
      return updated;
    }
    return await ZoStorage.updateGlobalSettings(settings);
  },

  // Reset settings
  [ZoMessageBus.MSG.RESET_SETTINGS]: async (payload) => {
    const { hostname } = payload;
    if (hostname) {
      await ZoStorage.deleteSiteSettings(hostname);
    }
    return await ZoStorage.getGlobalSettings();
  },

  // Toggle dark mode
  [ZoMessageBus.MSG.TOGGLE_DARK_MODE]: async (payload) => {
    const settings = await ZoStorage.getGlobalSettings();
    const newEnabled = payload.enabled !== undefined ? payload.enabled : !settings.enabled;
    await ZoStorage.updateGlobalSettings({ enabled: newEnabled });
    // Broadcast to all tabs
    await ZoMessageBus.broadcast(ZoMessageBus.MSG.STATE_CHANGED, { enabled: newEnabled });
    return { enabled: newEnabled };
  },

  // Get templates
  [ZoMessageBus.MSG.GET_TEMPLATES]: async () => {
    const builtIn = ZoTemplateSchema.getAllBuiltInTemplates();
    const custom = await ZoStorage.getCustomTemplates();
    return { builtIn, custom };
  },

  // Apply template
  [ZoMessageBus.MSG.APPLY_TEMPLATE]: async (payload) => {
    const { templateId, hostname } = payload;
    let template = ZoTemplateSchema.getBuiltInTemplate(templateId);
    if (!template) {
      const customs = await ZoStorage.getCustomTemplates();
      template = customs[templateId];
    }
    if (!template) return { error: 'Template not found' };

    const settings = {
      activeTemplateId: template.id,
      bgDarkness: template.bgDarkness,
      bgColor: template.bgColor,
      textColor: template.textColor,
      textBrightness: template.textBrightness,
      linkColorUnvisited: template.linkColorUnvisited,
      linkColorVisited: template.linkColorVisited,
      borderContrast: template.borderContrast,
      borderColor: template.borderColor,
      imageTreatment: template.imageTreatment,
      curvePoints: template.curvePoints,
      curvePreset: template.curvePreset,
      warmthShift: template.warmthShift || 0,
      saturationBoost: template.saturationBoost || 0
    };

    if (hostname) {
      await ZoStorage.updateSiteSettings(hostname, settings);
    } else {
      await ZoStorage.updateGlobalSettings(settings);
    }

    return settings;
  },

  // Save custom template
  [ZoMessageBus.MSG.SAVE_CUSTOM_TEMPLATE]: async (payload) => {
    const { template } = payload;
    const validation = ZoTemplateSchema.validateTemplate(template);
    if (!validation.valid) return { error: validation.errors.join(', ') };
    await ZoStorage.saveCustomTemplate(template.id, template);
    return { success: true };
  },

  // Element overrides
  [ZoMessageBus.MSG.SAVE_ELEMENT_OVERRIDE]: async (payload) => {
    const { hostname, override } = payload;
    const site = await ZoStorage.getSiteSettings(hostname) || {};
    const overrides = site.elementOverrides || [];
    const existingIdx = overrides.findIndex(o => o.selector === override.selector);
    if (existingIdx >= 0) {
      overrides[existingIdx] = override;
    } else {
      overrides.push(override);
    }
    await ZoStorage.updateSiteSettings(hostname, { elementOverrides: overrides });
    return { success: true, overrides };
  },

  [ZoMessageBus.MSG.DELETE_ELEMENT_OVERRIDE]: async (payload) => {
    const { hostname, selector } = payload;
    const site = await ZoStorage.getSiteSettings(hostname) || {};
    const overrides = (site.elementOverrides || []).filter(o => o.selector !== selector);
    await ZoStorage.updateSiteSettings(hostname, { elementOverrides: overrides });
    return { success: true, overrides };
  },

  [ZoMessageBus.MSG.GET_ELEMENT_OVERRIDES]: async (payload) => {
    const { hostname } = payload;
    const site = await ZoStorage.getSiteSettings(hostname) || {};
    return site.elementOverrides || [];
  },

  // History
  [ZoMessageBus.MSG.UNDO]: async (payload) => {
    const { hostname, currentIndex } = payload;
    const history = await ZoStorage.getHistory(hostname);
    if (history.length === 0) return { error: 'No history' };
    const idx = currentIndex !== undefined ? currentIndex - 1 : history.length - 2;
    if (idx < 0) return { error: 'Nothing to undo' };
    const entry = history[idx];
    await ZoStorage.updateSiteSettings(hostname, entry.settings);
    return { settings: entry.settings, index: idx, total: history.length };
  },

  [ZoMessageBus.MSG.REDO]: async (payload) => {
    const { hostname, currentIndex } = payload;
    const history = await ZoStorage.getHistory(hostname);
    const idx = currentIndex + 1;
    if (idx >= history.length) return { error: 'Nothing to redo' };
    const entry = history[idx];
    await ZoStorage.updateSiteSettings(hostname, entry.settings);
    return { settings: entry.settings, index: idx, total: history.length };
  },

  [ZoMessageBus.MSG.SAVE_SNAPSHOT]: async (payload) => {
    const { hostname, name } = payload;
    const id = await ZoStorage.saveSnapshot(hostname, name);
    return { id, success: true };
  },

  // Export/Import
  [ZoMessageBus.MSG.EXPORT_ALL]: async () => {
    return await ZoStorage.exportAll();
  },

  [ZoMessageBus.MSG.IMPORT_ALL]: async (payload) => {
    try {
      await ZoStorage.importAll(payload.data);
      return { success: true };
    } catch (err) {
      return { error: err.message };
    }
  },

  // Sync status
  [ZoMessageBus.MSG.SYNC_STATUS]: async () => {
    const prefs = await ZoStorage.getPreferences();
    return { syncEnabled: prefs.syncEnabled };
  }
});

// ─── Time-of-Day Alarm ─────────────────────────────────────

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'zolfah-time-transition') {
    const settings = await ZoStorage.getGlobalSettings();
    if (!settings.timeOfDayEnabled || !settings.timeOfDaySchedule) return;

    // Calculate transition progress and broadcast to all tabs
    const schedule = settings.timeOfDaySchedule;
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    let progress = 0;
    const nightStart = schedule.nightStartMinutes;
    const nightEnd = schedule.nightEndMinutes;
    const transitionDuration = schedule.transitionMinutes || 30;

    if (currentMinutes >= nightStart && currentMinutes <= nightStart + transitionDuration) {
      progress = (currentMinutes - nightStart) / transitionDuration;
    } else if (currentMinutes >= nightEnd && currentMinutes <= nightEnd + transitionDuration) {
      progress = 1 - (currentMinutes - nightEnd) / transitionDuration;
    } else if (currentMinutes > nightStart + transitionDuration && currentMinutes < nightEnd) {
      progress = 1;
    }

    await ZoMessageBus.broadcast(ZoMessageBus.MSG.SESSION_TICK, {
      timeProgress: Math.max(0, Math.min(1, progress))
    });
  }

  if (alarm.name === 'zolfah-eye-strain-check') {
    await ZoMessageBus.broadcast(ZoMessageBus.MSG.EYE_STRAIN_ADJUST, {});
  }
});

// Set up periodic alarms
chrome.runtime.onInstalled.addListener(() => {
  // Time-of-day check every minute
  chrome.alarms.create('zolfah-time-transition', { periodInMinutes: 1 });
  // Eye strain check every 5 minutes
  chrome.alarms.create('zolfah-eye-strain-check', { periodInMinutes: 5 });
});

console.log('[Zolfah] Service worker initialized');
