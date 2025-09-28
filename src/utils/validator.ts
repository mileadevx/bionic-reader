/**
 * Enterprise-grade input validation utilities
 * Provides comprehensive validation for all user inputs and settings
 */

import type { BionicSettings } from '../types/index.js';
import { DEFAULT_SETTINGS } from '../types/index.js';

export class ValidationError extends Error {
  constructor(
    message: string,
    public field?: string
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class Validator {
  /**
   * Validates and sanitizes bionic settings
   */
  public static validateSettings(settings: Partial<BionicSettings>): BionicSettings {
    const validated: BionicSettings = { ...DEFAULT_SETTINGS };

    if (settings.highlightStyle !== undefined) {
      validated.highlightStyle = this.validateCSS(settings.highlightStyle, 'highlightStyle');
    }

    if (settings.restStyle !== undefined) {
      validated.restStyle = this.validateCSS(settings.restStyle, 'restStyle');
    }

    if (settings.algorithm !== undefined) {
      validated.algorithm = this.validateAlgorithm(settings.algorithm);
    }

    if (settings.autoApply !== undefined) {
      validated.autoApply = Boolean(settings.autoApply);
    }

    if (settings.excludedPatterns !== undefined) {
      validated.excludedPatterns = this.validatePatterns(settings.excludedPatterns);
    }

    if (settings.intensity !== undefined) {
      validated.intensity = this.validateNumber(settings.intensity, 0, 100, 'intensity');
    }

    if (settings.readingSpeed !== undefined) {
      validated.readingSpeed = this.validateReadingSpeed(settings.readingSpeed);
    }

    if (settings.colorScheme !== undefined) {
      validated.colorScheme = this.validateColorScheme(settings.colorScheme);
    }

    if (settings.fontSize !== undefined) {
      validated.fontSize = this.validateNumber(settings.fontSize, 8, 72, 'fontSize');
    }

    if (settings.lineHeight !== undefined) {
      validated.lineHeight = this.validateNumber(settings.lineHeight, 0.5, 3.0, 'lineHeight');
    }

    if (settings.wordSpacing !== undefined) {
      validated.wordSpacing = this.validateNumber(settings.wordSpacing, -10, 50, 'wordSpacing');
    }

    if (settings.enableAnimations !== undefined) {
      validated.enableAnimations = Boolean(settings.enableAnimations);
    }

    if (settings.skipCommonWords !== undefined) {
      validated.skipCommonWords = Boolean(settings.skipCommonWords);
    }

    if (settings.customColors !== undefined) {
      validated.customColors = this.validateCustomColors(settings.customColors);
    }

    return validated;
  }

  /**
   * Validates CSS strings to prevent injection attacks
   */
  public static validateCSS(css: string, fieldName: string): string {
    if (typeof css !== 'string') {
      throw new ValidationError(`${fieldName} must be a string`, fieldName);
    }

    // Limit length
    if (css.length > 1000) {
      throw new ValidationError(`${fieldName} is too long (max 1000 characters)`, fieldName);
    }

    // Remove dangerous CSS patterns - SECURITY VALIDATION
    const dangerous = [
      /javascript:/gi, // SECURITY: Block javascript: URLs in CSS
      /expression\s*\(/gi,
      /behavior\s*:/gi,
      /@import/gi,
      /url\s*\(/gi,
      /binding\s*:/gi,
      /<script/gi,
      /on\w+\s*=/gi,
    ];

    let sanitized = css;
    dangerous.forEach((pattern) => {
      if (pattern.test(sanitized)) {
        throw new ValidationError(`${fieldName} contains potentially dangerous content`, fieldName);
      }
    });

    return sanitized.trim();
  }

  /**
   * Validates algorithm string format
   */
  public static validateAlgorithm(algorithm: string): string {
    if (typeof algorithm !== 'string') {
      throw new ValidationError('Algorithm must be a string', 'algorithm');
    }

    const trimmed = algorithm.trim();
    if (trimmed.length === 0) {
      return DEFAULT_SETTINGS.algorithm;
    }

    if (trimmed.length > 100) {
      throw new ValidationError('Algorithm string is too long', 'algorithm');
    }

    // Basic format validation: should start with + or - and contain numbers
    const parts = trimmed.split(/\s+/);
    if (parts.length < 3) {
      throw new ValidationError('Algorithm format is invalid', 'algorithm');
    }

    if (!['+', '-'].includes(parts[0])) {
      throw new ValidationError('Algorithm must start with + or -', 'algorithm');
    }

    // Validate the last part is a valid ratio
    const ratio = parseFloat(parts[parts.length - 1]);
    if (isNaN(ratio) || ratio < 0 || ratio > 1) {
      throw new ValidationError('Algorithm ratio must be between 0 and 1', 'algorithm');
    }

    // Validate middle parts are valid integers
    for (let i = 1; i < parts.length - 1; i++) {
      const num = parseInt(parts[i], 10);
      if (isNaN(num) || num < 0 || num > 10) {
        throw new ValidationError('Algorithm sizes must be integers between 0 and 10', 'algorithm');
      }
    }

    return trimmed;
  }

  /**
   * Validates URL patterns for exclusion list
   */
  public static validatePatterns(patterns: string[]): string[] {
    if (!Array.isArray(patterns)) {
      throw new ValidationError('Excluded patterns must be an array', 'excludedPatterns');
    }

    if (patterns.length > 100) {
      throw new ValidationError('Too many excluded patterns (max 100)', 'excludedPatterns');
    }

    return patterns
      .filter((pattern) => typeof pattern === 'string')
      .map((pattern) => pattern.trim())
      .filter((pattern) => pattern.length > 0 && pattern.length <= 500)
      .slice(0, 100); // Ensure max limit
  }

  /**
   * Validates numeric values within bounds
   */
  public static validateNumber(value: number, min: number, max: number, fieldName: string): number {
    const num = Number(value);
    if (isNaN(num)) {
      throw new ValidationError(`${fieldName} must be a valid number`, fieldName);
    }

    if (num < min || num > max) {
      throw new ValidationError(`${fieldName} must be between ${min} and ${max}`, fieldName);
    }

    return num;
  }

  /**
   * Validates reading speed setting
   */
  public static validateReadingSpeed(speed: string): 'slow' | 'medium' | 'fast' | 'custom' {
    const validSpeeds = ['slow', 'medium', 'fast', 'custom'] as const;
    if (!validSpeeds.includes(speed as any)) {
      return 'medium';
    }
    return speed as 'slow' | 'medium' | 'fast' | 'custom';
  }

  /**
   * Validates color scheme setting
   */
  public static validateColorScheme(
    scheme: string
  ): 'default' | 'dark' | 'high-contrast' | 'custom' {
    const validSchemes = ['default', 'dark', 'high-contrast', 'custom'] as const;
    if (!validSchemes.includes(scheme as any)) {
      return 'default';
    }
    return scheme as 'default' | 'dark' | 'high-contrast' | 'custom';
  }

  /**
   * Validates custom color settings
   */
  public static validateCustomColors(colors: any): {
    highlight: string;
    rest: string;
    background: string;
  } {
    const defaultColors = DEFAULT_SETTINGS.customColors;

    if (!colors || typeof colors !== 'object') {
      return defaultColors;
    }

    return {
      highlight: this.validateColor(colors.highlight) || defaultColors.highlight,
      rest: this.validateColor(colors.rest) || defaultColors.rest,
      background: this.validateColor(colors.background) || defaultColors.background,
    };
  }

  /**
   * Validates color values (hex, rgb, named colors)
   */
  public static validateColor(color: string): string | null {
    if (typeof color !== 'string') {
      return null;
    }

    const trimmed = color.trim();

    // Validate hex colors
    if (/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(trimmed)) {
      return trimmed;
    }

    // Validate rgb/rgba colors
    if (/^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(,\s*[\d.]+)?\s*\)$/.test(trimmed)) {
      return trimmed;
    }

    // Validate named colors (basic set)
    const namedColors = [
      'black',
      'white',
      'red',
      'green',
      'blue',
      'yellow',
      'orange',
      'purple',
      'pink',
      'brown',
      'gray',
      'grey',
      'cyan',
      'magenta',
      'lime',
      'navy',
      'maroon',
      'olive',
      'teal',
      'silver',
      'gold',
    ];

    if (namedColors.includes(trimmed.toLowerCase())) {
      return trimmed.toLowerCase();
    }

    return null;
  }

  /**
   * Validates URL for security
   */
  public static validateURL(url: string): boolean {
    if (typeof url !== 'string' || url.length > 2048) {
      return false;
    }

    try {
      const parsed = new URL(url);
      return ['http:', 'https:'].includes(parsed.protocol);
    } catch {
      return false;
    }
  }

  /**
   * Sanitizes text content to prevent XSS
   */
  public static sanitizeText(text: string): string {
    if (typeof text !== 'string') {
      return '';
    }

    return text
      .replace(/[<>]/g, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+=/gi, '')
      .slice(0, 10000); // Limit length
  }
}
