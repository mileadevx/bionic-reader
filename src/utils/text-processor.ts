import { BionicAlgorithm } from './algorithm.js';

export interface ProcessorSettings {
  intensity: number;
  algorithm: string;
}

export class TextProcessor {
  private algorithm: BionicAlgorithm;
  private settings: ProcessorSettings;

  constructor(settings: ProcessorSettings) {
    this.settings = settings;
    this.algorithm = new BionicAlgorithm(settings.algorithm);
  }

  public updateConfig(newSettings: Partial<ProcessorSettings>): void {
    this.settings = { ...this.settings, ...newSettings };
    if (newSettings.algorithm) {
      this.algorithm.updateConfig(newSettings.algorithm);
    }
  }

  public processText(text: string): string {
    if (!text || text.trim().length === 0) return text;

    const words = text.split(/(\s+)/);
    const processedWords = words.map(word => {
      if (/^\s+$/.test(word)) return word; // Keep whitespace as-is
      
      const highlightLength = this.algorithm.calculateHighlightLength(word);
      if (highlightLength === 0) return word;

      const highlighted = word.substring(0, highlightLength);
      const rest = word.substring(highlightLength);
      
      return `<span class="bionic-highlight" style="font-weight: bold;">${highlighted}</span><span class="bionic-rest" style="opacity: 0.7;">${rest}</span>`;
    });

    return processedWords.join('');
  }
}