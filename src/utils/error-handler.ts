/**
 * Enterprise-grade error handling system
 * Provides centralized error management with proper logging and recovery
 */

import { Logger } from './logger.js';

export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

export interface ErrorContext {
  component: string;
  action: string;
  userId?: string;
  tabId?: number;
  url?: string;
  userAgent?: string;
  timestamp: string;
  stackTrace?: string;
  additionalData?: Record<string, any>;
}

export class ExtensionError extends Error {
  public readonly severity: ErrorSeverity;
  public readonly context: ErrorContext;
  public readonly recoverable: boolean;

  constructor(
    message: string,
    severity: ErrorSeverity = ErrorSeverity.MEDIUM,
    context: Partial<ErrorContext>,
    recoverable: boolean = true
  ) {
    super(message);
    this.name = 'ExtensionError';
    this.severity = severity;
    this.recoverable = recoverable;
    this.context = {
      component: context.component || 'Unknown',
      action: context.action || 'Unknown',
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
      stackTrace: this.stack,
      ...context,
    };
  }
}

export class ErrorHandler {
  private static instance: ErrorHandler;
  private logger = Logger.getInstance();
  private errorQueue: ExtensionError[] = [];
  private maxQueueSize = 100;
  private retryAttempts = new Map<string, number>();
  private maxRetries = 3;

  private constructor() {
    this.setupGlobalErrorHandlers();
  }

  public static getInstance(): ErrorHandler {
    if (!ErrorHandler.instance) {
      ErrorHandler.instance = new ErrorHandler();
    }
    return ErrorHandler.instance;
  }

  /**
   * Handle an error with proper logging and recovery
   */
  public handleError(error: Error | ExtensionError, context?: Partial<ErrorContext>): void {
    let extensionError: ExtensionError;

    if (error instanceof ExtensionError) {
      extensionError = error;
    } else {
      extensionError = new ExtensionError(error.message, ErrorSeverity.MEDIUM, {
        component: context?.component || 'Unknown',
        action: context?.action || 'Unknown',
        stackTrace: error.stack,
        ...context,
      });
    }

    this.logError(extensionError);
    this.queueError(extensionError);
    this.attemptRecovery(extensionError);
  }

  /**
   * Handle async operations with automatic error handling
   */
  public async handleAsync<T>(
    operation: () => Promise<T>,
    context: Partial<ErrorContext>,
    fallback?: T
  ): Promise<T | undefined> {
    try {
      return await operation();
    } catch (error) {
      this.handleError(error as Error, context);
      return fallback;
    }
  }

  /**
   * Wrap a function with error handling
   */
  public wrapFunction<T extends (...args: any[]) => any>(fn: T, context: Partial<ErrorContext>): T {
    return ((...args: any[]) => {
      try {
        const result = fn(...args);
        if (result instanceof Promise) {
          return result.catch((error: Error) => {
            this.handleError(error, context);
            throw error;
          });
        }
        return result;
      } catch (error) {
        this.handleError(error as Error, context);
        throw error;
      }
    }) as T;
  }

  /**
   * Create a safe version of a function that won't throw
   */
  public createSafeFunction<T extends (...args: any[]) => any>(
    fn: T,
    context: Partial<ErrorContext>,
    fallback?: ReturnType<T>
  ): T {
    return ((...args: any[]) => {
      try {
        const result = fn(...args);
        if (result instanceof Promise) {
          return result.catch((error: Error) => {
            this.handleError(error, context);
            return fallback;
          });
        }
        return result;
      } catch (error) {
        this.handleError(error as Error, context);
        return fallback;
      }
    }) as T;
  }

  private logError(error: ExtensionError): void {
    const logMessage = `${error.message} [${error.severity}]`;

    switch (error.severity) {
      case ErrorSeverity.LOW:
        this.logger.debug(error.context.component, logMessage, error.context);
        break;
      case ErrorSeverity.MEDIUM:
        this.logger.warn(error.context.component, logMessage, error.context);
        break;
      case ErrorSeverity.HIGH:
        this.logger.error(error.context.component, logMessage, error, error.context);
        break;
      case ErrorSeverity.CRITICAL:
        this.logger.error(error.context.component, `CRITICAL: ${logMessage}`, error, error.context);
        break;
    }
  }

  private queueError(error: ExtensionError): void {
    this.errorQueue.push(error);

    if (this.errorQueue.length > this.maxQueueSize) {
      this.errorQueue = this.errorQueue.slice(-this.maxQueueSize);
    }
  }

  private attemptRecovery(error: ExtensionError): void {
    if (!error.recoverable) {
      return;
    }

    const errorKey = `${error.context.component}_${error.context.action}`;
    const attempts = this.retryAttempts.get(errorKey) || 0;

    if (attempts >= this.maxRetries) {
      this.logger.error('ErrorHandler', 'Max retry attempts reached', error, {
        errorKey,
        attempts,
      });
      return;
    }

    this.retryAttempts.set(errorKey, attempts + 1);

    // Implement specific recovery strategies based on error type
    this.executeRecoveryStrategy(error);
  }

  private executeRecoveryStrategy(error: ExtensionError): void {
    switch (error.context.component) {
      case 'StorageManager':
        this.recoverStorage(error);
        break;
      case 'TextProcessor':
        this.recoverTextProcessor(error);
        break;
      case 'BackgroundService':
        this.recoverBackgroundService(error);
        break;
      default:
        this.logger.debug('ErrorHandler', 'No specific recovery strategy', {
          component: error.context.component,
        });
    }
  }

  private recoverStorage(_error: ExtensionError): void {
    // Clear cache and retry with defaults
    setTimeout(() => {
      try {
        chrome.storage.local.clear();
        this.logger.info('ErrorHandler', 'Storage cleared for recovery');
      } catch (recoveryError) {
        this.logger.error('ErrorHandler', 'Storage recovery failed', recoveryError as Error);
      }
    }, 1000);
  }

  private recoverTextProcessor(_error: ExtensionError): void {
    // Reset text processor state
    setTimeout(() => {
      try {
        const style = document.getElementById('bionic-reader-styles');
        if (style) {
          style.remove();
        }
        this.logger.info('ErrorHandler', 'Text processor styles cleared for recovery');
      } catch (recoveryError) {
        this.logger.error('ErrorHandler', 'Text processor recovery failed', recoveryError as Error);
      }
    }, 500);
  }

  private recoverBackgroundService(_error: ExtensionError): void {
    // Reset background service state
    setTimeout(() => {
      try {
        chrome.action.setBadgeText({ text: '' });
        this.logger.info('ErrorHandler', 'Background service state reset for recovery');
      } catch (recoveryError) {
        this.logger.error(
          'ErrorHandler',
          'Background service recovery failed',
          recoveryError as Error
        );
      }
    }, 1000);
  }

  private setupGlobalErrorHandlers(): void {
    // Handle unhandled promise rejections
    window.addEventListener('unhandledrejection', (event) => {
      this.handleError(new Error(`Unhandled Promise Rejection: ${event.reason}`), {
        component: 'GlobalHandler',
        action: 'unhandledrejection',
        additionalData: { reason: event.reason },
      });
    });

    // Handle uncaught errors
    window.addEventListener('error', (event) => {
      this.handleError(new Error(`Uncaught Error: ${event.message}`), {
        component: 'GlobalHandler',
        action: 'uncaughtError',
        additionalData: {
          filename: event.filename,
          lineno: event.lineno,
          colno: event.colno,
        },
      });
    });
  }

  /**
   * Get error statistics for monitoring
   */
  public getErrorStats(): {
    totalErrors: number;
    errorsBySeverity: Record<ErrorSeverity, number>;
    errorsByComponent: Record<string, number>;
    recentErrors: ExtensionError[];
  } {
    const errorsBySeverity = {
      [ErrorSeverity.LOW]: 0,
      [ErrorSeverity.MEDIUM]: 0,
      [ErrorSeverity.HIGH]: 0,
      [ErrorSeverity.CRITICAL]: 0,
    };

    const errorsByComponent: Record<string, number> = {};

    this.errorQueue.forEach((error) => {
      errorsBySeverity[error.severity]++;
      errorsByComponent[error.context.component] =
        (errorsByComponent[error.context.component] || 0) + 1;
    });

    return {
      totalErrors: this.errorQueue.length,
      errorsBySeverity,
      errorsByComponent,
      recentErrors: this.errorQueue.slice(-10),
    };
  }

  /**
   * Clear error queue and retry attempts
   */
  public clearErrors(): void {
    this.errorQueue = [];
    this.retryAttempts.clear();
    this.logger.info('ErrorHandler', 'Error queue and retry attempts cleared');
  }
}
