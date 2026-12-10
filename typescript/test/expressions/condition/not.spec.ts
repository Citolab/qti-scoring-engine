import { beforeEach, describe, expect, it } from 'vitest';
import { Not } from '../../../src/core/expressions/condition/not.js';
import {
  getDefaultResponseProcessingContextAndLogger,
  getExpressionFactory,
  loggedTimes,
  parseElement,
  ReturnFalse,
  ReturnTrue,
} from '../../helpers.js';

/** The results of qti-not are expression cases: conformance/cases/expressions-logic.json. */
describe('NotTests', () => {
  beforeEach(() => {
    ReturnTrue.init();
    ReturnFalse.init();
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
