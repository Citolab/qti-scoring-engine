import { describe, expect, it } from 'vitest';
import { Lte } from '../../../src/core/expressions/condition/lte.js';
import { float32ToString } from '../../../src/core/numbers.js';
import { getDefaultResponseProcessingContext, getExpressionFactory, parseElement } from '../../helpers.js';

/** float.ToBaseValue().ToXElement() */
function floatBaseValue(value: number): string {
  return `<qti-base-value base-type="float">${float32ToString(value)}</qti-base-value>`;
}

describe('LteTests', () => {
  it('OneGreaterThanZero', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const lte = new Lte();
    const lteElement = parseElement(`<qti-lte>${floatBaseValue(1.0)}${floatBaseValue(0.0)}</qti-lte>`);
    // act
    lte.init(lteElement, getExpressionFactory());
    const result = lte.execute(context);

    // assert
    expect(result).toBe(false);
  });

  it('ZeroSmallerThanOne', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const lte = new Lte();
    const lteElement = parseElement(`<qti-lte>${floatBaseValue(0.0)}${floatBaseValue(1.0)}</qti-lte>`);
    // act
    lte.init(lteElement, getExpressionFactory());
    const result = lte.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('EqualReturnsTrue', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const lte = new Lte();
    const lteElement = parseElement(`<qti-lte>${floatBaseValue(1.0)}${floatBaseValue(1.0)}</qti-lte>`);
    // act
    lte.init(lteElement, getExpressionFactory());
    const result = lte.execute(context);

    // assert
    expect(result).toBe(true);
  });
});
