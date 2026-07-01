/**
 * Zolfah — Popup Logic
 * Wires the popup UI to the background service worker and content scripts.
 * Handles tab navigation, control binding, template management,
 * curve editing, and all user interactions.
 */

(() => {
  'use strict';

  // ─── State ──────────────────────────────────────────────

  let currentSettings = null;
  let currentHostname = '';
  let currentTabId = null;
  let isEnabled = true;
  let curvePoints = [{ x: 0, y: 0 }, { x: 255, y: 255 }];
  let isDraggingCurvePoint = false;
  let dragPointIndex = -1;

  // ─── DOM References ─────────────────────────────────────

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // ─── Initialization ─────────────────────────────────────

  async function init() {
    try {
      // Get active tab info
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) {
        currentTabId = tab.id;
        try {
          currentHostname = new URL(tab.url).hostname;
        } catch {
          currentHostname = 'unknown';
        }
        $('#zo-site-name').textContent = currentHostname || 'New Tab';
      }

      // Load settings
      currentSettings = await ZoMessageBus.sendToBackground(
        ZoMessageBus.MSG.GET_SETTINGS,
        { hostname: currentHostname }
      );

      if (currentSettings) {
        isEnabled = currentSettings.enabled;
        curvePoints = currentSettings.curvePoints || [{ x: 0, y: 0 }, { x: 255, y: 255 }];
        applySettingsToUI(currentSettings);
      }
    } catch (err) {
      console.warn('[Zolfah Popup] Init error:', err.message);
      showStatus('Extension loading...');
    }

    // Setup all event listeners
    setupTabs();
    setupMasterToggle();
    setupSliders();
    setupColorPickers();
    setupBgSwatches();
    setupCustomFontDropdown();
    setupSegmentedControls();
    setupSwitches();
    setupButtons();
    setupCurveEditor();
    setupTemplatesGrid();

    showStatus('Ready');
  }

  // ─── Apply Settings to UI ──────────────────────────────

  function applySettingsToUI(settings) {
    if (!settings) return;

    // Master toggle
    const toggle = $('#zo-master-toggle');
    toggle.classList.toggle('active', settings.enabled);

    // Sliders
    setSlider('slider-bg-darkness', settings.bgDarkness, v => `${v}%`);
    setSlider('slider-text-brightness', settings.textBrightness, v => `${v}%`);
    setSlider('slider-border-contrast', settings.borderContrast, v => `${v}%`);
    setSlider('slider-text-stroke-width', settings.textStrokeWidth, v => `${parseFloat(v).toFixed(2)}px`);
    setSlider('slider-letter-spacing', settings.dyslexiaLetterSpacing * 100, v => `${(v / 100).toFixed(2)}em`);
    setSlider('slider-line-height', settings.dyslexiaLineHeight * 10, v => (v / 10).toFixed(1));

    // Background color
    setColorPicker('picker-bg-color', settings.bgColor || '#1A1A2E');
    updateBgSwatchActive(settings.bgColor || '#1A1A2E');

    // Color pickers
    setColorPicker('picker-text-color', settings.textColor);
    setColorPicker('picker-text-stroke-color', settings.textStrokeColor || '#1A1A2E');
    setColorPicker('picker-link-unvisited', settings.linkColorUnvisited);
    setColorPicker('picker-link-visited', settings.linkColorVisited);

    // Segmented controls
    setSegmented('seg-image-treatment', settings.imageTreatment);
    setSegmented('seg-curve-presets', settings.curvePreset);
    setSegmented('seg-cvd', settings.cvdSimulation || 'none');

    // Switches
    setSwitch('chk-preserve-images', settings.preserveImages);
    setSwitch('chk-preserve-video', settings.preserveVideo);
    setSwitch('chk-preserve-bg-images', settings.preserveBgImages);
    setSwitch('chk-brand-preservation', settings.smartBrandPreservation);
    setSwitch('chk-content-aware', settings.contentAwareCode);
    setSwitch('chk-process-iframes', settings.contentAwareIframes);
    setSwitch('chk-dyslexia-font', settings.dyslexiaFontEnabled);
    setSwitch('chk-custom-font', settings.customFontEnabled);
    setSwitch('chk-time-of-day', settings.timeOfDayEnabled);
    setSwitch('chk-eye-strain', settings.eyeStrainEnabled);

    // Custom Font controls visibility
    const fontControls = $('#custom-font-controls');
    if (fontControls) {
      fontControls.style.display = settings.customFontEnabled ? 'block' : 'none';
    }
    const searchInput = $('#input-font-search');
    if (searchInput) {
      searchInput.value = settings.customFontFamily || 'Default';
    }

    // Dyslexia controls visibility
    if (settings.dyslexiaFontEnabled) {
      $('#dyslexia-controls').style.display = 'block';
    } else {
      $('#dyslexia-controls').style.display = 'none';
    }

    // Time controls visibility
    if (settings.timeOfDayEnabled) {
      $('#time-controls').style.display = 'block';
    }

    // Eye strain controls visibility
    if (settings.eyeStrainEnabled) {
      $('#eye-strain-controls').style.display = 'block';
    }

    // Curve
    curvePoints = settings.curvePoints || [{ x: 0, y: 0 }, { x: 255, y: 255 }];
    renderCurve();

    // Custom CSS
    if (settings.customCss) {
      $('#css-editor').value = settings.customCss;
    }

    // Contrast checker
    updateContrastChecker();

    // Mark active template
    updateActiveTemplate(settings.activeTemplateId);
  }

  // ─── UI Helpers ────────────────────────────────────────

  function setSlider(id, value, formatter) {
    const slider = $(`#${id}`);
    if (slider && value !== undefined) {
      slider.value = value;
      const valueEl = $(`#value-${id.replace('slider-', '')}`);
      if (valueEl && formatter) {
        valueEl.textContent = formatter(value);
      }
    }
  }

  function setColorPicker(id, value) {
    const picker = $(`#${id}`);
    if (picker && value) {
      picker.value = value;
      const valueEl = $(`#value-${id.replace('picker-', '')}`);
      if (valueEl) valueEl.textContent = value.toUpperCase();
    }
  }

  function setSegmented(containerId, value) {
    const container = $(`#${containerId}`);
    if (!container) return;
    container.querySelectorAll('.zo-segmented__btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.value === value);
    });
  }

  function setSwitch(id, checked) {
    const el = $(`#${id}`);
    if (el) el.checked = checked !== false;
  }

  function showStatus(text, duration = 0) {
    const el = $('#zo-status-text');
    if (el) el.textContent = text;
    if (duration) {
      setTimeout(() => { if (el) el.textContent = 'Ready'; }, duration);
    }
  }

  // ─── Send Settings Update ──────────────────────────────

  async function sendSettingsUpdate(partial) {
    Object.assign(currentSettings, partial);

    // Send to background for persistence
    ZoMessageBus.sendToBackground(ZoMessageBus.MSG.UPDATE_SETTINGS, {
      hostname: currentHostname,
      settings: partial
    }).catch(() => {});

    // Send to content script for live preview
    try {
      await ZoMessageBus.sendToContent(ZoMessageBus.MSG.UPDATE_SETTINGS, {
        settings: partial
      }, currentTabId);
    } catch {
      // Content script might not be ready
    }

    // Update contrast checker
    updateContrastChecker();

    showStatus('Updated', 1500);
  }

  // ─── Tab Navigation ────────────────────────────────────

  function setupTabs() {
    $$('.zo-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const targetPanel = tab.dataset.tab;

        // Update tab states
        $$('.zo-tab').forEach(t => {
          t.classList.remove('active');
          t.setAttribute('aria-selected', 'false');
        });
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');

        // Update panel states
        $$('.zo-panel').forEach(p => p.classList.remove('active'));
        $(`#panel-${targetPanel}`).classList.add('active');
      });
    });
  }

  // ─── Master Toggle ────────────────────────────────────

  function setupMasterToggle() {
    const toggle = $('#zo-master-toggle');
    toggle.addEventListener('click', async () => {
      isEnabled = !isEnabled;
      toggle.classList.toggle('active', isEnabled);
      currentSettings.enabled = isEnabled;

      await ZoMessageBus.sendToBackground(ZoMessageBus.MSG.TOGGLE_DARK_MODE, {
        enabled: isEnabled
      });

      showStatus(isEnabled ? 'Dark mode ON' : 'Dark mode OFF', 2000);
    });
  }

  // ─── Sliders ──────────────────────────────────────────

  function setupSliders() {
    // Background darkness
    bindSlider('slider-bg-darkness', 'value-bg-darkness', v => `${v}%`, (v) => {
      sendSettingsUpdate({ bgDarkness: parseInt(v) });
    });

    // Text brightness
    bindSlider('slider-text-brightness', 'value-text-brightness', v => `${v}%`, (v) => {
      sendSettingsUpdate({ textBrightness: parseInt(v) });
    });

    // Border contrast
    bindSlider('slider-border-contrast', 'value-border-contrast', v => `${v}%`, (v) => {
      sendSettingsUpdate({ borderContrast: parseInt(v) });
    });

    // Text stroke width
    bindSlider('slider-text-stroke-width', 'value-text-stroke-width', v => `${parseFloat(v).toFixed(2)}px`, (v) => {
      sendSettingsUpdate({ textStrokeWidth: parseFloat(v) });
    });

    // Letter spacing (dyslexia)
    bindSlider('slider-letter-spacing', 'value-letter-spacing', v => `${(v / 100).toFixed(2)}em`, (v) => {
      sendSettingsUpdate({ dyslexiaLetterSpacing: v / 100 });
    });

    // Line height (dyslexia)
    bindSlider('slider-line-height', 'value-line-height', v => (v / 10).toFixed(1), (v) => {
      sendSettingsUpdate({ dyslexiaLineHeight: v / 10 });
    });

    // Transition duration
    bindSlider('slider-transition-duration', 'value-transition-duration', v => `${v} min`, (v) => {
      // Update time schedule
    });

    // Eye strain threshold
    bindSlider('slider-eye-strain-threshold', 'value-eye-strain-threshold', v => `${v} min`, (v) => {
      sendSettingsUpdate({ eyeStrainThresholdMinutes: parseInt(v) });
    });
  }

  function bindSlider(sliderId, valueId, formatter, onChange) {
    const slider = $(`#${sliderId}`);
    const valueEl = $(`#${valueId}`);

    if (!slider) return;

    const updateValue = () => {
      if (valueEl && formatter) {
        valueEl.textContent = formatter(slider.value);
      }
    };

    slider.addEventListener('input', () => {
      updateValue();
      onChange(slider.value);
    });
  }

  // ─── Color Pickers ───────────────────────────────────

  function setupColorPickers() {
    // Background color picker
    bindColorPicker('picker-bg-color', 'value-bg-color', (v) => {
      sendSettingsUpdate({ bgColor: v });
      updateBgSwatchActive(v);
    });

    bindColorPicker('picker-text-color', 'value-text-color', (v) => {
      sendSettingsUpdate({ textColor: v });
    });

    bindColorPicker('picker-text-stroke-color', 'value-text-stroke-color', (v) => {
      sendSettingsUpdate({ textStrokeColor: v });
    });

    bindColorPicker('picker-link-unvisited', 'value-link-unvisited', (v) => {
      sendSettingsUpdate({ linkColorUnvisited: v });
    });

    bindColorPicker('picker-link-visited', 'value-link-visited', (v) => {
      sendSettingsUpdate({ linkColorVisited: v });
    });
  }

  // ─── Background Color Swatches ────────────────────────

  function setupBgSwatches() {
    const container = $('#bg-swatches');
    if (!container) return;

    container.addEventListener('click', (e) => {
      const swatch = e.target.closest('.zo-bg-swatch');
      if (!swatch) return;

      const color = swatch.dataset.color;
      setColorPicker('picker-bg-color', color);
      updateBgSwatchActive(color);
      sendSettingsUpdate({ bgColor: color });
    });
  }

  function updateBgSwatchActive(currentColor) {
    const normalized = (currentColor || '').toUpperCase();
    $$('.zo-bg-swatch').forEach(swatch => {
      swatch.classList.toggle(
        'active',
        swatch.dataset.color.toUpperCase() === normalized
      );
    });
  }

  // ─── Searchable Font Dropdown ──────────────────────────

  const FONTS_LIST = [
    // System / Web Safe
    { name: 'Default', category: 'System' },
    { name: 'Arial', category: 'System' },
    { name: 'Tahoma', category: 'System' },
    { name: 'Times New Roman', category: 'System' },
    { name: 'Verdana', category: 'System' },
    { name: 'Georgia', category: 'System' },
    { name: 'Courier New', category: 'System' },
    { name: 'Impact', category: 'System' },
    { name: 'Segoe UI', category: 'System' },
    { name: 'system-ui', category: 'System' },

    // Arabic Google Fonts
    { name: 'Cairo', category: 'Arabic' },
    { name: 'Tajawal', category: 'Arabic' },
    { name: 'Almarai', category: 'Arabic' },
    { name: 'Amiri', category: 'Arabic' },
    { name: 'El Messiri', category: 'Arabic' },
    { name: 'Lemonada', category: 'Arabic' },
    { name: 'Reem Kufi', category: 'Arabic' },
    { name: 'Changa', category: 'Arabic' },
    { name: 'IBM Plex Sans Arabic', category: 'Arabic' },
    { name: 'Noto Sans Arabic', category: 'Arabic' },
    { name: 'Noto Kufi Arabic', category: 'Arabic' },
    { name: 'Alexandria', category: 'Arabic' },
    { name: 'Ruwudu', category: 'Arabic' },
    { name: 'Marhey', category: 'Arabic' },
    { name: 'Lateef', category: 'Arabic' },
    { name: 'Scheherazade New', category: 'Arabic' },

    // English Google Fonts
    { name: 'Roboto', category: 'English' },
    { name: 'Open Sans', category: 'English' },
    { name: 'Montserrat', category: 'English' },
    { name: 'Lato', category: 'English' },
    { name: 'Poppins', category: 'English' },
    { name: 'Inter', category: 'English' },
    { name: 'Oswald', category: 'English' },
    { name: 'Playfair Display', category: 'English' },
    { name: 'Merriweather', category: 'English' },
    { name: 'Nunito', category: 'English' },
    { name: 'Lora', category: 'English' },
    { name: 'Ubuntu', category: 'English' },
    { name: 'Raleway', category: 'English' },
    { name: 'Quicksand', category: 'English' },
    { name: 'Pacifico', category: 'English' },
    { name: 'Dancing Script', category: 'English' }
  ];

  function setupCustomFontDropdown() {
    const searchInput = $('#input-font-search');
    const dropdown = $('#font-dropdown');
    if (!searchInput || !dropdown) return;

    function renderList(query = '') {
      const q = query.toLowerCase().trim();
      const filtered = FONTS_LIST.filter(font => 
        font.name.toLowerCase().includes(q) || 
        font.category.toLowerCase().includes(q)
      );

      dropdown.innerHTML = '';

      if (filtered.length === 0) {
        const noResults = document.createElement('div');
        noResults.className = 'zo-font-item';
        noResults.style.cursor = 'default';
        noResults.textContent = 'No fonts found';
        dropdown.appendChild(noResults);
        return;
      }

      const grouped = {};
      filtered.forEach(font => {
        if (!grouped[font.category]) {
          grouped[font.category] = [];
        }
        grouped[font.category].push(font);
      });

      const currentFont = currentSettings.customFontFamily || 'Default';

      Object.keys(grouped).forEach(category => {
        const header = document.createElement('div');
        header.className = 'zo-font-category';
        header.textContent = category;
        dropdown.appendChild(header);

        grouped[category].forEach(font => {
          const item = document.createElement('div');
          item.className = 'zo-font-item';
          if (font.name === currentFont) {
            item.classList.add('active');
          }
          item.dataset.value = font.name;

          const nameSpan = document.createElement('span');
          nameSpan.textContent = font.name;
          if (font.name !== 'Default') {
            nameSpan.style.fontFamily = `'${font.name}', sans-serif`;
          }
          item.appendChild(nameSpan);

          const previewSpan = document.createElement('span');
          previewSpan.className = 'zo-font-item__preview';
          previewSpan.textContent = font.category === 'Arabic' ? 'أبجد' : 'Aa';
          item.appendChild(previewSpan);

          item.addEventListener('click', (e) => {
            e.stopPropagation();
            searchInput.value = font.name;
            dropdown.style.display = 'none';
            sendSettingsUpdate({ customFontFamily: font.name });
            renderList(font.name);
          });

          dropdown.appendChild(item);
        });
      });
    }

    searchInput.addEventListener('focus', () => {
      renderList('');
      searchInput.select();
      dropdown.style.display = 'block';
    });

    searchInput.addEventListener('click', (e) => {
      e.stopPropagation();
      renderList('');
      dropdown.style.display = 'block';
    });

    searchInput.addEventListener('input', () => {
      renderList(searchInput.value);
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.zo-font-select-container')) {
        dropdown.style.display = 'none';
        if (searchInput.value !== currentSettings.customFontFamily) {
          searchInput.value = currentSettings.customFontFamily || 'Default';
        }
      }
    });
  }

  function bindColorPicker(pickerId, valueId, onChange) {
    const picker = $(`#${pickerId}`);
    const valueEl = $(`#${valueId}`);

    if (!picker) return;

    picker.addEventListener('input', () => {
      const val = picker.value.toUpperCase();
      if (valueEl) valueEl.textContent = val;
      onChange(val);
    });
  }

  // ─── Segmented Controls ──────────────────────────────

  function setupSegmentedControls() {
    // Image treatment
    bindSegmented('seg-image-treatment', (value) => {
      sendSettingsUpdate({ imageTreatment: value });
    });

    // Curve presets
    bindSegmented('seg-curve-presets', (value) => {
      const preset = ZoSpline.getPreset(value);
      if (preset) {
        curvePoints = preset;
        renderCurve();
        sendSettingsUpdate({ curvePoints: preset, curvePreset: value });
      }
    });

    // CVD simulation
    bindSegmented('seg-cvd', (value) => {
      sendSettingsUpdate({ cvdSimulation: value });
      ZoMessageBus.sendToContent(ZoMessageBus.MSG.APPLY_CVD_SIMULATION, {
        type: value
      }, currentTabId).catch(() => {});
    });
  }

  function bindSegmented(containerId, onChange) {
    const container = $(`#${containerId}`);
    if (!container) return;

    container.addEventListener('click', (e) => {
      const btn = e.target.closest('.zo-segmented__btn');
      if (!btn) return;

      container.querySelectorAll('.zo-segmented__btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      onChange(btn.dataset.value);
    });
  }

  // ─── Switches ────────────────────────────────────────

  function setupSwitches() {
    bindSwitch('chk-preserve-images', (checked) => sendSettingsUpdate({ preserveImages: checked }));
    bindSwitch('chk-preserve-video', (checked) => sendSettingsUpdate({ preserveVideo: checked }));
    bindSwitch('chk-preserve-bg-images', (checked) => sendSettingsUpdate({ preserveBgImages: checked }));
    bindSwitch('chk-brand-preservation', (checked) => sendSettingsUpdate({ smartBrandPreservation: checked }));
    bindSwitch('chk-content-aware', (checked) => sendSettingsUpdate({ contentAwareCode: checked }));
    bindSwitch('chk-process-iframes', (checked) => sendSettingsUpdate({ contentAwareIframes: checked }));

    bindSwitch('chk-dyslexia-font', (checked) => {
      $('#dyslexia-controls').style.display = checked ? 'block' : 'none';
      sendSettingsUpdate({ dyslexiaFontEnabled: checked });
      ZoMessageBus.sendToContent(ZoMessageBus.MSG.TOGGLE_DYSLEXIA_FONT, {
        enabled: checked
      }, currentTabId).catch(() => {});
    });

    bindSwitch('chk-custom-font', (checked) => {
      $('#custom-font-controls').style.display = checked ? 'block' : 'none';
      sendSettingsUpdate({ customFontEnabled: checked });
    });

    bindSwitch('chk-time-of-day', (checked) => {
      $('#time-controls').style.display = checked ? 'block' : 'none';
      sendSettingsUpdate({ timeOfDayEnabled: checked });
    });

    bindSwitch('chk-eye-strain', (checked) => {
      $('#eye-strain-controls').style.display = checked ? 'block' : 'none';
      sendSettingsUpdate({ eyeStrainEnabled: checked });
    });
  }

  function bindSwitch(id, onChange) {
    const el = $(`#${id}`);
    if (!el) return;
    el.addEventListener('change', () => onChange(el.checked));
  }

  // ─── Buttons ─────────────────────────────────────────

  function setupButtons() {
    // Reset controls
    $('#btn-reset-controls')?.addEventListener('click', async () => {
      await ZoMessageBus.sendToBackground(ZoMessageBus.MSG.RESET_SETTINGS, {
        hostname: currentHostname
      });
      const settings = await ZoMessageBus.sendToBackground(ZoMessageBus.MSG.GET_SETTINGS, {
        hostname: currentHostname
      });
      currentSettings = settings;
      applySettingsToUI(settings);
      ZoMessageBus.sendToContent(ZoMessageBus.MSG.UPDATE_SETTINGS, {
        settings
      }, currentTabId).catch(() => {});
      showStatus('Reset to defaults', 2000);
    });

    // Set as global
    $('#btn-set-global')?.addEventListener('click', async () => {
      await ZoMessageBus.sendToBackground(ZoMessageBus.MSG.UPDATE_SETTINGS, {
        settings: { ...currentSettings }
      });
      showStatus('Set as global default', 2000);
    });

    // Element picker
    $('#btn-element-picker')?.addEventListener('click', () => {
      ZoMessageBus.sendToContent(ZoMessageBus.MSG.TOGGLE_ELEMENT_PICKER, {}, currentTabId).catch(() => {});
      window.close();
    });

    // Reading mode
    $('#btn-reading-mode')?.addEventListener('click', () => {
      ZoMessageBus.sendToContent(ZoMessageBus.MSG.TOGGLE_READING_MODE, {}, currentTabId).catch(() => {});
    });

    // HUD
    $('#btn-toggle-hud')?.addEventListener('click', () => {
      ZoMessageBus.sendToContent(ZoMessageBus.MSG.TOGGLE_HUD, {}, currentTabId).catch(() => {});
      window.close();
    });

    // Split preview
    $('#btn-split-preview')?.addEventListener('click', () => {
      ZoMessageBus.sendToContent(ZoMessageBus.MSG.TOGGLE_SPLIT_PREVIEW, {}, currentTabId).catch(() => {});
      window.close();
    });

    // Apply CSS
    $('#btn-apply-css')?.addEventListener('click', () => {
      const css = $('#css-editor').value;
      sendSettingsUpdate({ customCss: css });
      ZoMessageBus.sendToContent(ZoMessageBus.MSG.APPLY_CUSTOM_CSS, {
        css
      }, currentTabId).catch(() => {});
      showStatus('Custom CSS applied', 2000);
    });

    // Undo
    $('#btn-undo')?.addEventListener('click', async () => {
      const result = await ZoMessageBus.sendToBackground(ZoMessageBus.MSG.UNDO, {
        hostname: currentHostname
      });
      if (result && !result.error) {
        currentSettings = { ...currentSettings, ...result.settings };
        applySettingsToUI(currentSettings);
        ZoMessageBus.sendToContent(ZoMessageBus.MSG.UPDATE_SETTINGS, {
          settings: result.settings
        }, currentTabId).catch(() => {});
        showStatus(`Undone (${result.index + 1}/${result.total})`, 2000);
      } else {
        showStatus(result?.error || 'Nothing to undo', 2000);
      }
    });

    // Save snapshot
    $('#btn-save-snapshot')?.addEventListener('click', async () => {
      const name = prompt('Snapshot name:', `${currentHostname} - ${new Date().toLocaleString()}`);
      if (name) {
        await ZoMessageBus.sendToBackground(ZoMessageBus.MSG.SAVE_SNAPSHOT, {
          hostname: currentHostname,
          name
        });
        showStatus('Snapshot saved', 2000);
      }
    });

    // Export all
    $('#btn-export-all')?.addEventListener('click', async () => {
      const data = await ZoMessageBus.sendToBackground(ZoMessageBus.MSG.EXPORT_ALL);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zolfah-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showStatus('Settings exported', 2000);
    });

    // Import all
    $('#btn-import-all')?.addEventListener('click', () => {
      $('#file-import-all').click();
    });

    $('#file-import-all')?.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (confirm(`Import settings from "${file.name}"?\nThis will overwrite all current settings.`)) {
          const result = await ZoMessageBus.sendToBackground(ZoMessageBus.MSG.IMPORT_ALL, { data });
          if (result.success) {
            showStatus('Settings imported — reload tabs', 3000);
          } else {
            showStatus(`Import failed: ${result.error}`, 3000);
          }
        }
      } catch (err) {
        showStatus(`Invalid file: ${err.message}`, 3000);
      }
      e.target.value = '';
    });

    // Export template
    $('#btn-export-template')?.addEventListener('click', () => {
      const template = ZoTemplateSchema.createTemplate({
        ...currentSettings,
        name: `${currentHostname} Theme`,
        id: 'export_' + Date.now()
      });
      const json = ZoTemplateSchema.templateToShareable(template);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zolfah-theme-${currentHostname}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showStatus('Template exported', 2000);
    });

    // Import template
    $('#btn-import-template')?.addEventListener('click', () => {
      $('#file-import-template').click();
    });

    $('#file-import-template')?.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      try {
        const text = await file.text();
        const { template, errors } = ZoTemplateSchema.shareableToTemplate(text);
        if (template) {
          await ZoMessageBus.sendToBackground(ZoMessageBus.MSG.SAVE_CUSTOM_TEMPLATE, { template });
          setupTemplatesGrid();
          showStatus('Template imported', 2000);
        } else {
          showStatus(`Invalid template: ${errors[0]}`, 3000);
        }
      } catch (err) {
        showStatus(`Import error: ${err.message}`, 3000);
      }
      e.target.value = '';
    });

    // Save as custom template
    $('#btn-save-custom')?.addEventListener('click', async () => {
      const name = prompt('Template name:', 'My Custom Theme');
      if (name) {
        const template = ZoTemplateSchema.createTemplate({
          ...currentSettings,
          name,
          id: 'custom_' + Date.now()
        });
        await ZoMessageBus.sendToBackground(ZoMessageBus.MSG.SAVE_CUSTOM_TEMPLATE, { template });
        setupTemplatesGrid();
        showStatus('Template saved', 2000);
      }
    });

    // Fix contrast
    $('#btn-fix-contrast')?.addEventListener('click', () => {
      const fixed = ZoColorUtils.fixToCompliant(
        currentSettings.textColor,
        currentSettings.bgColor || '#1A1A2E',
        4.5
      );
      setColorPicker('picker-text-color', fixed);
      sendSettingsUpdate({ textColor: fixed });
      showStatus('Color adjusted for AA compliance', 2000);
    });

    // Open options page
    $('#btn-open-options')?.addEventListener('click', (e) => {
      e.preventDefault();
      chrome.runtime.openOptionsPage();
    });
  }

  // ─── Templates Grid ──────────────────────────────────

  async function setupTemplatesGrid() {
    const grid = $('#templates-grid');
    if (!grid) return;

    const { builtIn, custom } = await ZoMessageBus.sendToBackground(ZoMessageBus.MSG.GET_TEMPLATES);

    grid.innerHTML = '';

    const allTemplates = { ...builtIn, ...custom };

    for (const [id, template] of Object.entries(allTemplates)) {
      const card = document.createElement('div');
      card.className = 'zo-template-card';
      card.dataset.templateId = id;

      if (currentSettings && currentSettings.activeTemplateId === id) {
        card.classList.add('active');
      }

      const preview = document.createElement('div');
      preview.className = 'zo-template-card__preview';
      preview.style.background = template.bgColor || '#1E1E2E';
      preview.style.color = template.textColor || '#E0E0E0';
      preview.textContent = 'Aa';
      preview.style.borderLeft = `3px solid ${template.accentPrimary || template.linkColorUnvisited}`;

      const info = document.createElement('div');
      info.className = 'zo-template-card__info';

      const name = document.createElement('span');
      name.className = 'zo-template-card__name';
      name.textContent = template.name;

      const desc = document.createElement('span');
      desc.className = 'zo-template-card__desc';
      desc.textContent = template.description || '';

      info.appendChild(name);
      info.appendChild(desc);

      card.appendChild(preview);
      card.appendChild(info);

      card.addEventListener('click', async () => {
        const result = await ZoMessageBus.sendToBackground(ZoMessageBus.MSG.APPLY_TEMPLATE, {
          templateId: id,
          hostname: currentHostname
        });

        if (result && !result.error) {
          currentSettings = { ...currentSettings, ...result };
          applySettingsToUI(currentSettings);

          // Send to content
          ZoMessageBus.sendToContent(ZoMessageBus.MSG.APPLY_TEMPLATE, result, currentTabId).catch(() => {});

          // Update active state
          updateActiveTemplate(id);
          showStatus(`Applied: ${template.name}`, 2000);
        }
      });

      grid.appendChild(card);
    }
  }

  function updateActiveTemplate(activeId) {
    $$('.zo-template-card').forEach(card => {
      card.classList.toggle('active', card.dataset.templateId === activeId);
    });
  }

  // ─── Curve Editor ────────────────────────────────────

  function setupCurveEditor() {
    const svg = $('#curve-svg');
    if (!svg) return;

    renderCurve();

    // Click to add point
    svg.addEventListener('click', (e) => {
      if (isDraggingCurvePoint) return;
      if (curvePoints.length >= 5) return;

      const rect = svg.getBoundingClientRect();
      const scaleX = 256 / rect.width;
      const scaleY = 256 / rect.height;
      const x = Math.round((e.clientX - rect.left) * scaleX);
      const y = Math.round(256 - (e.clientY - rect.top) * scaleY);

      // Don't add too close to existing points
      const tooClose = curvePoints.some(p => Math.abs(p.x - x) < 15);
      if (tooClose) return;

      curvePoints.push({ x: Math.max(0, Math.min(255, x)), y: Math.max(0, Math.min(255, y)) });
      curvePoints.sort((a, b) => a.x - b.x);
      renderCurve();
      sendCurveUpdate();
    });
  }

  function renderCurve() {
    const pointsGroup = $('#curve-points');
    const pathEl = $('#curve-path');
    if (!pointsGroup || !pathEl) return;

    // Clear existing points
    pointsGroup.innerHTML = '';

    // Sort points by x
    curvePoints.sort((a, b) => a.x - b.x);

    // Create spline and render path
    const splineFn = ZoSpline.createCubicSpline(curvePoints);
    let pathData = '';
    for (let x = 0; x <= 255; x++) {
      const y = splineFn(x);
      const svgY = 256 - y;
      if (x === 0) {
        pathData = `M${x},${svgY}`;
      } else {
        pathData += ` L${x},${svgY}`;
      }
    }
    pathEl.setAttribute('d', pathData);

    // Render draggable points
    curvePoints.forEach((point, index) => {
      const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      circle.setAttribute('cx', point.x);
      circle.setAttribute('cy', 256 - point.y);
      circle.setAttribute('r', 6);
      circle.classList.add('zo-curve-point');
      circle.dataset.index = index;

      // Drag
      circle.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        isDraggingCurvePoint = true;
        dragPointIndex = index;

        const svg = $('#curve-svg');
        const rect = svg.getBoundingClientRect();
        const scaleX = 256 / rect.width;
        const scaleY = 256 / rect.height;

        const onMove = (e) => {
          const x = Math.round((e.clientX - rect.left) * scaleX);
          const y = Math.round(256 - (e.clientY - rect.top) * scaleY);
          curvePoints[dragPointIndex] = {
            x: Math.max(0, Math.min(255, x)),
            y: Math.max(0, Math.min(255, y))
          };
          renderCurve();
        };

        const onUp = () => {
          document.removeEventListener('mousemove', onMove);
          document.removeEventListener('mouseup', onUp);
          setTimeout(() => { isDraggingCurvePoint = false; }, 50);
          sendCurveUpdate();
        };

        document.addEventListener('mousemove', onMove);
        document.addEventListener('mouseup', onUp);
      });

      // Double-click to remove (min 2 points)
      circle.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        if (curvePoints.length > 2) {
          curvePoints.splice(index, 1);
          renderCurve();
          sendCurveUpdate();
        }
      });

      pointsGroup.appendChild(circle);
    });
  }

  function sendCurveUpdate() {
    setSegmented('seg-curve-presets', 'custom');
    sendSettingsUpdate({ curvePoints: [...curvePoints], curvePreset: 'custom' });
  }

  // ─── Contrast Checker ────────────────────────────────

  function updateContrastChecker() {
    if (!currentSettings) return;

    const fgColor = currentSettings.textColor || '#E0E0E0';
    const bgColorBase = currentSettings.bgColor || '#1A1A2E';
    // Compute effective bg color factoring in darkness for accurate contrast check
    const bgDarkness = (currentSettings.bgDarkness || 85) / 100;
    const bgHsl = ZoColorUtils.toHsl(bgColorBase);
    const effectiveBgL = Math.max(0, bgHsl.l * (1 - bgDarkness * 0.8));
    const bgColor = ZoColorUtils.hslToHex(bgHsl.h, bgHsl.s, Math.round(effectiveBgL));

    const result = ZoColorUtils.checkWcagCompliance(fgColor, bgColor);

    // Update preview
    const preview = $('#contrast-preview');
    if (preview) {
      preview.style.background = bgColor;
      preview.querySelector('.zo-contrast-preview__text').style.color = fgColor;
    }

    // Update ratio
    const ratioDisplay = $('#contrast-ratio-display');
    if (ratioDisplay) ratioDisplay.textContent = `${result.ratio}:1`;

    // Update levels
    setContrastLevel('level-aa', result.aa);
    setContrastLevel('level-aaa', result.aaa);
    setContrastLevel('level-aa-large', result.aaLarge);
    setContrastLevel('level-aaa-large', result.aaaLarge);

    // Show fix button if AA fails
    const fixBtn = $('#btn-fix-contrast');
    if (fixBtn) fixBtn.style.display = result.aa ? 'none' : 'block';

    // Inline contrast badge in controls tab
    const badge = $('#contrast-text');
    if (badge) {
      badge.querySelector('.zo-contrast-badge__ratio').textContent = `${result.ratio}:1`;
      badge.querySelector('.zo-contrast-badge__level').textContent = result.aa ? '✓ AA' : '✗ Fail';
      badge.style.background = result.aa
        ? 'rgba(74, 222, 128, 0.1)'
        : 'rgba(248, 113, 113, 0.1)';
    }
  }

  function setContrastLevel(id, pass) {
    const el = $(`#${id}`);
    if (el) el.dataset.status = pass ? 'pass' : 'fail';
  }

  // ─── Start ──────────────────────────────────────────

  document.addEventListener('DOMContentLoaded', init);
})();
