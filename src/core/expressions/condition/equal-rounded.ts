import { roundToDecimals, roundToSignificantDigits, tryParseFloat, tryParseIntLiteral } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';

/**
 * Numbers are rounded to a given number of significantFigures or decimalPlaces. If
 * roundingMode = "significantFigures", figures must be a non-zero positive integer; if
 * "decimalPlaces", an integer greater than or equal to zero. For example, with
 * significantFigures and figures=3, 3.175 and 3.183 are equal but 3.175 and 3.1749 are not;
 * with decimalPlaces and figures=2, 1.68572 and 1.69 are equal but 1.68572 and 1.68432 are not.
 */
type RoundingMode = 'significantFigures' | 'decimalPlaces';

/** qti-equal-rounded: whether two numbers are equal after rounding both. */
export class EqualRounded extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    const mode = this.getRoundingMode();
    const figures = tryParseIntLiteral(this.attributes.get('figures') ?? '');
    if (figures === null) {
      ctx.logError('for qti-equal-rounded figures is required');
      return false;
    }
    if (figures < 0) {
      ctx.logError('figures cannot be smaller than zero');
      return false;
    }
    if (figures < 1 && mode === 'significantFigures') {
      ctx.logError('figures cannot be smaller than one for RoundingMode.SignificantFigures');
      return false;
    }
    const values = this.expressions.map((expression) => expression.apply(ctx));
    ctx.logInformation(`qti-equal-rounded check. Values: ${values.map((v) => v?.value ?? '').join(', ')}`);
    if (values.length !== 2) {
      ctx.logError(`unexpected values to compare: expected: 2, retrieved: ${values.length}`);
      return false;
    }
    const [baseValue1, baseValue2] = values as [(typeof values)[number], (typeof values)[number]];
    if (!baseValue1 || !baseValue2) {
      // Deviation from C#: a NULL child throws a NullReferenceException there. NULL is false here.
      ctx.logInformation('qti-equal-rounded check: one of the values is NULL, so the result is NULL (false).');
      return false;
    }
    switch (baseValue1.baseType) {
      case 'integer':
      case 'float': {
        const value1 = tryParseFloat(baseValue1.value);
        const value2 = tryParseFloat(baseValue2.value);
        if (value1 !== null && value2 !== null) {
          if (mode === 'significantFigures') {
            return roundToSignificantDigits(value1, figures) === roundToSignificantDigits(value2, figures);
          }
          // Deviation from C#: Math.Round throws for more than 15 decimals; here it just rounds.
          return roundToDecimals(value1, figures) === roundToDecimals(value2, figures);
        }
        ctx.logError(
          `value cannot be casted to numeric value in equalRounded operator: ${baseValue1.value ?? ''}, ${baseValue2.value ?? ''}`,
        );
        break;
      }
      default: {
        ctx.logError('values other than float and int cannot be used in equalRounded operator.');
        break;
      }
    }
    return false;
  }

  private getRoundingMode(): RoundingMode {
    const roundingMode = this.attributes.get('rounding-mode') ?? '';
    return roundingMode === 'decimalPlaces' ? 'decimalPlaces' : 'significantFigures';
  }
}
