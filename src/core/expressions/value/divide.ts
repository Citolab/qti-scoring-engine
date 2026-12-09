import { doubleToBaseValue } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';
import { getNumbers } from '../helpers.js';

/** qti-divide: the first child divided by the second, as a float. Dividing by zero is NULL rather than infinity. */
export class Divide extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    if (this.expressions.length !== 2) {
      ctx.logError(`qti-divide should have two child expressions, found: ${this.expressions.length}`);
      return null;
    }
    const numbers = getNumbers(this.expressions, ctx, 'qti-divide');
    if (!numbers) {
      return null;
    }
    if (numbers[1] === 0) {
      ctx.logInformation('qti-divide by zero, returning null.');
      return null;
    }
    return doubleToBaseValue(numbers[0]! / numbers[1]!);
  }
}
