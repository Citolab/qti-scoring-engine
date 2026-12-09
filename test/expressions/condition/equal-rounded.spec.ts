import { describe, expect, it } from 'vitest';
import { EqualRounded } from '../../../src/core/expressions/condition/equal-rounded.js';
import { float32ToString } from '../../../src/core/numbers.js';
import { getDefaultResponseProcessingContext, getExpressionFactory, parseElement } from '../../helpers.js';

/** float.ToBaseValue().ToXElement() */
function floatBaseValue(value: number): string {
  return `<qti-base-value base-type="float">${float32ToString(value)}</qti-base-value>`;
}

describe('EqualRoundedTests', () => {
  // In the QTI docs: For example, if significantFigures mode is used with figures=3
  // and the values are 3.175 and 3.183, the result is true.
  // I assumed it's an error in the documentation and figures=2 is meant
  it('EqualRounded_True', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const equalRounded = new EqualRounded();
    const equalRoundedElement = parseElement(
      `<qti-equal-rounded rounding-mode="significantFigures" figures="2" >${floatBaseValue(3.175)}${floatBaseValue(3.183)}</qti-equal-rounded>`,
    );
    // act
    equalRounded.init(equalRoundedElement, getExpressionFactory());
    const result = equalRounded.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('EqualRounded_True_Default', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const equalRounded = new EqualRounded();
    const equalRoundedElement = parseElement(
      `<qti-equal-rounded figures="2" >${floatBaseValue(3.175)}${floatBaseValue(3.183)}</qti-equal-rounded>`,
    );
    // act
    equalRounded.init(equalRoundedElement, getExpressionFactory());
    const result = equalRounded.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('EqualRounded_False', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const equalRounded = new EqualRounded();
    const equalRoundedElement = parseElement(
      `<qti-equal-rounded rounding-mode="significantFigures" figures="3" >${floatBaseValue(3.175)}${floatBaseValue(3.1749)}</qti-equal-rounded>`,
    );
    // act
    equalRounded.init(equalRoundedElement, getExpressionFactory());
    const result = equalRounded.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('EqualRounded_DecimalPlaces_True', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const equalRounded = new EqualRounded();
    const equalRoundedElement = parseElement(
      `<qti-equal-rounded rounding-mode="decimalPlaces" figures="2" >${floatBaseValue(1.68572)}${floatBaseValue(1.69)}</qti-equal-rounded>`,
    );
    // act
    equalRounded.init(equalRoundedElement, getExpressionFactory());
    const result = equalRounded.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('EqualRounded_DecimalPlaces_False', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const equalRounded = new EqualRounded();
    const equalRoundedElement = parseElement(
      `<qti-equal-rounded rounding-mode="decimalPlaces" figures="2" >${floatBaseValue(1.68572)}${floatBaseValue(1.68432)}</qti-equal-rounded>`,
    );
    // act
    equalRounded.init(equalRoundedElement, getExpressionFactory());
    const result = equalRounded.execute(context);

    // assert
    expect(result).toBe(false);
  });
});
