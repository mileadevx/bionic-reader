/**
 * Enterprise-grade logging utility for Bionic Reader Extension
 * Provides structured logging with different levels and safe error handling
 */

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  component: string;
  message: string;
  data?: any;
  error?: Error;
}

export class Logger {
  private static instance: Logger;
  private logLevel: LogLevel = LogLevel.INFO;
  private logs: LogEntry[] = [];
  private maxLogs = 1000;

  private constructor() {
    // Set log level based on environment
    if (process.env.NODE_ENV === 'development') {
      this.logLevel = LogLevel.DEBUG;
    }
  }

  public static getInstance(): Logger {
    if (!Logger.instance) {
      Logger.instance = new Logger();
    }
    return Logger.instance;
  }

  public debug(component: string, message: string, data?: any): void {
    this.log(LogLevel.DEBUG, component, message, data);
  }

  public info(component: string, message: string, data?: any): void {
    this.log(LogLevel.INFO, component, message, data);
  }

  public warn(component: string, message: string, data?: any): void {
    this.log(LogLevel.WARN, component, message, data);
  }

  public error(component: string, message: string, error?: Error, data?: any): void {
    this.log(LogLevel.ERROR, component, message, data, error);
  }

  private log(
    level: LogLevel,
    component: string,
    message: string,
    data?: any,
    error?: Error
  ): void {
    if (level < this.logLevel) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      component: this.sanitizeComponent(component),
      message: this.sanitizeMessage(message),
      data: this.sanitizeData(data),
      error: error ? this.sanitizeError(error) : undefined,
    };

    this.addLogEntry(entry);
    this.outputToConsole(entry);
  }

  private addLogEntry(entry: LogEntry): void {
    this.logs.push(entry);

    // Keep only the most recent logs
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }
  }

  private outputToConsole(entry: LogEntry): void {
    const prefix = `[${entry.timestamp}] [${entry.component}]`;
    const message = `${prefix} ${entry.message}`;

    switch (entry.level) {
      case LogLevel.DEBUG:
        console.debug(message, entry.data);
        break;
      case LogLevel.INFO:
        console.info(message, entry.data);
        break;
      case LogLevel.WARN:
        console.warn(message, entry.data);
        break;
      case LogLevel.ERROR:
        console.error(message, entry.error || entry.data);
        break;
    }
  }

  private sanitizeComponent(component: string): string {
    return String(component).replace(/[<>]/g, '').slice(0, 50);
  }

  private sanitizeMessage(message: string): string {
    return String(message).replace(/[<>]/g, '').slice(0, 500);
  }

  private sanitizeData(data: any): any {
    if (data === null || data === undefined) {
      return data;
    }

    try {
      // Remove sensitive information
      const sanitized = JSON.parse(JSON.stringify(data));
      this.removeSensitiveFields(sanitized);
      return sanitized;
    } catch {
      return '[Unserializable Data]';
    }
  }

  private sanitizeError(error: Error): any {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack?.slice(0, 1000), // Limit stack trace length
    };
  }

  private removeSensitiveFields(obj: any): void {
    if (typeof obj !== 'object' || obj === null) {
      return;
    }

    const sensitiveKeys = ['password', 'token', 'key', 'secret', 'auth', 'credential'];

    for (const key in obj) {
      if (sensitiveKeys.some((sensitive) => key.toLowerCase().includes(sensitive))) {
        obj[key] = '[REDACTED]';
      } else if (typeof obj[key] === 'object') {
        this.removeSensitiveFields(obj[key]);
      }
    }
  }

  public getLogs(): LogEntry[] {
    return [...this.logs];
  }

  public clearLogs(): void {
    this.logs = [];
  }

  public exportLogs(): string {
    return JSON.stringify(this.logs, null, 2);
  }
}
