import { tryParseFloat } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';

/** qti-gte: whether the first value is greater than or equal to the second. Compared as float. */
export class Gte extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    const values = this.expressions.map((expression) => expression.apply(ctx));
    if (values.length === 2 && values.some((v) => v?.value === null || v?.value === undefined)) {
      // a comparison with NULL is NULL, and NULL is false in a condition: for instance a field
      // of a record response that the candidate did not give.
      ctx.logInformation('gte check: one of the values is NULL, so the result is NULL (false).');
      return false;
    }
    // Deviation from C#: a NULL child among more or fewer than two would throw there; here it logs as empty.
    ctx.logInformation(`gte check. Values: ${values.map((v) => v?.value ?? '').join(', ')}`);
    if (values.length !== 2) {
      ctx.logError(`unexpected values to compare: expected: 2, retrieved: ${values.length}`);
      return false;
    }
    const value1 = values[0]!;
    const value2 = values[1]!;
    if (value1.baseType !== value2.baseType) {
      ctx.logWarning(
        `baseType response and outcome does not match: ${value1.baseType} and ${value2.baseType}. Proceeding with type: ${value2.baseType}`,
      );
    }
    switch (value1.baseType) {
      case 'integer':
      case 'float': {
        const number1 = tryParseFloat(value1.value);
        const number2 = tryParseFloat(value2.value);
        if (number1 !== null && number2 !== null) {
          return number1 >= number2;
        }
        ctx.logError(`value cannot be casted to numeric value in gte operator: ${value1.value}, ${value2.value}`);
        break;
      }
      default: {
        ctx.logError('values other than float and int cannot be used in gte operator.');
        break;
      }
    }
    return false;
  }
}
