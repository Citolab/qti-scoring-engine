import { doubleToBaseValue, toValueList } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import { tryParseDouble } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/** The order of OrderBy on doubles: NaN comes before every other number. */
function compareDoubles(a: number, b: number): number {
  if (Number.isNaN(a)) return Number.isNaN(b) ? 0 : -1;
  if (Number.isNaN(b)) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

/** qti-stats-operator: a statistic over the numeric container of its single child. */
export class StatsOperator extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const name = this.getAttributeValue('name');
    if (this.expressions.length !== 1) {
      ctx.logError(`qti-stats-operator should have exactly one child expression, found: ${this.expressions.length}`);
      return null;
    }
    const container = this.expressions[0]!.apply(ctx);
    const values = toValueList(container);
    if (!values || values.length === 0) {
      ctx.logInformation(`qti-stats-operator ${name} on an empty container, returning null.`);
      return null;
    }
    const numbers: number[] = [];
    for (const value of values) {
      const number = tryParseDouble(value);
      if (number === null) {
        ctx.logInformation(`qti-stats-operator ${name}: '${value}' is not a number, returning null.`);
        return null;
      }
      numbers.push(number);
    }
    const mean = numbers.reduce((total, n) => total + n, 0) / numbers.length;
    const sumOfSquares = numbers.reduce((total, n) => total + (n - mean) * (n - mean), 0);
    switch (name) {
      case 'mean':
        return doubleToBaseValue(mean);
      case 'median': {
        const sorted = [...numbers].sort(compareDoubles);
        const middle = Math.floor(sorted.length / 2);
        const median = sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2.0;
        return doubleToBaseValue(median);
      }
      case 'popVariance':
        return doubleToBaseValue(sumOfSquares / numbers.length);
      case 'popSD':
        return doubleToBaseValue(Math.sqrt(sumOfSquares / numbers.length));
      // 'variance' is not a name of the spec, but it is used for the sample variance
      case 'variance':
      case 'sampleVariance':
        if (numbers.length < 2) {
          ctx.logInformation(`qti-stats-operator ${name} needs at least two values, returning null.`);
          return null;
        }
        return doubleToBaseValue(sumOfSquares / (numbers.length - 1));
      case 'sampleSD':
        if (numbers.length < 2) {
          ctx.logInformation(`qti-stats-operator ${name} needs at least two values, returning null.`);
          return null;
        }
        return doubleToBaseValue(Math.sqrt(sumOfSquares / (numbers.length - 1)));
      default:
        ctx.logError(`Unsupported name in qti-stats-operator: '${name}'`);
        return null;
    }
  }
}
