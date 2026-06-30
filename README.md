# Zolfah — Custom Dark Mode Chrome Extension

<div align="center">
  <img src="assets/icons/icon-master.svg" width="128" height="128" alt="Zolfah Logo" />
  <p><em>The ultimate dark mode experience — layered controls, contrast curves, smart theming, and accessibility-first design.</em></p>
</div>

---

## 🌟 Introduction

**Zolfah** is a state-of-the-art Chrome Extension (Manifest V3) designed to revolutionize how you view the web. Unlike basic dark mode extensions that apply a single generic filter, Zolfah offers **layered, per-property visual tuning**, **contrast curve editing**, and **context-aware page adaptation** to keep reading comfortable and accessible under any lighting condition.

---

## ✨ Features

### 🎨 1. Core Dark Mode Engine
*   **Independent Property Controls**: Customize background darkness (0-100%), text brightness, link colors (separate visited/unvisited), and border/divider contrast.
*   **Selective Content Preservation**: Preserve image, video, and canvas elements. Dim, grayscale, or invert media independently without breaking layout readability.
*   **Dynamic MutationObserver**: Fully compatible with Single Page Applications (SPAs) and infinite scrolling—re-evaluates styling seamlessly as content loads.

### 📐 2. Contrast Curve Editor
*   **Cubic Spline Interpolation**: Graphically edit the lightness transformation curves.
*   **Presets**: Choose from 4 built-in presets: **Linear**, **S-Curve (Enhanced Contrast)**, **Flat (Low Contrast)**, and **Crushed Shadows (Extra Dark)**.
*   **Dynamic Lookup Tables (LUTs)**: Generates high-performance mapping vectors for instant CSS engine updates.

### 🔍 3. Element Picker & Exclusions
*   **Shadow DOM Overlay**: Visually pick page elements with zero page-style interference.
*   **Robust Selector Generator**: Automatically generates stable CSS selectors (matching IDs, data attributes, or nth-child selectors).
*   **Custom Overrides**: Exclude individual elements from dark mode or override their styling using local palettes.

### 🎭 4. Template & Rules System
*   **7 Curated Themes**: Slate, Slate Blue, Emerald, Midnight Purple, Slate Green, Crimson, and Amber.
*   **Site-Category Rules**: Set default templates for domain pattern lists (e.g., `*.gov`, `*.edu`) or category tags.
*   **Auto-Suggested Themes**: Sampler engine extracts brand palettes from pages to dynamically suggest matching dark themes.

### 🌙 5. Smart & Adaptive Features
*   **Time-of-Day Transitions**: Seamlessly transition from light to dark or apply warmer hues according to your sunset times.
*   **Eye Strain Protection**: Monitors active session times and gradually shifts screen warmth past user-defined thresholds.
*   **Reading Mode**: Reader heuristics isolates the main article area, centers layout, improves line spacing, and dims background elements.

### ♿ 6. Accessibility Accommodations
*   **WCAG Contrast Checker**: Calculates live contrast ratios in the popup, verifying AA/AAA compliance with single-click contrast fixing.
*   **CVD Simulation**: Built-in SVG filters simulating Protanopia, Deuteranopia, and Tritanopia color-blindness conditions.
*   **Dyslexia Font Support**: WOFF2-based OpenDyslexic font integration with letter-spacing and line-height sliders.

---

## 📂 Project Architecture

```
extension/
├── manifest.json              # Manifest V3 configurations
├── assets/                    
│   ├── icons/                 # Logo assets (SVG/PNG)
│   └── fonts/                 # OpenDyslexic local font file
├── background/                
│   └── service-worker.js      # Message router & alarms coordinator
├── content/                   
│   ├── content.js             # Entry-point script
│   ├── dark-engine.js         # Injected CSS injection engine
│   ├── element-picker.js      # Element picker shadow overlay
│   ├── hud.js                 # Floating quick-adjust panel
│   ├── reading-mode.js        # Article layout adjustment engine
│   └── split-preview.js       # Before/after comparison engine
├── lib/                       
│   ├── color-utils.js         # Color math, hex, rgb, and HSL conversions
│   ├── cvd-simulation.js      # SVG matrix deficiency filters
│   ├── palette-extractor.js   # Dynamic site-palette extractor
│   ├── selector-generator.js  # Stable CSS selector matches
│   ├── spline.js              # Spline calculations for contrast curves
│   └── storage.js             # Data validation and local sync
├── options/                   
│   ├── options.html           # Settings dashboard HTML
│   ├── options.css            # Settings dashboard styling
│   └── options.js             # Settings dashboard logic
└── popup/                     
    ├── popup.html             # Extension popup UI
    ├── popup.css              # Glassmorphism dark layout
    └── popup.js               # Control binding and canvas curve editor
```

---

## 🚀 Installation & Developer Setup

1.  **Clone the Repository**:
    ```bash
    git clone https://github.com/asseelo2000/Zolfah-Dark-Mode-Extension.git
    cd Zolfah-Dark-Mode-Extension
    ```
2.  **Load in Google Chrome**:
    *   Open Chrome and go to `chrome://extensions/`.
    *   Enable **Developer mode** (top-right corner).
    *   Click **Load unpacked** (top-left corner).
    *   Select the root project directory containing `manifest.json`.

---

## ⌨️ Default Keyboard Shortcuts

| Shortcut | Description | Default Key |
| :--- | :--- | :--- |
| **Toggle Dark Mode** | Switch Zolfah engine on/off globally | `Alt + D` |
| **Cycle Templates** | Cycle through the 7 curated themes | `Alt + T` |
| **Element Picker** | Activate point-and-click overlay | `Alt + P` |
| **Reading Mode** | Toggle focus reading layout | `Alt + R` |

---

## 🔒 Security & Privacy

*   **Zero Remote Scripts**: Fully compliant with Manifest V3. No scripts or tracking pixels are fetched from external servers.
*   **Secure Storage**: Local configurations, snapshots, and site exclusions are securely persisted via `chrome.storage.local`.
*   **Chrome Sync**: Supports syncing light UI settings and user preferences via `chrome.storage.sync` with automatic overflow protection.
