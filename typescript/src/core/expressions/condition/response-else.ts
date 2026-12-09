import type { ProcessingType } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';

/** qti-response-else: runs its rules; it is only reached when no branch before it was handled. */
export class ResponseElse extends ConditionExpressionBase {
  override get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return ['outcomeProcessing'];
  }

  execute(ctx: ProcessingContext): boolean {
    // at most 100 rules, as the C# engine does
    for (const expression of this.conditionalExpressions.slice(0, 100)) {
      expression.execute(ctx);
    }
    return true;
  }
}
