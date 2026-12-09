import { isInsideRegion } from '../../model/shapes.js';
import type { BaseValue } from '../../model/types.js';
import { floatToBaseValue, toCandidateValues } from '../../model/variables.js';
import type { ProcessingContext } from '../../processing/context.js';
import { ValueExpressionBase } from '../base.js';

/**
 * qti-map-response-point: the sum of the mapped values of the areas the points of a response
 * fall in, within the bounds of the area mapping.
 */
export class MapResponsePoint extends ValueExpressionBase {
  apply(ctx: ProcessingContext): BaseValue | null {
    const identifier = this.getAttributeValue('identifier');
    const responseDeclaration = ctx.responseDeclarations.get(identifier);
    const responseVariable = ctx.responseVariables.get(identifier);
    if (responseDeclaration && responseVariable) {
      const values = toCandidateValues(responseVariable);
      const areaMapping = responseDeclaration.areaMapping;
      if (areaMapping) {
        // computed in C# float
        let value = 0;
        for (const candidateValue of values) {
          const mappedValue = areaMapping.areaMappings.find((m) =>
            isInsideRegion(m.coords, candidateValue, m.shape, ctx),
          );
          value = Math.fround(value + (mappedValue ? mappedValue.mappedValue : areaMapping.defaultValue));
        }
        if (areaMapping.lowerBound != null) {
          value = Math.max(areaMapping.lowerBound, value);
        }
        if (areaMapping.upperBound != null) {
          value = Math.min(areaMapping.upperBound, value);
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
