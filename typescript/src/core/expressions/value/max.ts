import { floatToBaseValue } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import { tryParseFloat } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/** qti-max: the largest of its children, in float. A child that is not a number counts as 0. */
export class Max extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const baseValues = this.expressions.map((expression) => expression.apply(ctx));
    if (baseValues.length === 0) {
      // Deviation from C#: Enumerable.Max throws on an empty sequence.
      ctx.logError('qti-max should have at least one child expression.');
      return null;
    }
    if (baseValues.some((baseValue) => baseValue === null)) {
      // Deviation from C#: a NULL child throws a NullReferenceException there; the spec makes it NULL.
      ctx.logInformation('qti-max has a NULL child expression, returning null.');
      return null;
    }
    const numbers = baseValues.map((baseValue) => tryParseFloat(baseValue?.value) ?? 0);
    // Enumerable.Max over floats: NaN only wins when every value is NaN
    let max = numbers[0]!;
    for (const number of numbers) {
      if (number > max || Number.isNaN(max)) {
        max = number;
      }
    }
    return floatToBaseValue(max);
  }
}
