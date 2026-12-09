import { intToBaseValue } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import { toInt } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';
import { getNumbers } from '../helpers.js';

/** qti-gcd: the greatest common divisor of its integer children. gcd of only zeros is 0. */
export class Gcd extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    if (this.expressions.length === 0) {
      ctx.logError('qti-gcd should have at least one child expression.');
      return null;
    }
    const numbers = getNumbers(this.expressions, ctx, 'qti-gcd');
    if (!numbers) {
      return null;
    }
    let gcd = 0;
    for (const number of numbers) {
      gcd = Gcd.greatestCommonDivisor(gcd, Math.abs(toInt(number)));
    }
    return intToBaseValue(gcd);
  }

  static greatestCommonDivisor(a: number, b: number): number {
    while (b !== 0) {
      const remainder = a % b;
      a = b;
      b = remainder;
    }
    return a;
  }
}
