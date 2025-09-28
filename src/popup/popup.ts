import { StorageManager } from '../utils/storage.js';
import { Logger } from '../utils/logger.js';
import { ErrorHandler, ExtensionError, ErrorSeverity } from '../utils/error-handler.js';
import { SecurityManager } from '../utils/security.js';
import { Validator } from '../utils/validator.js';
import type { BionicSettings, ReadingStats } from '../types/index.js';

class PopupController {
  private storage = StorageManager.getInstance();
  private logger = Logger.getInstance();
  private errorHandler = ErrorHandler.getInstance();
  private security = SecurityManager.getInstance();
  private settings: BionicSettings | null = null;
  private stats: ReadingStats | null = null;
  private currentTab: chrome.tabs.Tab | null = null;

  constructor() {
    this.logger.info('PopupController', 'Initializing popup controller');
    this.initialize();
  }

  private async initialize(): Promise<void> {
    await this.errorHandler.handleAsync(
      async () => {
        // Validate security context
        if (!this.security.validateContext()) {
          throw new ExtensionError(
            'Invalid popup security context',
            ErrorSeverity.HIGH,
            { component: 'PopupController', action: 'initialize' },
            false
          );
        }

        // Load current tab info
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        this.currentTab = tab;

        if (!tab) {
          throw new ExtensionError('No active tab found', ErrorSeverity.MEDIUM, {
            component: 'PopupController',
            action: 'initialize',
          });
        }

        // Validate tab URL
        if (tab.url && !Validator.validateURL(tab.url)) {
          this.logger.warn('PopupController', 'Invalid tab URL detected', { url: tab.url });
        }

        // Load settings and stats
        [this.settings, this.stats] = await Promise.all([
          this.storage.getSettings(),
          this.storage.getReadingStats(),
        ]);

        // Setup UI with error handling
        this.setupEventListeners();
        await this.updateUI();
        await this.loadPageInfo();

        this.logger.info('PopupController', 'Popup initialized successfully');
      },
      { component: 'PopupController', action: 'initialize' }
    );
  }

  private setupEventListeners(): void {
    // Main toggle button
    const toggleBtn = document.getElementById('toggle-btn') as HTMLButtonElement;
    toggleBtn?.addEventListener('click', () => this.toggleBionicReading());

    // Auto-apply toggle
    const autoToggle = document.getElementById('auto-toggle') as HTMLInputElement;
    autoToggle?.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      this.updateSetting('autoApply', target.checked);
    });

    // Intensity slider
    const intensitySlider = document.getElementById('intensity-slider') as HTMLInputElement;
    const intensityValue = document.getElementById('intensity-value') as HTMLSpanElement;
    intensitySlider?.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      const value = parseInt(target.value);
      intensityValue.textContent = `${value}%`;
      this.updateSetting('intensity', value);
    });

    // Reading speed selector
    const speedSelect = document.getElementById('reading-speed') as HTMLSelectElement;
    speedSelect?.addEventListener('change', (e) => {
      const target = e.target as HTMLSelectElement;
      this.updateSetting('readingSpeed', target.value as any);
    });

    // Color scheme selector
    const colorSchemeSelect = document.getElementById('color-scheme') as HTMLSelectElement;
    colorSchemeSelect?.addEventListener('change', (e) => {
      const target = e.target as HTMLSelectElement;
      this.updateSetting('colorScheme', target.value as 'light' | 'dark' | 'auto');
    });

    // Font size slider
    const fontSizeSlider = document.getElementById('font-size-slider') as HTMLInputElement;
    const fontSizeValue = document.getElementById('font-size-value') as HTMLSpanElement;
    fontSizeSlider?.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      const value = parseInt(target.value);
      fontSizeValue.textContent = `${value}px`;
      this.updateSetting('fontSize', value);
    });

    // Exclude current site
    const excludeBtn = document.getElementById('exclude-site-btn') as HTMLButtonElement;
    excludeBtn?.addEventListener('click', () => this.toggleSiteExclusion());

    // Advanced settings button
    const advancedBtn = document.getElementById('advanced-btn') as HTMLButtonElement;
    advancedBtn?.addEventListener('click', () => this.toggleAdvancedSettings());

    // Algorithm input
    const algorithmInput = document.getElementById('algorithm-input') as HTMLInputElement;
    algorithmInput?.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      this.updateSetting('algorithm', target.value);
    });

    // Custom styles
    const highlightStyleInput = document.getElementById('highlight-style') as HTMLTextAreaElement;
    const restStyleInput = document.getElementById('rest-style') as HTMLTextAreaElement;

    highlightStyleInput?.addEventListener('input', (e) => {
      const target = e.target as HTMLTextAreaElement;
      this.updateSetting('highlightStyle', target.value);
    });

    restStyleInput?.addEventListener('input', (e) => {
      const target = e.target as HTMLTextAreaElement;
      this.updateSetting('restStyle', target.value);
    });

    // Reset button
    const resetBtn = document.getElementById('reset-btn') as HTMLButtonElement;
    resetBtn?.addEventListener('click', () => this.resetSettings());

    // Export/Import buttons
    const exportBtn = document.getElementById('export-btn') as HTMLButtonElement;
    const importBtn = document.getElementById('import-btn') as HTMLButtonElement;
    const importFile = document.getElementById('import-file') as HTMLInputElement;

    exportBtn?.addEventListener('click', () => this.exportSettings());
    importBtn?.addEventListener('click', () => importFile?.click());
    importFile?.addEventListener('change', (e) => this.importSettings(e));
  }

  private async updateUI(): Promise<void> {
    if (!this.settings || !this.stats) return;

    // Update toggle button
    const toggleBtn = document.getElementById('toggle-btn') as HTMLButtonElement;
    const tabState = await this.getTabState();
    if (toggleBtn) {
      toggleBtn.textContent = tabState ? '🔵 Disable Bionic Reading' : '⚪ Enable Bionic Reading';
      toggleBtn.className = tabState ? 'btn-active' : 'btn-inactive';
    }

    // Update auto-apply toggle
    const autoToggle = document.getElementById('auto-toggle') as HTMLInputElement;
    if (autoToggle) autoToggle.checked = this.settings.autoApply;

    // Update intensity slider
    const intensitySlider = document.getElementById('intensity-slider') as HTMLInputElement;
    const intensityValue = document.getElementById('intensity-value') as HTMLSpanElement;
    if (intensitySlider) intensitySlider.value = this.settings.intensity.toString();
    if (intensityValue) intensityValue.textContent = `${this.settings.intensity}%`;

    // Update reading speed
    const speedSelect = document.getElementById('reading-speed') as HTMLSelectElement;
    if (speedSelect) speedSelect.value = this.settings.readingSpeed;

    // Update color scheme
    const colorSchemeSelect = document.getElementById('color-scheme') as HTMLSelectElement;
    if (colorSchemeSelect) colorSchemeSelect.value = this.settings.colorScheme;

    // Update font size
    const fontSizeSlider = document.getElementById('font-size-slider') as HTMLInputElement;
    const fontSizeValue = document.getElementById('font-size-value') as HTMLSpanElement;
    if (fontSizeSlider) fontSizeSlider.value = this.settings.fontSize.toString();
    if (fontSizeValue) fontSizeValue.textContent = `${this.settings.fontSize}px`;

    // Update algorithm input
    const algorithmInput = document.getElementById('algorithm-input') as HTMLInputElement;
    if (algorithmInput) algorithmInput.value = this.settings.algorithm;

    // Update custom styles
    const highlightStyleInput = document.getElementById('highlight-style') as HTMLTextAreaElement;
    const restStyleInput = document.getElementById('rest-style') as HTMLTextAreaElement;
    if (highlightStyleInput) highlightStyleInput.value = this.settings.highlightStyle;
    if (restStyleInput) restStyleInput.value = this.settings.restStyle;

    // Update stats
    this.updateStatsDisplay();

    // Update exclude button
    await this.updateExcludeButton();
  }

  private updateStatsDisplay(): void {
    if (!this.stats) return;

    const elements = {
      'pages-read': this.stats.pagesRead,
      'words-processed': this.stats.wordsProcessed.toLocaleString(),
      'time-spent': this.formatTime(this.stats.timeSpent),
      'reading-speed': `${Math.round(this.stats.averageReadingSpeed)} WPM`,
    };

    Object.entries(elements).forEach(([id, value]) => {
      const element = document.getElementById(id);
      if (element) element.textContent = value.toString();
    });
  }

  private async loadPageInfo(): Promise<void> {
    if (!this.currentTab?.id) return;

    try {
      const pageInfo = await chrome.tabs.sendMessage(this.currentTab.id, {
        type: 'GET_PAGE_INFO',
      });

      if (pageInfo) {
        const elements = {
          'page-title': pageInfo.title,
          'page-words': pageInfo.wordCount.toLocaleString(),
          'reading-time': `${pageInfo.readingTime} min`,
        };

        Object.entries(elements).forEach(([id, value]) => {
          const element = document.getElementById(id);
          if (element) element.textContent = value;
        });
      }
    } catch (error) {
      console.error('Failed to load page info:', error);
    }
  }

  private async toggleBionicReading(): Promise<void> {
    if (!this.currentTab?.id) return;

    try {
      const result = await chrome.runtime.sendMessage({ type: 'TOGGLE_BIONIC' });
      if (result) {
        this.updateUI();
      }
    } catch (error) {
      console.error('Failed to toggle bionic reading:', error);
    }
  }

  private async updateSetting(key: keyof BionicSettings, value: unknown): Promise<void> {
    if (!this.settings) return;

    try {
      (this.settings as any)[key] = value;
      await this.storage.saveSettings({ [key]: value });
    } catch (error) {
      console.error('Failed to update setting:', error);
    }
  }

  private async toggleSiteExclusion(): Promise<void> {
    if (!this.currentTab?.url) return;

    try {
      const url = new URL(this.currentTab.url);
      const pattern = url.hostname;
      const isExcluded = await this.storage.isUrlExcluded(this.currentTab.url);

      if (isExcluded) {
        await this.storage.removeExcludedPattern(pattern);
      } else {
        await this.storage.addExcludedPattern(pattern);
      }

      await this.updateExcludeButton();
    } catch (error) {
      console.error('Failed to toggle site exclusion:', error);
    }
  }

  private async updateExcludeButton(): Promise<void> {
    const excludeBtn = document.getElementById('exclude-site-btn') as HTMLButtonElement;
    if (!excludeBtn || !this.currentTab?.url) return;

    try {
      const isExcluded = await this.storage.isUrlExcluded(this.currentTab.url);
      excludeBtn.textContent = isExcluded ? '✅ Site Excluded' : '❌ Exclude Site';
      excludeBtn.className = isExcluded ? 'btn-excluded' : 'btn-normal';
    } catch (error) {
      console.error('Failed to update exclude button:', error);
    }
  }

  private toggleAdvancedSettings(): void {
    const advancedSection = document.getElementById('advanced-settings');
    const advancedBtn = document.getElementById('advanced-btn') as HTMLButtonElement;

    if (advancedSection) {
      const isHidden = advancedSection.style.display === 'none';
      advancedSection.style.display = isHidden ? 'block' : 'none';
      if (advancedBtn) {
        advancedBtn.textContent = isHidden ? '🔼 Hide Advanced' : '🔽 Show Advanced';
      }
    }
  }

  private async resetSettings(): Promise<void> {
    try {
      await chrome.storage.sync.clear();
      this.settings = await this.storage.getSettings();
      this.updateUI();
    } catch (error) {
      console.error('Failed to reset settings:', error);
    }
  }

  private async exportSettings(): Promise<void> {
    try {
      const data = await this.storage.exportSettings();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = url;
      a.download = 'bionic-reader-settings.json';
      a.click();

      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to export settings:', error);
    }
  }

  private async importSettings(event: Event): Promise<void> {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      await this.storage.importSettings(text);
      this.settings = await this.storage.getSettings();
      this.stats = await this.storage.getReadingStats();
      this.updateUI();
    } catch (error) {
      console.error('Failed to import settings:', error);
      alert('Failed to import settings. Please check the file format.');
    }
  }

  private async getTabState(): Promise<boolean> {
    if (!this.currentTab?.id) return false;

    try {
      const result = await chrome.runtime.sendMessage({ type: 'GET_TAB_STATE' });
      return result?.isActive || false;
    } catch (error) {
      return false;
    }
  }

  private formatTime(milliseconds: number): string {
    const minutes = Math.floor(milliseconds / 60000);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) {
      return `${hours}h ${minutes % 60}m`;
    }
    return `${minutes}m`;
  }
}

// Initialize popup when DOM is ready
document.addEventListener('DOMContentLoaded', () => new PopupController());
