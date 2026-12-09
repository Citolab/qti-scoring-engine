import { doubleToBaseValue, tryGetNumber } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/** qti-integer-to-float: the same number, with base-type float. */
export class IntegerToFloat extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    if (this.expressions.length !== 1) {
      ctx.logError(`qti-integer-to-float should have exactly one child expression, found: ${this.expressions.length}`);
      return null;
    }
    const baseValue = this.expressions[0]!.apply(ctx);
    const value = tryGetNumber(baseValue);
    if (value === null) {
      ctx.logInformation(`qti-integer-to-float: '${baseValue?.value ?? ''}' is not a number, returning null.`);
      return null;
    }
    return doubleToBaseValue(value);
  }
}
