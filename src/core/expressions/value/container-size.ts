import { intToBaseValue, toValueList } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/**
 * qti-container-size: the number of values in a container. NULL counts as empty, so this
 * returns 0 rather than NULL.
 */
export class ContainerSize extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    if (this.expressions.length !== 1) {
      ctx.logError(`qti-container-size should have exactly one child expression, found: ${this.expressions.length}`);
      return null;
    }
    const container = this.expressions[0]!.apply(ctx);
    const values = toValueList(container);
    return intToBaseValue(values === null ? 0 : values.length);
  }
}
