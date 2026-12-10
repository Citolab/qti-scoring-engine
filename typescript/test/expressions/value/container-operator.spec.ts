import { describe, expect, it } from 'vitest';
import type { BaseValue } from '../../../src/core/model/types.js';
import { createAssessmentItem, getDefaultResponseProcessingContext, getExpressionFactory, parseElement } from '../../helpers.js';

function apply(qtiXml: string): BaseValue | null {
  const context = getDefaultResponseProcessingContext(createAssessmentItem([]));
  const expression = getExpressionFactory().getValueExpression(parseElement(qtiXml), true);
  return expression!.apply(context);
}

/** The results of the other container operators are expression cases: conformance/cases/expressions-containers.json. */
describe('ContainerOperatorTests', () => {
  it('Random_Returns_A_Value_Of_The_Container', () => {
    const result = apply(`<qti-random>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                        <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                    </qti-multiple>
                </qti-random>`);

    expect(result!.cardinality).toBe('single');
    expect(['ChoiceA', 'ChoiceB']).toContain(result!.value);
  });
});
