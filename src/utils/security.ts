/**
 * Enterprise security utilities for Bionic Reader Extension
 * Provides comprehensive security checks and sanitization
 */

import { Logger } from './logger.js';

export class SecurityManager {
  private static instance: SecurityManager;
  private logger = Logger.getInstance();
  private trustedOrigins = new Set(['chrome-extension:', 'moz-extension:']);

  private constructor() {}

  public static getInstance(): SecurityManager {
    if (!SecurityManager.instance) {
      SecurityManager.instance = new SecurityManager();
    }
    return SecurityManager.instance;
  }

  /**
   * Validates that the current context is secure
   */
  public validateContext(): boolean {
    try {
      // Check if we're in a valid extension context
      if (typeof chrome === 'undefined' || !chrome.runtime) {
        this.logger.warn('SecurityManager', 'Invalid extension context detected');
        return false;
      }

      // Validate origin
      const origin = window.location.origin;
      if (!this.trustedOrigins.has(new URL(origin).protocol)) {
        this.logger.warn('SecurityManager', 'Untrusted origin detected', { origin });
        return false;
      }

      return true;
    } catch (error) {
      this.logger.error('SecurityManager', 'Context validation failed', error as Error);
      return false;
    }
  }

  /**
   * Sanitizes HTML content to prevent XSS
   * SECURITY: The patterns below are used to REMOVE dangerous content, not execute it
   */
  public sanitizeHTML(html: string): string {
    if (typeof html !== 'string') {
      return '';
    }

    // Remove script tags and event handlers - SECURITY SANITIZATION
    return html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
      .replace(/on\w+\s*=\s*["'][^"']*["']/gi, '')
      .replace(/javascript:/gi, '') // SECURITY: Remove javascript: URLs
      .replace(/data:text\/html/gi, '') // SECURITY: Remove data URLs
      .replace(/vbscript:/gi, '');
  }

  /**
   * Validates message origin for cross-frame communication
   */
  public validateMessageOrigin(origin: string): boolean {
    try {
      const url = new URL(origin);
      return this.trustedOrigins.has(url.protocol);
    } catch {
      return false;
    }
  }

  /**
   * Generates a secure random ID
   */
  public generateSecureId(): string {
    const array = new Uint8Array(16);
    crypto.getRandomValues(array);
    return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Validates file upload security
   */
  public validateFileUpload(file: File): boolean {
    // Check file size (max 1MB)
    if (file.size > 1024 * 1024) {
      this.logger.warn('SecurityManager', 'File too large', { size: file.size });
      return false;
    }

    // Check file type
    const allowedTypes = ['application/json', 'text/plain'];
    if (!allowedTypes.includes(file.type)) {
      this.logger.warn('SecurityManager', 'Invalid file type', { type: file.type });
      return false;
    }

    // Check file name
    if (!/^[a-zA-Z0-9._-]+$/.test(file.name)) {
      this.logger.warn('SecurityManager', 'Invalid file name', { name: file.name });
      return false;
    }

    return true;
  }

  /**
   * Rate limiting for API calls
   */
  private rateLimits = new Map<string, { count: number; resetTime: number }>();

  public checkRateLimit(key: string, maxRequests: number = 100, windowMs: number = 60000): boolean {
    const now = Date.now();
    const limit = this.rateLimits.get(key);

    if (!limit || now > limit.resetTime) {
      this.rateLimits.set(key, { count: 1, resetTime: now + windowMs });
      return true;
    }

    if (limit.count >= maxRequests) {
      this.logger.warn('SecurityManager', 'Rate limit exceeded', { key, count: limit.count });
      return false;
    }

    limit.count++;
    return true;
  }

  /**
   * Validates extension permissions
   */
  public async validatePermissions(requiredPermissions: string[]): Promise<boolean> {
    try {
      const hasPermissions = await chrome.permissions.contains({
        permissions: requiredPermissions,
      });

      if (!hasPermissions) {
        this.logger.warn('SecurityManager', 'Missing required permissions', {
          requiredPermissions,
        });
      }

      return hasPermissions;
    } catch (error) {
      this.logger.error('SecurityManager', 'Permission validation failed', error as Error);
      return false;
    }
  }

  /**
   * Encrypts sensitive data for storage
   */
  public async encryptData(data: string, key?: string): Promise<string> {
    try {
      // Use Web Crypto API for encryption
      const encoder = new TextEncoder();
      const dataBuffer = encoder.encode(data);

      // Generate or use provided key
      const cryptoKey = key
        ? await crypto.subtle.importKey('raw', encoder.encode(key), 'AES-GCM', false, ['encrypt'])
        : await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt']);

      const iv = crypto.getRandomValues(new Uint8Array(12));
      const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cryptoKey, dataBuffer);

      // Combine IV and encrypted data
      const combined = new Uint8Array(iv.length + encrypted.byteLength);
      combined.set(iv);
      combined.set(new Uint8Array(encrypted), iv.length);

      return btoa(String.fromCharCode(...combined));
    } catch (error) {
      this.logger.error('SecurityManager', 'Encryption failed', error as Error);
      throw new Error('Encryption failed');
    }
  }

  /**
   * Clears sensitive data from memory
   */
  public clearSensitiveData(obj: any): void {
    if (typeof obj === 'object' && obj !== null) {
      for (const key in obj) {
        if (typeof obj[key] === 'string') {
          obj[key] = '';
        } else if (typeof obj[key] === 'object') {
          this.clearSensitiveData(obj[key]);
        }
      }
    }
  }
}
