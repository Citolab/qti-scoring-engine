import type { BaseType, BaseValue } from '../../model/types.js';
import { toBaseType } from '../../model/types.js';
import { getAttributeValue, identifier, removeXData, textValue } from '../../xml.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase, type ExpressionFactory } from '../base.js';

/** qti-base-value: a literal value. */
export class QtiBaseValue extends ValueExpressionBase {
  private baseType: BaseType = 'string';
  private value: string | null = null;
  private identifier: string | null = null;

  /**
   * Returns a new value on every call. The expression tree is built once per item and reused
   * for every result, while callers (custom operators, the case-insensitive compare) write to
   * the value they get. Handing out one shared value let one result's edit reach the others.
   */
  apply(_ctx: ProcessingContext): BaseValue | null {
    return { baseType: this.baseType, value: this.value, identifier: this.identifier };
  }

  override init(element: Element, _factory: ExpressionFactory): void {
    this.baseType = toBaseType(getAttributeValue(element, 'base-type'));
    this.value = removeXData(textValue(element));
    this.identifier = identifier(element);
  }
}
