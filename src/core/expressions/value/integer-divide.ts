import { intToBaseValue } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import { toInt } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';
import { getNumbers } from '../helpers.js';

/** qti-integer-divide: floor(x / y). Dividing by zero is NULL. */
export class IntegerDivide extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    if (this.expressions.length !== 2) {
      ctx.logError(`qti-integer-divide should have two child expressions, found: ${this.expressions.length}`);
      return null;
    }
    const numbers = getNumbers(this.expressions, ctx, 'qti-integer-divide');
    if (!numbers) {
      return null;
    }
    if (numbers[1] === 0) {
      ctx.logInformation('qti-integer-divide by zero, returning null.');
      return null;
    }
    return intToBaseValue(toInt(Math.floor(numbers[0]! / numbers[1]!)));
  }
}
