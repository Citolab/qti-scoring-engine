import { floatToBaseValue } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import { doubleToString, roundAwayFromZero, tryParseFloat } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/**
 * qti-round: rounds its single child half away from zero. The base type of the child is kept;
 * a value that is not a number is passed through unchanged.
 */
export class Round extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const baseValues = this.expressions.map((expression) => expression.apply(ctx));
    if (baseValues.length === 1) {
      const baseValue = baseValues[0];
      if (!baseValue) return null;
      const result = tryParseFloat(baseValue.value);
      if (result !== null) {
        // C# sets the value on the child's result; a copy here, so the child's value is not changed
        return { ...baseValue, value: doubleToString(roundAwayFromZero(result)) };
      }
      return baseValue;
    }
    return floatToBaseValue(0);
  }
}
