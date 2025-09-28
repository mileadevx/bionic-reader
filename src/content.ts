import { TextProcessor } from './utils/text-processor.js';
import { StorageManager } from './utils/storage.js';
import { Logger } from './utils/logger.js';
import { ErrorHandler, ExtensionError, ErrorSeverity } from './utils/error-handler.js';
import { SecurityManager } from './utils/security.js';
import type { BionicSettings } from './types/index.js';

class ContentScript {
  private processor: TextProcessor | null = null;
  private storage = StorageManager.getInstance();
  private logger = Logger.getInstance();
  private errorHandler = ErrorHandler.getInstance();
  private security = SecurityManager.getInstance();
  private isActive = false;
  private startTime: number | null = null;
  private wordCount = 0;

  constructor() {
    this.logger.info('ContentScript', 'Initializing content script', { url: window.location.href });
    this.initialize();
  }

  private async initialize(): Promise<void> {
    await this.errorHandler.handleAsync(
      async () => {
        // Validate security context
        if (!this.security.validateContext()) {
          throw new ExtensionError(
            'Invalid security context',
            ErrorSeverity.HIGH,
            { component: 'ContentScript', action: 'initialize' },
            false
          );
        }

        // Load settings and create processor
        const settings = await this.storage.getSettings();
        this.processor = new TextProcessor(settings);

        // Setup message listener with error handling
        chrome.runtime.onMessage.addListener(
          this.errorHandler.wrapFunction(
            (message: { type: string; [key: string]: unknown }, sender, sendResponse) => {
              this.handleMessage(message, sender, sendResponse);
              return true;
            },
            { component: 'ContentScript', action: 'messageListener' }
          )
        );

        // Check if we should auto-apply
        const tabState = (await chrome.runtime.sendMessage({ type: 'GET_TAB_STATE' })) as {
          isActive?: boolean;
        };
        if (tabState?.isActive) {
          await this.applyBionicReading();
        }

        // Setup performance monitoring
        this.setupPerformanceMonitoring();

        this.logger.info('ContentScript', 'Content script initialized successfully');
      },
      { component: 'ContentScript', action: 'initialize' }
    );
  }

  private async handleMessage(
    message: { type: string; [key: string]: unknown },
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response?: { [key: string]: unknown }) => void
  ): Promise<void> {
    try {
      switch (message.type) {
        case 'APPLY_BIONIC':
          await this.applyBionicReading();
          sendResponse({ success: true });
          break;

        case 'REMOVE_BIONIC':
          this.removeBionicReading();
          sendResponse({ success: true });
          break;

        case 'SETTINGS_UPDATED':
          await this.updateSettings(message.settings as BionicSettings);
          sendResponse({ success: true });
          break;

        case 'GET_PAGE_INFO':
          const info = this.getPageInfo();
          sendResponse(info);
          break;

        default:
          console.warn('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Failed to handle message:', error);
      sendResponse({ error: (error as Error).message });
    }
  }

  private async applyBionicReading(): Promise<void> {
    if (this.isActive || !this.processor) {
      return;
    }

    try {
      this.isActive = true;
      this.startTime = Date.now();
      this.wordCount = this.countWords();

      // Apply bionic reading with performance monitoring
      const startProcessing = performance.now();
      this.processor.processPage();
      const processingTime = performance.now() - startProcessing;

      console.log(`Bionic reading applied in ${processingTime.toFixed(2)}ms`);

      // Update reading stats
      await this.updateReadingStats();
    } catch (error) {
      console.error('Failed to apply bionic reading:', error);
      this.isActive = false;
    }
  }

  private removeBionicReading(): void {
    if (!this.isActive || !this.processor) {
      return;
    }

    try {
      this.processor.revertPage();
      this.isActive = false;

      // Record session time
      if (this.startTime) {
        const sessionTime = Date.now() - this.startTime;
        this.recordSession(sessionTime);
      }
    } catch (error) {
      console.error('Failed to remove bionic reading:', error);
    }
  }

  private async updateSettings(newSettings: BionicSettings): Promise<void> {
    if (!this.processor) {
      return;
    }

    try {
      this.processor.updateSettings(newSettings);

      // Re-apply if currently active
      if (this.isActive) {
        this.processor.revertPage();
        this.processor.processPage();
      }
    } catch (error) {
      console.error('Failed to update settings:', error);
    }
  }

  private getPageInfo(): any {
    return {
      url: window.location.href,
      title: document.title,
      wordCount: this.countWords(),
      isActive: this.isActive,
      readingTime: this.estimateReadingTime(),
      language: document.documentElement.lang || 'en',
    };
  }

  private countWords(): number {
    const text = document.body.textContent || '';
    return text
      .trim()
      .split(/\s+/)
      .filter((word) => word.length > 0).length;
  }

  private estimateReadingTime(): number {
    const wordsPerMinute = 200; // Average reading speed
    return Math.ceil(this.wordCount / wordsPerMinute);
  }

  private async updateReadingStats(): Promise<void> {
    try {
      await chrome.runtime.sendMessage({
        type: 'UPDATE_STATS',
        stats: {
          pagesRead: 1,
          wordsProcessed: this.wordCount,
        },
      });
    } catch (error) {
      console.error('Failed to update reading stats:', error);
    }
  }

  private async recordSession(sessionTime: number): Promise<void> {
    try {
      const readingSpeed = this.wordCount / (sessionTime / 60000); // words per minute

      await chrome.runtime.sendMessage({
        type: 'UPDATE_STATS',
        stats: {
          timeSpent: sessionTime,
          averageReadingSpeed: readingSpeed,
        },
      });
    } catch (error) {
      console.error('Failed to record session:', error);
    }
  }

  private setupPerformanceMonitoring(): void {
    // Monitor page visibility changes
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.isActive && this.startTime) {
        const sessionTime = Date.now() - this.startTime;
        this.recordSession(sessionTime);
      } else if (!document.hidden && this.isActive) {
        this.startTime = Date.now();
      }
    });

    // Monitor page unload
    window.addEventListener('beforeunload', () => {
      if (this.isActive && this.startTime) {
        const sessionTime = Date.now() - this.startTime;
        this.recordSession(sessionTime);
      }
    });
  }
}

// Initialize content script when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => new ContentScript());
} else {
  new ContentScript();
}
