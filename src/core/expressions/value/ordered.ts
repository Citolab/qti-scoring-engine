import { toValueList } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/**
 * qti-ordered: builds an ordered container from its children. Like qti-multiple, NULL children
 * are left out and containers are flattened, so
 * <qti-ordered><qti-variable identifier="O"/>...</qti-ordered> appends to O.
 */
export class Ordered extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const baseValues = this.expressions
      .map((expression) => expression.apply(ctx))
      .filter((value): value is BaseValue => value !== null);
    const values: string[] = [];
    for (const baseValue of baseValues) {
      values.push(...(toValueList(baseValue) ?? []));
    }
    return {
      identifier: 'ordered',
      baseType: baseValues[0]?.baseType ?? 'identifier',
      cardinality: 'ordered',
      values,
    };
  }
}
