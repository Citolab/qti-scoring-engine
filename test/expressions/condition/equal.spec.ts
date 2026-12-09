import { describe, expect, it } from 'vitest';
import { Equal } from '../../../src/core/expressions/condition/equal.js';
import {
  getDefaultResponseProcessingContext,
  getDefaultResponseProcessingContextAndLogger,
  getExpressionFactory,
  loggedTimes,
  parseElement,
} from '../../helpers.js';

/** "value".ToBaseValue().ToXElement() */
function stringValue(value: string): string {
  return `<qti-base-value base-type="string">${value}</qti-base-value>`;
}

describe('EqualTest', () => {
  it('IncorrectAnswer', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const base1 = stringValue('1');
    const base2 = stringValue('0');
    const equal = new Equal();
    const equalElement = parseElement(`<qti-equal tolerance-mode="exact">${base1}${base2}</qti-equal>`);
    // act
    equal.init(equalElement, getExpressionFactory());
    const result = equal.execute(context);
    // assert
    expect(result).toBe(false);
  });

  it('CorrectAnswer', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const base1 = stringValue('1.234');
    const base2 = stringValue('1.234');
    const equal = new Equal();
    const equalElement = parseElement(`<qti-equal>${base1}${base2}</qti-equal>`);
    // act
    equal.init(equalElement, getExpressionFactory());
    const result = equal.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('IncorrectAnswerDecimalPoint', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const base1 = stringValue('1.234');
    const base2 = stringValue('1,234');
    const equal = new Equal();
    const equalElement = parseElement(`<qti-equal>${base1}${base2}</qti-equal>`);
    // act
    equal.init(equalElement, getExpressionFactory());
    const result = equal.execute(context);

    // assert
    expect(result).toBe(false);
  });

  it('ErrorNoFloat', () => {
    // arrange
    const contextInfo = getDefaultResponseProcessingContextAndLogger(null);
    const base1 = stringValue('nofloat');
    const base2 = stringValue('1,234');
    const equal = new Equal();
    const equalElement = parseElement(`<qti-equal>${base1}${base2}</qti-equal>`);
    // act
    equal.init(equalElement, getExpressionFactory());
    equal.execute(contextInfo.context);

    // assert
    expect(loggedTimes(contextInfo.logger.error, " - 900001: couldn't convert nofloat and/or 1,234 to float.")).toBe(1);
  });

  it('ErrorUnsupportedToleranceMode', () => {
    // arrange
    const contextInfo = getDefaultResponseProcessingContextAndLogger(null);
    const base1 = stringValue('nofloat');
    const base2 = stringValue('1,234');
    const equal = new Equal();
    const equalElement = parseElement(`<qti-equal tolerance-mode="relative">${base1}${base2}</qti-equal>`);
    // act
    equal.init(equalElement, getExpressionFactory());
    equal.execute(contextInfo.context);

    // assert
    expect(loggedTimes(contextInfo.logger.error, ' - 900001: Unsupported tolerance-mode: relative')).toBe(1);
  });
});
