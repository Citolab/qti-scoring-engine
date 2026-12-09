import { beforeEach, describe, expect, it } from 'vitest';
import { Not } from '../../../src/core/expressions/condition/not.js';
import {
  getDefaultResponseProcessingContext,
  getDefaultResponseProcessingContextAndLogger,
  getExpressionFactory,
  loggedTimes,
  parseElement,
  ReturnFalse,
  ReturnTrue,
} from '../../helpers.js';

describe('NotTests', () => {
  beforeEach(() => {
    ReturnTrue.init();
    ReturnFalse.init();
  });

  it('IsFalse', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const not = new Not();
    const notElement = parseElement('<qti-not><returnTrue/></qti-not>');

    // act
    not.init(notElement, getExpressionFactory());
    const result = not.execute(context);

    // assert
    expect(result).toBe(false);
  });

  it('IsTrue', () => {
    // arrange
    const context = getDefaultResponseProcessingContext(null);
    const not = new Not();
    const notElement = parseElement('<qti-not><returnFalse/></qti-not>');

    // act
    not.init(notElement, getExpressionFactory());
    const result = not.execute(context);

    // assert
    expect(result).toBe(true);
  });

  it('ErrorTwoChilds', () => {
    const contextInfo = getDefaultResponseProcessingContextAndLogger(null);

    // arrange
    const not = new Not();
    const notElement = parseElement('<qti-not><returnTrue/><returnTrue/></qti-not>');

    // act
    not.init(notElement, getExpressionFactory());
    not.execute(contextInfo.context);

    // assert
    expect(loggedTimes(contextInfo.logger.error, 'Not element should contain only one child')).toBe(1);
  });
});
