import { describe, expect, it } from 'vitest';
import { StringMatch } from '../../../src/core/expressions/condition/string-match.js';
import type { BaseType } from '../../../src/core/model/types.js';
import { float32ToString } from '../../../src/core/numbers.js';
import { getDefaultResponseProcessingContext, getExpressionFactory, parseElement } from '../../helpers.js';

/** value.ToBaseValue().ToXElement() */
function baseValue(baseType: BaseType, value: string): string {
  return `<qti-base-value base-type="${baseType}">${value}</qti-base-value>`;
}
const stringValue = (value: string) => baseValue('string', value);
const floatValue = (value: number) => baseValue('float', float32ToString(value));

describe('StringMatchTest', () => {
  it('IncorrectAnswer', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const base1 = stringValue('myanswer');
    const base2 = stringValue('correctAnswer');
    const stringMatch = new StringMatch();
    const stringMatchElement = parseElement(`<qti-string-match>${base1}${base2}</qti-string-match>`);
    // act
    stringMatch.init(stringMatchElement, getExpressionFactory());
    const result = stringMatch.execute(context);

    // assert
    expect(result).toBe(false);
  });

  it('CorrectAnswer', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const base1 = stringValue('correctAnswer');
    const base2 = stringValue('correctAnswer');
    const stringMatch = new StringMatch();
    const stringMatchElement = parseElement(`<qti-string-match>${base1}${base2}</qti-string-match>`);
    // act
    stringMatch.init(stringMatchElement, getExpressionFactory());
    const result = stringMatch.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('IncorrectAnswerCasing', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const base1 = stringValue('correctAnswer');
    const base2 = stringValue('CorrectAnswer');
    const stringMatch = new StringMatch();
    const stringMatchElement = parseElement(`<qti-string-match>${base1}${base2}</qti-string-match>`);
    // act
    stringMatch.init(stringMatchElement, getExpressionFactory());
    const result = stringMatch.execute(context);

    // assert
    expect(result).toBe(false);
  });

  it('IncorrectAnswerCasing2', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const base1 = stringValue('correctAnswer');
    const base2 = stringValue('CorrectAnswer');
    const stringMatch = new StringMatch();
    const stringMatchElement = parseElement(`<qti-string-match case-sensitive="true">${base1}${base2}</qti-string-match>`);
    // act
    stringMatch.init(stringMatchElement, getExpressionFactory());
    const result = stringMatch.execute(context);

    // assert
    expect(result).toBe(false);
  });

  it('CorrectAnswerCasing', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const base1 = stringValue('correctAnswer');
    const base2 = stringValue('CorrectAnswer');
    const stringMatch = new StringMatch();
    const stringMatchElement = parseElement(`<qti-string-match case-sensitive="false">${base1}${base2}</qti-string-match>`);
    // act
    stringMatch.init(stringMatchElement, getExpressionFactory());
    const result = stringMatch.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('IncorrectAnswerFloat', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const base1 = floatValue(1.0);
    const base2 = stringValue('1.0');
    const stringMatch = new StringMatch();
    const stringMatchElement = parseElement(`<stringMatch caseSensitive="false">${base1}${base2}</stringMatch>`);
    // act
    stringMatch.init(stringMatchElement, getExpressionFactory());
    const result = stringMatch.execute(context);

    // assert
    expect(result).toBe(false);
  });

  it('CorrectAnswerFloat', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const base1 = floatValue(1.0);
    const base2 = stringValue('1');
    const stringMatch = new StringMatch();
    const stringMatchElement = parseElement(`<qti-string-match case-sensitive="false">${base1}${base2}</qti-string-match>`);
    // act
    stringMatch.init(stringMatchElement, getExpressionFactory());
    const result = stringMatch.execute(context);

    // assert
    expect(result).toBe(true);
  });
});
