import { beforeEach, describe, expect, it } from 'vitest';
import { And } from '../../../src/core/expressions/condition/and.js';
import { getDefaultResponseProcessingContext, getExpressionFactory, parseElement, ReturnFalse, ReturnTrue } from '../../helpers.js';

describe('AndTests', () => {
  beforeEach(() => {
    ReturnTrue.init();
    ReturnFalse.init();
  });

  it('CheckTwoTrueValues', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const and = new And();
    const andElement = parseElement('<qti-and><returnTrue/><returnTrue/></qti-and>');

    // act
    and.init(andElement, getExpressionFactory());
    const result = and.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('CheckOneTrueAndFalseValues', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const and = new And();
    const andElement = parseElement('<qti-and><returnTrue/><returnFalse/></qti-and>');

    and.init(andElement, getExpressionFactory());
    // act
    const result = and.execute(context);
    // assert
    expect(result).toBe(false);
  });

  it('CheckFalseValues', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const and = new And();
    const andElement = parseElement('<qti-and><returnFalse/><returnFalse/></qti-and>');
    // act
    and.init(andElement, getExpressionFactory());
    const result = and.execute(context);
    // assert
    expect(result).toBe(false);
  });
});
