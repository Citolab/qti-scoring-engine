import type { EngineLogger } from '../logger.js';
import { getAttributeValue, removeXData, textValue } from '../xml.js';
import { toBaseType, type BaseValue } from './types.js';

/**
 * The fields of a record, read from the value elements that carry a field identifier. Null
 * when none of them does, so a variable that is not a record is untouched.
 */
export function toRecordFields(valueElements: Element[], logger?: EngineLogger | null): Map<string, BaseValue> | null {
  const fields = new Map<string, BaseValue>();
  for (const valueElement of valueElements) {
    const fieldIdentifier = getAttributeValue(valueElement, 'fieldIdentifier', 'field-identifier');
    if (!fieldIdentifier) {
      continue;
    }
    if (fields.has(fieldIdentifier)) {
      logger?.warn(`Record has more than one field: ${fieldIdentifier}. Using the first.`);
      continue;
    }
    fields.set(fieldIdentifier, {
      identifier: fieldIdentifier,
      baseType: toBaseType(getAttributeValue(valueElement, 'baseType', 'base-type'), (message) => logger?.warn(message)),
      cardinality: 'single',
      value: removeXData(textValue(valueElement)),
    });
  }
  return fields.size === 0 ? null : fields;
}
