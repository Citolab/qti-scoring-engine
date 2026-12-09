import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';
import { tryParseBool } from '../helpers.js';

/** qti-substring: whether the first string is part of the second. */
export class Substring extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    const caseSensitive = tryParseBool(this.getAttributeValue('case-sensitive')) ?? true;
    const values = this.expressions.map((expression) => expression.apply(ctx));
    ctx.logInformation(`substring check. Values: ${values.map((v) => v?.value ?? '').join(', ')}`);
    if (values.length !== 2) {
      ctx.logError(`unexpected values to compare: expected: 2, retrieved: ${values.length}`);
      return false;
    }
    const baseValue1 = values[0];
    const baseValue2 = values[1];
    if (!baseValue1 || !baseValue2) {
      // Deviation from C#: a NULL child throws a NullReferenceException there. NULL is false here.
      ctx.logInformation('substring check: one of the values is NULL, so the result is NULL (false).');
      return false;
    }
    if (baseValue1.baseType !== 'string' || baseValue2.baseType !== 'string') {
      ctx.logError(
        `substring only supports baseType string: ${baseValue1.baseType} and ${baseValue2.baseType}. Proceeding with type: ${baseValue2.baseType}`,
      );
      return false;
    }
    if (!baseValue1.value || !baseValue2.value) {
      ctx.logWarning(
        `substring called with empty value: ${baseValue1.baseType} and ${baseValue2.baseType}. Proceeding with type: ${baseValue2.baseType}`,
      );
      return false;
    }
    const value1 = caseSensitive ? baseValue1.value : baseValue1.value.toLowerCase();
    const value2 = caseSensitive ? baseValue2.value : baseValue2.value.toLowerCase();
    return value2.includes(value1);
  }
}
