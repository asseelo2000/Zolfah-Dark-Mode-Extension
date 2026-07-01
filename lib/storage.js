/**
 * Zolfah — Storage Abstraction Layer
 * Wraps chrome.storage.local and chrome.storage.sync with:
 * - Schema versioning for safe migrations
 * - Per-site settings keyed by hostname
 * - Template management
 * - History/snapshot tracking
 * - Bulk export/import
 */

const ZoStorage = (() => {
  'use strict';

  const SCHEMA_VERSION = 1;

  // ─── Storage Keys ────────────────────────────────────────

  const KEYS = {
    GLOBAL_SETTINGS: 'zolfah_global_settings',
    SITE_SETTINGS: 'zolfah_site_settings',      // { [hostname]: SiteSettings }
    CUSTOM_TEMPLATES: 'zolfah_custom_templates',  // { [id]: Template }
    CATEGORY_RULES: 'zolfah_category_rules',      // CategoryRule[]
    KEYBOARD_SHORTCUTS: 'zolfah_shortcuts',
    PREFERENCES: 'zolfah_preferences',
    HISTORY: 'zolfah_history',                    // { [hostname]: HistoryEntry[] }
    SNAPSHOTS: 'zolfah_snapshots',                // { [id]: Snapshot }
    SYNC_META: 'zolfah_sync_meta'
  };

  // ─── Default Structures ──────────────────────────────────

  const DEFAULT_GLOBAL_SETTINGS = {
    _schemaVersion: SCHEMA_VERSION,
    enabled: false,
    bgDarkness: 85,
    bgColor: '#1A1A2E',
    textColor: '#E0E0E0',
    textBrightness: 85,
    linkColorUnvisited: '#6EA8FE',
    linkColorVisited: '#B4A7D6',
    borderContrast: 30,
    imageTreatment: 'untouched',   // untouched | dimmed | inverted | grayscale
    curvePoints: [{ x: 0, y: 0 }, { x: 255, y: 255 }],  // Linear default
    curvePreset: 'linear',
    preserveImages: true,
    preserveVideo: true,
    preserveBgImages: true,
    smartBrandPreservation: true,
    activeTemplateId: 'soft-gray',
    contentAwareCode: true,
    contentAwareIframes: false,
    readingModeEnabled: false,
    eyeStrainEnabled: false,
    eyeStrainThresholdMinutes: 45,
    eyeStrainIdleMinutes: 10,
    timeOfDayEnabled: false,
    timeOfDaySchedule: null,
    dyslexiaFontEnabled: false,
    dyslexiaLetterSpacing: 0.05,
    dyslexiaLineHeight: 1.8,
    customFontEnabled: false,
    customFontFamily: 'Default',
    textStrokeWidth: 0,
    textStrokeColor: '#1A1A2E',
    cvdSimulation: 'none',       // none | protanopia | deuteranopia | tritanopia
    customCss: '',
    hudEnabled: false,
    hudPosition: { x: 20, y: 20 }
  };

  const DEFAULT_PREFERENCES = {
    _schemaVersion: SCHEMA_VERSION,
    showContrastChecker: true,
    autoSuggestTheme: true,
    hudAutoDismissSeconds: 30,
    hudPinned: false,
    splitPreviewOrientation: 'vertical',
    advancedModeEnabled: false,
    syncEnabled: false
  };

  // ─── Core Storage Operations ─────────────────────────────

  /**
   * Get data from local storage
   * @param {string|string[]} keys
   * @returns {Promise<Object>}
   */
  function getLocal(keys) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.get(keys, (result) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve(result);
        }
      });
    });
  }

  /**
   * Set data in local storage
   * @param {Object} data
   * @returns {Promise<void>}
   */
  function setLocal(data) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.set(data, () => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve();
        }
      });
    });
  }

  /**
   * Get data from sync storage (small preferences only)
   */
  function getSync(keys) {
    return new Promise((resolve, reject) => {
      chrome.storage.sync.get(keys, (result) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve(result);
        }
      });
    });
  }

  /**
   * Set data in sync storage
   */
  function setSync(data) {
    return new Promise((resolve, reject) => {
      chrome.storage.sync.set(data, () => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve();
        }
      });
    });
  }

  // ─── Global Settings ────────────────────────────────────

  async function getGlobalSettings() {
    const data = await getLocal(KEYS.GLOBAL_SETTINGS);
    const settings = data[KEYS.GLOBAL_SETTINGS];
    if (!settings) return { ...DEFAULT_GLOBAL_SETTINGS };
    return migrateSchema({ ...DEFAULT_GLOBAL_SETTINGS, ...settings });
  }

  async function setGlobalSettings(settings) {
    settings._schemaVersion = SCHEMA_VERSION;
    await setLocal({ [KEYS.GLOBAL_SETTINGS]: settings });
  }

  async function updateGlobalSettings(partial) {
    const current = await getGlobalSettings();
    const updated = { ...current, ...partial };
    await setGlobalSettings(updated);
    return updated;
  }

  // ─── Per-Site Settings ──────────────────────────────────

  async function getSiteSettings(hostname) {
    const data = await getLocal(KEYS.SITE_SETTINGS);
    const allSites = data[KEYS.SITE_SETTINGS] || {};
    return allSites[hostname] || null;
  }

  async function setSiteSettings(hostname, settings) {
    const data = await getLocal(KEYS.SITE_SETTINGS);
    const allSites = data[KEYS.SITE_SETTINGS] || {};
    allSites[hostname] = {
      ...settings,
      _schemaVersion: SCHEMA_VERSION,
      _lastModified: Date.now()
    };
    await setLocal({ [KEYS.SITE_SETTINGS]: allSites });
  }

  async function updateSiteSettings(hostname, partial) {
    const global = await getGlobalSettings();
    const existing = await getSiteSettings(hostname);
    const current = existing || { ...global };
    const updated = { ...current, ...partial };
    await setSiteSettings(hostname, updated);
    return updated;
  }

  async function deleteSiteSettings(hostname) {
    const data = await getLocal(KEYS.SITE_SETTINGS);
    const allSites = data[KEYS.SITE_SETTINGS] || {};
    delete allSites[hostname];
    await setLocal({ [KEYS.SITE_SETTINGS]: allSites });
  }

  async function getAllSiteSettings() {
    const data = await getLocal(KEYS.SITE_SETTINGS);
    return data[KEYS.SITE_SETTINGS] || {};
  }

  /**
   * Get effective settings for a hostname (site-specific merged over global)
   */
  async function getEffectiveSettings(hostname) {
    const global = await getGlobalSettings();
    const site = await getSiteSettings(hostname);
    if (!site) return global;
    return { ...global, ...site };
  }

  // ─── Templates ──────────────────────────────────────────

  async function getCustomTemplates() {
    const data = await getLocal(KEYS.CUSTOM_TEMPLATES);
    return data[KEYS.CUSTOM_TEMPLATES] || {};
  }

  async function saveCustomTemplate(id, template) {
    const templates = await getCustomTemplates();
    templates[id] = {
      ...template,
      _schemaVersion: SCHEMA_VERSION,
      _lastModified: Date.now()
    };
    await setLocal({ [KEYS.CUSTOM_TEMPLATES]: templates });
  }

  async function deleteCustomTemplate(id) {
    const templates = await getCustomTemplates();
    delete templates[id];
    await setLocal({ [KEYS.CUSTOM_TEMPLATES]: templates });
  }

  // ─── Category Rules ─────────────────────────────────────

  async function getCategoryRules() {
    const data = await getLocal(KEYS.CATEGORY_RULES);
    return data[KEYS.CATEGORY_RULES] || [];
  }

  async function setCategoryRules(rules) {
    await setLocal({ [KEYS.CATEGORY_RULES]: rules });
  }

  async function addCategoryRule(rule) {
    const rules = await getCategoryRules();
    rules.push({
      ...rule,
      id: 'rule_' + Date.now(),
      _created: Date.now()
    });
    await setCategoryRules(rules);
    return rules;
  }

  async function deleteCategoryRule(ruleId) {
    const rules = await getCategoryRules();
    const filtered = rules.filter(r => r.id !== ruleId);
    await setCategoryRules(filtered);
    return filtered;
  }

  // ─── History & Snapshots ────────────────────────────────

  const MAX_HISTORY_PER_SITE = 20;

  async function addHistoryEntry(hostname, settings) {
    const data = await getLocal(KEYS.HISTORY);
    const history = data[KEYS.HISTORY] || {};
    const siteHistory = history[hostname] || [];

    siteHistory.push({
      timestamp: Date.now(),
      settings: { ...settings }
    });

    // Cap history
    if (siteHistory.length > MAX_HISTORY_PER_SITE) {
      siteHistory.splice(0, siteHistory.length - MAX_HISTORY_PER_SITE);
    }

    history[hostname] = siteHistory;
    await setLocal({ [KEYS.HISTORY]: history });
  }

  async function getHistory(hostname) {
    const data = await getLocal(KEYS.HISTORY);
    const history = data[KEYS.HISTORY] || {};
    return history[hostname] || [];
  }

  async function saveSnapshot(hostname, name) {
    const settings = await getEffectiveSettings(hostname);
    const data = await getLocal(KEYS.SNAPSHOTS);
    const snapshots = data[KEYS.SNAPSHOTS] || {};
    const id = 'snap_' + Date.now();

    snapshots[id] = {
      id,
      name,
      hostname,
      settings: { ...settings },
      _created: Date.now()
    };

    await setLocal({ [KEYS.SNAPSHOTS]: snapshots });
    return id;
  }

  async function getSnapshots(hostname) {
    const data = await getLocal(KEYS.SNAPSHOTS);
    const snapshots = data[KEYS.SNAPSHOTS] || {};
    if (hostname) {
      return Object.values(snapshots).filter(s => s.hostname === hostname);
    }
    return Object.values(snapshots);
  }

  async function deleteSnapshot(id) {
    const data = await getLocal(KEYS.SNAPSHOTS);
    const snapshots = data[KEYS.SNAPSHOTS] || {};
    delete snapshots[id];
    await setLocal({ [KEYS.SNAPSHOTS]: snapshots });
  }

  // ─── Preferences (small, synced) ────────────────────────

  async function getPreferences() {
    const data = await getSync(KEYS.PREFERENCES);
    const prefs = data[KEYS.PREFERENCES];
    if (!prefs) return { ...DEFAULT_PREFERENCES };
    return { ...DEFAULT_PREFERENCES, ...prefs };
  }

  async function updatePreferences(partial) {
    const current = await getPreferences();
    const updated = { ...current, ...partial, _schemaVersion: SCHEMA_VERSION };
    await setSync({ [KEYS.PREFERENCES]: updated });
    return updated;
  }

  // ─── Bulk Export / Import ───────────────────────────────

  async function exportAll() {
    const [globalSettings, siteSettings, customTemplates, categoryRules, preferences, history, snapshots] = await Promise.all([
      getGlobalSettings(),
      getAllSiteSettings(),
      getCustomTemplates(),
      getCategoryRules(),
      getPreferences(),
      getLocal(KEYS.HISTORY).then(d => d[KEYS.HISTORY] || {}),
      getLocal(KEYS.SNAPSHOTS).then(d => d[KEYS.SNAPSHOTS] || {})
    ]);

    return {
      _exportVersion: SCHEMA_VERSION,
      _exportDate: new Date().toISOString(),
      _extension: 'Zolfah',
      globalSettings,
      siteSettings,
      customTemplates,
      categoryRules,
      preferences,
      history,
      snapshots
    };
  }

  async function importAll(data) {
    if (!data || !data._extension || data._extension !== 'Zolfah') {
      throw new Error('Invalid Zolfah backup file');
    }

    const promises = [];
    if (data.globalSettings) promises.push(setGlobalSettings(data.globalSettings));
    if (data.siteSettings) promises.push(setLocal({ [KEYS.SITE_SETTINGS]: data.siteSettings }));
    if (data.customTemplates) promises.push(setLocal({ [KEYS.CUSTOM_TEMPLATES]: data.customTemplates }));
    if (data.categoryRules) promises.push(setCategoryRules(data.categoryRules));
    if (data.preferences) promises.push(updatePreferences(data.preferences));
    if (data.history) promises.push(setLocal({ [KEYS.HISTORY]: data.history }));
    if (data.snapshots) promises.push(setLocal({ [KEYS.SNAPSHOTS]: data.snapshots }));

    await Promise.all(promises);
  }

  // ─── Schema Migration ──────────────────────────────────

  function migrateSchema(data) {
    if (!data._schemaVersion || data._schemaVersion === SCHEMA_VERSION) {
      return data;
    }

    // Future migrations go here:
    // if (data._schemaVersion === 1) { ... migrate to 2 ... }

    data._schemaVersion = SCHEMA_VERSION;
    return data;
  }

  // ─── Public API ──────────────────────────────────────────

  return {
    KEYS,
    SCHEMA_VERSION,
    DEFAULT_GLOBAL_SETTINGS,
    DEFAULT_PREFERENCES,

    // Global
    getGlobalSettings,
    setGlobalSettings,
    updateGlobalSettings,

    // Per-site
    getSiteSettings,
    setSiteSettings,
    updateSiteSettings,
    deleteSiteSettings,
    getAllSiteSettings,
    getEffectiveSettings,

    // Templates
    getCustomTemplates,
    saveCustomTemplate,
    deleteCustomTemplate,

    // Rules
    getCategoryRules,
    setCategoryRules,
    addCategoryRule,
    deleteCategoryRule,

    // History
    addHistoryEntry,
    getHistory,
    saveSnapshot,
    getSnapshots,
    deleteSnapshot,

    // Preferences
    getPreferences,
    updatePreferences,

    // Bulk
    exportAll,
    importAll
  };
})();

// Make available globally
if (typeof window !== 'undefined') {
  window.ZoStorage = ZoStorage;
}
