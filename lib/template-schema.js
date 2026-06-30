/**
 * Zolfah — Template Schema
 * Template data structure, validation, versioning, and built-in templates.
 * 
 * A template is a complete dark mode configuration that can be:
 * - Applied globally or per-site
 * - Shared via JSON export/import
 * - Used as a starting point for customization
 */

const ZoTemplateSchema = (() => {
  'use strict';

  const TEMPLATE_SCHEMA_VERSION = 1;

  // ─── Template Structure ──────────────────────────────────

  /**
   * Create a new template with defaults
   */
  function createTemplate(overrides = {}) {
    return {
      _schemaVersion: TEMPLATE_SCHEMA_VERSION,
      id: overrides.id || 'custom_' + Date.now(),
      name: overrides.name || 'Custom Theme',
      description: overrides.description || '',
      author: overrides.author || 'User',
      category: overrides.category || 'custom',
      isBuiltIn: false,
      createdAt: Date.now(),

      // Core colors
      bgDarkness: 85,
      bgColor: '#1A1A2E',
      textColor: '#E0E0E0',
      textBrightness: 85,
      linkColorUnvisited: '#6EA8FE',
      linkColorVisited: '#B4A7D6',
      borderContrast: 30,
      borderColor: '#333344',

      // Image/video treatment
      imageTreatment: 'untouched',

      // Contrast curve
      curvePoints: [{ x: 0, y: 0 }, { x: 255, y: 255 }],
      curvePreset: 'linear',

      // Accent colors
      accentPrimary: '#6EA8FE',
      accentSecondary: '#B4A7D6',
      accentSuccess: '#4ADE80',
      accentWarning: '#FBBF24',
      accentError: '#F87171',

      // Advanced
      warmthShift: 0,
      saturationBoost: 0,

      ...overrides
    };
  }

  // ─── Built-in Templates ─────────────────────────────────

  const BUILT_IN_TEMPLATES = {
    'oled-true-black': createTemplate({
      id: 'oled-true-black',
      name: 'OLED True Black',
      description: 'Pure black background, high-contrast white text — optimized for OLED power savings',
      author: 'Zolfah',
      category: 'high-contrast',
      isBuiltIn: true,
      bgDarkness: 100,
      bgColor: '#000000',
      textColor: '#FFFFFF',
      textBrightness: 100,
      linkColorUnvisited: '#58A6FF',
      linkColorVisited: '#BC8CFF',
      borderContrast: 20,
      borderColor: '#222222',
      accentPrimary: '#58A6FF',
      accentSecondary: '#BC8CFF',
      curvePreset: 'crushed-shadows',
      curvePoints: [{ x: 0, y: 0 }, { x: 64, y: 5 }, { x: 128, y: 40 }, { x: 255, y: 255 }]
    }),

    'soft-gray': createTemplate({
      id: 'soft-gray',
      name: 'Soft Gray',
      description: 'Dark gray background, off-white text — reduced eye strain vs. true black',
      author: 'Zolfah',
      category: 'reading',
      isBuiltIn: true,
      bgDarkness: 80,
      bgColor: '#1E1E2E',
      textColor: '#CDD6F4',
      textBrightness: 82,
      linkColorUnvisited: '#89B4FA',
      linkColorVisited: '#CBA6F7',
      borderContrast: 25,
      borderColor: '#313244',
      accentPrimary: '#89B4FA',
      accentSecondary: '#CBA6F7',
      warmthShift: 5
    }),

    'sepia-night': createTemplate({
      id: 'sepia-night',
      name: 'Sepia Night',
      description: 'Warm brown/tan tones — reading-focused, minimal blue light',
      author: 'Zolfah',
      category: 'reading',
      isBuiltIn: true,
      bgDarkness: 78,
      bgColor: '#1C1410',
      textColor: '#E8D5B7',
      textBrightness: 80,
      linkColorUnvisited: '#D4A574',
      linkColorVisited: '#B8956A',
      borderContrast: 22,
      borderColor: '#3D2E1F',
      accentPrimary: '#D4A574',
      accentSecondary: '#B8956A',
      accentSuccess: '#7CB342',
      accentWarning: '#FFB74D',
      accentError: '#E57373',
      warmthShift: 35,
      curvePreset: 'flat',
      curvePoints: [{ x: 0, y: 10 }, { x: 128, y: 110 }, { x: 255, y: 230 }]
    }),

    'solarized-dark': createTemplate({
      id: 'solarized-dark',
      name: 'Solarized Dark',
      description: 'Based on the popular Solarized color scheme, muted accent colors',
      author: 'Zolfah',
      category: 'coding',
      isBuiltIn: true,
      bgDarkness: 75,
      bgColor: '#002B36',
      textColor: '#839496',
      textBrightness: 70,
      linkColorUnvisited: '#268BD2',
      linkColorVisited: '#6C71C4',
      borderContrast: 20,
      borderColor: '#073642',
      accentPrimary: '#268BD2',
      accentSecondary: '#2AA198',
      accentSuccess: '#859900',
      accentWarning: '#B58900',
      accentError: '#DC322F',
      warmthShift: 10
    }),

    'paper-reverse': createTemplate({
      id: 'paper-reverse',
      name: 'Paper Reverse',
      description: 'Mimics inverted paper/ink aesthetic, high readability for text-heavy sites',
      author: 'Zolfah',
      category: 'reading',
      isBuiltIn: true,
      bgDarkness: 82,
      bgColor: '#1A1A1A',
      textColor: '#F5F5DC',
      textBrightness: 88,
      linkColorUnvisited: '#7EB8DA',
      linkColorVisited: '#C4A0D0',
      borderContrast: 30,
      borderColor: '#3A3A3A',
      accentPrimary: '#7EB8DA',
      accentSecondary: '#C4A0D0',
      warmthShift: 8,
      curvePreset: 's-curve',
      curvePoints: [{ x: 0, y: 0 }, { x: 64, y: 30 }, { x: 192, y: 225 }, { x: 255, y: 255 }]
    }),

    'cyberpunk-neon': createTemplate({
      id: 'cyberpunk-neon',
      name: 'Cyberpunk Neon',
      description: 'Dark background with vivid neon accent colors for links/highlights',
      author: 'Zolfah',
      category: 'creative',
      isBuiltIn: true,
      bgDarkness: 92,
      bgColor: '#0A0A1A',
      textColor: '#E0E0FF',
      textBrightness: 90,
      linkColorUnvisited: '#00FFFF',
      linkColorVisited: '#FF00FF',
      borderContrast: 35,
      borderColor: '#1A1A3A',
      accentPrimary: '#00FFFF',
      accentSecondary: '#FF00FF',
      accentSuccess: '#00FF41',
      accentWarning: '#FFD700',
      accentError: '#FF073A',
      saturationBoost: 20,
      curvePreset: 'crushed-shadows',
      curvePoints: [{ x: 0, y: 0 }, { x: 50, y: 2 }, { x: 128, y: 35 }, { x: 255, y: 255 }]
    }),

    'low-blue-light': createTemplate({
      id: 'low-blue-light',
      name: 'Low Blue Light',
      description: 'Warm-shifted palette across the board, optimized for evening use',
      author: 'Zolfah',
      category: 'health',
      isBuiltIn: true,
      bgDarkness: 80,
      bgColor: '#1A1510',
      textColor: '#E8DCC8',
      textBrightness: 78,
      linkColorUnvisited: '#D4A06A',
      linkColorVisited: '#C89060',
      borderContrast: 20,
      borderColor: '#2E2318',
      accentPrimary: '#D4A06A',
      accentSecondary: '#C89060',
      accentSuccess: '#8BC34A',
      accentWarning: '#FFB300',
      accentError: '#E57373',
      warmthShift: 45,
      curvePreset: 'flat',
      curvePoints: [{ x: 0, y: 15 }, { x: 128, y: 115 }, { x: 255, y: 225 }]
    })
  };

  // ─── Validation ─────────────────────────────────────────

  /**
   * Validate a template object
   * @returns {{ valid: boolean, errors: string[] }}
   */
  function validateTemplate(template) {
    const errors = [];

    if (!template) {
      return { valid: false, errors: ['Template is null or undefined'] };
    }

    // Required fields
    const requiredFields = ['id', 'name', 'bgDarkness', 'textColor', 'linkColorUnvisited'];
    for (const field of requiredFields) {
      if (template[field] === undefined || template[field] === null) {
        errors.push(`Missing required field: ${field}`);
      }
    }

    // Range validations
    if (typeof template.bgDarkness === 'number' && (template.bgDarkness < 0 || template.bgDarkness > 100)) {
      errors.push('bgDarkness must be between 0 and 100');
    }
    if (typeof template.textBrightness === 'number' && (template.textBrightness < 0 || template.textBrightness > 100)) {
      errors.push('textBrightness must be between 0 and 100');
    }
    if (typeof template.borderContrast === 'number' && (template.borderContrast < 0 || template.borderContrast > 100)) {
      errors.push('borderContrast must be between 0 and 100');
    }

    // Color format validation
    const colorFields = ['textColor', 'linkColorUnvisited', 'linkColorVisited', 'bgColor', 'borderColor'];
    for (const field of colorFields) {
      if (template[field] && !/^#[0-9a-fA-F]{6}$/.test(template[field])) {
        errors.push(`Invalid color format for ${field}: ${template[field]}`);
      }
    }

    // Image treatment
    const validTreatments = ['untouched', 'dimmed', 'inverted', 'grayscale'];
    if (template.imageTreatment && !validTreatments.includes(template.imageTreatment)) {
      errors.push(`Invalid imageTreatment: ${template.imageTreatment}`);
    }

    // Curve points
    if (template.curvePoints) {
      if (!Array.isArray(template.curvePoints)) {
        errors.push('curvePoints must be an array');
      } else if (template.curvePoints.length < 2 || template.curvePoints.length > 5) {
        errors.push('curvePoints must have 2-5 points');
      } else {
        for (const point of template.curvePoints) {
          if (typeof point.x !== 'number' || typeof point.y !== 'number') {
            errors.push('Each curve point must have numeric x and y values');
            break;
          }
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * Get a built-in template by ID
   */
  function getBuiltInTemplate(id) {
    return BUILT_IN_TEMPLATES[id] || null;
  }

  /**
   * Get all built-in templates
   */
  function getAllBuiltInTemplates() {
    return { ...BUILT_IN_TEMPLATES };
  }

  /**
   * Get template IDs list for cycling
   */
  function getBuiltInTemplateIds() {
    return Object.keys(BUILT_IN_TEMPLATES);
  }

  /**
   * Clone a template for customization
   */
  function cloneTemplate(template, newName) {
    return {
      ...template,
      id: 'custom_' + Date.now(),
      name: newName || `${template.name} (Custom)`,
      isBuiltIn: false,
      author: 'User',
      createdAt: Date.now()
    };
  }

  /**
   * Convert template to shareable JSON string
   */
  function templateToShareable(template) {
    const shareable = { ...template };
    delete shareable._lastModified;
    return JSON.stringify(shareable, null, 2);
  }

  /**
   * Parse a shareable JSON string to template
   */
  function shareableToTemplate(jsonStr) {
    try {
      const parsed = JSON.parse(jsonStr);
      const validation = validateTemplate(parsed);
      if (!validation.valid) {
        return { template: null, errors: validation.errors };
      }
      return { template: parsed, errors: [] };
    } catch (err) {
      return { template: null, errors: [`Invalid JSON: ${err.message}`] };
    }
  }

  // ─── Public API ──────────────────────────────────────────

  return {
    TEMPLATE_SCHEMA_VERSION,
    BUILT_IN_TEMPLATES,
    createTemplate,
    validateTemplate,
    getBuiltInTemplate,
    getAllBuiltInTemplates,
    getBuiltInTemplateIds,
    cloneTemplate,
    templateToShareable,
    shareableToTemplate
  };
})();

if (typeof window !== 'undefined') {
  window.ZoTemplateSchema = ZoTemplateSchema;
}
