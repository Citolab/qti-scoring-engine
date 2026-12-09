import { doubleToBaseValue } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import { doubleToString } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';
import { getNumbers } from '../helpers.js';

/** Math.Pow as .NET does it, which differs from ** for a base of 1 or -1 (IEEE 754 pow). */
function pow(x: number, y: number): number {
  if (x === 1 || (x === -1 && !Number.isFinite(y) && !Number.isNaN(y))) {
    return 1;
  }
  return x ** y;
}

/** qti-power: the first child raised to the power of the second. */
export class Power extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    if (this.expressions.length !== 2) {
      ctx.logError(`qti-power should have two child expressions, found: ${this.expressions.length}`);
      return null;
    }
    const numbers = getNumbers(this.expressions, ctx, 'qti-power');
    if (!numbers) {
      return null;
    }
    const [x, y] = numbers as [number, number];
    const result = pow(x, y);
    if (!Number.isFinite(result)) {
      ctx.logInformation(`qti-power(${doubleToString(x)}, ${doubleToString(y)}) has no finite result, returning null.`);
      return null;
    }
    return doubleToBaseValue(result);
  }
}
