import { describe, expect, it } from 'vitest';
import { Max } from '../../../src/core/expressions/value/max.js';
import { float32ToString } from '../../../src/core/numbers.js';
import { createAssessmentItem, getDefaultResponseProcessingContext, getExpressionFactory, parseElement } from '../../helpers.js';

/** float.ToBaseValue().ToXElement() */
function floatBaseValue(value: number): string {
  return `<qti-base-value base-type="float">${float32ToString(value)}</qti-base-value>`;
}

/** int.Parse: only an integer is accepted. */
function intParse(value: string | null | undefined): number {
  if (value === null || value === undefined || !/^\s*[+-]?\d+\s*$/.test(value)) {
    throw new Error(`Not an integer: ${value}`);
  }
  return Number(value);
}

function applyMax(...values: number[]): string | null | undefined {
  const assessmentItem = createAssessmentItem([]);
  const context = getDefaultResponseProcessingContext(assessmentItem);
  const maxElement = parseElement(`<qti-max>${values.map(floatBaseValue).join('')}</qti-max>`);
  const max = new Max();
  max.init(maxElement, getExpressionFactory());
  // act
  return max.apply(context)!.value;
}

describe('MaxTests', () => {
  it('QtiMaxIsZero', () => {
    expect(intParse(applyMax(0.0, 0.0))).toBe(0);
  });

  it('QtiMaxIsOne', () => {
    expect(intParse(applyMax(0.0, 1.0, 0.0))).toBe(1);
  });

  it('QtiMaxIsThree', () => {
    expect(intParse(applyMax(3.0, 1.0, 2.0))).toBe(3);
  });
});
