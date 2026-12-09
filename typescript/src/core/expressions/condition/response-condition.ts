import type { ProcessingType } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';

/**
 * qti-response-condition: runs its if, else-if and else branches in order and stops after
 * the first one that was handled.
 */
export class ResponseCondition extends ConditionExpressionBase {
  override get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return ['outcomeProcessing'];
  }

  execute(ctx: ProcessingContext): boolean {
    for (const expression of this.conditionalExpressions) {
      if (expression.execute(ctx) === true) {
        // if handled then exit for
        break;
      }
    }
    return true;
  }
}
