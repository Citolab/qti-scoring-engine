import { describe, expect, it } from 'vitest';
import { Gte } from '../../../src/core/expressions/condition/gte.js';
import { float32ToString } from '../../../src/core/numbers.js';
import { getDefaultResponseProcessingContext, getExpressionFactory, parseElement } from '../../helpers.js';

/** float.ToBaseValue().ToXElement() */
function floatBaseValue(value: number): string {
  return `<qti-base-value base-type="float">${float32ToString(value)}</qti-base-value>`;
}

describe('GteTests', () => {
  it('OneGreaterThanZero', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const gte = new Gte();
    const gteElement = parseElement(`<qti-gte>${floatBaseValue(1.0)}${floatBaseValue(0.0)}</qti-gte>`);
    // act
    gte.init(gteElement, getExpressionFactory());
    const result = gte.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('ZeroSmallerThanOne', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const gte = new Gte();
    const gteElement = parseElement(`<qti-gte>${floatBaseValue(0.0)}${floatBaseValue(1.0)}</qti-gte>`);
    // act
    gte.init(gteElement, getExpressionFactory());
    const result = gte.execute(context);

    // assert
    expect(result).toBe(false);
  });

  it('EqualReturnsTrue', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const gte = new Gte();
    const gteElement = parseElement(`<qti-gte>${floatBaseValue(1.0)}${floatBaseValue(1.0)}</qti-gte>`);
    // act
    gte.init(gteElement, getExpressionFactory());
    const result = gte.execute(context);

    // assert
    expect(result).toBe(true);
  });
});
