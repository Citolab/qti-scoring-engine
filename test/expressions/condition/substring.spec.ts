import { describe, expect, it } from 'vitest';
import { Substring } from '../../../src/core/expressions/condition/substring.js';
import { getDefaultResponseProcessingContext, getExpressionFactory, parseElement } from '../../helpers.js';

/** "value".ToBaseValue().ToXElement() */
function stringValue(value: string): string {
  return `<qti-base-value base-type="string">${value}</qti-base-value>`;
}

describe('SubstringTests', () => {
  it('IsSubstring', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const substring = new Substring();
    const substringElement = parseElement(`<qti-substring>${stringValue('Me')}${stringValue('TestMe!')}</qti-substring>`);

    // act
    substring.init(substringElement, getExpressionFactory());
    const result = substring.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('IsSubstringInCorrect', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const substring = new Substring();
    const substringElement = parseElement(`<qti-substring>${stringValue('Not')}${stringValue('TestMe!')}</qti-substring>`);

    // act
    substring.init(substringElement, getExpressionFactory());
    const result = substring.execute(context);

    // assert
    expect(result).toBe(false);
  });

  it('IsSubstringIncorrectCasing', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const substring = new Substring();
    const substringElement = parseElement(`<qti-substring>${stringValue('me')}${stringValue('TestMe!')}</qti-substring>`);

    // act
    substring.init(substringElement, getExpressionFactory());
    const result = substring.execute(context);

    // assert
    expect(result).toBe(false);
  });

  it('IsSubstringCorrectCasing', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const substring = new Substring();
    const substringElement = parseElement(
      `<qti-substring case-sensitive="false">${stringValue('me')}${stringValue('TestMe!')}</qti-substring>`,
    );

    // act
    substring.init(substringElement, getExpressionFactory());
    const result = substring.execute(context);

    // assert
    expect(result).toBe(true);
  });
});
