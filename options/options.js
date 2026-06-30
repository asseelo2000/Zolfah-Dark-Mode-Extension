/**
 * Zolfah — Options Page Logic
 * Handles full settings page with site management, template browsing,
 * category rules, data export/import, and sync configuration.
 */

(() => {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);

  // ─── Navigation ─────────────────────────────────────────

  $$('.zo-options__nav-item').forEach(item => {
    item.addEventListener('click', () => {
      $$('.zo-options__nav-item').forEach(i => i.classList.remove('active'));
      item.classList.add('active');

      $$('.zo-options__section').forEach(s => s.classList.remove('active'));
      $(`#section-${item.dataset.section}`).classList.add('active');
    });
  });

  // ─── Load Site Settings ─────────────────────────────────

  async function loadSites() {
    const allSites = await ZoMessageBus.sendToBackground(ZoMessageBus.MSG.GET_SETTINGS, {});
    const data = await ZoStorage.getAllSiteSettings();
    const tbody = $('#sites-tbody');
    if (!tbody) return;

    if (Object.keys(data).length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="zo-options__empty">No site-specific settings yet. Visit a website and customize it!</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    for (const [hostname, settings] of Object.entries(data)) {
      const tr = document.createElement('tr');

      const tdDomain = document.createElement('td');
      tdDomain.textContent = hostname;
      tdDomain.style.fontWeight = '600';

      const tdTemplate = document.createElement('td');
      const template = ZoTemplateSchema.getBuiltInTemplate(settings.activeTemplateId);
      tdTemplate.textContent = template ? template.name : (settings.activeTemplateId || 'Custom');

      const tdModified = document.createElement('td');
      tdModified.textContent = settings._lastModified
        ? new Date(settings._lastModified).toLocaleDateString()
        : '—';
      tdModified.style.color = '#9898B0';

      const tdActions = document.createElement('td');
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'zo-options__btn zo-options__btn--small zo-options__btn--danger';
      deleteBtn.textContent = 'Delete';
      deleteBtn.addEventListener('click', async () => {
        if (confirm(`Remove settings for ${hostname}?`)) {
          await ZoStorage.deleteSiteSettings(hostname);
          loadSites();
        }
      });
      tdActions.appendChild(deleteBtn);

      tr.appendChild(tdDomain);
      tr.appendChild(tdTemplate);
      tr.appendChild(tdModified);
      tr.appendChild(tdActions);
      tbody.appendChild(tr);
    }
  }

  // ─── Load Rules ─────────────────────────────────────────

  async function loadRules() {
    const rules = await ZoStorage.getCategoryRules();
    const tbody = $('#rules-tbody');
    if (!tbody) return;

    if (rules.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" class="zo-options__empty">No rules defined yet.</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    for (const rule of rules) {
      const tr = document.createElement('tr');

      const tdPattern = document.createElement('td');
      tdPattern.textContent = rule.pattern || rule.category || '—';

      const tdTemplate = document.createElement('td');
      const template = ZoTemplateSchema.getBuiltInTemplate(rule.templateId);
      tdTemplate.textContent = template ? template.name : rule.templateId;

      const tdCreated = document.createElement('td');
      tdCreated.textContent = rule._created ? new Date(rule._created).toLocaleDateString() : '—';
      tdCreated.style.color = '#9898B0';

      const tdActions = document.createElement('td');
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'zo-options__btn zo-options__btn--small zo-options__btn--danger';
      deleteBtn.textContent = 'Delete';
      deleteBtn.addEventListener('click', async () => {
        await ZoStorage.deleteCategoryRule(rule.id);
        loadRules();
      });
      tdActions.appendChild(deleteBtn);

      tr.appendChild(tdPattern);
      tr.appendChild(tdTemplate);
      tr.appendChild(tdCreated);
      tr.appendChild(tdActions);
      tbody.appendChild(tr);
    }
  }

  // ─── Populate Template Select ───────────────────────────

  function populateTemplateSelect() {
    const select = $('#rule-template');
    if (!select) return;

    const templates = ZoTemplateSchema.getAllBuiltInTemplates();
    for (const [id, template] of Object.entries(templates)) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = template.name;
      select.appendChild(option);
    }
  }

  // ─── Add Rule ───────────────────────────────────────────

  $('#btn-add-rule')?.addEventListener('click', async () => {
    const pattern = $('#rule-pattern').value.trim();
    const templateId = $('#rule-template').value;
    const category = $('#rule-category').value.trim();

    if (!pattern && !category) {
      alert('Please enter a pattern or category.');
      return;
    }
    if (!templateId) {
      alert('Please select a template.');
      return;
    }

    await ZoStorage.addCategoryRule({ pattern, templateId, category });
    $('#rule-pattern').value = '';
    $('#rule-category').value = '';
    loadRules();
  });

  // ─── Export ─────────────────────────────────────────────

  $('#btn-opt-export')?.addEventListener('click', async () => {
    const data = await ZoStorage.exportAll();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zolfah-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // ─── Import ─────────────────────────────────────────────

  $('#btn-opt-import')?.addEventListener('click', () => {
    $('#file-opt-import').click();
  });

  $('#file-opt-import')?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (confirm('Import settings? This will overwrite current data.')) {
        await ZoStorage.importAll(data);
        alert('Settings imported successfully. Reload your tabs to apply.');
        loadSites();
        loadRules();
      }
    } catch (err) {
      alert(`Import failed: ${err.message}`);
    }
    e.target.value = '';
  });

  // ─── Reset ──────────────────────────────────────────────

  $('#btn-opt-reset')?.addEventListener('click', async () => {
    if (confirm('⚠️ This will DELETE ALL Zolfah settings. This cannot be undone.\n\nAre you sure?')) {
      await chrome.storage.local.clear();
      await chrome.storage.sync.clear();
      alert('All settings have been reset. Please reload the extension.');
      location.reload();
    }
  });

  // ─── Sync Toggle ────────────────────────────────────────

  $('#chk-sync-enabled')?.addEventListener('change', async (e) => {
    await ZoStorage.updatePreferences({ syncEnabled: e.target.checked });
  });

  // ─── Initialize ─────────────────────────────────────────

  async function init() {
    loadSites();
    loadRules();
    populateTemplateSelect();

    // Load sync preference
    const prefs = await ZoStorage.getPreferences();
    const syncChk = $('#chk-sync-enabled');
    if (syncChk) syncChk.checked = prefs.syncEnabled || false;
  }

  init();
})();
