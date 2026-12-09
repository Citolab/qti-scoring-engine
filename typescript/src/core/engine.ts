import { ScoringEngineError } from './errors.js';
import { DefaultExpressionFactory } from './expressions/factory.js';
import { toEngineLogger, type EngineLogger, type Logger } from './logger.js';
import { AssessmentItem } from './model/assessment-item.js';
import { AssessmentResult } from './model/assessment-result.js';
import { AssessmentTest } from './model/assessment-test.js';
import type { CustomOperator } from './model/types.js';
import type { ResponseProcessingOptions } from './options.js';
import { processOutcomes } from './processing/outcome-processor.js';
import { processResponses } from './processing/response-processor.js';
import { cloneDocument, type XmlInput, type XmlPlatform } from './xml.js';

interface ScoringContextBase {
  /** The assessment results to score, in QTI Results Reporting 2.x. */
  assessmentResults: XmlInput[];
  /**
   * Logs every processing step, and the errors that do not throw. Nothing is logged when it is
   * left out. `console` will do.
   */
  logger?: Logger | null;
  /** Operators for qti-custom-operator, by the value of its definition attribute. */
  customOperators?: Record<string, CustomOperator> | null;
}

export interface ResponseProcessingContext extends ScoringContextBase {
  /** The assessment items, in QTI 2.x or 3.0. */
  assessmentItems: XmlInput[];
}

export interface OutcomeProcessingContext extends ScoringContextBase {
  /** The assessment test, in QTI 2.x or 3.0. */
  assessmentTest: XmlInput;
}

export interface ScoringContext extends ResponseProcessingContext, OutcomeProcessingContext {}

export interface ScoringEngine {
  /** Runs the response processing of every item. Returns the scored assessment results. */
  processResponses(ctx: ResponseProcessingContext, options?: ResponseProcessingOptions | null): Document[];
  /** Runs the outcome processing of the test. Returns the scored assessment results. */
  processOutcomes(ctx: OutcomeProcessingContext): Document[];
  /** Runs the response processing of every item, then the outcome processing of the test. */
  processResponsesAndOutcomes(ctx: ScoringContext, options?: ResponseProcessingOptions | null): Document[];
}

/**
 * The engine, working with the XML parser of a platform. The documents handed in are never
 * changed: the engine scores copies and returns those.
 */
export function createScoringEngine(platform: XmlPlatform): ScoringEngine {
  /** A private copy of a document, or a fresh parse of a string. */
  const toDocument = (input: XmlInput, what: string): Document => {
    if (input === null || input === undefined) {
      throw new ScoringEngineError(`${what} cannot be null`);
    }
    return typeof input === 'string' ? platform.parse(input) : cloneDocument(input);
  };

  const checkResults = (ctx: ScoringContextBase | null | undefined) => {
    if (!ctx) {
      throw new ScoringEngineError('context cannot be null');
    }
    if (!Array.isArray(ctx.assessmentResults)) {
      throw new ScoringEngineError('assessmentResults should be an array');
    }
  };

  const responses = (
    ctx: ResponseProcessingContext,
    results: Document[],
    logger: EngineLogger,
    options?: ResponseProcessingOptions | null,
  ): Document[] => {
    // built per call, so custom operators of one call never reach another
    const expressionFactory = new DefaultExpressionFactory(ctx.customOperators, logger);
    // Indexed once, so each result only walks the items it actually has a result for.
    const itemsByIdentifier = new Map<string, AssessmentItem>();
    for (const input of ctx.assessmentItems) {
      const item = new AssessmentItem(logger, toDocument(input, 'assessmentItem'), expressionFactory);
      if (!item.identifier) {
        logger.error('Skipping an assessmentItem without an identifier.');
      } else if (itemsByIdentifier.has(item.identifier)) {
        logger.warn(`More than one assessmentItem has identifier: ${item.identifier}. Using the first.`);
      } else {
        itemsByIdentifier.set(item.identifier, item);
      }
    }
    return results.map((document) => {
      let assessmentResult = new AssessmentResult(logger, document);
      // An item the candidate has no itemResult for is a no-op, so the loop is driven by the result.
      for (const itemIdentifier of [...assessmentResult.itemResults.keys()]) {
        const item = itemsByIdentifier.get(itemIdentifier);
        if (item) {
          assessmentResult = processResponses(item, assessmentResult, logger, options);
        }
      }
      return assessmentResult.document;
    });
  };

  const outcomes = (ctx: OutcomeProcessingContext, results: Document[], logger: EngineLogger): Document[] => {
    const expressionFactory = new DefaultExpressionFactory(ctx.customOperators, logger);
    const test = new AssessmentTest(logger, toDocument(ctx.assessmentTest, 'assessmentTest'), expressionFactory);
    return results.map((document) => processOutcomes(test, new AssessmentResult(logger, document), logger).document);
  };

  const engine: ScoringEngine = {
    processResponses(ctx, options) {
      checkResults(ctx);
      if (!ctx.assessmentItems) {
        throw new ScoringEngineError('assessmentItems cannot be null when calling responseProcessing');
      }
      const logger = toEngineLogger(ctx.logger);
      const results = ctx.assessmentResults.map((input) => toDocument(input, 'assessmentResult'));
      return responses(ctx, results, logger, options);
    },

    processOutcomes(ctx) {
      checkResults(ctx);
      if (!ctx.assessmentTest) {
        throw new ScoringEngineError('assessmentTest cannot be null when calling outcomeProcessing');
      }
      const logger = toEngineLogger(ctx.logger);
      const results = ctx.assessmentResults.map((input) => toDocument(input, 'assessmentResult'));
      return outcomes(ctx, results, logger);
    },

    processResponsesAndOutcomes(ctx, options) {
      const scored = engine.processResponses(ctx, options);
      return engine.processOutcomes({ ...ctx, assessmentResults: scored });
    },
  };
  return engine;
}
