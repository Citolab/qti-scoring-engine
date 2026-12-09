import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';
import { compareSingleValues } from '../helpers.js';

/** qti-equal: whether two values are numerically equal; only the exact tolerance mode is supported. */
export class Equal extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    // todo toleranceMode mode, couldn't find any example of absolute or relative.
    const toleranceMode = this.getAttributeValue('tolerance-mode');
    if (toleranceMode && toleranceMode !== 'exact') {
      ctx.logError(`Unsupported tolerance-mode: ${toleranceMode}`);
      return false;
    }
    if (this.expressions.length === 2) {
      const value1 = this.expressions[0]!.apply(ctx);
      const value2 = this.expressions[1]!.apply(ctx);
      return compareSingleValues(value1?.value, value2?.value, 'float', ctx);
    }
    ctx.logError(`Unexpected number of childElements: ${this.expressions.length}`);
    return false;
  }
}
