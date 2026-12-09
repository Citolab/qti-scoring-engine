import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';
import { getDurations } from '../helpers.js';

/** qti-duration-gte: whether the first duration is at least as long as the second. */
export class DurationGte extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    const durations = getDurations(this.expressions, ctx, 'qti-duration-gte');
    return durations !== null && durations[0]! >= durations[1]!;
  }
}
