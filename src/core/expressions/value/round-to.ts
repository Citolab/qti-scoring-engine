import { doubleToBaseValue, tryGetNumber } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import { roundToDecimals, roundToSignificantDigits } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';
import { tryResolveInteger } from '../helpers.js';

/**
 * qti-round-to: rounds to a number of decimal places or significant figures, set by the
 * rounding-mode and figures attributes.
 */
export class RoundTo extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    if (this.expressions.length !== 1) {
      ctx.logError(`qti-round-to should have exactly one child expression, found: ${this.expressions.length}`);
      return null;
    }
    const figuresAttribute = this.getAttributeValue('figures');
    const figures = tryResolveInteger(figuresAttribute, ctx);
    if (figures === null) {
      ctx.logError(`qti-round-to has a missing or invalid figures attribute: '${figuresAttribute}'`);
      return null;
    }
    let roundingMode = this.getAttributeValue('rounding-mode');
    if (!roundingMode) {
      roundingMode = 'significantFigures'; // the default of the spec
    }
    const baseValue = this.expressions[0]!.apply(ctx);
    const value = tryGetNumber(baseValue);
    if (value === null) {
      ctx.logInformation(`qti-round-to: '${baseValue?.value ?? ''}' is not a number, returning null.`);
      return null;
    }
    switch (roundingMode) {
      case 'decimalPlaces':
        if (figures < 0 || figures > 15) {
          ctx.logError(`qti-round-to with rounding-mode decimalPlaces needs figures between 0 and 15, found: ${figures}`);
          return null;
        }
        return doubleToBaseValue(roundToDecimals(value, figures));
      case 'significantFigures':
        if (figures < 1) {
          ctx.logError(`qti-round-to with rounding-mode significantFigures needs figures of at least 1, found: ${figures}`);
          return null;
        }
        return doubleToBaseValue(roundToSignificantDigits(value, figures));
      default:
        ctx.logError(`Unsupported rounding-mode in qti-round-to: ${roundingMode}`);
        return null;
    }
  }
}
