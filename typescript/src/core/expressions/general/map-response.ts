import type { BaseValue } from '../../model/types.js';
import { floatToBaseValue, toCandidateValues } from '../../model/variables.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';
import { compareMapEntry } from '../helpers.js';

/** qti-map-response: the sum of the mapped values of a response, within the bounds of the mapping. */
export class MapResponse extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const identifier = this.getAttributeValue('identifier');
    const responseDeclaration = ctx.responseDeclarations.get(identifier);
    const responseVariable = ctx.responseVariables.get(identifier);
    if (responseDeclaration && responseVariable) {
      const values = toCandidateValues(responseVariable);
      const mapping = responseDeclaration.mapping;
      if (mapping) {
        // computed in C# float
        let value = 0;
        for (const candidateValue of values) {
          const mappedValue = mapping.mapEntries.find((m) =>
            compareMapEntry(m, candidateValue, responseDeclaration.baseType, ctx),
          );
          value = Math.fround(value + (mappedValue ? mappedValue.mappedValue : mapping.defaultValue));
        }
        if (mapping.lowerBound != null) {
          value = Math.max(mapping.lowerBound, value);
        }
        if (mapping.upperBound != null) {
          value = Math.min(mapping.upperBound, value);
        }
        return floatToBaseValue(value);
      }
      ctx.logError(`mapResponse is mapped to responseDeclaration without mapping: ${identifier}`);
    } else {
      ctx.logError(`Cannot find responseDeclaration with identifier: ${identifier} in mapReponse function.`);
    }
    return floatToBaseValue(0);
  }
}
