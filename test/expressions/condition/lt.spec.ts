import { describe, expect, it } from 'vitest';
import { Lt } from '../../../src/core/expressions/condition/lt.js';
import { float32ToString } from '../../../src/core/numbers.js';
import { getDefaultResponseProcessingContext, getExpressionFactory, parseElement } from '../../helpers.js';

/** float.ToBaseValue().ToXElement() */
function floatBaseValue(value: number): string {
  return `<qti-base-value base-type="float">${float32ToString(value)}</qti-base-value>`;
}

describe('LtTests', () => {
  it('OneGreaterThanZero', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const lt = new Lt();
    const ltElement = parseElement(`<qti-lt>${floatBaseValue(1.0)}${floatBaseValue(0.0)}</qti-lt>`);
    // act
    lt.init(ltElement, getExpressionFactory());
    const result = lt.execute(context);

    // assert
    expect(result).toBe(false);
  });

  it('ZeroSmallerThanOne', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const lt = new Lt();
    const ltElement = parseElement(`<qti-lt>${floatBaseValue(0.0)}${floatBaseValue(1.0)}</qti-lt>`);
    // act
    lt.init(ltElement, getExpressionFactory());
    const result = lt.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('EqualReturnsFalse', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const lt = new Lt();
    const ltElement = parseElement(`<qti-lt>${floatBaseValue(1.0)}${floatBaseValue(1.0)}</qti-lt>`);
    // act
    lt.init(ltElement, getExpressionFactory());
    const result = lt.execute(context);

    // assert
    expect(result).toBe(false);
  });
});
