import type { BaseValue } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/** qti-correct: the correct response of a response declaration. */
export class Correct extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const identifier = this.getAttributeValue('identifier');
    const dec = ctx.responseDeclarations.get(identifier);
    if (dec) {
      if (dec.cardinality === 'single' && !dec.correctResponse?.trim()) {
        ctx.logError(`Correct: ${identifier} references to a response without correctResponse`);
        return null;
      }
      if (dec.cardinality !== 'single' && (!dec.correctResponses || dec.correctResponses.length === 0)) {
        ctx.logError(`Correct: ${identifier} references to a response without correctResponse`);
        return null;
      }
      return {
        identifier,
        baseType: dec.baseType,
        value: dec.correctResponse ?? null,
        values: dec.correctResponses ?? null,
        cardinality: dec.cardinality,
      };
    }
    ctx.logError(`Cannot reference to response declaration for correct ${identifier}`);
    return null;
  }
}
