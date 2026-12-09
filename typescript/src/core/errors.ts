/** Thrown when the engine is called in a way it cannot work with, such as without results. */
export class ScoringEngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ScoringEngineError';
  }
}

/**
 * Thrown by qti-exit-response to unwind out of the rules that are still pending. The response
 * processor catches it and persists the outcomes that were set before it.
 */
export class ExitResponseSignal extends Error {
  constructor() {
    super('qti-exit-response');
    this.name = 'ExitResponseSignal';
  }
}
