import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';
import { compareSingleValues, tryParseBool } from '../helpers.js';

/** qti-string-match: whether two strings are equal, case-sensitive unless the attribute says otherwise. */
export class StringMatch extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    if (this.expressions.length !== 2) {
      ctx.logError(`Unexpected number of childElements: ${this.expressions.length}, expected: 2`);
      return false;
    }
    const caseSensitive = tryParseBool(this.getAttributeValue('case-sensitive')) ?? true;
    const values = this.expressions.map((expression) => expression.apply(ctx));
    // Deviation from C#: a NULL child is not case-folded there but throws; here it stays NULL.
    const value1 = caseSensitive ? values[0]?.value : values[0]?.value?.toLowerCase();
    const value2 = caseSensitive ? values[1]?.value : values[1]?.value?.toLowerCase();
    return compareSingleValues(value1, value2, 'string', ctx);
  }
}
