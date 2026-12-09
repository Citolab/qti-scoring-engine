import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';

/** qti-not: the inverse of its single child. */
export class Not extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    if (this.conditionalExpressions.length !== 1) {
      ctx.logError('Not element should contain only one child');
      return true;
    }
    return !this.conditionalExpressions[0]!.execute(ctx);
  }
}
