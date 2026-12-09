import { intToBaseValue } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import { toInt } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';
import { getNumbers } from '../helpers.js';
import { Gcd } from './gcd.js';

/**
 * qti-lcm: the lowest common multiple of its integer children. A zero among them makes the
 * result 0, as the spec prescribes.
 */
export class Lcm extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    if (this.expressions.length === 0) {
      ctx.logError('qti-lcm should have at least one child expression.');
      return null;
    }
    const numbers = getNumbers(this.expressions, ctx, 'qti-lcm');
    if (!numbers) {
      return null;
    }
    let lcm = 1;
    for (const number of numbers) {
      const value = Math.abs(toInt(number));
      if (value === 0) {
        return intToBaseValue(0);
      }
      // C# int arithmetic: the multiplication wraps around on overflow
      lcm = Math.imul(lcm / Gcd.greatestCommonDivisor(lcm, value), value);
    }
    return intToBaseValue(lcm);
  }
}
