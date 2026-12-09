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
//	<value>A P</value>
//	<value>C M</value>
//	<value>D L</value>
//</correctResponse>
//<mapping defaultValue="0">
//	<mapEntry mapKey="A P" mappedValue="2"/>
//	<mapEntry mapKey="C M" mappedValue="1"/>
//	<mapEntry mapKey="D L" mappedValue="1"/>
//</mapping>
describe('AssociateInteractionTests', () => {
  const score = (values: string[]): string | null => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(
      logger,
      getDocument('2x/ResponseProcessing/IMS-examples/associate.xml'),
      getExpressionFactory(),
    );
    const assessmentResult = getBasicAssessmentResult();
    addCandidateResponses(assessmentResult, assessmentItem.identifier, 'RESPONSE', values, 'pair', 'ordered');

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, assessmentItem.identifier, 'SCORE');
  };

  it('IMS_ExampleAssociateInteractionResponseProcessing_Correct', () => {
    const result = score(['A P', 'C M', 'D L']);
    expect(result).toBe('4');
  });

  it('IMS_ExampleAssociateInteractionResponseProcessing_Correct2', () => {
    const result = score(['P A', 'C M', 'D L']);
    expect(result).toBe('4');
  });

  it('IMS_ExampleAssociateInteractionResponseProcessing_Partly_Correct', () => {
    const result = score(['P A', 'D L']);
    expect(result).toBe('3');
  });

  it('IMS_ExampleAssociateInteractionResponseProcessing_Incorrect', () => {
    const result = score(['P C', 'D M', 'L A']);
    expect(result).toBe('0');
  });
});
