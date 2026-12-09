import { describe, expect, it } from 'vitest';
import { AssessmentItem } from '../../../src/core/model/assessment-item.js';
import { AssessmentResult } from '../../../src/core/model/assessment-result.js';
import { processResponses } from '../../../src/core/processing/response-processor.js';
import { getExpressionFactory, getScoreForItem, parseXml, spyLogger } from '../../helpers.js';

/**
 * Mapping a response that holds more than one value, read from an assessmentResult rather
 * than built by the caller: the result is the only place the values arrive separately.
 */
describe('MapResponseCardinalityTests', () => {
  const ItemIdentifier = 'ITM-MAPPING';

  const Item = (responseDeclaration: string, mapExpression: string): string =>
    `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${ItemIdentifier}" title="test">
                ${responseDeclaration}
                <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float">
                    <qti-default-value><qti-value>0</qti-value></qti-default-value>
                </qti-outcome-declaration>
                <qti-response-processing>
                    <qti-set-outcome-value identifier="SCORE">${mapExpression}</qti-set-outcome-value>
                </qti-response-processing>
            </qti-assessment-item>`;

  const Result = (cardinality: string, baseType: string, ...values: string[]): string => {
    const valueElements = values.map((value) => `<value>${value}</value>`).join('');
    return `<assessmentResult xmlns="http://www.imsglobal.org/xsd/imsqti_result_v2p2">
                    <context sourcedId="900001"/>
                    <itemResult identifier="${ItemIdentifier}" datestamp="2026-09-17T10:00:00" sessionStatus="final">
                        <responseVariable identifier="RESPONSE" cardinality="${cardinality}" baseType="${baseType}">
                            <candidateResponse>${valueElements}</candidateResponse>
                        </responseVariable>
                    </itemResult>
                </assessmentResult>`;
  };

  const Score = (itemXml: string, resultXml: string): string | null => {
    const logger = spyLogger();
    const assessmentItem = new AssessmentItem(logger, parseXml(itemXml), getExpressionFactory());
    const assessmentResult = new AssessmentResult(logger, parseXml(resultXml));

    processResponses(assessmentItem, assessmentResult, logger);

    return getScoreForItem(assessmentResult, ItemIdentifier, 'SCORE');
  };

  const MappedItem = (cardinality: string): string =>
    Item(
      `<qti-response-declaration identifier="RESPONSE" cardinality="${cardinality}" base-type="identifier">
                    <qti-mapping default-value="0">
                        <qti-map-entry map-key="A" mapped-value="1"/>
                        <qti-map-entry map-key="B" mapped-value="2"/>
                    </qti-mapping>
                </qti-response-declaration>`,
      `<qti-map-response identifier="RESPONSE"/>`,
    );

  const AreaMappedItem = (cardinality: string): string =>
    Item(
      `<qti-response-declaration identifier="RESPONSE" cardinality="${cardinality}" base-type="point">
                    <qti-area-mapping default-value="0">
                        <qti-area-map-entry shape="circle" coords="100,100,15" mapped-value="1"/>
                        <qti-area-map-entry shape="rect" coords="200,200,300,300" mapped-value="2"/>
                    </qti-area-mapping>
                </qti-response-declaration>`,
      `<qti-map-response-point identifier="RESPONSE"/>`,
    );

  it('MapResponse_Maps_Every_Value_Of_A_Multiple_Response', () => {
    expect(Score(MappedItem('multiple'), Result('multiple', 'identifier', 'A', 'B'))).toBe('3');
  });

  it('MapResponse_Maps_Every_Value_Of_An_Ordered_Response', () => {
    expect(Score(MappedItem('ordered'), Result('ordered', 'identifier', 'A', 'B'))).toBe('3');
  });

  it('MapResponse_Falls_Back_To_The_Default_Of_The_Mapping_Per_Value', () => {
    // B maps to 2, the unmapped C adds the default of 0
    expect(Score(MappedItem('multiple'), Result('multiple', 'identifier', 'B', 'C'))).toBe('2');
  });

  it('MapResponse_Maps_A_Single_Response', () => {
    expect(Score(MappedItem('single'), Result('single', 'identifier', 'A'))).toBe('1');
  });

  it('MapResponsePoint_Maps_Every_Point_Of_A_Multiple_Response', () => {
    expect(Score(AreaMappedItem('multiple'), Result('multiple', 'point', '100 105', '250 250'))).toBe('3');
  });

  it('MapResponsePoint_Maps_A_Single_Response', () => {
    expect(Score(AreaMappedItem('single'), Result('single', 'point', '100 105'))).toBe('1');
  });
});
