import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';
import { valueIsMemberOf } from '../helpers.js';

/** qti-member: whether the first value is one of the members of the container of the second. */
export class Member extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    return valueIsMemberOf(this.expressions, ctx, this.attributes);
  }
}
