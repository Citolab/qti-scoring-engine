import type { BaseValue, ProcessingType } from '../../model/types.js';
import { intToBaseValue } from '../../model/variables.js';
import type { ProcessingContext } from '../../processing/context.js';
import { OutcomeProcessorContext } from '../../processing/outcome-processor.js';
import { getAttributeValue } from '../../xml.js';
import { ValueExpressionBase, type ExpressionFactory } from '../base.js';

/** qti-number-selected: the number of items, filtered by category, that have an item result. */
export class NumberSelected extends ValueExpressionBase {
  private excludedCategories: string[] | null = null;
  private includeCategories: string[] | null = null;

  override get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return ['responseProcessing'];
  }

  apply(ctx: ProcessingContext): BaseValue | null {
    if (!(ctx instanceof OutcomeProcessorContext)) {
      // Deviation from C#: C# casts and would throw an InvalidCastException.
      ctx.logError('qti-number-selected can only be used in outcome processing');
      return intToBaseValue(0);
    }
    const itemRefs = [...ctx.assessmentTest.assessmentItemRefs.values()].filter((assessmentItemRef) => {
      if (this.excludedCategories && this.excludedCategories.length > 0) {
        for (const excludedCategory of this.excludedCategories) {
          if (assessmentItemRef.categories.has(excludedCategory)) {
            return false;
          }
        }
      }
      if (this.includeCategories && this.includeCategories.length > 0) {
        // as in C#: only the first include category is looked at
        return assessmentItemRef.categories.has(this.includeCategories[0]!);
      }
      return true;
    });
    const count = itemRefs.filter((itemRef) => ctx.itemResultExists(itemRef.identifier)).length;
    return intToBaseValue(count);
  }

  override init(element: Element, _factory: ExpressionFactory): void {
    const excludedCategoriesString = getAttributeValue(element, 'exclude-category');
    this.excludedCategories = excludedCategoriesString.trim() ? excludedCategoriesString.split(' ') : null;

    const includeCategoriesString = getAttributeValue(element, 'include-category');
    this.includeCategories = includeCategoriesString.trim() ? includeCategoriesString.split(' ') : null;
  }
}
