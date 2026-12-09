import { toValueList } from '../../model/variables.js';
import type { BaseType, BaseValue } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';
import { tryResolveInteger } from '../helpers.js';

// the same guard the response rules use: a number-repeats read from a variable should not be
// able to build an endless container.
const MAX_REPEATS = 1000;

/**
 * qti-repeat: evaluates its children number-repeats times into one ordered container. NULL
 * children are left out; a number-repeats below 1 makes the whole expression NULL.
 */
export class Repeat extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const numberRepeats = this.getAttributeValue('number-repeats');
    let repeats = tryResolveInteger(numberRepeats, ctx);
    if (repeats === null) {
      ctx.logError(`qti-repeat has a missing or invalid number-repeats attribute: '${numberRepeats}'`);
      return null;
    }
    if (repeats < 1) {
      ctx.logInformation(`qti-repeat with number-repeats: ${repeats}, returning null.`);
      return null;
    }
    if (repeats > MAX_REPEATS) {
      ctx.logWarning(`qti-repeat number-repeats: ${repeats} is capped at ${MAX_REPEATS}.`);
      repeats = MAX_REPEATS;
    }
    const values: string[] = [];
    let baseType: BaseType | null = null;
    for (let i = 0; i < repeats; i++) {
      for (const expression of this.expressions) {
        const baseValue = expression.apply(ctx);
        if (!baseValue) {
          continue;
        }
        baseType ??= baseValue.baseType;
        values.push(...(toValueList(baseValue) ?? []));
      }
    }
    return {
      identifier: 'repeat',
      baseType: baseType ?? 'identifier',
      cardinality: 'ordered',
      values,
    };
  }
}
