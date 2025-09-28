import type { ProcessingOptions, BionicSettings } from '../types/index.js';
import { BionicAlgorithm } from './algorithm.js';
import { COMMON_WORDS } from '../types/index.js';
import { Logger } from './logger.js';
import { Validator } from './validator.js';

export class TextProcessor {
  private algorithm: BionicAlgorithm;
  private settings: BionicSettings;
  private processedNodes = new WeakSet<Node>();
  private observer: MutationObserver | null = null;
  private logger = Logger.getInstance();
  private processingStartTime: number | null = null;

  constructor(settings: BionicSettings) {
    this.settings = Validator.validateSettings(settings);
    this.algorithm = new BionicAlgorithm(this.settings.algorithm);
    this.logger.info('TextProcessor', 'Text processor initialized');
  }

  public updateSettings(newSettings: BionicSettings): void {
    try {
      this.settings = Validator.validateSettings(newSettings);
      this.algorithm.updateConfig(this.settings.algorithm);
      this.logger.info('TextProcessor', 'Settings updated successfully');
    } catch (error) {
      this.logger.error('TextProcessor', 'Failed to update settings', error as Error);
      throw error;
    }
  }

  public processPage(options: ProcessingOptions = this.getDefaultOptions()): void {
    try {
      this.processingStartTime = performance.now();
      this.logger.info('TextProcessor', 'Starting page processing');

      this.createStylesheet();
      this.processNode(document.body, options);
      this.setupMutationObserver(options);

      const processingTime = performance.now() - this.processingStartTime;
      this.logger.info('TextProcessor', 'Page processing completed', {
        processingTime: `${processingTime.toFixed(2)}ms`,
      });
    } catch (error) {
      this.logger.error('TextProcessor', 'Failed to process page', error as Error);
      throw error;
    }
  }

  public revertPage(): void {
    try {
      this.logger.info('TextProcessor', 'Reverting page processing');
      this.removeStylesheet();
      this.revertNode(document.body);
      this.disconnectObserver();
      this.logger.info('TextProcessor', 'Page revert completed');
    } catch (error) {
      this.logger.error('TextProcessor', 'Failed to revert page', error as Error);
      throw error;
    }
  }

  private getDefaultOptions(): ProcessingOptions {
    return {
      skipElements: ['script', 'style', 'code', 'pre', 'textarea', 'input', 'select'],
      preserveFormatting: true,
      respectLanguage: true,
      enableSmartSkipping: true,
    };
  }

  private processNode(node: Node, options: ProcessingOptions): void {
    if (this.shouldSkipNode(node, options)) {
      return;
    }

    if (node.nodeType === Node.TEXT_NODE) {
      this.processTextNode(node as Text);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as Element;

      // Skip if already processed or if it's a bionic element
      if (this.processedNodes.has(node) || element.tagName?.toLowerCase() === 'bionic') {
        return;
      }

      // Process child nodes
      const childNodes = Array.from(node.childNodes);
      for (const child of childNodes) {
        this.processNode(child, options);
      }
    }
  }

  private processTextNode(textNode: Text): void {
    const text = textNode.textContent;
    if (!text || text.trim().length < 10 || this.processedNodes.has(textNode)) {
      return;
    }

    const processedElements = this.processTextSecurely(text);
    if (processedElements.length > 0) {
      const wrapper = document.createElement('bionic');
      processedElements.forEach((element) => wrapper.appendChild(element));
      textNode.replaceWith(wrapper);
      this.processedNodes.add(wrapper);
    }
  }

  private processTextSecurely(text: string): Node[] {
    const result: Node[] = [];
    // Split text into words while preserving whitespace and punctuation
    const tokens = text.split(/(\s+|[^\w\s]+)/);

    tokens.forEach((token) => {
      // Skip whitespace and punctuation - add as text nodes
      if (!/\w/.test(token)) {
        result.push(document.createTextNode(token));
        return;
      }

      const processedElements = this.processWordSecurely(token);
      result.push(...processedElements);
    });

    return result;
  }

  private processWordSecurely(word: string): Node[] {
    const cleanWord = word.toLowerCase().replace(/[^\w]/g, '');

    if (cleanWord.length < 2) {
      return [document.createTextNode(word)];
    }

    const isCommon = this.settings.skipCommonWords && COMMON_WORDS.includes(cleanWord);
    const highlightLength = this.algorithm.calculateHighlightLength(cleanWord, isCommon);

    if (highlightLength === 0) {
      const span = document.createElement('span');
      span.className = 'bionic-rest';
      span.textContent = word;
      return [span];
    }

    if (highlightLength >= word.length) {
      const span = document.createElement('span');
      span.className = 'bionic-highlight';
      span.textContent = word;
      return [span];
    }

    // Handle punctuation and capitalization securely
    const highlightPart = word.slice(0, highlightLength);
    const restPart = word.slice(highlightLength);

    const highlightSpan = document.createElement('span');
    highlightSpan.className = 'bionic-highlight';
    highlightSpan.textContent = highlightPart;

    const restSpan = document.createElement('span');
    restSpan.className = 'bionic-rest';
    restSpan.textContent = restPart;

    return [highlightSpan, restSpan];
  }

  private shouldSkipNode(node: Node, options: ProcessingOptions): boolean {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as Element;
      const tagName = element.tagName?.toLowerCase();

      // Skip specified elements
      if (options.skipElements.includes(tagName)) {
        return true;
      }

      // Skip elements with contenteditable
      if (element.hasAttribute('contenteditable')) {
        return true;
      }

      // Skip elements that are not visible
      if (options.enableSmartSkipping) {
        const style = window.getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden') {
          return true;
        }
      }
    }

    return false;
  }

  private revertNode(node: Node): void {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const element = node as Element;

      if (element.tagName?.toLowerCase() === 'bionic') {
        const textContent = element.textContent || '';
        const textNode = document.createTextNode(textContent);
        element.replaceWith(textNode);
        return;
      }

      // Process child nodes
      const childNodes = Array.from(node.childNodes);
      for (const child of childNodes) {
        this.revertNode(child);
      }
    }
  }

  private createStylesheet(): void {
    if (document.getElementById('bionic-reader-styles')) {
      return;
    }

    const style = document.createElement('style');
    style.id = 'bionic-reader-styles';
    style.type = 'text/css';

    // Sanitize CSS values to prevent injection
    const sanitizedStyles = this.sanitizeCSS(`
      .bionic-highlight {
        ${this.sanitizeCSS(this.settings.highlightStyle)}
        transition: ${this.settings.enableAnimations ? 'all 0.2s ease' : 'none'};
      }
      .bionic-rest {
        ${this.sanitizeCSS(this.settings.restStyle)}
        transition: ${this.settings.enableAnimations ? 'all 0.2s ease' : 'none'};
      }
      bionic {
        font-size: ${this.sanitizeNumber(this.settings.fontSize)}px;
        line-height: ${this.sanitizeNumber(this.settings.lineHeight)};
        word-spacing: ${this.sanitizeNumber(this.settings.wordSpacing)}px;
      }
      ${this.getColorSchemeStyles()}
    `);

    style.textContent = sanitizedStyles;
    document.head.appendChild(style);
  }

  private sanitizeCSS(css: string): string {
    try {
      return Validator.validateCSS(css, 'stylesheet');
    } catch (error) {
      this.logger.warn('TextProcessor', 'CSS validation failed, using safe defaults', { error });
      return 'color: inherit; font-weight: inherit;';
    }
  }

  private sanitizeNumber(value: number): number {
    try {
      return Validator.validateNumber(value, 0, 1000, 'css-number');
    } catch {
      return 16; // Safe default
    }
  }

  private getColorSchemeStyles(): string {
    switch (this.settings.colorScheme) {
      case 'dark':
        return `
          .bionic-highlight { color: #60a5fa !important; }
          .bionic-rest { color: #94a3b8 !important; }
        `;
      case 'high-contrast':
        return `
          .bionic-highlight { 
            color: #000000 !important; 
            background-color: #ffff00 !important;
            font-weight: 900 !important;
          }
          .bionic-rest { color: #666666 !important; }
        `;
      case 'custom':
        return `
          .bionic-highlight { color: ${this.settings.customColors.highlight} !important; }
          .bionic-rest { color: ${this.settings.customColors.rest} !important; }
        `;
      default:
        return '';
    }
  }

  private removeStylesheet(): void {
    const style = document.getElementById('bionic-reader-styles');
    if (style) {
      style.remove();
    }
  }

  private setupMutationObserver(options: ProcessingOptions): void {
    if (this.observer) {
      this.observer.disconnect();
    }

    this.observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE || node.nodeType === Node.TEXT_NODE) {
              this.processNode(node, options);
            }
          }
        }
      }
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  private disconnectObserver(): void {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }
}
