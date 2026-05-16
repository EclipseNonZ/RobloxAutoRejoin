import fs from 'fs';
import path from 'path';
import { app } from 'electron';

const DATA_DIR = app?.isReady()
  ? path.join(app.getPath('userData'), 'data')
  : '';

export class Logger {
  private context: string;
  private static logFile: string | null = null;

  constructor(context: string) {
    this.context = context;
  }

  private static getLogFile(): string {
    if (!Logger.logFile && app?.isReady()) {
      const dir = path.join(app.getPath('userData'), 'data');
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      Logger.logFile = path.join(dir, 'app.log');
    }
    return Logger.logFile || '';
  }

  private formatMessage(level: string, message: string): string {
    const timestamp = new Date().toISOString();
    return `[${timestamp}] [${level}] [${this.context}] ${message}`;
  }

  private write(formatted: string): void {
    console.log(formatted);
    const logFile = Logger.getLogFile();
    if (logFile) {
      try {
        fs.appendFileSync(logFile, formatted + '\n');
      } catch {
        // Silently fail if we can't write to log file
      }
    }
  }

  info(message: string): void {
    this.write(this.formatMessage('INFO', message));
  }

  warn(message: string): void {
    this.write(this.formatMessage('WARN', message));
  }

  error(message: string, error?: unknown): void {
    const errMsg = error instanceof Error ? error.message : String(error || '');
    // Never log sensitive data like cookies or session tokens
    const sanitized = errMsg.replace(/\.ROBLOSECURITY[^\s]*/gi, '[REDACTED]');
    this.write(this.formatMessage('ERROR', `${message} ${sanitized}`.trim()));
  }

  debug(message: string): void {
    if (process.env.NODE_ENV === 'development') {
      this.write(this.formatMessage('DEBUG', message));
    }
  }
}
