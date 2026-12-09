import { describe, expect, it } from 'vitest';
import { Min } from '../../../src/core/expressions/value/min.js';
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

function applyMin(...values: number[]): string | null | undefined {
  const assessmentItem = createAssessmentItem([]);
  const context = getDefaultResponseProcessingContext(assessmentItem);
  const minElement = parseElement(`<qti-min>${values.map(floatBaseValue).join('')}</qti-min>`);
  const min = new Min();
  min.init(minElement, getExpressionFactory());
  // act
  return min.apply(context)!.value;
}

describe('MinTests', () => {
  it('QtiMinIsZero', () => {
    expect(intParse(applyMin(0.0, 0.0))).toBe(0);
  });

  it('QtiMinIsOne', () => {
    expect(intParse(applyMin(2.0, 1.0, 4.0))).toBe(1);
  });

  it('QtiMinIsZero2', () => {
    expect(intParse(applyMin(3.0, 0.0, 2.0))).toBe(0);
  });
});
