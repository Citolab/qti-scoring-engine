"""
The XML operations the engine needs, written once against lxml.

The TypeScript port works on the DOM; here a document is an `etree._ElementTree` and an
element an `etree._Element`. Two things of lxml are handled in this module so that nothing else
has to think about them:

- comments and processing instructions are children too: anything whose `.tag` is not a `str`
  is skipped when elements are listed;
- the text after an element is its `.tail`: removing or replacing an element keeps it.

Element names are compared on their local name, ignoring case, as the C# engine does.
"""

from __future__ import annotations

import copy
import re
from dataclasses import dataclass, field
from typing import Any, TypeAlias, cast

from lxml import etree

from .errors import ScoringEngineError

XmlInput: TypeAlias = str | bytes | etree._ElementTree | etree._Element
"""XML as the engine accepts it: its source, or a parsed document or element."""

Document: TypeAlias = etree._ElementTree
Element: TypeAlias = etree._Element


def strip_byte_order_mark(xml: str) -> str:
    """
    XML without a leading byte order mark. Files saved by Windows tools often start with one;
    XDocument skips it.
    """
    return xml[1:] if xml.startswith("﻿") else xml


# lxml refuses a str that declares its encoding; the declaration says nothing about a str anyway
_XML_DECLARATION = re.compile(r"^\s*<\?xml[^>]*\?>")


def _parser() -> etree.XMLParser:
    return etree.XMLParser(resolve_entities=False, no_network=True)


def parse(xml: str | bytes) -> Document:
    """Parses XML into a document. Throws a ScoringEngineError when it is not well-formed."""
    try:
        if isinstance(xml, str):
            text = _XML_DECLARATION.sub("", strip_byte_order_mark(xml), count=1)
            root = etree.fromstring(text, _parser())
        else:
            root = etree.fromstring(xml, _parser())
    except (etree.XMLSyntaxError, ValueError) as error:
        raise ScoringEngineError(f"Invalid XML: {error}") from error
    if root is None:
        raise ScoringEngineError("Invalid XML: there is no root element")
    return root.getroottree()


def serialize(node: Document | Element) -> str:
    """Writes a document or an element back to XML."""
    return etree.tostring(node, encoding="unicode")


def is_element(node: object) -> bool:
    """Whether a node is an element: not a comment, processing instruction or entity."""
    return isinstance(node, etree._Element) and isinstance(node.tag, str)


def elements(node: Document | Element) -> list[Element]:
    """The child elements of a node, in document order. A document has its root element."""
    if isinstance(node, etree._ElementTree):
        root = node.getroot()
        return [root] if root is not None else []
    return [child for child in node if isinstance(child.tag, str)]


def local_name(element: Element) -> str:
    """The local name of an element, without its namespace."""
    return etree.QName(element).localname


def namespace_uri(element: Element) -> str | None:
    """The namespace of an element; None when it has none."""
    return etree.QName(element).namespace


def _same_name(a: str, b: str) -> bool:
    return a.lower() == b.lower()


def descendants(node: Document | Element) -> list[Element]:
    """Every element below a node, in document order. A document includes its root element."""
    if isinstance(node, etree._ElementTree):
        root = node.getroot()
        if root is None:
            return []
        return [element for element in root.iter() if isinstance(element.tag, str)]
    return [element for element in node.iterdescendants() if isinstance(element.tag, str)]


def find_elements_by_name(node: Document | Element, name: str) -> list[Element]:
    """The elements below a node whose local name is `name`, ignoring case."""
    return [element for element in descendants(node) if _same_name(local_name(element), name)]


def find_element_by_name(node: Document | Element, name: str) -> Element | None:
    found = find_elements_by_name(node, name)
    return found[0] if found else None


def find_elements_by_last_part_of_name(node: Document | Element, name: str) -> list[Element]:
    """The elements below a node whose local name ends with `name`, ignoring case."""
    lower_name = name.lower()
    return [element for element in descendants(node) if local_name(element).lower().endswith(lower_name)]


def find_elements_by_element_and_attribute_value(
    node: Document | Element,
    element_name: str,
    attribute_name: str,
    attribute_value: str,
) -> list[Element]:
    lower_value = attribute_value.lower()
    return [
        element
        for element in find_elements_by_name(node, element_name)
        if any(
            _same_name(attribute.local_name, attribute_name) and attribute.value.lower() == lower_value
            for attribute in attributes(element)
        )
    ]


def find_parent_element(element: Element, name: str) -> Element | None:
    """The nearest ancestor of an element with local name `name`, ignoring case."""
    parent = element.getparent()
    while parent is not None:
        if isinstance(parent.tag, str) and _same_name(local_name(parent), name):
            return parent
        parent = parent.getparent()
    return None


@dataclass
class XmlAttribute:
    local_name: str
    namespace_uri: str | None
    """The name as lxml keys it: {namespace}local, or local."""
    name: str
    value: str
    # lxml keeps namespace declarations out of the attributes, so this is always False; kept
    # so the code reads as the TypeScript does
    is_namespace_declaration: bool = field(default=False)


def attributes(element: Element) -> list[XmlAttribute]:
    """The attributes of an element. Namespace declarations are not among them in lxml."""
    result: list[XmlAttribute] = []
    for name, value in element.attrib.items():
        qname = etree.QName(name)
        result.append(XmlAttribute(qname.localname, qname.namespace, str(name), str(value)))
    return result


def attribute_map(element: Element) -> dict[str, str]:
    """The attributes of an element by local name, as the expressions read them."""
    result: dict[str, str] = {}
    for attribute in attributes(element):
        if attribute.local_name not in result:
            result[attribute.local_name] = attribute.value
    return result


def get_attribute_value(element: Element, name: str, alternative_name: str | None = None) -> str:
    """The value of the attribute with local name `name`, ignoring case; '' when it is not there."""
    value = next(
        (attribute.value for attribute in attributes(element) if _same_name(attribute.local_name, name)),
        "",
    )
    if value == "" and alternative_name is not None:
        return get_attribute_value(element, alternative_name)
    return value


def identifier(element: Element) -> str:
    return get_attribute_value(element, "identifier")


def text_value(element: Element) -> str:
    """The text of an element and everything below it, as XElement.Value returns it."""
    return "".join(cast("list[str]", list(element.itertext())))


def set_text_value(element: Element, text: str) -> None:
    """Replaces everything in an element by text, as setting textContent does."""
    for child in list(element):
        element.remove(child)
    element.text = text


def remove_x_data(value: str | None) -> str | None:
    """Literal CDATA markers that ended up in text, as some exports write them."""
    if value is not None and "<![CDATA[" in value:
        return value.replace("<![CDATA[", "").replace("]]>", "")
    return value


def root_element(doc: Document) -> Element:
    """The root element of a document."""
    root = doc.getroot()
    if root is None:
        raise ScoringEngineError("XML document has no root element")
    return root


def default_namespace(doc: Document) -> str | None:
    """The default namespace of the root element, which every element the engine adds gets."""
    return namespace_uri(root_element(doc)) or None


@dataclass
class ElementSpec:
    """A description of an element to build, in place of XElement's constructors."""

    name: str
    attributes: dict[str, str] | None = None
    children: list[ElementSpec] | None = None
    text: str | None = None


def _qualified(name: str, namespace: str | None) -> str:
    return f"{{{namespace}}}{name}" if namespace else name


def create_element(spec: ElementSpec, namespace: str | None) -> Element:
    """
    Builds an element in the namespace given, children included. It belongs to no document yet;
    appending it reuses the namespace declarations of its new parent.
    """
    # lxml takes None for the default namespace; its stubs only know str prefixes
    nsmap: Any = {None: namespace} if namespace else None
    element = etree.Element(_qualified(spec.name, namespace), nsmap=nsmap)
    _fill(element, spec, namespace)
    return element


def _fill(element: Element, spec: ElementSpec, namespace: str | None) -> None:
    for name, value in (spec.attributes or {}).items():
        element.set(name, value)
    if spec.text is not None and spec.text != "":
        element.text = spec.text
    for child in spec.children or []:
        _fill(etree.SubElement(element, _qualified(child.name, namespace)), child, namespace)


def _keep_tail(element: Element) -> None:
    """Moves the text after an element to the node before it, so it survives its removal."""
    tail = element.tail
    if not tail:
        return
    previous = element.getprevious()
    if previous is not None:
        previous.tail = (previous.tail or "") + tail
    else:
        parent = element.getparent()
        if parent is not None:
            parent.text = (parent.text or "") + tail
    element.tail = None


def replace_with(old_element: Element, new_element: Element) -> None:
    parent = old_element.getparent()
    if parent is None:
        return
    new_element.tail = old_element.tail
    old_element.tail = None
    parent.replace(old_element, new_element)


def remove_element(element: Element) -> None:
    parent = element.getparent()
    if parent is None:
        return
    _keep_tail(element)
    parent.remove(element)


def clone_document(doc: Document) -> Document:
    """A deep copy of a document, so scoring never changes what the caller handed in."""
    return copy.deepcopy(doc)


def to_document(xml: XmlInput) -> Document:
    """A private document: a fresh parse of a source, or a deep copy of a document or element."""
    if isinstance(xml, (str, bytes)):
        return parse(xml)
    if isinstance(xml, etree._ElementTree):
        return clone_document(xml)
    if isinstance(xml, etree._Element):
        return etree.ElementTree(copy.deepcopy(xml))
    raise ScoringEngineError(f"Cannot read XML from a {type(xml).__name__}")


def rename_element(element: Element, namespace: str | None, name: str) -> Element:
    """
    Puts an element in another namespace and under another name, attributes and children
    included. lxml renames in place, so the element itself is returned.
    """
    element.tag = _qualified(name, namespace)
    return element
