import { toValueList } from '../../model/variables.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';
import { compareSingleValues } from '../helpers.js';

/**
 * qti-contains: whether the container of the first child contains the one of the second.
 * For an ordered container that means the values in the same order, for a multiple one it
 * means every value is found, each matching a different member.
 */
export class Contains extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    if (this.expressions.length !== 2) {
      ctx.logError(`qti-contains should have two child expressions, found: ${this.expressions.length}`);
      return false;
    }
    const container = this.expressions[0]!.apply(ctx);
    const lookFor = this.expressions[1]!.apply(ctx);
    if (!container || !lookFor) {
      return false;
    }
    const values = toValueList(container) ?? [];
    const valuesToFind = toValueList(lookFor) ?? [];
    if (valuesToFind.length === 0) {
      return false;
    }
    const baseType = lookFor.baseType;
    if (container.cardinality === 'ordered' && valuesToFind.length > 1) {
      for (let start = 0; start + valuesToFind.length <= values.length; start++) {
        let matchesFromHere = true;
        for (let i = 0; i < valuesToFind.length; i++) {
          if (!compareSingleValues(values[start + i], valuesToFind[i], baseType, ctx)) {
            matchesFromHere = false;
            break;
          }
        }
        if (matchesFromHere) {
          return true;
        }
      }
      return false;
    }
    const remaining = [...values];
    for (const valueToFind of valuesToFind) {
      const index = remaining.findIndex((value) => compareSingleValues(value, valueToFind, baseType, ctx));
      if (index === -1) {
        return false;
      }
      remaining.splice(index, 1);
    }
    return true;
  }
}
