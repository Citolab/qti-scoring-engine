import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';
import { getDurations } from '../helpers.js';

/**
 * qti-duration-lt: whether the first duration is shorter than the second. A duration is a
 * number of seconds, so it compares as a number.
 */
export class DurationLt extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    const durations = getDurations(this.expressions, ctx, 'qti-duration-lt');
    return durations !== null && durations[0]! < durations[1]!;
  }
}
