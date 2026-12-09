/** The base types of QTI, spelled as in the specification. */
export type BaseType =
  | 'identifier'
  | 'string'
  | 'float'
  | 'boolean'
  | 'integer'
  | 'point'
  | 'pair'
  | 'directedPair'
  | 'duration'
  | 'file'
  | 'uri'
  | 'intOrIdentifier';

export type Cardinality = 'single' | 'multiple' | 'ordered' | 'record';

export type Shape = 'circle' | 'ellipse' | 'poly' | 'rect' | 'default';

/** Which processing an expression sits in. */
export type ProcessingType = 'responseProcessing' | 'outcomeProcessing';

/**
 * A value as expressions pass it around. Numbers, booleans and points are all kept as the text
 * QTI writes them in.
 */
export interface BaseValue {
  identifier?: string | null;
  baseType: BaseType;
  cardinality?: Cardinality | null;
  /** The value of a single value. */
  value?: string | null;
  /** The members of a multiple or ordered value, in order. */
  values?: string[] | null;
  /**
   * The fields of a record, by field identifier. Only set when the cardinality is record;
   * qti-field-value reads a single one of them.
   */
  fields?: Map<string, BaseValue> | null;
}

/**
 * An operator for qti-custom-operator, registered by the value of its `definition` attribute.
 * It gets the values of the child expressions, in order, and returns the result; null is NULL.
 */
export type CustomOperator = (values: Array<BaseValue | null>) => BaseValue | null;

const BASE_TYPES: Record<string, BaseType> = {
  identifier: 'identifier',
  float: 'float',
  integer: 'integer',
  string: 'string',
  pair: 'pair',
  directedpair: 'directedPair',
  point: 'point',
  boolean: 'boolean',
  duration: 'duration',
  file: 'file',
  uri: 'uri',
  intoridentifier: 'intOrIdentifier',
};

/**
 * The base type a base-type attribute names, ignoring case. Falls back to string, as the C#
 * engine does, but says so.
 */
export function toBaseType(value: string | null | undefined, warn?: (message: string) => void): BaseType {
  if (!value) {
    return 'string';
  }
  const baseType = BASE_TYPES[value.trim().toLowerCase()];
  if (baseType) {
    return baseType;
  }
  warn?.(`Unknown base-type: ${value}. Treating it as a string.`);
  return 'string';
}

export function toCardinality(value: string | null | undefined): Cardinality {
  switch (value) {
    case 'multiple':
    case 'ordered':
    case 'record':
      return value;
    default:
      return 'single';
  }
}

export function toShape(value: string | null | undefined): Shape {
  switch (value) {
    case 'ellipse':
    case 'poly':
    case 'rect':
    case 'default':
      return value;
    default:
      return 'circle';
  }
}

export function isContainerCardinality(cardinality: Cardinality | null | undefined): boolean {
  return cardinality === 'multiple' || cardinality === 'ordered';
}
