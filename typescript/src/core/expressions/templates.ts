import type { ElementSpec } from '../xml.js';

/**
 * The standard response processing templates, written out in full. An item that refers to one
 * gets this response processing instead. Kept as element descriptions rather than XML text,
 * so adding one to an item needs no parser.
 */

const variable = (identifier: string): ElementSpec => ({ name: 'qti-variable', attributes: { identifier } });

const setScore = (value: ElementSpec): ElementSpec => ({
  name: 'qti-set-outcome-value',
  attributes: { identifier: 'SCORE' },
  children: [value],
});

const floatValue = (text: string): ElementSpec => ({
  name: 'qti-base-value',
  attributes: { 'base-type': 'float' },
  text,
});

const scoreZeroWhenNull = (mapper: string): ElementSpec => ({
  name: 'qti-response-processing',
  children: [
    {
      name: 'qti-response-condition',
      children: [
        {
          name: 'qti-response-if',
          children: [{ name: 'qti-is-null', children: [variable('RESPONSE')] }, setScore(floatValue('0'))],
        },
        {
          name: 'qti-response-else',
          children: [setScore({ name: mapper, attributes: { identifier: 'RESPONSE' } })],
        },
      ],
    },
  ],
});

export const templates: Record<string, ElementSpec> = {
  match_correct: {
    name: 'qti-response-processing',
    children: [
      {
        name: 'qti-response-condition',
        children: [
          {
            name: 'qti-response-if',
            children: [
              {
                name: 'qti-match',
                children: [variable('RESPONSE'), { name: 'qti-correct', attributes: { identifier: 'RESPONSE' } }],
              },
              setScore(floatValue('1')),
            ],
          },
          { name: 'qti-response-else', children: [setScore(floatValue('0'))] },
        ],
      },
    ],
  },
  map_response: scoreZeroWhenNull('qti-map-response'),
  map_response_point: scoreZeroWhenNull('qti-map-response-point'),
};
