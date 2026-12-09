import type { ProcessingContext } from '../../processing/context.js';
import { ConditionExpressionBase } from '../base.js';
import { compareSingleValues } from '../helpers.js';

/**
 * qti-match: whether the first value matches the second. Containers match when they have the
 * same members: in the same order for an ordered container, in any order for a multiple one.
 */
export class Match extends ConditionExpressionBase {
  execute(ctx: ProcessingContext): boolean {
    const values = this.expressions.map((expression) => expression.apply(ctx));
    if (values.length !== 2) {
      ctx.logError('Unexpected number of childElements. Match should have 2 childs.');
      return false;
    }
    const valueToMap = values[0];
    const correctValueInfo = values[1];
    if (!valueToMap) {
      ctx.logError('No value for first child of match element');
      return false;
    }
    if (!correctValueInfo) {
      // NULL, e.g. a container outcome that was never set: matches nothing
      return false;
    }
    if (!correctValueInfo.cardinality || correctValueInfo.cardinality === 'single') {
      return compareSingleValues(valueToMap.value, correctValueInfo.value, correctValueInfo.baseType, ctx);
    }
    // if length is not equal, don't check, it's incorrect.
    if (valueToMap.values?.length !== correctValueInfo.values?.length) {
      return false;
    }
    if (!valueToMap.values || !correctValueInfo.values) {
      // Deviation from C#: two containers without values throw a NullReferenceException there.
      ctx.logError('Match cannot compare containers without values.');
      return false;
    }
    const valuesToBeMapped = [...valueToMap.values];
    let answerIndex = 0;
    for (const correctAnswer of correctValueInfo.values) {
      if (correctValueInfo.cardinality === 'ordered') {
        const currentValueToMap = valuesToBeMapped[answerIndex];
        if (!compareSingleValues(correctAnswer, currentValueToMap, correctValueInfo.baseType, ctx)) {
          return false;
        }
      } else {
        // sequence does not matter, find value somewhere in the array and remove when found.
        const index = valuesToBeMapped.findIndex((mv) =>
          compareSingleValues(correctAnswer, mv, correctValueInfo.baseType, ctx),
        );
        if (index === -1) {
          return false;
        }
        valuesToBeMapped.splice(index, 1);
      }
      answerIndex++;
    }
    return true; // if everything matches it's correct
  }
}
