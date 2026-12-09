import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';
import { tryResolveInteger } from '../helpers.js';

/** qti-any-n: true when the number of children that are true is between min and max. */
export class AnyN extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    const minAttribute = this.getAttributeValue('min');
    const maxAttribute = this.getAttributeValue('max');
    const min = tryResolveInteger(minAttribute, ctx);
    if (min === null) {
      ctx.logError(`qti-any-n has a missing or invalid min attribute: '${minAttribute}'`);
      return false;
    }
    const max = tryResolveInteger(maxAttribute, ctx);
    if (max === null) {
      ctx.logError(`qti-any-n has a missing or invalid max attribute: '${maxAttribute}'`);
      return false;
    }
    // every child is executed, there is no short circuit
    const matches = this.conditionalExpressions.filter((expression) => expression.execute(ctx)).length;
    ctx.logInformation(
      `qti-any-n: ${matches} of ${this.conditionalExpressions.length} children are true, expected between ${min} and ${max}.`,
    );
    return matches >= min && matches <= max;
  }
}
