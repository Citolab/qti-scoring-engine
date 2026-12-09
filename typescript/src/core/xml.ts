/**
 * The DOM operations the engine needs, written against the small part of the DOM that both
 * the browser and @xmldom/xmldom implement: childNodes, localName, namespaceURI, attributes,
 * createElementNS, appendChild, replaceChild, removeChild and textContent. Nothing here uses
 * querySelector or tagName, which behave differently across the two and around namespaces.
 *
 * Element names are compared on their local name, ignoring case, as the C# engine does.
 */

/** XML as the engine accepts it: a parsed document or its source. */
export type XmlInput = Document | string;

/** Parses and writes XML. The browser and the universal entry each bring their own. */
export interface XmlPlatform {
  parse(xml: string): Document;
  serialize(node: Node): string;
}

/**
 * XML without a leading byte order mark. Files saved by Windows tools often start with one;
 * XDocument skips it, but neither DOMParser nor xmldom accepts it in a string.
 */
export function stripByteOrderMark(xml: string): string {
  return xml.charCodeAt(0) === 0xfeff ? xml.slice(1) : xml;
}

const ELEMENT_NODE = 1;

export function isElement(node: Node | null | undefined): node is Element {
  return !!node && node.nodeType === ELEMENT_NODE;
}

/** The child elements of a node, in document order. */
export function elements(node: Node): Element[] {
  const result: Element[] = [];
  const children = node.childNodes;
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    if (isElement(child)) {
      result.push(child);
    }
  }
  return result;
}

/** The local name of an element, without its prefix. */
export function localName(element: Element): string {
  return element.localName ?? element.nodeName.replace(/^.*:/, '');
}

function sameName(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

/** Every element below a node, in document order. A document includes its root element. */
export function descendants(node: Node): Element[] {
  const result: Element[] = [];
  const walk = (parent: Node) => {
    const children = parent.childNodes;
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (isElement(child)) {
        result.push(child);
        walk(child);
      }
    }
  };
  walk(node);
  return result;
}

/** The elements below a node whose local name is `name`, ignoring case. */
export function findElementsByName(node: Node, name: string): Element[] {
  return descendants(node).filter((element) => sameName(localName(element), name));
}

export function findElementByName(node: Node, name: string): Element | null {
  return findElementsByName(node, name)[0] ?? null;
}

/** The elements below a node whose local name ends with `name`, ignoring case. */
export function findElementsByLastPartOfName(node: Node, name: string): Element[] {
  const lowerName = name.toLowerCase();
  return descendants(node).filter((element) => localName(element).toLowerCase().endsWith(lowerName));
}

export function findElementsByElementAndAttributeValue(
  node: Node,
  elementName: string,
  attributeName: string,
  attributeValue: string,
): Element[] {
  const lowerValue = attributeValue.toLowerCase();
  return findElementsByName(node, elementName).filter((element) =>
    attributes(element).some(
      (attribute) => sameName(attribute.localName, attributeName) && attribute.value.toLowerCase() === lowerValue,
    ),
  );
}

/** The nearest ancestor of an element with local name `name`, ignoring case. */
export function findParentElement(element: Element, name: string): Element | null {
  let parent = element.parentNode;
  while (parent && isElement(parent)) {
    if (sameName(localName(parent), name)) {
      return parent;
    }
    parent = parent.parentNode;
  }
  return null;
}

export interface XmlAttribute {
  localName: string;
  namespaceURI: string | null;
  name: string;
  value: string;
  isNamespaceDeclaration: boolean;
}

/** The attributes of an element. */
export function attributes(element: Element): XmlAttribute[] {
  const result: XmlAttribute[] = [];
  const attrs = element.attributes;
  for (let i = 0; i < attrs.length; i++) {
    const attr = attrs.item(i);
    if (!attr) continue;
    const name = attr.name;
    const isNamespaceDeclaration = name === 'xmlns' || name.startsWith('xmlns:');
    result.push({
      localName: attr.localName ?? name.replace(/^.*:/, ''),
      namespaceURI: attr.namespaceURI,
      name,
      value: attr.value,
      isNamespaceDeclaration,
    });
  }
  return result;
}

/** The attributes of an element by local name, as the expressions read them. */
export function attributeMap(element: Element): Map<string, string> {
  const map = new Map<string, string>();
  for (const attribute of attributes(element)) {
    if (!map.has(attribute.localName)) {
      map.set(attribute.localName, attribute.value);
    }
  }
  return map;
}

/** The value of the attribute with local name `name`, ignoring case; '' when it is not there. */
export function getAttributeValue(element: Element, name: string, alternativeName?: string): string {
  const value = attributes(element).find((attribute) => sameName(attribute.localName, name))?.value ?? '';
  if (value === '' && alternativeName !== undefined) {
    return getAttributeValue(element, alternativeName);
  }
  return value;
}

export function identifier(element: Element): string {
  return getAttributeValue(element, 'identifier');
}

/** The text of an element and everything below it, as XElement.Value returns it. */
export function textValue(element: Element): string {
  return element.textContent ?? '';
}

/** Literal CDATA markers that ended up in text, as some exports write them. */
export function removeXData(value: string): string;
export function removeXData(value: string | null | undefined): string | null | undefined;
export function removeXData(value: string | null | undefined): string | null | undefined {
  if (value != null && value.includes('<![CDATA[')) {
    return value.replaceAll('<![CDATA[', '').replaceAll(']]>', '');
  }
  return value;
}

/** The root element of a document. */
export function rootElement(doc: Document): Element {
  const root = doc.documentElement;
  if (!root) {
    throw new Error('XML document has no root element');
  }
  return root;
}

/** The default namespace of the root element, which every element the engine adds gets. */
export function defaultNamespace(doc: Document): string | null {
  return rootElement(doc).namespaceURI || null;
}

/** A description of an element to build, in place of XElement's constructors. */
export interface ElementSpec {
  name: string;
  attributes?: Record<string, string>;
  children?: ElementSpec[];
  text?: string;
}

/** Builds an element in the namespace given, children included. */
export function createElement(doc: Document, spec: ElementSpec, namespace: string | null): Element {
  const element = doc.createElementNS(namespace, spec.name);
  for (const [name, value] of Object.entries(spec.attributes ?? {})) {
    element.setAttribute(name, value);
  }
  if (spec.text !== undefined && spec.text !== '') {
    element.appendChild(doc.createTextNode(spec.text));
  }
  for (const child of spec.children ?? []) {
    element.appendChild(createElement(doc, child, namespace));
  }
  return element;
}

export function replaceWith(oldElement: Element, newElement: Element): void {
  oldElement.parentNode?.replaceChild(newElement, oldElement);
}

export function removeElement(element: Element): void {
  element.parentNode?.removeChild(element);
}

/** A deep copy of a document, so scoring never changes what the caller handed in. */
export function cloneDocument(doc: Document): Document {
  return doc.cloneNode(true) as Document;
}

/** A copy of an element in another namespace and under another name, attributes and children included. */
export function renameElement(element: Element, namespace: string | null, name: string): Element {
  const doc = element.ownerDocument;
  const renamed = doc.createElementNS(namespace, name);
  const attrs = element.attributes;
  for (let i = 0; i < attrs.length; i++) {
    const attr = attrs.item(i);
    if (attr) {
      renamed.setAttributeNS(attr.namespaceURI, attr.name, attr.value);
    }
  }
  while (element.firstChild) {
    renamed.appendChild(element.firstChild);
  }
  element.parentNode?.replaceChild(renamed, element);
  return renamed;
}
