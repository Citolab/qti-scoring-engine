import { describe, expect, it } from 'vitest';
import { Round } from '../../../src/core/expressions/value/round.js';
import { float32ToString } from '../../../src/core/numbers.js';
import { getDefaultResponseProcessingContext, getExpressionFactory, parseElement } from '../../helpers.js';

/** float.ToBaseValue().ToXElement() */
function floatBaseValue(value: number): string {
  return `<qti-base-value base-type="float">${float32ToString(value)}</qti-base-value>`;
}

/** float.Parse(value, CultureInfo.InvariantCulture) */
function parseFloat32(value: string | null | undefined): number {
  const result = Number(value);
  if (value === null || value === undefined || value.trim() === '' || Number.isNaN(result)) {
    throw new Error(`Not a float: ${value}`);
  }
  return Math.fround(result);
}

describe('RoundTests', () => {
  it('Round6_5', () => {
    const context = getDefaultResponseProcessingContext(null);
    const round = new Round();
    const roundElement = parseElement(`<qti-round>${floatBaseValue(6.5)}</qti-round>`);

    round.init(roundElement, getExpressionFactory());
    const score = round.apply(context);

    expect(parseFloat32(score?.value)).toBe(7);
  });

  it('Round6_8', () => {
    const context = getDefaultResponseProcessingContext(null);
    const round = new Round();
    const roundElement = parseElement(`<qti-round>${floatBaseValue(6.8)}</qti-round>`);
    round.init(roundElement, getExpressionFactory());
    const score = round.apply(context);

    expect(parseFloat32(score?.value)).toBe(7);
  });

  it('Round6_49', () => {
    const context = getDefaultResponseProcessingContext(null);
    const round = new Round();
    const roundElement = parseElement(`<qti-round>${floatBaseValue(6.49)}</qti-round>`);
    round.init(roundElement, getExpressionFactory());
    const score = round.apply(context);

    expect(parseFloat32(score?.value)).toBe(6);
  });
});
