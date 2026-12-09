import type { BaseValue } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/** qti-null: NULL. */
export class Null extends ValueExpressionBase {
  apply(_ctx: ProcessingContext): BaseValue | null {
    return null;
  }
}
