import type { BaseValue } from '../../model/types.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/**
 * qti-field-value: one named field of a record, for instance a field of QTI_CONTEXT or of what
 * a custom operator returned. A field that is not in the record is NULL.
 */
export class FieldValue extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    let fieldIdentifier = this.getAttributeValue('field-identifier');
    if (!fieldIdentifier) {
      // an item that was not upgraded from 2.x still spells it in camel case
      fieldIdentifier = this.getAttributeValue('fieldIdentifier');
    }
    if (!fieldIdentifier) {
      ctx.logError('qti-field-value is missing the field-identifier attribute.');
      return null;
    }
    if (this.expressions.length !== 1) {
      ctx.logError(`qti-field-value should have exactly one child expression, found: ${this.expressions.length}`);
      return null;
    }
    const record = this.expressions[0]!.apply(ctx);
    if (!record) {
      return null;
    }
    if (record.cardinality === 'record' && !record.fields) {
      // a record without any field: no response yet, so every field is NULL.
      ctx.logInformation(`qti-field-value: record ${record.identifier ?? ''} has no fields, returning null.`);
      return null;
    }
    if (record.cardinality !== 'record' || !record.fields) {
      ctx.logError(
        `qti-field-value: ${record.identifier ?? ''} is not a record, field ${fieldIdentifier} cannot be read from it.`,
      );
      return null;
    }
    const field = record.fields.get(fieldIdentifier);
    if (!field) {
      ctx.logInformation(
        `qti-field-value: record ${record.identifier ?? ''} has no field ${fieldIdentifier}, returning null.`,
      );
      return null;
    }
    // a copy, because the expression tree is shared by every result and callers such as the
    // custom operators write to the value they are handed.
    return {
      identifier: field.identifier ?? fieldIdentifier,
      baseType: field.baseType,
      cardinality: 'single',
      value: field.value ?? null,
    };
  }
}
