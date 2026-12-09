import { toValueList } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';
import { compareSingleValues } from '../helpers.js';

/**
 * qti-delete: the container of the second child without any occurrence of the single value of
 * the first.
 */
export class Delete extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    if (this.expressions.length !== 2) {
      ctx.logError(`qti-delete should have two child expressions, found: ${this.expressions.length}`);
      return null;
    }
    const valueToDelete = this.expressions[0]!.apply(ctx);
    const container = this.expressions[1]!.apply(ctx);
    if (valueToDelete?.value === null || valueToDelete?.value === undefined || !container) {
      return null;
    }
    const toDelete = valueToDelete.value;
    const values = (toValueList(container) ?? []).filter(
      (value) => !compareSingleValues(value, toDelete, container.baseType, ctx),
    );
    return {
      identifier: container.identifier,
      baseType: container.baseType,
      cardinality: container.cardinality ?? 'multiple',
      values,
    };
  }
}
