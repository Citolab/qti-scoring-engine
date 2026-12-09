import type { ProcessingType } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';

/**
 * qti-response-if: runs the rules after its condition when the condition is true, and answers
 * whether it did, so qti-response-condition knows to skip the branches that follow.
 */
export class ResponseIf extends ConditionExpressionBase {
  override get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return ['outcomeProcessing'];
  }

  execute(ctx: ProcessingContext): boolean {
    const [condition, ...rules] = this.conditionalExpressions;
    if (condition?.execute(ctx) === true) {
      // at most 100 rules, as the C# engine does
      for (const rule of rules.slice(0, 100)) {
        rule.execute(ctx);
      }
      return true;
    }
    return false;
  }
}
