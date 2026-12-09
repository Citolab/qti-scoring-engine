import { intToBaseValue } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import { toInt } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';
import { getNumbers } from '../helpers.js';

/**
 * qti-integer-modulus: x mod y, the remainder that goes with the floor division of
 * qti-integer-divide. A modulus of zero is NULL.
 */
export class IntegerModulus extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    if (this.expressions.length !== 2) {
      ctx.logError(`qti-integer-modulus should have two child expressions, found: ${this.expressions.length}`);
      return null;
    }
    const numbers = getNumbers(this.expressions, ctx, 'qti-integer-modulus');
    if (!numbers) {
      return null;
    }
    const [x, y] = numbers as [number, number];
    if (y === 0) {
      ctx.logInformation('qti-integer-modulus by zero, returning null.');
      return null;
    }
    const modulus = x - y * Math.floor(x / y);
    return intToBaseValue(toInt(modulus));
  }
}
