import { createScoringEngine, type ScoringEngine } from './engine.js';
import { addTotalAndCategoryScores as addScores } from './model/assessment-test.js';
import { cloneDocument, type XmlInput, type XmlPlatform } from './xml.js';

export type {
  OutcomeProcessingContext,
  ResponseProcessingContext,
  ScoringContext,
  ScoringEngine,
} from './engine.js';
export type { Logger } from './logger.js';
export type { BaseType, BaseValue, Cardinality, CustomOperator } from './model/types.js';
export type { ResponseProcessingOptions } from './options.js';
export type { XmlInput, XmlPlatform } from './xml.js';
export { ScoringEngineError } from './errors.js';
export { createScoringEngine } from './engine.js';

/** The functions an entry point exports, bound to the XML parser of its platform. */
export function bindPlatform(platform: XmlPlatform) {
  const engine: ScoringEngine = createScoringEngine(platform);
  return {
    engine,
    processResponses: engine.processResponses,
    processOutcomes: engine.processOutcomes,
    processResponsesAndOutcomes: engine.processResponsesAndOutcomes,
    /** Parses XML into a document. */
    parse: (xml: string): Document => platform.parse(xml),
    /** Writes a document, such as a scored assessment result, back to XML. */
    serialize: (node: Node): string => platform.serialize(node),
    /**
     * Adds a total and a weighted score of all items to a test, and the same per category:
     * SCORE_TOTAL, SCORE_TOTAL_WEIGHTED, SCORE_TOTAL_{category} and
     * SCORE_TOTAL_WEIGHTED_{category}. Returns a new document, upgraded to QTI 3 when the test
     * is 2.x; the one handed in is not changed.
     */
    addTotalAndCategoryScores: (assessmentTest: XmlInput): Document =>
      addScores(typeof assessmentTest === 'string' ? platform.parse(assessmentTest) : cloneDocument(assessmentTest)),
  };
}
