import type { BionicSettings, ReadingStats } from '../types/index.js';
import { DEFAULT_SETTINGS } from '../types/index.js';
import { Logger } from './logger.js';
import { Validator, ValidationError } from './validator.js';

export class StorageManager {
  private static instance: StorageManager;
  private cache = new Map<string, any>();
  private logger = Logger.getInstance();

  private constructor() {
    this.logger.info('StorageManager', 'Initializing storage manager');
  }

  public static getInstance(): StorageManager {
    if (!StorageManager.instance) {
      StorageManager.instance = new StorageManager();
    }
    return StorageManager.instance;
  }

  public async getSettings(): Promise<BionicSettings> {
    const cached = this.cache.get('settings');
    if (cached) {
      this.logger.debug('StorageManager', 'Returning cached settings');
      return cached;
    }

    try {
      this.logger.debug('StorageManager', 'Loading settings from storage');
      const result = await chrome.storage.sync.get('settings');

      let settings: BionicSettings;
      if (result.settings) {
        // Validate and merge with defaults
        try {
          settings = Validator.validateSettings({ ...DEFAULT_SETTINGS, ...result.settings });
        } catch (error) {
          this.logger.warn('StorageManager', 'Invalid settings found, using defaults', { error });
          settings = DEFAULT_SETTINGS;
        }
      } else {
        settings = DEFAULT_SETTINGS;
      }

      this.cache.set('settings', settings);
      this.logger.info('StorageManager', 'Settings loaded successfully');
      return settings;
    } catch (error) {
      this.logger.error('StorageManager', 'Failed to load settings', error as Error);
      return DEFAULT_SETTINGS;
    }
  }

  public async saveSettings(settings: Partial<BionicSettings>): Promise<void> {
    try {
      this.logger.debug('StorageManager', 'Saving settings', {
        settingsKeys: Object.keys(settings),
      });

      // Validate settings before saving
      const validatedSettings = Validator.validateSettings(settings);
      const currentSettings = await this.getSettings();
      const newSettings = { ...currentSettings, ...validatedSettings };

      await chrome.storage.sync.set({ settings: newSettings });
      this.cache.set('settings', newSettings);

      this.logger.info('StorageManager', 'Settings saved successfully');

      // Notify other parts of the extension about settings change
      try {
        await chrome.runtime.sendMessage({ type: 'SETTINGS_UPDATED', settings: newSettings });
      } catch (messageError) {
        // Message sending might fail if no listeners, this is not critical
        this.logger.debug('StorageManager', 'Failed to send settings update message', {
          error: messageError,
        });
      }
    } catch (error) {
      if (error instanceof ValidationError) {
        this.logger.warn('StorageManager', 'Settings validation failed', error);
        throw error;
      }
      this.logger.error('StorageManager', 'Failed to save settings', error as Error);
      throw error;
    }
  }

  public async getReadingStats(): Promise<ReadingStats> {
    const cached = this.cache.get('stats');
    if (cached) {
      return cached;
    }

    try {
      const result = await chrome.storage.local.get('readingStats');
      const stats = result.readingStats || {
        wordsProcessed: 0,
        timeSpent: 0,
        pagesRead: 0,
        averageReadingSpeed: 0,
        lastSession: new Date(),
      };
      this.cache.set('stats', stats);
      return stats;
    } catch (error) {
      console.error('Failed to load reading stats:', error);
      return {
        wordsProcessed: 0,
        timeSpent: 0,
        pagesRead: 0,
        averageReadingSpeed: 0,
        lastSession: new Date(),
      };
    }
  }

  public async updateReadingStats(update: Partial<ReadingStats>): Promise<void> {
    try {
      const currentStats = await this.getReadingStats();
      const newStats = { ...currentStats, ...update, lastSession: new Date() };

      await chrome.storage.local.set({ readingStats: newStats });
      this.cache.set('stats', newStats);
    } catch (error) {
      console.error('Failed to update reading stats:', error);
    }
  }

  public async isUrlExcluded(url: string): Promise<boolean> {
    try {
      const settings = await this.getSettings();
      return settings.excludedPatterns.some((pattern) => {
        try {
          return new RegExp(pattern).test(url);
        } catch {
          return url.includes(pattern);
        }
      });
    } catch (error) {
      console.error('Failed to check URL exclusion:', error);
      return false;
    }
  }

  public async addExcludedPattern(pattern: string): Promise<void> {
    try {
      const settings = await this.getSettings();
      if (!settings.excludedPatterns.includes(pattern)) {
        settings.excludedPatterns.push(pattern);
        await this.saveSettings({ excludedPatterns: settings.excludedPatterns });
      }
    } catch (error) {
      console.error('Failed to add excluded pattern:', error);
      throw error;
    }
  }

  public async removeExcludedPattern(pattern: string): Promise<void> {
    try {
      const settings = await this.getSettings();
      const index = settings.excludedPatterns.indexOf(pattern);
      if (index > -1) {
        settings.excludedPatterns.splice(index, 1);
        await this.saveSettings({ excludedPatterns: settings.excludedPatterns });
      }
    } catch (error) {
      console.error('Failed to remove excluded pattern:', error);
      throw error;
    }
  }

  public async exportSettings(): Promise<string> {
    try {
      const settings = await this.getSettings();
      const stats = await this.getReadingStats();
      return JSON.stringify({ settings, stats }, null, 2);
    } catch (error) {
      console.error('Failed to export settings:', error);
      throw error;
    }
  }

  public async importSettings(data: string): Promise<void> {
    try {
      const parsed = JSON.parse(data);
      if (parsed.settings) {
        await this.saveSettings(parsed.settings);
      }
      if (parsed.stats) {
        await this.updateReadingStats(parsed.stats);
      }
    } catch (error) {
      console.error('Failed to import settings:', error);
      throw error;
    }
  }

  public clearCache(): void {
    this.cache.clear();
  }
}
