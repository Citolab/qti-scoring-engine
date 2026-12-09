import { doubleToString, float32ToString, formatValue, tryParseDouble } from '../numbers.js';
import type { ElementSpec } from '../xml.js';
import { isContainerCardinality, type BaseType, type BaseValue, type Cardinality, type Shape } from './types.js';

export interface MapEntry {
  mapKey: string;
  mappedValue: number;
  caseSensitive: boolean;
}

/** <qti-mapping default-value="0" lower-bound="0" upper-bound="1"> with its map entries. */
export interface Mapping {
  defaultValue: number;
  lowerBound?: number | null;
  upperBound?: number | null;
  mapEntries: MapEntry[];
}

export interface AreaMapEntry {
  coords: string;
  shape: Shape;
  mappedValue: number;
}

export interface AreaMapping {
  defaultValue: number;
  lowerBound?: number | null;
  upperBound?: number | null;
  areaMappings: AreaMapEntry[];
}

export interface InterpolationTableEntry {
  sourceValue: number;
  targetValue: number;
}

/**
 * An entry of a qti-match-table: an exact source value and what it maps to. Unlike the
 * interpolation table it does not cover a range, so the source value is kept as written.
 */
export interface MatchTableEntry {
  sourceValue: string;
  targetValue: string;
}

export interface ResponseDeclaration {
  identifier: string;
  cardinality: Cardinality;
  baseType: BaseType;
  correctResponse?: string | null;
  correctResponses?: string[] | null;
  correctResponseInterpretation?: string | null;
  defaultValues?: string[] | null;
  /** The default of a record declaration, by field identifier. */
  defaultFields?: Map<string, BaseValue> | null;
  mapping?: Mapping | null;
  areaMapping?: AreaMapping | null;
}

/** A value an outcome holds: text, or a number the engine set itself (such as a reset to 0). */
export type OutcomeValue = string | number | null | undefined;

export interface OutcomeDeclaration {
  identifier: string;
  cardinality: Cardinality;
  baseType: BaseType;
  defaultValue?: OutcomeValue;
  /** The default of a record declaration: one qti-value per field. */
  defaultFields?: Map<string, BaseValue> | null;
  /**
   * The default of a multiple or ordered declaration: every qti-value of qti-default-value, in
   * order. Null when there is none, which makes the outcome start as NULL.
   */
  defaultValues?: string[] | null;
  interpolationTable?: Array<InterpolationTableEntry | null> | null;
  matchTable?: MatchTableEntry[] | null;
}

interface VariableBase {
  identifier: string;
  cardinality: Cardinality;
  baseType: BaseType;
  /** The fields of a record variable, by field identifier. Null for every other cardinality. */
  fields?: Map<string, BaseValue> | null;
}

export interface OutcomeVariable extends VariableBase {
  value?: OutcomeValue;
  /**
   * The values of a multiple or ordered outcome, in order. Null or empty is NULL. Not used for
   * single and record outcomes.
   */
  values?: string[] | null;
}

export interface ResponseVariable extends VariableBase {
  /** The values joined with '&' once there is more than one. */
  value?: string | null;
  values?: string[] | null;
}

export function isContainer(variable: { cardinality: Cardinality } | null | undefined): boolean {
  return isContainerCardinality(variable?.cardinality);
}

/** The text of an outcome value, as C# object.ToString() writes it. */
export function outcomeValueToString(value: OutcomeValue): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  return typeof value === 'number' ? float32ToString(value) : value;
}

/** What an outcome starts as when its declaration has no default: 0 for a number. */
export function getDefaultValueByBaseType(baseType: BaseType): string | null {
  return baseType === 'float' || baseType === 'integer' ? '0' : null;
}

/**
 * A copy of a record, so that a variable built from a declaration does not write through to
 * the declaration that every result shares.
 */
export function copyFields(fields: Map<string, BaseValue> | null | undefined): Map<string, BaseValue> | null {
  if (!fields) {
    return null;
  }
  const copy = new Map<string, BaseValue>();
  for (const [key, field] of fields) {
    copy.set(key, {
      identifier: field?.identifier ?? null,
      baseType: field?.baseType ?? 'string',
      cardinality: field?.cardinality ?? null,
      value: field?.value ?? null,
    });
  }
  return copy;
}

/** A new outcome variable that starts at the default of its declaration. */
export function toVariable(declaration: OutcomeDeclaration): OutcomeVariable {
  return {
    identifier: declaration.identifier,
    baseType: declaration.baseType,
    cardinality: declaration.cardinality,
    fields: copyFields(declaration.defaultFields),
    // a copy, so that a variable does not write through to the shared declaration
    values: declaration.defaultValues ? [...declaration.defaultValues] : null,
    value: isContainer(declaration)
      ? null
      : declaration.defaultValue === null || declaration.defaultValue === undefined
        ? getDefaultValueByBaseType(declaration.baseType)
        : declaration.defaultValue,
  };
}

/** Same as toVariable; the C# engine has both names. */
export const createVariable = toVariable;

/** The value of an outcome variable as expressions read it. An empty container is NULL. */
export function outcomeVariableToBaseValue(variable: OutcomeVariable): BaseValue | null {
  if (variable.cardinality === 'record') {
    return {
      identifier: variable.identifier,
      baseType: variable.baseType,
      cardinality: 'record',
      fields: variable.fields ?? null,
    };
  }
  if (isContainer(variable)) {
    if (!variable.values || variable.values.length === 0) {
      return null;
    }
    return {
      identifier: variable.identifier,
      baseType: variable.baseType,
      cardinality: variable.cardinality,
      values: [...variable.values],
    };
  }
  return {
    baseType: variable.baseType,
    value:
      variable.value === null || variable.value === undefined
        ? getDefaultValueByBaseType(variable.baseType)
        : outcomeValueToString(variable.value),
  };
}

/** The value elements of a record variable, as they are written back to a result. */
export function toRecordValueElements(fields: Map<string, BaseValue> | null | undefined): ElementSpec[] {
  if (!fields) {
    return [];
  }
  return [...fields].map(([key, field]) => ({
    name: 'value',
    attributes: { fieldIdentifier: key, baseType: field?.baseType ?? 'string' },
    text: field?.value ?? '',
  }));
}

/** The outcomeVariable element of a result, as the engine writes it. */
export function outcomeVariableToElement(variable: OutcomeVariable): ElementSpec {
  const identifier = variable.identifier ?? '';
  if (variable.cardinality === 'record') {
    // a record has no base-type of its own: every field carries its own.
    return {
      name: 'outcomeVariable',
      attributes: { identifier, cardinality: variable.cardinality },
      children: toRecordValueElements(variable.fields),
    };
  }
  if (isContainer(variable)) {
    // Results Reporting: one value element per member, none at all when it is NULL. Members
    // are only reformatted when they are numbers: an identifier such as "01" is not a score.
    const isNumeric = variable.baseType === 'float' || variable.baseType === 'integer';
    return {
      name: 'outcomeVariable',
      attributes: { identifier, cardinality: variable.cardinality, baseType: variable.baseType },
      children: (variable.values ?? []).map((member) => ({
        name: 'value',
        text: (isNumeric ? formatValue(member) : member) ?? '',
      })),
    };
  }
  const value = formatValue(outcomeValueToString(variable.value));
  return {
    name: 'outcomeVariable',
    attributes: { identifier, cardinality: variable.cardinality, baseType: variable.baseType },
    children: [{ name: 'value', text: value ?? '' }],
  };
}

/**
 * The values of a response, one by one, the way the mapping operators need them. Values holds
 * them separately; Value holds them joined with an '&' once there is more than one, which
 * matches no map key and no point, so anything but a single response is mapped from Values.
 * A single response that carries several values is mapped from Values as well - the same
 * workaround for invalid response declarations that qti-variable makes.
 */
export function toCandidateValues(responseVariable: ResponseVariable | null | undefined): Array<string | null> {
  if (!responseVariable) {
    return [];
  }
  const hasMoreThanOneValue = !!responseVariable.values && responseVariable.values.length > 1;
  if (responseVariable.cardinality === 'single' && !hasMoreThanOneValue) {
    // changing a response writes Value, so for a single response that is the one to map
    return [responseVariable.value ?? null];
  }
  return responseVariable.values ?? [responseVariable.value ?? null];
}

/**
 * The members of a container. A single value is a container of one and NULL is no container
 * at all, which is how the container operators treat them.
 */
export function toValueList(baseValue: BaseValue | null | undefined): string[] | null {
  if (!baseValue) {
    return null;
  }
  if (baseValue.values) {
    return baseValue.values;
  }
  return baseValue.value === null || baseValue.value === undefined ? [] : [baseValue.value];
}

/**
 * The numeric value of an expression result. A NULL or non-numeric value has none, which
 * makes the operator reading it NULL as well.
 */
export function tryGetNumber(baseValue: BaseValue | null | undefined): number | null {
  if (!baseValue || baseValue.value === null || baseValue.value === undefined) {
    return null;
  }
  return tryParseDouble(baseValue.value);
}

/** A C# float as a value: the shortest text that reads back as the same 32-bit number. */
export function floatToBaseValue(value: number): BaseValue {
  return { baseType: 'float', value: float32ToString(value) };
}

/** A C# double as a value. */
export function doubleToBaseValue(value: number): BaseValue {
  return { baseType: 'float', value: doubleToString(value) };
}

/** A C# int as a value. */
export function intToBaseValue(value: number): BaseValue {
  return { baseType: 'integer', value: String(Math.trunc(value)) };
}

export function stringToBaseValue(value: string | null | undefined): BaseValue {
  return { baseType: 'string', value: value ?? null };
}

export function boolToBaseValue(value: boolean): BaseValue {
  return { baseType: 'boolean', value: value ? 'true' : 'false' };
}

/** A float outcome declaration with a default, as the engine adds for summed test scores. */
export function toOutcomeDeclaration(value: number, identifier = 'SCORE'): OutcomeDeclaration {
  return { identifier, baseType: 'float', cardinality: 'single', defaultValue: value };
}

/** The qti-outcome-declaration element of a declaration. */
export function outcomeDeclarationToElement(declaration: OutcomeDeclaration): ElementSpec {
  return {
    name: 'qti-outcome-declaration',
    attributes: {
      identifier: declaration.identifier ?? '',
      cardinality: declaration.cardinality,
      'base-type': declaration.baseType,
    },
    children: [
      {
        name: 'qti-default-value',
        children: [{ name: 'qti-value', text: outcomeValueToString(declaration.defaultValue) ?? '' }],
      },
    ],
  };
}
