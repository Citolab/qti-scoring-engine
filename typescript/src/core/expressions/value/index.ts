import type { BaseValue } from '../../model/types.js';
import { tryParseIntLiteral } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/**
 * qti-index: takes the value at position n (1-based) from an ordered container. Returns null
 * when n is outside the container, as the spec prescribes.
 */
export class Index extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const n = this.getAttributeValue('n');
    const position = tryParseIntLiteral(n);
    if (position === null || position < 1) {
      ctx.logError(`qti-index has a missing or invalid n attribute: '${n}'`);
      return null;
    }
    if (this.expressions.length !== 1) {
      ctx.logError('qti-index should have exactly one child expression.');
      return null;
    }
    const baseValue = this.expressions[0]!.apply(ctx);
    if (!baseValue) {
      return null;
    }
    // a container exposes its members in values; a single value has none to index into.
    const values = baseValue.values;
    if (!values || position > values.length) {
      ctx.logInformation(`qti-index n=${position} is outside the container, returning null.`);
      return null;
    }
    return {
      identifier: baseValue.identifier,
      baseType: baseValue.baseType,
      cardinality: 'single',
      value: values[position - 1],
    };
  }
}
