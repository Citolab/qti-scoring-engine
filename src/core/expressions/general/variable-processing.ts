import type { BaseValue } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { findParentElement } from '../../xml.js';
import { ValueExpressionBase, type ExpressionFactory } from '../base.js';
import { VariableOutcomeProcessing } from './variable-outcome-processing.js';
import { VariableResponseProcessing } from './variable-response-processing.js';

/** qti-variable: outcome and response processing read variables differently; this picks the right one. */
export class VariableProcessing extends ValueExpressionBase {
  private variableProcessor: ValueExpressionBase | null = null;

  apply(ctx: ProcessingContext): BaseValue | null {
    return this.variableProcessor?.apply(ctx) ?? null;
  }

  override init(element: Element, factory: ExpressionFactory): void {
    this.variableProcessor = findParentElement(element, 'qti-outcome-processing')
      ? new VariableOutcomeProcessing()
      : new VariableResponseProcessing();
    this.variableProcessor.init(element, factory);
  }
}
