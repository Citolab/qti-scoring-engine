/**
 * Where the engine reports what it does. `console` fits, and so do most loggers. Every method
 * is optional: leave one out and those messages are dropped.
 */
export interface Logger {
  debug?(message: string): void;
  info?(message: string): void;
  warn?(message: string): void;
  error?(message: string): void;
}

/** The logger the engine uses internally: every method is there. */
export interface EngineLogger {
  info(message: string): void;
  warn(message: string): void;
  error(message: string): void;
}

export const nullLogger: EngineLogger = {
  info: () => {},
  warn: () => {},
  error: () => {},
};

/** Fills in the methods a caller's logger leaves out. */
export function toEngineLogger(logger: Logger | null | undefined): EngineLogger {
  if (!logger) {
    return nullLogger;
  }
  return {
    info: (message) => logger.info?.(message),
    warn: (message) => logger.warn?.(message),
    error: (message) => logger.error?.(message),
  };
}
