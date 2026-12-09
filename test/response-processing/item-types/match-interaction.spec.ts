import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../../src/core/model/assessment-item.js';
import { processResponses } from '../../../src/core/processing/response-processor.js';
import {
  addCandidateResponses,
  getBasicAssessmentResult,
  getDocument,
  getExpressionFactory,
  getScoreForItem,
  spyLogger,
} from '../../helpers.js';

//<correctResponse>
//  <value>C R</value>
//  <value>D M</value>
//  <value>L M</value>
//  <value>P T</value>
//</correctResponse>
//<mapping defaultValue="0">
//  <mapEntry mapKey="C R" mappedValue="1"/>
//  <mapEntry mapKey="D M" mappedValue="0.5"/>
//  <mapEntry mapKey="L M" mappedValue="0.5"/>
//  <mapEntry mapKey="P T" mappedValue="1"/>
//</mapping>
describe('MatchInteractionTests', () => {
  const score = (values: string[]): string | null => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(
      logger,
      getDocument('2x/ResponseProcessing/IMS-examples/match.xml'),
      getExpressionFactory(),
    );
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponses(assessmentResult, assessmentItem.identifier, 'RESPONSE', values, 'directedPair', 'multiple');

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
  };

  it('IMS_ExampleMatchInteractionResponseProcessing_Correct', () => {
    const result = score(['C R', 'D M', 'L M', 'P T']);
    expect(result).toBe('3');
  });

  it('IMS_ExampleMatchInteractionResponseProcessing_Incorrect', () => {
    const result = score(['P R', 'D M', 'L M', 'P T']);
    expect(result).toBe('2');
  });

  it('IMS_ExampleMatchInteractionResponseProcessing_Incorrect2', () => {
    const result = score(['D M', 'L M', 'P T']);
    expect(result).toBe('2');
  });
});
