import { toValueList } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/**
 * qti-multiple: builds an unordered container from its children. Children that are containers
 * themselves are flattened into it and NULL children are left out.
 */
export class Multiple extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const baseValues = this.expressions
      .map((expression) => expression.apply(ctx))
      .filter((value): value is BaseValue => value !== null);
    const values: string[] = [];
    for (const baseValue of baseValues) {
      values.push(...(toValueList(baseValue) ?? []));
    }
    return {
      identifier: 'multiple',
      baseType: baseValues[0]?.baseType ?? 'identifier',
      cardinality: 'multiple',
      values,
    };
  }
}
