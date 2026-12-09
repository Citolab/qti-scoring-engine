import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';

/** qti-is-null: whether its single child is NULL. */
export class IsNull extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    if (this.expressions.length !== 1) {
      ctx.logError(`Unexpected child count: ${this.expressions.length} in qti-is-null`);
      return false;
    }
    const value = this.expressions[0]!.apply(ctx);
    // qti-variable gives an outcome that is NULL as a BaseValue without a value.
    return (
      !value ||
      ((value.value === null || value.value === undefined) &&
        (!value.values || value.values.length === 0) &&
        (!value.fields || value.fields.size === 0))
    );
  }
}
