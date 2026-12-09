import { describe, expect, it } from 'vitest';
import { Circle, Polygon, Rect } from '../../src/core/model/shapes.js';
import { toShape, type Shape } from '../../src/core/model/types.js';
import type { ProcessingContext } from '../../src/core/processing/context.js';
import { getDefaultResponseProcessingContext } from '../helpers.js';

/**
 * These assert against hard-coded coordinates on purpose. Deriving the expected point from
 * getCenterPoint() makes the test agree with whatever the constructor parsed, which is how
 * a bug where the coords string was indexed character-by-character stayed hidden.
 */
describe('ShapeTests', () => {
  // the circle from the IMS select_point example: centre (102,113), radius 16.
  const CircleCoords = '102,113,16';
  // the first associableHotspot from the IMS graphic_gap_match example.
  const RectCoords = '12,108,39,121';

  const Context = (): ProcessingContext => getDefaultResponseProcessingContext(null);

  it.each<[string, Shape]>([
    ['rect', 'rect'],
    ['circle', 'circle'],
    ['poly', 'poly'],
    ['ellipse', 'ellipse'],
    ['default', 'default'],
  ])('ShapeStringMapsToShape(%s, %s)', (shapeString, expected) => {
    expect(toShape(shapeString)).toBe(expected);
  });

  it('CircleParsesItsCoords', () => {
    const circle = new Circle(CircleCoords, Context());
    const center = circle.getCenterPoint();
    expect(center.x).toBe(102);
    expect(center.y).toBe(113);
  });

  it.each<[string, boolean]>([
    ['102 113', true], // the centre
    ['110 113', true], // 8 right of centre, well within r=16
    ['118 113', true], // exactly on the edge counts as inside
    ['113 124', true], // diagonal, distance^2 = 242 < 256
    ['119 113', false], // 17 right of centre, just outside
    ['113 125', false], // diagonal, distance^2 = 265 > 256
    ['0 0', false],
  ])('CircleIsInside(%s, %s)', (response, expected) => {
    expect(new Circle(CircleCoords, Context()).isInside(response)).toBe(expected);
  });

  it('RectParsesItsCoordsAndCentresBetweenTheCorners', () => {
    const rect = new Rect(RectCoords, Context());
    const center = rect.getCenterPoint();
    expect(center.x).toBe(25.5);
    expect(center.y).toBe(114.5);
  });

  it.each<[string, boolean]>([
    ['25 114', true], // middle
    ['12 108', true], // top-left corner is inside
    ['39 121', true], // bottom-right corner is inside
    ['11 114', false], // just left of the rect
    ['40 114', false], // just right of the rect
    ['25 107', false], // just above
    ['25 122', false], // just below
    ['0 0', false],
  ])('RectIsInside(%s, %s)', (response, expected) => {
    expect(new Rect(RectCoords, Context()).isInside(response)).toBe(expected);
  });

  it('RectAcceptsCornersInEitherOrder', () => {
    const reversed = new Rect('39,121,12,108', Context());
    expect(reversed.isInside('25 114')).toBe(true);
    expect(reversed.isInside('40 114')).toBe(false);
  });

  it.each<[string, boolean]>([
    ['50 50', true],
    ['5 5', true], // inside the lower-left corner of the square
    ['150 50', false],
  ])('PolygonIsInside(%s, %s)', (response, expected) => {
    // a 0,0 - 100,100 square, closed as QTI writes it.
    const polygon = new Polygon('0,0,100,0,100,100,0,100,0,0', Context());
    expect(polygon.isInside(response)).toBe(expected);
  });

  it('MalformedCoordsAreReportedAndDoNotMatch', () => {
    expect(new Circle('102,113', Context()).isInside('102 113')).toBe(false);
    expect(new Rect('12,108,39', Context()).isInside('25 114')).toBe(false);
    expect(new Circle('a,b,c', Context()).isInside('0 0')).toBe(false);
  });
});
