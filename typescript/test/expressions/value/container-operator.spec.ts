import { describe, expect, it } from 'vitest';
import type { BaseValue } from '../../../src/core/model/types.js';
import { createAssessmentItem, getDefaultResponseProcessingContext, getExpressionFactory, parseElement } from '../../helpers.js';

function apply(qtiXml: string): BaseValue | null {
  const context = getDefaultResponseProcessingContext(createAssessmentItem([]));
  const expression = getExpressionFactory().getValueExpression(parseElement(qtiXml), true);
  return expression!.apply(context);
}

function execute(qtiXml: string): boolean {
  const context = getDefaultResponseProcessingContext(createAssessmentItem([]));
  const expression = getExpressionFactory().getConditionExpression(parseElement(qtiXml), true);
  return expression!.execute(context);
}

describe('ContainerOperatorTests', () => {
  it('Multiple_Builds_A_Container', () => {
    const result = apply(`<qti-multiple>
                    <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                    <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                </qti-multiple>`);

    expect(result!.cardinality).toBe('multiple');
    expect(result!.values).toEqual(['ChoiceA', 'ChoiceB']);
  });

  it('Multiple_Flattens_Containers_And_Skips_Nulls', () => {
    const result = apply(`<qti-multiple>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                        <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                    </qti-multiple>
                    <qti-null/>
                    <qti-base-value base-type="identifier">ChoiceC</qti-base-value>
                </qti-multiple>`);

    expect(result!.values).toEqual(['ChoiceA', 'ChoiceB', 'ChoiceC']);
  });

  it('ContainerSize_Counts_The_Values', () => {
    const result = apply(`<qti-container-size>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                        <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                    </qti-multiple>
                </qti-container-size>`);

    expect(result!.value).toBe('2');
    expect(result!.baseType).toBe('integer');
  });

  it('ContainerSize_Of_Null_Is_Zero', () => {
    const result = apply('<qti-container-size><qti-null/></qti-container-size>');

    expect(result!.value).toBe('0');
  });

  it('Contains_Finds_A_Value', () => {
    expect(
      execute(`<qti-contains>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                        <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                    </qti-multiple>
                    <qti-multiple><qti-base-value base-type="identifier">ChoiceA</qti-base-value></qti-multiple>
                </qti-contains>`),
    ).toBe(true);
  });

  it('Contains_Is_False_When_The_Value_Is_Not_There', () => {
    expect(
      execute(`<qti-contains>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                        <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                    </qti-multiple>
                    <qti-multiple><qti-base-value base-type="identifier">ChoiceC</qti-base-value></qti-multiple>
                </qti-contains>`),
    ).toBe(false);
  });

  it('Contains_Needs_Every_Value_Of_The_Second_Container', () => {
    expect(
      execute(`<qti-contains>
                    <qti-multiple><qti-base-value base-type="identifier">ChoiceA</qti-base-value></qti-multiple>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">ChoiceA</qti-base-value>
                        <qti-base-value base-type="identifier">ChoiceB</qti-base-value>
                    </qti-multiple>
                </qti-contains>`),
    ).toBe(false);
  });

  it('Contains_Ordered_Finds_A_Subsequence', () => {
    expect(
      execute(`<qti-contains>
                    <qti-ordered>
                        <qti-base-value base-type="identifier">A</qti-base-value>
                        <qti-base-value base-type="identifier">B</qti-base-value>
                        <qti-base-value base-type="identifier">C</qti-base-value>
                    </qti-ordered>
                    <qti-ordered>
                        <qti-base-value base-type="identifier">B</qti-base-value>
                        <qti-base-value base-type="identifier">C</qti-base-value>
                    </qti-ordered>
                </qti-contains>`),
    ).toBe(true);
  });

  it('Contains_Ordered_Needs_The_Same_Order', () => {
    expect(
      execute(`<qti-contains>
                    <qti-ordered>
                        <qti-base-value base-type="identifier">A</qti-base-value>
                        <qti-base-value base-type="identifier">B</qti-base-value>
                        <qti-base-value base-type="identifier">C</qti-base-value>
                    </qti-ordered>
                    <qti-ordered>
                        <qti-base-value base-type="identifier">C</qti-base-value>
                        <qti-base-value base-type="identifier">B</qti-base-value>
                    </qti-ordered>
                </qti-contains>`),
    ).toBe(false);
  });

  it('Delete_Removes_Every_Occurrence', () => {
    const result = apply(`<qti-delete>
                    <qti-base-value base-type="identifier">DoorA</qti-base-value>
                    <qti-multiple>
                        <qti-base-value base-type="identifier">DoorA</qti-base-value>
                        <qti-base-value base-type="identifier">DoorB</qti-base-value>
                        <qti-base-value base-type="identifier">DoorA</qti-base-value>
                        <qti-base-value base-type="identifier">DoorC</qti-base-value>
                    </qti-multiple>
                </qti-delete>`);

    expect(result!.values).toEqual(['DoorB', 'DoorC']);
  });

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

  it('Repeat_Builds_An_Ordered_Container', () => {
    const result = apply(`<qti-repeat number-repeats="3">
                    <qti-base-value base-type="identifier">A</qti-base-value>
                    <qti-base-value base-type="identifier">B</qti-base-value>
                </qti-repeat>`);

    expect(result!.cardinality).toBe('ordered');
    expect(result!.values).toEqual(['A', 'B', 'A', 'B', 'A', 'B']);
  });

  it('Repeat_Without_Repeats_Is_Null', () => {
    expect(
      apply(`<qti-repeat number-repeats="0">
                    <qti-base-value base-type="identifier">A</qti-base-value>
                </qti-repeat>`),
    ).toBeNull();
  });
});
