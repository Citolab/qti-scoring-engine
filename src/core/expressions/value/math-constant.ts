import { doubleToBaseValue } from '../../model/variables.js';
import type { BaseValue } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/** qti-math-constant: pi or e. */
export class MathConstant extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const name = this.getAttributeValue('name');
    switch (name) {
      case 'pi':
        return doubleToBaseValue(Math.PI);
      case 'e':
        return doubleToBaseValue(Math.E);
      default:
        ctx.logError(`Unsupported name in qti-math-constant: '${name}'`);
        return null;
    }
  }
}
