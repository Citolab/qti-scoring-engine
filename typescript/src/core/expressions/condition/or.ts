import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';

/** qti-or: true as soon as one of the children is true. */
export class Or extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    for (const expression of this.conditionalExpressions) {
      if (expression.execute(ctx) === true) {
        return true; // one condition true; return true
      }
    }
    return false; // all children false; return false
  }
}
