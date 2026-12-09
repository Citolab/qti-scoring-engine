import type { ResponseProcessingOptions } from '../options.js';
import type { ProcessingContext } from '../processing/context.js';
import { stripAlphanumerics, tryParseDouble, tryParseFloat, tryParseInt, tryParseIntLiteral } from '../numbers.js';
import type { BaseType, BaseValue } from '../model/types.js';
import {
  outcomeValueToString,
  toVariable,
  tryGetNumber,
  type MapEntry,
  type OutcomeDeclaration,
  type OutcomeVariable,
} from '../model/variables.js';
import type { ValueExpression } from './base.js';

/** bool.TryParse: "true" or "false", ignoring case and surrounding white space. */
export function tryParseBool(value: string | null | undefined): boolean | null {
  const trimmed = value?.trim().toLowerCase();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  return null;
}

function optionsOf(ctx: ProcessingContext): ResponseProcessingOptions | null {
  return (ctx as { options?: ResponseProcessingOptions | null }).options ?? null;
}

/** Whether two single values are equal for their base type. */
export function compareSingleValues(
  value1: string | null | undefined,
  value2: string | null | undefined,
  baseType: BaseType,
  ctx: ProcessingContext,
): boolean {
  if (!value1 || !value2) {
    return false;
  }
  if ((baseType === 'integer' || baseType === 'float') && optionsOf(ctx)?.stripAlphanumericsFromNumericResponses) {
    value1 = stripAlphanumerics(value1, true);
    value2 = stripAlphanumerics(value2, true);
  }
  switch (baseType) {
    case 'identifier':
    case 'string':
    // these have no richer comparison than their literal value
    case 'uri':
    case 'file':
    case 'intOrIdentifier':
      return value1 === value2;
    case 'boolean': {
      const bool1 = tryParseBool(value1);
      const bool2 = tryParseBool(value2);
      if (bool1 !== null && bool2 !== null) {
        return bool1 === bool2;
      }
      ctx.logError(`Cannot convert ${value1} and/or ${value2} to boolean.`);
      break;
    }
    case 'duration': {
      // a duration is a number of seconds, so it compares like a float
      const duration1 = tryParseFloat(value1);
      const duration2 = tryParseFloat(value2);
      if (duration1 !== null && duration2 !== null) {
        return duration1 === duration2;
      }
      ctx.logError(`Cannot convert ${value1} and/or ${value2} to a duration.`);
      break;
    }
    case 'integer': {
      const int1 = tryParseInt(value1);
      const int2 = tryParseInt(value2);
      if (int1 !== null && int2 !== null) {
        return int1 === int2;
      }
      ctx.logError(`Cannot convert ${value1} and/or ${value2} to int.`);
      break;
    }
    case 'float': {
      const float1 = tryParseFloat(value1);
      const float2 = tryParseFloat(value2);
      if (float1 !== null && float2 !== null) {
        return float1 === float2;
      }
      ctx.logError(`couldn't convert ${value1} and/or ${value2} to float.`);
      break;
    }
    case 'pair':
    case 'directedPair': {
      const pair1 = value1.split(' ');
      const pair2 = value2.split(' ');
      if (pair1.length === 2 && pair2.length === 2) {
        // sort values because order is not important
        // WORKAROUND TO SUPPORT DIRECT PAIRS MIXED UP. ACTUALLY SHOULD ONLY BE SORTED FOR PAIRS
        if (baseType === 'pair') {
          pair1.sort(ordinalCompare);
          pair2.sort(ordinalCompare);
        }
        return pair1.join(' ') === pair2.join(' ');
      }
      ctx.logWarning(`compared two pair but one of the values does not have 2 values: 1: ${value1} 2: ${value2}`);
      break;
    }
  }
  return false;
}

/**
 * List.Sort() on strings uses the culture's comparer; for the identifiers of a pair any
 * consistent order does, so this is a plain code point comparison.
 */
function ordinalCompare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Whether a map entry matches a value, honouring its case-sensitive attribute. */
export function compareMapEntry(
  mapEntry: MapEntry,
  value2: string | null | undefined,
  baseType: BaseType,
  ctx: ProcessingContext,
): boolean {
  if (mapEntry.caseSensitive) {
    return compareSingleValues(mapEntry.mapKey, value2, baseType, ctx);
  }
  const mapKey = !mapEntry.mapKey?.trim() ? mapEntry.mapKey : mapEntry.mapKey.toUpperCase();
  const value2Upper = !value2?.trim() ? value2 : value2.toUpperCase();
  return compareSingleValues(mapKey, value2Upper, baseType, ctx);
}

/** The outcome variable with this identifier, created from its declaration when it is missing. */
export function getOutcomeVariable(
  id: string,
  outcomeDeclaration: OutcomeDeclaration | null,
  ctx: ProcessingContext,
  createIfNotExists = true,
): OutcomeVariable | null {
  if (!id) {
    ctx.logError('Cannot find attribute identifier');
    return null;
  }
  if (!ctx.outcomeVariables.has(id)) {
    if (createIfNotExists && outcomeDeclaration) {
      ctx.outcomeVariables.set(id, toVariable(outcomeDeclaration));
    } else {
      ctx.logError(`Outcome ${id} couldn't be found.`);
    }
  }
  return ctx.outcomeVariables.get(id) ?? null;
}

export function getOutcomeDeclaration(id: string, ctx: ProcessingContext): OutcomeDeclaration | null {
  if (!id) {
    ctx.logError('Cannot find attribute identifier');
    return null;
  }
  const declaration = ctx.outcomeDeclarations.get(id);
  if (!declaration) {
    ctx.logError(`Cannot find outcomeDeclaration: ${id}`);
    return null;
  }
  return declaration;
}

/**
 * The two values an operator compares. Applies case-sensitive="false" by lowering both, and a
 * forced base type. Null when there are not two or one of them is NULL.
 */
export function prepareForCompare(
  expressions: ValueExpression[],
  ctx: ProcessingContext,
  attributes: Map<string, string>,
  forceBaseType?: BaseType,
): [BaseValue, BaseValue] | null {
  let values = expressions.map((expression) => expression.apply(ctx));
  ctx.logInformation(
    `member check. Values: ${values
      .filter((v) => v?.value != null)
      .map((v) => v!.value)
      .join(', ')}`,
  );
  const caseSensitive = attributes.has('case-sensitive') ? tryParseBool(attributes.get('case-sensitive')) : null;
  if (caseSensitive === false) {
    ctx.logInformation('member check not case-sensitive');
    values = values.map((v) => {
      if (v) {
        // a container has no single value, its members are in values
        v.value = v.value?.toLowerCase() ?? v.value;
        v.values = v.values?.map((member) => member?.toLowerCase()) ?? v.values;
      }
      return v;
    });
  }
  if (values.length !== 2) {
    ctx.logError(`unexpected values to compare: expected: 2, retrieved: ${values.length}`);
    return null;
  }
  const [value1, value2] = values as [BaseValue | null, BaseValue | null];
  if (!value1 || !value2) {
    return null;
  }
  if (forceBaseType) {
    value1.baseType = forceBaseType;
    value2.baseType = forceBaseType;
  }
  if (value1.baseType !== value2.baseType) {
    ctx.logWarning(
      `baseType response and outcome does not match: ${value1.baseType} and ${value2.baseType}. Proceeding with type: ${value2.baseType}`,
    );
  }
  return [value1, value2];
}

/** Whether the first value is one of the members of the second. */
export function valueIsMemberOf(
  expressions: ValueExpression[],
  ctx: ProcessingContext,
  attributes: Map<string, string>,
  forceBaseType?: BaseType,
): boolean {
  const values = prepareForCompare(expressions, ctx, attributes, forceBaseType);
  if (!values) {
    return false;
  }
  const [value1, value2] = values;
  const possibleMatches: BaseValue[] = value2.values
    ? value2.values.map((value) => ({ baseType: value2.baseType, identifier: value2.identifier ?? null, value }))
    : [value2];
  return possibleMatches.some((possibleMatch) =>
    compareSingleValues(value1.value, possibleMatch.value, possibleMatch.baseType, ctx),
  );
}

/**
 * Resolves an attribute that is an integer or the identifier of a variable holding one, as
 * the spec allows for e.g. number-repeats, min/max and figures. Null when it is neither.
 */
export function tryResolveInteger(attributeValue: string | null | undefined, ctx: ProcessingContext): number | null {
  if (!attributeValue?.trim()) {
    return null;
  }
  const value = attributeValue.trim();
  const literal = tryParseIntLiteral(value);
  if (literal !== null) {
    return literal;
  }
  let variableValue: string | null = null;
  if (ctx.outcomeVariables.has(value)) {
    variableValue = outcomeValueToString(ctx.outcomeVariables.get(value)!.value);
  } else if (ctx.responseVariables.has(value)) {
    variableValue = ctx.responseVariables.get(value)!.value ?? null;
  }
  const referenced = tryParseDouble(variableValue);
  return referenced === null ? null : Math.trunc(referenced);
}

/**
 * The numbers of every child of a numeric operator. Null when one of them is NULL or not a
 * number: the operator itself is then NULL, as the spec prescribes.
 */
export function getNumbers(expressions: ValueExpression[], ctx: ProcessingContext, operatorName: string): number[] | null {
  const numbers: number[] = [];
  for (const expression of expressions) {
    const baseValue = expression.apply(ctx);
    const number = tryGetNumber(baseValue);
    if (number === null) {
      ctx.logInformation(`${operatorName}: '${baseValue?.value}' is not a number, the result is null.`);
      return null;
    }
    numbers.push(number);
  }
  return numbers;
}

/**
 * The two durations a duration operator compares, in seconds. Null when there are not exactly
 * two or one of them is not a duration.
 */
export function getDurations(expressions: ValueExpression[], ctx: ProcessingContext, operatorName: string): number[] | null {
  if (expressions.length !== 2) {
    ctx.logError(`${operatorName} should have two child expressions, found: ${expressions.length}`);
    return null;
  }
  const durations = getNumbers(expressions, ctx, operatorName);
  if (!durations) {
    return null;
  }
  if (durations[0]! < 0 || durations[1]! < 0) {
    ctx.logError(`${operatorName} compared a negative duration: ${durations[0]} and ${durations[1]}`);
    return null;
  }
  return durations;
}
