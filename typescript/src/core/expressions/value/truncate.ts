import { intToBaseValue, tryGetNumber } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import { toInt } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/** qti-truncate: the integer part of a float, towards zero. */
export class Truncate extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    if (this.expressions.length !== 1) {
      ctx.logError(`qti-truncate should have exactly one child expression, found: ${this.expressions.length}`);
      return null;
    }
    const baseValue = this.expressions[0]!.apply(ctx);
    const value = tryGetNumber(baseValue);
    if (value === null) {
      ctx.logInformation(`qti-truncate: '${baseValue?.value ?? ''}' is not a number, returning null.`);
      return null;
    }
    return intToBaseValue(toInt(Math.trunc(value)));
  }
}
