import { beforeEach, describe, expect, it } from 'vitest';
import { Or } from '../../../src/core/expressions/condition/or.js';
import { getDefaultResponseProcessingContext, getExpressionFactory, parseElement, ReturnFalse, ReturnTrue } from '../../helpers.js';

describe('OrTests', () => {
  beforeEach(() => {
    ReturnTrue.init();
    ReturnFalse.init();
  });

  it('CheckTwoTrueValues', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const or = new Or();
    const orElement = parseElement('<qti-or><returnTrue/><returnTrue/></qti-or>');
    // act
    or.init(orElement, getExpressionFactory());
    const result = or.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('CheckOneTrueAndFalseValues', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const or = new Or();
    const orElement = parseElement('<qti-or><returnTrue/><returnFalse/></qti-or>');
    // act
    or.init(orElement, getExpressionFactory());
    const result = or.execute(context);
    // assert
    expect(result).toBe(true);
  });

  it('CheckFalseValues', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const or = new Or();
    const orElement = parseElement('<qti-or><returnFalse/><returnFalse/></qti-or>');
    // act
    or.init(orElement, getExpressionFactory());
    const result = or.execute(context);
    // assert
    expect(result).toBe(false);
  });
});
