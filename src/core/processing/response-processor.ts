import { ExitResponseSignal } from '../errors.js';
import type { EngineLogger } from '../logger.js';
import type { AssessmentItem } from '../model/assessment-item.js';
import type { AssessmentResult, ItemResult } from '../model/assessment-result.js';
import { toVariable } from '../model/variables.js';
import type { ResponseProcessingOptions } from '../options.js';
import { ProcessorContextBase } from './context.js';

export class ResponseProcessorContext extends ProcessorContextBase {
  readonly assessmentItem: AssessmentItem | null;
  options: ResponseProcessingOptions | null;
  itemResult: ItemResult | null = null;

  constructor(
    logger: EngineLogger,
    assessmentResult: AssessmentResult,
    assessmentItem: AssessmentItem | null,
    options?: ResponseProcessingOptions | null,
  ) {
    super(logger, assessmentResult);
    this.options = options ?? null;
    this.assessmentItem = assessmentItem;
    this.sessionIdentifier = `${assessmentItem?.identifier} - ${assessmentResult?.sourcedId}`;
    const itemResult = assessmentItem ? assessmentResult.itemResults.get(assessmentItem.identifier) : undefined;
    if (assessmentItem && itemResult) {
      this.itemResult = itemResult;
      // only ever read, so it can stay shared.
      this.responseDeclarations = assessmentItem.responseDeclarations;
      // These two are written during processing: resetOutcomes can add a missing declaration
      // and qti-number-correct removes a calculated outcome. The AssessmentItem is shared by
      // every result being processed, so each context gets its own copy.
      this.outcomeDeclarations = new Map(assessmentItem.outcomeDeclarations);
      this.calculatedOutcomes = new Set(assessmentItem.calculatedOutcomes);

      this.outcomeVariables = itemResult.outcomeVariables;
      this.responseVariables = itemResult.responseVariables;

      // Every declared outcome gets a variable, initialised from its default, so expressions
      // like <qti-variable identifier="MAXSCORE"/> resolve even when the outcome is only read.
      for (const declaration of this.outcomeDeclarations.values()) {
        if (!this.outcomeVariables.has(declaration.identifier)) {
          this.outcomeVariables.set(declaration.identifier, toVariable(declaration));
        }
      }
    } else {
      this.logInformation('Cannot find item result');
    }
    // An adaptive item continues where the previous attempt left off: its outcomes "retain their
    // values across multiple attempts and are only updated by subsequent response processing"
    // (QTI 3 implementation guide 3.7.2). The outcomes in the itemResult are that state; the
    // ones it lacks got their default above.
    if (assessmentItem?.adaptive !== true) {
      this.resetOutcomes();
    }
    for (const [field, value] of Object.entries(this.options?.qtiContextFields ?? {})) {
      this.setQtiContextField(field, value);
    }
  }
}

export function processResponses(
  assessmentItem: AssessmentItem,
  assessmentResult: AssessmentResult,
  logger: EngineLogger,
  options?: ResponseProcessingOptions | null,
): AssessmentResult {
  const ctx = new ResponseProcessorContext(logger, assessmentResult, assessmentItem, options);
  // nothing to do when there is no itemResult
  if (ctx.itemResult) {
    try {
      for (const expression of assessmentItem.expressions) {
        expression.execute(ctx);
      }
    } catch (error) {
      if (!(error instanceof ExitResponseSignal)) {
        throw error;
      }
      // qti-exit-response: the rules that are left are skipped, but whatever was set before
      // it still belongs in the result.
      ctx.logInformation('Response processing was ended by qti-exit-response.');
    }
    for (const outcomeIdentifier of [...ctx.calculatedOutcomes]) {
      assessmentResult.persistItemResultOutcome(assessmentItem.identifier, outcomeIdentifier, ctx);
    }
  }
  return ctx.assessmentResult;
}
