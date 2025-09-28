import { TextProcessor } from './utils/text-processor.js';

class ContentScript {
  private processor: TextProcessor | null = null;
  private isActive = false;
  private originalContent = new Map<Element, string>();

  constructor() {
    this.initialize();
  }

  private async initialize(): Promise<void> {
    try {
      // Load settings
      const settings = await chrome.storage.sync.get(['intensity', 'autoApply']);
      this.processor = new TextProcessor({
        intensity: settings.intensity || 50,
        algorithm: '- 0 1 1 2 0.4'
      });

      // Setup message listener
      chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
        this.handleMessage(message, sender, sendResponse);
        return true;
      });

      // Auto-apply if enabled
      if (settings.autoApply) {
        await this.applyBionicReading();
      }
    } catch (error) {
      console.error('Failed to initialize content script:', error);
    }
  }

  private async handleMessage(message: any, sender: any, sendResponse: any): Promise<void> {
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
          await this.updateSettings(message.settings);
          sendResponse({ success: true });
          break;

        case 'GET_PAGE_INFO':
          const wordCount = this.getWordCount();
          sendResponse({ wordCount });
          break;

        default:
          sendResponse({ error: 'Unknown message type' });
      }
    } catch (error) {
      console.error('Error handling message:', error);
      sendResponse({ error: error.message });
    }
  }

  private async applyBionicReading(): Promise<void> {
    if (this.isActive || !this.processor) return;

    try {
      const textElements = this.getTextElements();
      
      for (const element of textElements) {
        if (!this.originalContent.has(element)) {
          this.originalContent.set(element, element.innerHTML);
        }
        
        const processedText = this.processor.processText(element.textContent || '');
        element.innerHTML = processedText;
      }
      
      this.isActive = true;
    } catch (error) {
      console.error('Failed to apply bionic reading:', error);
    }
  }

  private removeBionicReading(): void {
    if (!this.isActive) return;

    try {
      for (const [element, originalContent] of this.originalContent) {
        element.innerHTML = originalContent;
      }
      
      this.originalContent.clear();
      this.isActive = false;
    } catch (error) {
      console.error('Failed to remove bionic reading:', error);
    }
  }

  private async updateSettings(settings: any): Promise<void> {
    if (!this.processor) return;

    try {
      // Update processor settings
      if (settings.intensity !== undefined) {
        this.processor.updateConfig({ intensity: settings.intensity });
      }

      // Re-apply if active
      if (this.isActive) {
        this.removeBionicReading();
        await this.applyBionicReading();
      }
    } catch (error) {
      console.error('Failed to update settings:', error);
    }
  }

  private getTextElements(): Element[] {
    const selectors = [
      'p', 'div', 'span', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'li', 'td', 'th', 'blockquote', 'article', 'section'
    ];
    
    const elements: Element[] = [];
    
    for (const selector of selectors) {
      const found = document.querySelectorAll(selector);
      for (const element of found) {
        if (this.isValidTextElement(element)) {
          elements.push(element);
        }
      }
    }
    
    return elements;
  }

  private isValidTextElement(element: Element): boolean {
    const text = element.textContent?.trim() || '';
    if (text.length < 10) return false;
    
    // Skip if already processed
    if (element.querySelector('.bionic-highlight')) return false;
    
    // Skip if contains mostly non-text content
    const childElements = element.children.length;
    const textLength = text.length;
    if (childElements > 0 && textLength / childElements < 20) return false;
    
    return true;
  }

  private getWordCount(): number {
    const text = document.body.textContent || '';
    return text.trim().split(/\s+/).length;
  }
}

// Initialize content script
new ContentScript();