import { floatToBaseValue } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import { tryParseDouble } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/** qti-subtract: the first child minus the second, in float. A NULL child makes it 0. */
export class Subtract extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const baseValues = this.expressions.map((expression) => expression.apply(ctx));
    if (baseValues.length === 2) {
      const value1 = baseValues[0]?.value;
      const value2 = baseValues[1]?.value;
      if (value1 === null || value1 === undefined || value2 === null || value2 === undefined) {
        return floatToBaseValue(0);
      }
      const number1 = tryParseDouble(value1);
      const number2 = tryParseDouble(value2);
      if (number1 === null || number2 === null) {
        // Deviation from C#: Convert.ToDouble throws a FormatException on a value that is not a number.
        ctx.logError(`qti-subtract: '${value1}' and/or '${value2}' is not a number, returning null.`);
        return null;
      }
      // (float)a - (float)b: both operands and the result are 32-bit floats
      return floatToBaseValue(Math.fround(Math.fround(number1) - Math.fround(number2)));
    }
    ctx.logError('qti-subtract need to have 2 values');
    return floatToBaseValue(0);
  }
}
