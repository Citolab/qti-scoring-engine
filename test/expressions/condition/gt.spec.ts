import { describe, expect, it } from 'vitest';
import { Gt } from '../../../src/core/expressions/condition/gt.js';
import { float32ToString } from '../../../src/core/numbers.js';
import { getDefaultResponseProcessingContext, getExpressionFactory, parseElement } from '../../helpers.js';

/** float.ToBaseValue().ToXElement() */
function floatBaseValue(value: number): string {
  return `<qti-base-value base-type="float">${float32ToString(value)}</qti-base-value>`;
}

describe('GtTests', () => {
  it('OneGreaterThanZero', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const gt = new Gt();
    const gtElement = parseElement(`<qti-gt>${floatBaseValue(1.0)}${floatBaseValue(0.0)}</qti-gt>`);
    // act
    gt.init(gtElement, getExpressionFactory());
    const result = gt.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('ZeroSmallerThanOne', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const gt = new Gt();
    const gtElement = parseElement(`<qti-gt>${floatBaseValue(0.0)}${floatBaseValue(1.0)}</qti-gt>`);
    // act
    gt.init(gtElement, getExpressionFactory());
    const result = gt.execute(context);

    // assert
    expect(result).toBe(false);
  });

  it('EqualReturnsFalse', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const gt = new Gt();
    const gtElement = parseElement(`<qti-gt>${floatBaseValue(1.0)}${floatBaseValue(1.0)}</qti-gt>`);
    // act
    gt.init(gtElement, getExpressionFactory());
    const result = gt.execute(context);

    // assert
    expect(result).toBe(false);
  });
});
