import { StorageManager } from './utils/storage.js';
import { Logger } from './utils/logger.js';
import { SecurityManager } from './utils/security.js';
import type { ReadingStats } from './types/index.js';

class BackgroundService {
  private storage = StorageManager.getInstance();
  private logger = Logger.getInstance();
  private security = SecurityManager.getInstance();
  private activeTabStates = new Map<number, boolean>();

  constructor() {
    this.logger.info('BackgroundService', 'Initializing background service');
    this.initializeExtension();
    this.setupEventListeners();
  }

  private async initializeExtension(): Promise<void> {
    // Initialize default settings on install
    chrome.runtime.onInstalled.addListener(async (details) => {
      if (details.reason === 'install') {
        console.log('Bionic Reader Enhanced installed');
        // Settings are initialized automatically by StorageManager
      } else if (details.reason === 'update') {
        console.log('Bionic Reader Enhanced updated');
        // Handle migration if needed
      }
    });

    // Setup context menu
    await this.setupContextMenu();
  }

  private setupEventListeners(): void {
    // Handle tab updates for auto-apply
    chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
      if (changeInfo.status === 'complete' && tab.url) {
        await this.handleTabComplete(tabId, tab.url);
      }
    });

    // Handle keyboard commands
    chrome.commands.onCommand.addListener(async (command) => {
      await this.handleCommand(command);
    });

    // Handle messages from content scripts and popup
    chrome.runtime.onMessage.addListener(
      (message: { type: string; [key: string]: unknown }, sender, sendResponse) => {
        this.handleMessage(message, sender, sendResponse);
        return true; // Keep message channel open for async response
      }
    );

    // Handle tab removal
    chrome.tabs.onRemoved.addListener((tabId) => {
      this.activeTabStates.delete(tabId);
    });
  }

  private async setupContextMenu(): Promise<void> {
    try {
      await chrome.contextMenus.removeAll();

      chrome.contextMenus.create({
        id: 'toggle-bionic',
        title: 'Toggle Bionic Reading',
        contexts: ['page', 'selection'],
      });

      chrome.contextMenus.create({
        id: 'bionic-settings',
        title: 'Bionic Reader Settings',
        contexts: ['page'],
      });

      chrome.contextMenus.onClicked.addListener(async (info, tab) => {
        if (!tab?.id) return;

        switch (info.menuItemId) {
          case 'toggle-bionic':
            await this.toggleBionicReading(tab.id);
            break;
          case 'bionic-settings':
            await chrome.runtime.openOptionsPage();
            break;
        }
      });
    } catch (error) {
      console.error('Failed to setup context menu:', error);
    }
  }

  private async handleTabComplete(tabId: number, url: string): Promise<void> {
    try {
      const settings = await this.storage.getSettings();

      if (settings.autoApply && !(await this.storage.isUrlExcluded(url))) {
        await this.applyBionicReading(tabId);
      }
    } catch (error) {
      console.error('Failed to handle tab complete:', error);
    }
  }

  private async handleCommand(command: string): Promise<void> {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) return;

      switch (command) {
        case 'toggle-bionify':
          await this.toggleBionicReading(tab.id);
          break;
        case 'toggle-auto-bionify':
          await this.toggleAutoApply();
          break;
        case 'increase-intensity':
          await this.adjustIntensity(10);
          break;
        case 'decrease-intensity':
          await this.adjustIntensity(-10);
          break;
      }
    } catch (error) {
      console.error('Failed to handle command:', error);
    }
  }

  private async handleMessage(
    message: { type: string; [key: string]: unknown },
    sender: chrome.runtime.MessageSender,
    sendResponse: (response?: { [key: string]: unknown }) => void
  ): Promise<void> {
    try {
      // Validate message origin and rate limit
      if (!this.security.checkRateLimit(`message_${sender.tab?.id || 'unknown'}`, 50, 60000)) {
        this.logger.warn('BackgroundService', 'Message rate limit exceeded', {
          sender: sender.tab?.url,
        });
        sendResponse({ error: 'Rate limit exceeded' });
        return;
      }

      // Validate message structure
      if (!message || typeof message.type !== 'string') {
        this.logger.warn('BackgroundService', 'Invalid message format', { message });
        sendResponse({ error: 'Invalid message format' });
        return;
      }

      this.logger.debug('BackgroundService', 'Handling message', {
        type: message.type,
        tabId: sender.tab?.id,
      });

      switch (message.type) {
        case 'GET_TAB_STATE':
          const tabId = sender.tab?.id;
          if (tabId) {
            sendResponse({ isActive: this.activeTabStates.get(tabId) || false });
          }
          break;

        case 'TOGGLE_BIONIC':
          if (sender.tab?.id) {
            const newState = await this.toggleBionicReading(sender.tab.id);
            sendResponse({ isActive: newState });
          }
          break;

        case 'GET_SETTINGS':
          const settings = await this.storage.getSettings();
          sendResponse({ settings });
          break;

        case 'UPDATE_STATS':
          await this.storage.updateReadingStats(message.stats as Partial<ReadingStats>);
          sendResponse({ success: true });
          break;

        case 'SETTINGS_UPDATED':
          // Broadcast settings update to all tabs
          const tabs = await chrome.tabs.query({});
          for (const tab of tabs) {
            if (tab.id && this.activeTabStates.get(tab.id)) {
              chrome.tabs
                .sendMessage(tab.id, {
                  type: 'SETTINGS_UPDATED',
                  settings: message.settings,
                })
                .catch(() => {
                  // Tab might not have content script loaded
                });
            }
          }
          break;

        default:
          console.warn('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Failed to handle message:', error);
      sendResponse({ error: (error as Error).message });
    }
  }

  private async toggleBionicReading(tabId: number): Promise<boolean> {
    try {
      const isCurrentlyActive = this.activeTabStates.get(tabId) || false;
      const newState = !isCurrentlyActive;

      await chrome.tabs.sendMessage(tabId, {
        type: newState ? 'APPLY_BIONIC' : 'REMOVE_BIONIC',
      });

      this.activeTabStates.set(tabId, newState);

      // Update badge
      await this.updateBadge(tabId, newState);

      return newState;
    } catch (error) {
      console.error('Failed to toggle bionic reading:', error);
      return false;
    }
  }

  private async applyBionicReading(tabId: number): Promise<void> {
    try {
      await chrome.tabs.sendMessage(tabId, { type: 'APPLY_BIONIC' });
      this.activeTabStates.set(tabId, true);
      await this.updateBadge(tabId, true);
    } catch (error) {
      console.error('Failed to apply bionic reading:', error);
    }
  }

  private async toggleAutoApply(): Promise<void> {
    try {
      const settings = await this.storage.getSettings();
      await this.storage.saveSettings({ autoApply: !settings.autoApply });
    } catch (error) {
      console.error('Failed to toggle auto apply:', error);
    }
  }

  private async adjustIntensity(delta: number): Promise<void> {
    try {
      const settings = await this.storage.getSettings();
      const newIntensity = Math.max(0, Math.min(100, settings.intensity + delta));

      if (newIntensity !== settings.intensity) {
        await this.storage.saveSettings({ intensity: newIntensity });

        // Show notification
        chrome.notifications.create({
          type: 'basic',
          iconUrl: 'icons/favicon-48.png',
          title: 'Bionic Reader',
          message: `Reading intensity: ${newIntensity}%`,
        });
      }
    } catch (error) {
      console.error('Failed to adjust intensity:', error);
    }
  }

  private async updateBadge(tabId: number, isActive: boolean): Promise<void> {
    try {
      await chrome.action.setBadgeText({
        tabId,
        text: isActive ? 'ON' : '',
      });

      await chrome.action.setBadgeBackgroundColor({
        tabId,
        color: isActive ? '#2563eb' : '#64748b',
      });
    } catch (error) {
      console.error('Failed to update badge:', error);
    }
  }
}

// Initialize the background service
new BackgroundService();
