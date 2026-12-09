import type { BaseValue, CustomOperator } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase, type ExpressionFactory } from '../base.js';

/** qti-custom-operator: runs the operator registered under its definition attribute. */
export class CustomOperatorExpression extends ValueExpressionBase {
  private customOperator: CustomOperator | null = null;

  apply(ctx: ProcessingContext): BaseValue | null {
    const values = this.expressions.map((expression) => expression.apply(ctx));
    if (!this.customOperator) {
      // the C# engine throws a NullReferenceException here
      ctx.logError(`qti-custom-operator has no operator for definition: '${this.getAttributeValue('definition')}'`);
      return null;
    }
    return this.customOperator(values);
  }

  override init(element: Element, factory: ExpressionFactory): void {
    super.init(element, factory);
    const definition = this.getAttributeValue('definition');
    if (definition) {
      this.customOperator = factory.getCustomOperator(definition);
    }
  }
}
