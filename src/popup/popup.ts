class PopupController {
  private isActive = false;
  private currentTab: chrome.tabs.Tab | null = null;

  constructor() {
    this.initialize();
  }

  private async initialize(): Promise<void> {
    try {
      // Get current tab
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      this.currentTab = tab;

      // Load current state
      await this.loadState();
      
      // Setup event listeners
      this.setupEventListeners();
      
      // Load page info
      await this.loadPageInfo();
    } catch (error) {
      console.error('Failed to initialize popup:', error);
    }
  }

  private async loadState(): Promise<void> {
    try {
      const result = await chrome.storage.sync.get(['isActive', 'intensity', 'autoApply']);
      this.isActive = result.isActive || false;
      
      // Update UI
      this.updateToggleButton();
      
      const intensitySlider = document.getElementById('intensity-slider') as HTMLInputElement;
      const intensityValue = document.getElementById('intensity-value') as HTMLSpanElement;
      const autoToggle = document.getElementById('auto-toggle') as HTMLInputElement;
      
      if (intensitySlider && intensityValue) {
        intensitySlider.value = (result.intensity || 50).toString();
        intensityValue.textContent = `${result.intensity || 50}%`;
      }
      
      if (autoToggle) {
        autoToggle.checked = result.autoApply || false;
      }
    } catch (error) {
      console.error('Failed to load state:', error);
    }
  }

  private setupEventListeners(): void {
    // Toggle button
    const toggleBtn = document.getElementById('toggle-btn');
    toggleBtn?.addEventListener('click', () => this.toggleBionicReading());

    // Intensity slider
    const intensitySlider = document.getElementById('intensity-slider') as HTMLInputElement;
    const intensityValue = document.getElementById('intensity-value') as HTMLSpanElement;
    
    intensitySlider?.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      const value = parseInt(target.value);
      intensityValue.textContent = `${value}%`;
      this.updateSetting('intensity', value);
    });

    // Auto-apply toggle
    const autoToggle = document.getElementById('auto-toggle') as HTMLInputElement;
    autoToggle?.addEventListener('change', (e) => {
      const target = e.target as HTMLInputElement;
      this.updateSetting('autoApply', target.checked);
    });
  }

  private async toggleBionicReading(): Promise<void> {
    try {
      if (!this.currentTab?.id) return;

      this.isActive = !this.isActive;
      
      // Save state
      await chrome.storage.sync.set({ isActive: this.isActive });
      
      // Update UI
      this.updateToggleButton();
      
      // Send message to content script
      if (this.isActive) {
        await chrome.tabs.sendMessage(this.currentTab.id, { type: 'APPLY_BIONIC' });
      } else {
        await chrome.tabs.sendMessage(this.currentTab.id, { type: 'REMOVE_BIONIC' });
      }
    } catch (error) {
      console.error('Failed to toggle bionic reading:', error);
    }
  }

  private updateToggleButton(): void {
    const toggleBtn = document.getElementById('toggle-btn');
    const toggleText = document.getElementById('toggle-text');
    
    if (toggleBtn && toggleText) {
      if (this.isActive) {
        toggleBtn.style.background = '#333';
        toggleText.textContent = 'Disable';
      } else {
        toggleBtn.style.background = 'black';
        toggleText.textContent = 'Enable';
      }
    }
  }

  private async updateSetting(key: string, value: any): Promise<void> {
    try {
      await chrome.storage.sync.set({ [key]: value });
      
      // If bionic reading is active, update the content script
      if (this.isActive && this.currentTab?.id) {
        await chrome.tabs.sendMessage(this.currentTab.id, { 
          type: 'SETTINGS_UPDATED',
          settings: { [key]: value }
        });
      }
    } catch (error) {
      console.error('Failed to update setting:', error);
    }
  }

  private async loadPageInfo(): Promise<void> {
    try {
      if (!this.currentTab?.id) return;

      const response = await chrome.tabs.sendMessage(this.currentTab.id, { type: 'GET_PAGE_INFO' });
      const wordCountElement = document.getElementById('word-count');
      
      if (wordCountElement && response?.wordCount) {
        wordCountElement.textContent = response.wordCount.toString();
      }
    } catch (error) {
      // Content script might not be loaded yet, that's okay
      console.log('Could not load page info:', error);
    }
  }
}

// Initialize popup when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new PopupController();
});