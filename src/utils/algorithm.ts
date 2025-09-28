import type { AlgorithmConfig } from '../types/index.js';

export class BionicAlgorithm {
  private config: AlgorithmConfig;

  constructor(algorithmString: string) {
    this.config = this.parseAlgorithm(algorithmString);
  }

  private parseAlgorithm(algorithm: string): AlgorithmConfig {
    try {
      const parts = algorithm.trim().split(/\s+/);

      if (parts.length < 3) {
        throw new Error('Invalid algorithm format');
      }

      const exclude = parts[0] === '-';
      const restRatio = parseFloat(parts[parts.length - 1]);

      if (isNaN(restRatio) || restRatio < 0 || restRatio > 1) {
        throw new Error('Invalid rest ratio');
      }

      const sizes: number[] = [];
      for (let i = 1; i < parts.length - 1; i++) {
        const size = parseInt(parts[i], 10);
        if (isNaN(size) || size < 0) {
          throw new Error(`Invalid size at position ${i}`);
        }
        sizes.push(size);
      }

      return {
        exclude,
        sizes,
        restRatio,
        minWordLength: 2,
        maxHighlightRatio: 0.8,
      };
    } catch (error) {
      console.warn('Failed to parse algorithm, using default:', error);
      return {
        exclude: true,
        sizes: [0, 1, 1, 2],
        restRatio: 0.4,
        minWordLength: 2,
        maxHighlightRatio: 0.8,
      };
    }
  }

  public calculateHighlightLength(word: string, isCommon: boolean = false): number {
    const wordLength = word.length;

    // Skip very short words or common words if configured
    if (wordLength < this.config.minWordLength) {
      return 0;
    }

    if (this.config.exclude && isCommon && wordLength <= 3) {
      return 0;
    }

    // Use predefined sizes for shorter words
    if (wordLength <= this.config.sizes.length) {
      return Math.min(this.config.sizes[wordLength - 1], wordLength);
    }

    // Use ratio for longer words
    const calculatedLength = Math.ceil(wordLength * this.config.restRatio);
    const maxLength = Math.floor(wordLength * this.config.maxHighlightRatio);

    return Math.min(calculatedLength, maxLength);
  }

  public updateConfig(newAlgorithm: string): void {
    this.config = this.parseAlgorithm(newAlgorithm);
  }

  public getConfig(): AlgorithmConfig {
    return { ...this.config };
  }
}
