class BackgroundService {
  constructor() {
    this.initialize();
  }

  private initialize(): void {
    // Handle extension installation
    chrome.runtime.onInstalled.addListener(() => {
      this.setDefaultSettings();
    });

    // Handle messages from popup and content scripts
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      this.handleMessage(message, sender, sendResponse);
      return true;
    });
  }

  private async setDefaultSettings(): Promise<void> {
    try {
      const settings = {
        isActive: false,
        intensity: 50,
        autoApply: false
      };
      
      await chrome.storage.sync.set(settings);
    } catch (error) {
      console.error('Failed to set default settings:', error);
    }
  }

  private async handleMessage(message: any, sender: any, sendResponse: any): Promise<void> {
    try {
      switch (message.type) {
        case 'GET_SETTINGS':
          const settings = await chrome.storage.sync.get(['isActive', 'intensity', 'autoApply']);
          sendResponse({ settings });
          break;

        default:
          sendResponse({ error: 'Unknown message type' });
      }
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({ error: error.message });
    }
  }
}

// Initialize background service
new BackgroundService();