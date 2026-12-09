import type { BaseValue, ProcessingType } from '../../model/types.js';
import { floatToBaseValue } from '../../model/variables.js';
import type { ProcessingContext } from '../../processing/context.js';
import { findParentElement, identifier } from '../../xml.js';
import { ValueExpressionBase, type ExpressionFactory } from '../base.js';

/** qti-number-correct: NOT SUPPORTED. The existing outcome is left untouched. */
export class NumberCorrect extends ValueExpressionBase {
  private setOutcomeIdentifier: string | null = null;

  override get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return ['responseProcessing'];
  }

  apply(ctx: ProcessingContext): BaseValue | null {
    // with response processing it's diffult to determine what's correct.
    // of course with a simple mapping of and choiceInteraction it's easy but for polymous scoring
    // and multiple interactions it gets complicated. Therefor not supperted and don't touch the value
    // in case the delivery system did calculate this.
    ctx.logWarning('qti-number-correct is not support. Existing value will left untouched.');

    if (this.setOutcomeIdentifier) {
      // removed from values that will be persisted.
      ctx.calculatedOutcomes.delete(this.setOutcomeIdentifier);
    }

    return floatToBaseValue(0);
  }

  override init(element: Element, _factory: ExpressionFactory): void {
    const setOutcomeValue = findParentElement(element, 'qti-set-outcome-value');
    this.setOutcomeIdentifier = setOutcomeValue ? identifier(setOutcomeValue) : null;
  }
}
