import { describe, it, expect } from 'vitest';
import { BionicAlgorithm } from '../utils/algorithm.js';

describe('BionicAlgorithm', () => {
  describe('parseAlgorithm', () => {
    it('should parse valid algorithm string', () => {
      const algorithm = new BionicAlgorithm('- 0 1 1 2 0.4');
      const config = algorithm.getConfig();

      expect(config.exclude).toBe(true);
      expect(config.sizes).toEqual([0, 1, 1, 2]);
      expect(config.restRatio).toBe(0.4);
    });

    it('should handle include mode', () => {
      const algorithm = new BionicAlgorithm('+ 1 2 3 0.5');
      const config = algorithm.getConfig();

      expect(config.exclude).toBe(false);
      expect(config.restRatio).toBe(0.5);
    });

    it('should use default values for invalid input', () => {
      const algorithm = new BionicAlgorithm('invalid');
      const config = algorithm.getConfig();

      expect(config.exclude).toBe(true);
      expect(config.sizes).toEqual([0, 1, 1, 2]);
      expect(config.restRatio).toBe(0.4);
    });
  });

  describe('calculateHighlightLength', () => {
    const algorithm = new BionicAlgorithm('- 0 1 1 2 0.4');

    it('should return 0 for very short words', () => {
      expect(algorithm.calculateHighlightLength('a')).toBe(0);
    });

    it('should use predefined sizes for short words', () => {
      expect(algorithm.calculateHighlightLength('the')).toBe(1);
      expect(algorithm.calculateHighlightLength('word')).toBe(2);
    });

    it('should use ratio for longer words', () => {
      expect(algorithm.calculateHighlightLength('reading')).toBe(3); // ceil(7 * 0.4)
    });

    it('should skip common words when configured', () => {
      expect(algorithm.calculateHighlightLength('the', true)).toBe(0);
      expect(algorithm.calculateHighlightLength('reading', true)).toBe(3);
    });

    it('should respect max highlight ratio', () => {
      const word = 'verylongword'; // 12 characters
      const result = algorithm.calculateHighlightLength(word);
      const maxLength = Math.floor(word.length * 0.8); // 80% max
      expect(result).toBeLessThanOrEqual(maxLength);
    });
  });

  describe('updateConfig', () => {
    it('should update algorithm configuration', () => {
      const algorithm = new BionicAlgorithm('- 0 1 1 2 0.4');
      algorithm.updateConfig('+ 1 2 3 4 0.6');

      const config = algorithm.getConfig();
      expect(config.exclude).toBe(false);
      expect(config.restRatio).toBe(0.6);
    });
  });
});
