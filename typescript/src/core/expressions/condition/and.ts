import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';

/** qti-and: all children should return true. */
export class And extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    for (const expression of this.conditionalExpressions) {
      if (expression.execute(ctx) === false) {
        return false; // one condition false; return false
      }
    }
    return true; // all children true; return true
  }
}
