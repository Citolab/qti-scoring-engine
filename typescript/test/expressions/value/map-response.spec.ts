import { describe, expect, it } from 'vitest';
import { MapResponse } from '../../../src/core/expressions/general/map-response.js';
import type { ResponseDeclaration } from '../../../src/core/model/variables.js';
import { createAssessmentItem, getDefaultResponseProcessingContext, getExpressionFactory, parseElement, toResponseVariable } from '../../helpers.js';

/** int.Parse: only an integer is accepted. */
function intParse(value: string | null | undefined): number {
  if (value === null || value === undefined || !/^\s*[+-]?\d+\s*$/.test(value)) {
    throw new Error(`Not an integer: ${value}`);
  }
  return Number(value);
}

function responseDeclaration(): ResponseDeclaration {
  return {
    baseType: 'string',
    cardinality: 'single',
    identifier: 'RESPONSE',
    mapping: {
      defaultValue: 0,
      mapEntries: [
        { mapKey: 'A', mappedValue: 1, caseSensitive: false },
        { mapKey: 'B', mappedValue: 2, caseSensitive: false },
        { mapKey: 'C', mappedValue: 3, caseSensitive: false },
      ],
    },
  };
}

function scoreFor(response: string): string | null | undefined {
  // arrange
  const responseVariable = toResponseVariable(response);
  const assessmentItem = createAssessmentItem([], [responseDeclaration()]);
  const context = getDefaultResponseProcessingContext(assessmentItem);
  context.itemResult!.responseVariables = new Map([[responseVariable.identifier, responseVariable]]);
  context.responseVariables = context.itemResult!.responseVariables;

  const mapResponseElement = parseElement('<mapResponse identifier="RESPONSE"/>');
  const mapResponse = new MapResponse();
  // act
  mapResponse.init(mapResponseElement, getExpressionFactory());
  const score = mapResponse.apply(context);
  return score!.value;
}

describe('MapResponseTest', () => {
  it('MapA', () => {
    expect(intParse(scoreFor('A'))).toBe(1);
  });

  it('MapB', () => {
    expect(intParse(scoreFor('B'))).toBe(2);
  });

  it('MapC', () => {
    expect(intParse(scoreFor('C'))).toBe(3);
  });
});
