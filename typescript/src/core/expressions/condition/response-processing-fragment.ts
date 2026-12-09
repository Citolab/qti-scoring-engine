import type { ProcessingType } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';

/**
 * qti-response-processing-fragment: a group of rules that is executed in place. Fragments
 * in another file are pulled in by qti-include, which is not resolved here; a fragment
 * that is present in the item itself is processed like the rules around it.
 */
export class ResponseProcessingFragment extends ConditionExpressionBase {
  override get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return ['outcomeProcessing'];
  }

  execute(ctx: ProcessingContext): boolean {
    for (const expression of this.conditionalExpressions) {
      expression.execute(ctx);
    }
    return true;
  }
}
