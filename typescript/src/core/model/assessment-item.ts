import type { ConditionExpression, ExpressionFactory } from '../expressions/base.js';
import { templates } from '../expressions/templates.js';
import type { EngineLogger } from '../logger.js';
import { tryParseFloat } from '../numbers.js';
import { tryParseBool } from '../expressions/helpers.js';
import {
  createElement,
  defaultNamespace,
  elements,
  findElementByName,
  findElementsByName,
  getAttributeValue,
  identifier,
  removeElement,
  removeXData,
  rootElement,
  textValue,
} from '../xml.js';
import { QtiDocument } from './qti-document.js';
import { toRecordFields } from './records.js';
import { toBaseType, toCardinality, toShape } from './types.js';
import type { AreaMapEntry, AreaMapping, MapEntry, Mapping, OutcomeDeclaration, ResponseDeclaration } from './variables.js';

export const BUILT_IN_COMPLETION_STATUS = 'completionStatus';

/** The name of a response processing template, from its URI: match_correct from .../match_correct.xml. */
function templateName(template: string): string {
  const fileName = template.split('/').pop()!.trim();
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? fileName.slice(0, dot) : fileName;
}

export class AssessmentItem extends QtiDocument {
  responseDeclarations: Map<string, ResponseDeclaration>;
  outcomeDeclarations: Map<string, OutcomeDeclaration>;
  calculatedOutcomes: Set<string>;

  /**
   * adaptive="true": the outcomes keep their values from one attempt to the next, and the
   * response processing ends the item by setting completionStatus to completed.
   */
  readonly adaptive: boolean;

  readonly expressions: ConditionExpression[] = [];

  constructor(logger: EngineLogger, assessmentItem: Document, expressionFactory: ExpressionFactory) {
    super(logger, assessmentItem);
    let responseProcessing = findElementByName(this.content, 'qti-response-processing');
    const template = responseProcessing ? getAttributeValue(responseProcessing, 'template') : '';
    if (responseProcessing && template.trim()) {
      const spec = templates[templateName(template)];
      if (spec) {
        const root = rootElement(this.content);
        root.appendChild(createElement(this.content, spec, defaultNamespace(this.content)));
        removeElement(responseProcessing);
      }
      responseProcessing = findElementByName(this.content, 'qti-response-processing');
    }

    this.outcomeDeclarations = this.toMap(
      findElementsByName(this.content, 'qti-outcome-declaration').map((element) => this.getOutcomeDeclaration(element)),
      'outcome declaration',
    );
    this.responseDeclarations = this.toMap(
      findElementsByName(this.content, 'qti-response-declaration').map((element) => this.getResponseDeclaration(element)),
      'response declaration',
    );

    this.adaptive = getAttributeValue(rootElement(this.content), 'adaptive').trim().toLowerCase() === 'true';
    // completionStatus is a built-in outcome: not declared in the item, but the response
    // processing of an adaptive item sets it. Without a declaration it would be added as a float.
    if (this.adaptive && !this.outcomeDeclarations.has(BUILT_IN_COMPLETION_STATUS)) {
      this.outcomeDeclarations.set(BUILT_IN_COMPLETION_STATUS, {
        identifier: BUILT_IN_COMPLETION_STATUS,
        baseType: 'identifier',
        cardinality: 'single',
        defaultValue: 'unknown',
      });
    }

    // outcomes in the itemResult that are not in the item are left unchanged.
    // outcomes that are declared, present in the itemResult and not used in response processing are left unchanged.
    // outcomes that are declared, not present in the itemResult and not used in response processing get their default.
    // outcomes that are declared and used in response processing are recalculated.
    // adaptive items: these start from their value in the itemResult (the previous attempt)
    // instead of the default; see ResponseProcessorContext.
    const setOutcomes = responseProcessing
      ? findElementsByName(responseProcessing, 'qti-set-outcome-value').map((element) => identifier(element))
      : [];
    const lookups = responseProcessing
      ? findElementsByName(responseProcessing, 'qti-lookup-outcome-value').map((element) => identifier(element))
      : [];
    this.calculatedOutcomes = new Set([...setOutcomes, ...lookups]);

    const responseProcessingElement = findElementByName(this.content, 'qti-response-processing');
    if (responseProcessingElement) {
      for (const child of elements(responseProcessingElement)) {
        // an unknown or unsupported rule comes back null; it is already logged
        const expression = expressionFactory.getConditionExpression(child, true);
        if (expression) {
          this.expressions.push(expression);
        }
      }
    } else {
      logger.info('No responseProcessing found');
    }
  }

  /**
   * Declarations by identifier. One without an identifier is already logged and left out; of
   * two with the same identifier the first is used (the C# engine throws on it).
   */
  private toMap<T extends { identifier: string }>(declarations: Array<T | null>, kind: string): Map<string, T> {
    const map = new Map<string, T>();
    for (const declaration of declarations) {
      if (!declaration) continue;
      if (map.has(declaration.identifier)) {
        this.logWarning(`More than one ${kind} has identifier: ${declaration.identifier}. Using the first.`);
        continue;
      }
      map.set(declaration.identifier, declaration);
    }
    return map;
  }

  private getResponseDeclaration(element: Element): ResponseDeclaration | null {
    const baseTypeString = getAttributeValue(element, 'base-type');
    const cardinalityString = getAttributeValue(element, 'cardinality');
    const responseIdentifier = identifier(element);
    // a record has no base-type of its own: each field carries one.
    if (!baseTypeString && cardinalityString !== 'record') {
      this.logger.warn('missing baseType, using default value');
    }
    if (!cardinalityString) {
      this.logger.warn('missing cardinality, using default value');
    }
    if (!responseIdentifier) {
      this.logger.error('missing identifier in responseDeclaration');
      return null;
    }
    const responseDeclaration: ResponseDeclaration = {
      identifier: responseIdentifier,
      baseType: toBaseType(baseTypeString, (message) => this.logger.warn(message)),
      cardinality: toCardinality(cardinalityString),
    };
    const correctResponse = findElementsByName(element, 'qti-correct-response')[0];
    responseDeclaration.correctResponseInterpretation = correctResponse
      ? getAttributeValue(correctResponse, 'interpretation')
      : null;
    const correctValues = correctResponse
      ? findElementsByName(correctResponse, 'qti-value').map((v) => removeXData(textValue(v)))
      : null;
    if (responseDeclaration.cardinality === 'single') {
      responseDeclaration.correctResponse = correctValues?.[0] ?? null;
    }
    responseDeclaration.correctResponses = correctValues; // WORKAROUND TO SUPPORT INVALID RESPONSE DECLARATION

    const defaultValueElement = findElementsByName(element, 'qti-default-value')[0];
    const defaultValueElements = defaultValueElement ? findElementsByName(defaultValueElement, 'qti-value') : null;
    if (responseDeclaration.cardinality === 'record') {
      responseDeclaration.defaultFields = defaultValueElements ? toRecordFields(defaultValueElements, this.logger) : null;
    } else {
      responseDeclaration.defaultValues = defaultValueElements?.map((v) => removeXData(textValue(v))) ?? null;
    }

    const mappingElement = findElementsByName(element, 'qti-mapping')[0];
    if (mappingElement) {
      const bounds = this.readBounds(mappingElement);
      const mapping: Mapping = { ...bounds, mapEntries: [] };
      for (const mapEntryElement of findElementsByName(mappingElement, 'qti-map-entry')) {
        const mappedValue = tryParseFloat(getAttributeValue(mapEntryElement, 'mapped-value'));
        if (mappedValue === null) {
          this.logger.error(`Cannot convert map-value: ${getAttributeValue(mapEntryElement, 'map-value')} to a float`);
          continue;
        }
        const caseSensitiveValue = getAttributeValue(mapEntryElement, 'case-sensitive');
        const entry: MapEntry = {
          mapKey: getAttributeValue(mapEntryElement, 'map-key'),
          mappedValue,
          caseSensitive: caseSensitiveValue.trim() ? (tryParseBool(caseSensitiveValue) ?? false) : false,
        };
        mapping.mapEntries.push(entry);
      }
      responseDeclaration.mapping = mapping;
    }

    const areaMappingElement = findElementsByName(element, 'qti-area-mapping')[0];
    if (areaMappingElement) {
      const bounds = this.readBounds(areaMappingElement);
      const areaMapping: AreaMapping = { ...bounds, areaMappings: [] };
      for (const mapEntryElement of findElementsByName(areaMappingElement, 'qti-area-map-entry')) {
        const mappedValue = tryParseFloat(getAttributeValue(mapEntryElement, 'mapped-value'));
        if (mappedValue === null) {
          this.logger.error(
            `Cannot convert area-map-entry: ${getAttributeValue(mapEntryElement, 'map-value')} to a float`,
          );
          continue;
        }
        const entry: AreaMapEntry = {
          mappedValue,
          coords: getAttributeValue(mapEntryElement, 'coords'),
          shape: toShape(getAttributeValue(mapEntryElement, 'shape')),
        };
        areaMapping.areaMappings.push(entry);
      }
      responseDeclaration.areaMapping = areaMapping;
    }
    return responseDeclaration;
  }

  /** default-value, lower-bound and upper-bound of a mapping or an area mapping. */
  private readBounds(element: Element): { defaultValue: number; lowerBound: number | null; upperBound: number | null } {
    let defaultValue = 0;
    let lowerBound: number | null = null;
    let upperBound: number | null = null;
    const defaultValueString = getAttributeValue(element, 'default-value');
    const lowerBoundString = getAttributeValue(element, 'lower-bound');
    const upperBoundString = getAttributeValue(element, 'upper-bound');
    if (defaultValueString.trim()) {
      const parsed = tryParseFloat(defaultValueString);
      if (parsed === null) {
        this.logger.error(`Cannot convert defaul-value: $${defaultValueString} to a float`);
      } else {
        defaultValue = parsed;
      }
    }
    if (lowerBoundString.trim()) {
      lowerBound = tryParseFloat(lowerBoundString);
      if (lowerBound === null) {
        this.logger.error(`Cannot convert lowerbound: $${lowerBoundString} to a float`);
      }
    }
    if (upperBoundString.trim()) {
      upperBound = tryParseFloat(upperBoundString);
      if (upperBound === null) {
        this.logger.error(`Cannot convert upperbound: $${upperBoundString} to a float`);
      }
    }
    return { defaultValue, lowerBound, upperBound };
  }
}
