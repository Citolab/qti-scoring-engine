import type { BaseValue, ProcessingType } from '../../model/types.js';
import { floatToBaseValue } from '../../model/variables.js';
import { tryParseFloat } from '../../numbers.js';
import type { ProcessingContext } from '../../processing/context.js';
import { OutcomeProcessorContext } from '../../processing/outcome-processor.js';
import { getAttributeValue } from '../../xml.js';
import { ValueExpressionBase, type ExpressionFactory } from '../base.js';

/**
 * qti-test-variables: the sum of an outcome of the items, filtered by category and optionally
 * weighted.
 */
export class TestVariable extends ValueExpressionBase {
  private excludedCategories: string[] | null = null;
  private includeCategories: string[] | null = null;
  private outcomeIdentifier = '';
  private weightIdentifier = '';

  override get unsupportedProcessingTypes(): readonly ProcessingType[] {
    return ['responseProcessing'];
  }

  apply(ctx: ProcessingContext): BaseValue | null {
    if (!(ctx instanceof OutcomeProcessorContext)) {
      // Deviation from C#: C# casts and would throw an InvalidCastException.
      ctx.logError('qti-test-variables can only be used in outcome processing');
      return floatToBaseValue(0);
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

    if (!this.outcomeIdentifier.trim()) {
      ctx.logError('variable-identifier is required');
      return floatToBaseValue(0);
    }
    // Enumerable.Sum over floats adds them up in a double and rounds the total to a float
    let sum = 0;
    for (const itemRef of itemRefs) {
      const value = ctx.getItemResultBaseValue(itemRef.identifier, this.outcomeIdentifier, this.weightIdentifier);
      const parsed = tryParseFloat(value?.value);
      if (parsed === null) {
        // Deviation from C#: float.Parse throws on a NULL or non-numeric outcome; it is skipped instead.
        ctx.logError(
          `Cannot convert ${value?.value ?? 'NULL'} of outcome ${this.outcomeIdentifier} in item ${itemRef.identifier} to float`,
        );
        continue;
      }
      sum += parsed;
    }
    return floatToBaseValue(Math.fround(sum));
  }

  override init(element: Element, _factory: ExpressionFactory): void {
    const excludedCategoriesString = getAttributeValue(element, 'exclude-category');
    this.excludedCategories = excludedCategoriesString.trim() ? excludedCategoriesString.split(' ') : null;

    const includeCategoriesString = getAttributeValue(element, 'include-category');
    this.includeCategories = includeCategoriesString.trim() ? includeCategoriesString.split(' ') : null;

    this.outcomeIdentifier = getAttributeValue(element, 'variable-identifier');
    this.weightIdentifier = getAttributeValue(element, 'weight-identifier');
  }
}
