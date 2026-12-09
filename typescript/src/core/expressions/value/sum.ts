import { floatToBaseValue } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import { tryParseFloat } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/** qti-sum: the sum of its children, in float. A child that is not a number counts as 0. */
export class Sum extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    // Enumerable.Sum over floats adds them up in double and returns a float
    const sum = this.expressions
      .map((expression) => tryParseFloat(expression.apply(ctx)?.value) ?? 0)
      .reduce((total, value) => total + value, 0);
    return floatToBaseValue(Math.fround(sum));
  }
}
