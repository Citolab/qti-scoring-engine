import { floatToBaseValue } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import { tryParseFloat } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/** qti-min: the smallest of its children, in float. A child that is not a number counts as 0. */
export class Min extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const baseValues = this.expressions.map((expression) => expression.apply(ctx));
    if (baseValues.length === 0) {
      // Deviation from C#: Enumerable.Min throws on an empty sequence.
      ctx.logError('qti-min should have at least one child expression.');
      return null;
    }
    if (baseValues.some((baseValue) => baseValue === null)) {
      // Deviation from C#: a NULL child throws a NullReferenceException there; the spec makes it NULL.
      ctx.logInformation('qti-min has a NULL child expression, returning null.');
      return null;
    }
    const numbers = baseValues.map((baseValue) => tryParseFloat(baseValue?.value) ?? 0);
    // Enumerable.Min over floats: a NaN is the smallest value
    let min = numbers[0]!;
    for (const number of numbers) {
      if (Number.isNaN(number)) {
        return floatToBaseValue(number);
      }
      if (number < min) {
        min = number;
      }
    }
    return floatToBaseValue(min);
  }
}
