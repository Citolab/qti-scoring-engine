import { isInsideRegion } from '../../model/shapes.js';
import { toShape } from '../../model/types.js';
import { toValueList } from '../../model/variables.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';

/**
 * qti-inside: whether a point lies in the area given by the shape and coords attributes.
 * A container of points is true when any of them is inside.
 */
export class Inside extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    if (this.expressions.length !== 1) {
      ctx.logError(`qti-inside should have exactly one child expression, found: ${this.expressions.length}`);
      return false;
    }
    const coords = this.getAttributeValue('coords');
    const shape = toShape(this.getAttributeValue('shape'));
    const baseValue = this.expressions[0]!.apply(ctx);
    const points = toValueList(baseValue);
    if (!points || points.length === 0) {
      return false;
    }
    return points.some((point) => isInsideRegion(coords, point, shape, ctx));
  }
}
