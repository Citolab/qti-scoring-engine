import { toValueList } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/** qti-random: one randomly selected value from a container. */
export class Random extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    if (this.expressions.length !== 1) {
      ctx.logError(`qti-random should have exactly one child expression, found: ${this.expressions.length}`);
      return null;
    }
    const container = this.expressions[0]!.apply(ctx);
    const values = toValueList(container);
    if (!container || !values || values.length === 0) {
      ctx.logInformation('qti-random on an empty container, returning null.');
      return null;
    }
    // System.Random.Next(count): 0 up to, not including, count
    const index = Math.floor(Math.random() * values.length);
    return {
      identifier: container.identifier,
      baseType: container.baseType,
      cardinality: 'single',
      value: values[index],
    };
  }
}
