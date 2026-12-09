import { doubleToBaseValue } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';
import { getNumbers } from '../helpers.js';

/** qti-product: the product of its numeric children. */
export class Product extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    if (this.expressions.length === 0) {
      ctx.logError('qti-product should have at least one child expression.');
      return null;
    }
    const numbers = getNumbers(this.expressions, ctx, 'qti-product');
    if (!numbers) {
      return null;
    }
    let product = 1.0;
    for (const number of numbers) {
      product *= number;
    }
    return doubleToBaseValue(product);
  }
}
