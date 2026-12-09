import { describe, expect, it } from 'vitest';
import { ResponseCondition } from '../../../src/core/expressions/condition/response-condition.js';
import { AssessmentItem } from '../../../src/core/model/assessment-item.js';
import type { OutcomeDeclaration } from '../../../src/core/model/variables.js';
import {
  getDefaultResponseProcessingContext,
  getElementWithValue,
  getExpressionFactory,
  parseElement,
  parseXml,
  serialize,
  spyLogger,
} from '../../helpers.js';

function unitTestResultDeclarations(): Map<string, OutcomeDeclaration> {
  return new Map<string, OutcomeDeclaration>([
    [
      'UNITTEST_RESULT',
      {
        baseType: 'string',
        cardinality: 'single',
        identifier: 'UNITTEST_RESULT',
        defaultValue: 0,
      },
    ],
  ]);
}

/**
 * <qti-response-condition> with the if, else-if and else of the C# test added. The C# helpers
 * GetElementWithValue of ResponseIf, ResponseElseIf and ResponseElse all build a qti-response-if.
 */
function responseConditionElement(ifResult: boolean, elseIfResult: boolean, elseResult: boolean): Element {
  return parseElement(
    `<qti-response-condition>${serialize(getElementWithValue(ifResult, 'qti-if', 'UNITTEST_RESULT'))}${serialize(
      getElementWithValue(elseIfResult, 'qti-else-if', 'UNITTEST_RESULT'),
    )}${serialize(getElementWithValue(elseResult, 'qti-else', 'UNITTEST_RESULT'))}</qti-response-condition>`,
  );
}

describe('ResponseConditionTests', () => {
  it('ExecuteIf', () => {
    // arrange
    const logger = spyLogger();
    const context = getDefaultResponseProcessingContext(
      new AssessmentItem(logger, parseXml('<qti-asssessment-item/>'), getExpressionFactory()),
    );

    context.assessmentItem!.outcomeDeclarations = unitTestResultDeclarations();
    context.outcomeDeclarations = context.assessmentItem!.outcomeDeclarations;

    const element = responseConditionElement(true, true, true);
    // act
    const responseCondition = new ResponseCondition();
    responseCondition.init(element, getExpressionFactory());
    responseCondition.execute(context);

    // assert
    expect(context.itemResult!.outcomeVariables.get('UNITTEST_RESULT')!.value).toBe('qti-if');
  });

  it('ExecuteElseIf', () => {
    // arrange
    const logger = spyLogger();
    const context = getDefaultResponseProcessingContext(
      new AssessmentItem(logger, parseXml('<qti-asssessment-item/>'), getExpressionFactory()),
    );

    context.assessmentItem!.outcomeDeclarations = unitTestResultDeclarations();
    context.outcomeDeclarations = context.assessmentItem!.outcomeDeclarations;

    const element = responseConditionElement(false, true, true);
    // act
    const responseCondition = new ResponseCondition();
    responseCondition.init(element, getExpressionFactory());
    responseCondition.execute(context);

    // assert
    expect(context.itemResult!.outcomeVariables.get('UNITTEST_RESULT')!.value).toBe('qti-else-if');
  });

  it('ExecuteElse', () => {
    // arrange
    const logger = spyLogger();
    const context = getDefaultResponseProcessingContext(
      new AssessmentItem(logger, parseXml('<asssessmentItem/>'), getExpressionFactory()),
    );

    context.assessmentItem!.outcomeDeclarations = unitTestResultDeclarations();
    context.outcomeDeclarations = context.assessmentItem!.outcomeDeclarations;

    const element = responseConditionElement(false, false, true);
    // act
    const responseCondition = new ResponseCondition();
    responseCondition.init(element, getExpressionFactory());
    responseCondition.execute(context);

    // assert
    expect(context.itemResult!.outcomeVariables.get('UNITTEST_RESULT')!.value).toBe('qti-else');
  });
});
