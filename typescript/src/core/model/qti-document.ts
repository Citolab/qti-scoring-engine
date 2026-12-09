import type { EngineLogger } from '../logger.js';
import { parseFloatStrict } from '../numbers.js';
import {
  attributes,
  descendants,
  findElementsByName,
  getAttributeValue,
  identifier,
  localName,
  removeXData,
  renameElement,
  rootElement,
  textValue,
} from '../xml.js';
import { toRecordFields } from './records.js';
import { isContainerCardinality, toBaseType, toCardinality } from './types.js';
import { getDefaultValueByBaseType, type InterpolationTableEntry, type OutcomeDeclaration } from './variables.js';

export const QTI3_NAMESPACE = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

/** kebab-case as the C# engine writes it: assessmentItemRef becomes assessment-item-ref. */
export function toKebabCase(source: string): string {
  // char.IsLower and char.IsUpper: false for anything that is not a letter, digits included
  const isLower = (c: string) => c !== c.toUpperCase() && c === c.toLowerCase();
  const isUpper = (c: string) => c !== c.toLowerCase() && c === c.toUpperCase();
  let result = '';
  for (let i = 0; i < source.length; i++) {
    const c = source[i]!;
    if (isLower(c)) {
      result += c;
    } else if (i === 0) {
      result += c.toLowerCase();
    } else if (isLower(source[i - 1]!)) {
      // current char is upper and the previous one is lower
      result += `-${c.toLowerCase()}`;
    } else if (i + 1 === source.length || isUpper(source[i + 1]!)) {
      // current char is upper and the next one doesn't exist or is upper
      result += c.toLowerCase();
    } else {
      // current char is upper and the next one is lower
      result += `-${c.toLowerCase()}`;
    }
  }
  return result;
}

/**
 * Rewrites a 2.x document to the 3.0 tag and attribute spelling. Just converts what is needed
 * to be able to process it; the result does not have to be a valid 3.0 package.
 */
export function upgradeToQti3(doc: Document): void {
  // renamed from the bottom up, so every element is still in the tree when it is replaced
  for (const element of descendants(doc).reverse()) {
    const renamed = renameElement(element, QTI3_NAMESPACE, `qti-${toKebabCase(localName(element))}`);
    for (const attribute of attributes(renamed)) {
      if (attribute.isNamespaceDeclaration || attribute.namespaceURI) {
        continue;
      }
      const kebabName = toKebabCase(attribute.localName);
      if (kebabName !== attribute.localName) {
        renamed.removeAttribute(attribute.name);
        renamed.setAttribute(kebabName, attribute.value);
      }
    }
  }
}

/** An item or a test: a QTI document, upgraded to the 3.0 spelling when it is 2.x. */
export abstract class QtiDocument {
  identifier: string;
  readonly content: Document;

  constructor(
    protected readonly logger: EngineLogger,
    qtiDocument: Document,
  ) {
    this.identifier = identifier(rootElement(qtiDocument));
    this.content = qtiDocument;
    if (!localName(rootElement(this.content)).includes('qti-')) {
      this.upgrade();
    }
  }

  upgrade(): void {
    upgradeToQti3(this.content);
  }

  getOutcomeDeclaration(outcomeDeclaration: Element): OutcomeDeclaration | null {
    const baseTypeString = getAttributeValue(outcomeDeclaration, 'base-type');
    const cardinalityString = getAttributeValue(outcomeDeclaration, 'cardinality');
    const outcomeIdentifier = identifier(outcomeDeclaration);
    if (!baseTypeString) {
      this.logWarning('missing baseType, using default value');
    }
    if (!cardinalityString) {
      this.logWarning('missing cardinality, using default value');
    }
    if (!outcomeIdentifier) {
      this.logError('missing identifier in outcomeDeclaration');
      return null;
    }
    const outcome: OutcomeDeclaration = {
      identifier: outcomeIdentifier,
      baseType: toBaseType(baseTypeString, (message) => this.logger.warn(message)),
      cardinality: toCardinality(cardinalityString),
    };
    const defaultValueElement = findElementsByName(outcomeDeclaration, 'qti-default-value')[0];
    const defaultValueElements = defaultValueElement ? findElementsByName(defaultValueElement, 'qti-value') : null;
    if (outcome.cardinality === 'record') {
      // a record default holds one qti-value per field instead of a single value
      outcome.defaultFields = defaultValueElements ? toRecordFields(defaultValueElements, this.logger) : null;
    }
    if (isContainerCardinality(outcome.cardinality)) {
      // a container default holds one qti-value per member; there is no single value
      const defaultValues = defaultValueElements?.map((v) => removeXData(textValue(v)));
      outcome.defaultValues = defaultValues && defaultValues.length > 0 ? defaultValues : null;
    }
    const defaultValue = defaultValueElements?.[0];
    if (defaultValue && outcome.cardinality === 'single') {
      outcome.defaultValue = textValue(defaultValue);
    } else if (outcome.cardinality === 'single') {
      outcome.defaultValue = getDefaultValueByBaseType(outcome.baseType);
    }
    const interpolationTable = findElementsByName(outcomeDeclaration, 'qti-interpolation-table')[0];
    if (interpolationTable) {
      outcome.interpolationTable = findElementsByName(interpolationTable, 'qti-interpolation-table-entry').map(
        (tableEntry): InterpolationTableEntry => {
          const onError = () => this.logger.error('interpolation value could not be converted to a float');
          return {
            sourceValue: parseFloatStrict(getAttributeValue(tableEntry, 'source-value'), onError),
            targetValue: parseFloatStrict(getAttributeValue(tableEntry, 'target-value'), onError),
          };
        },
      );
    }
    const matchTable = findElementsByName(outcomeDeclaration, 'qti-match-table')[0];
    if (matchTable) {
      outcome.matchTable = findElementsByName(matchTable, 'qti-match-table-entry').map((tableEntry) => ({
        sourceValue: getAttributeValue(tableEntry, 'source-value'),
        targetValue: getAttributeValue(tableEntry, 'target-value'),
      }));
    }
    return outcome;
  }

  protected logInformation(message: string): void {
    this.logger.info(`${this.identifier}: ${message}`);
  }

  logWarning(message: string): void {
    this.logger.warn(`${this.identifier}: ${message}`);
  }

  logError(message: string): void {
    this.logger.error(`${this.identifier}: ${message}`);
  }
}
