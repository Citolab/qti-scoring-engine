import { describe, expect, it } from 'vitest';
import { Sum } from '../../../src/core/expressions/value/sum.js';
import type { OutcomeDeclaration } from '../../../src/core/model/variables.js';
import { float32ToString } from '../../../src/core/numbers.js';
import { createAssessmentItem, getDefaultResponseProcessingContext, getExpressionFactory, parseElement } from '../../helpers.js';

/** float.ToBaseValue().ToXElement() */
function floatBaseValue(value: number): string {
  return `<qti-base-value base-type="float">${float32ToString(value)}</qti-base-value>`;
}

/** float.ToOutcomeDeclaration() */
function toOutcomeDeclaration(value: number, identifier = 'SCORE'): OutcomeDeclaration {
  return { identifier, baseType: 'float', cardinality: 'single', defaultValue: value };
}

/** OutcomeDeclaration.ToVariableElement() */
function toVariableElement(outcomeDeclaration: OutcomeDeclaration): string {
  return `<qti-variable identifier="${outcomeDeclaration.identifier}"/>`;
}

/** int.Parse: only an integer is accepted. */
function intParse(value: string | null | undefined): number {
  if (value === null || value === undefined || !/^\s*[+-]?\d+\s*$/.test(value)) {
    throw new Error(`Not an integer: ${value}`);
  }
  return Number(value);
}

function applySum(outcomes: OutcomeDeclaration[], children: string[]): string | null | undefined {
  const assessmentItem = createAssessmentItem(outcomes);
  const context = getDefaultResponseProcessingContext(assessmentItem);
  const sumElement = parseElement(`<qti-sum>${children.join('')}</qti-sum>`);
  const sum = new Sum();
  sum.init(sumElement, getExpressionFactory());
  // act
  return sum.apply(context)!.value;
}

describe('SumTests', () => {
  it('SumBasePlusVariableIsZero', () => {
    const outcomeDeclaration = toOutcomeDeclaration(0.0);
    const baseValue = floatBaseValue(0.0);
    const score = applySum([outcomeDeclaration], [baseValue, toVariableElement(outcomeDeclaration)]);
    expect(intParse(score)).toBe(0);
  });

  it('SumBasePlusVariableIsOne', () => {
    const outcomeDeclaration = toOutcomeDeclaration(1.0);
    const baseValue = floatBaseValue(0.0);
    const score = applySum([outcomeDeclaration], [baseValue, toVariableElement(outcomeDeclaration)]);
    expect(intParse(score)).toBe(1);
  });

  it('SumBasePlusVariableIsTwo', () => {
    const outcomeDeclaration = toOutcomeDeclaration(2.0);
    const baseValue = floatBaseValue(0.0);
    const score = applySum([outcomeDeclaration], [baseValue, toVariableElement(outcomeDeclaration)]);
    expect(intParse(score)).toBe(2);
  });

  it('SumBasePlusVariableIsThree', () => {
    const outcomeDeclaration = toOutcomeDeclaration(2.0);
    const baseValue = floatBaseValue(1.0);
    const score = applySum([outcomeDeclaration], [baseValue, toVariableElement(outcomeDeclaration)]);
    expect(intParse(score)).toBe(3);
  });

  it('SumBaseIsThree', () => {
    const baseValue1 = floatBaseValue(1.0);
    const baseValue2 = floatBaseValue(2.0);
    const score = applySum([], [baseValue1, baseValue2]);
    expect(intParse(score)).toBe(3);
  });

  it('SumOutcomesIsThree', () => {
    const outcome1 = toOutcomeDeclaration(1.0);
    const outcome2 = toOutcomeDeclaration(2.0, 'SCORE2');
    const score = applySum([outcome1, outcome2], [toVariableElement(outcome1), toVariableElement(outcome2)]);
    expect(intParse(score)).toBe(3);
  });
});
