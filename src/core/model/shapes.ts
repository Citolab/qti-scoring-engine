import { tryParseFloat } from '../numbers.js';
import type { ProcessingContext } from '../processing/context.js';
import type { Shape } from './types.js';

/** A point, as System.Drawing.PointF: both coordinates are C# floats. */
export interface PointF {
  x: number;
  y: number;
}

/** An area of a qti-area-map-entry. */
export interface ShapeRegion {
  /** Used for scoring. */
  isInside(response: string): boolean;
  /** Used to test with. */
  getCenterPoint(): PointF;
}

const f = Math.fround;

/** A circle: 'cx,cy,r'. */
export class Circle implements ShapeRegion {
  private readonly logContext: ProcessingContext;
  private cx = 0;
  private cy = 0;
  private r = 0;
  private readonly isValid: boolean = false;

  constructor(coords: string, logContext: ProcessingContext) {
    this.logContext = logContext;
    const splittedCoords = (coords ?? '').split(',');
    if (splittedCoords.length !== 3) {
      logContext.logError(`circle coords should contain 3 values: 'cx,cy,r', found: '${coords}'`);
      return;
    }
    const cx = tryParseFloat(splittedCoords[0]!.trim());
    const cy = cx === null ? null : tryParseFloat(splittedCoords[1]!.trim());
    const r = cy === null ? null : tryParseFloat(splittedCoords[2]!.trim());
    if (cx === null || cy === null || r === null) {
      logContext.logError(`circle coords could not be parsed to floats: '${coords}'`);
      return;
    }
    this.cx = cx;
    this.cy = cy;
    this.r = r;
    this.isValid = true;
  }

  getCenterPoint(): PointF {
    return { x: this.cx, y: this.cy };
  }

  isInside(response: string): boolean {
    if (!this.isValid) {
      // an area we could not parse should never score, rather than collapse to a
      // zero-radius circle at the origin that happens to match the response '0 0'.
      return false;
    }
    const pointer = getPointsFromResponse(response, this.logContext);
    if (pointer) {
      // a point on the edge counts as inside, like an HTML image map hotspot.
      const dx = f(this.cx - pointer.x);
      const dy = f(this.cy - pointer.y);
      return f(f(dx * dx) + f(dy * dy)) <= f(this.r * this.r);
    }
    return false;
  }
}

/** A rectangle: 'x1,y1,x2,y2'. */
export class Rect implements ShapeRegion {
  private readonly logContext: ProcessingContext;
  private x0 = 0;
  private y0 = 0;
  private x1 = 0;
  private y1 = 0;
  private readonly isValid: boolean = false;

  constructor(coords: string, logContext: ProcessingContext) {
    this.logContext = logContext;
    const splittedCoords = (coords ?? '').split(',');
    if (splittedCoords.length !== 4) {
      logContext.logError(`rect coords should contain 4 values: 'x1,y1,x2,y2', found: '${coords}'`);
      return;
    }
    const parsed: number[] = [];
    for (const coord of splittedCoords) {
      const value = tryParseFloat(coord.trim());
      if (value === null) {
        logContext.logError(`rect coords could not be parsed to floats: '${coords}'`);
        return;
      }
      parsed.push(value);
    }
    const [x1, y1, x2, y2] = parsed as [number, number, number, number];
    // normalize so the corners are ordered, whichever way round they were written.
    this.x0 = Math.min(x1, x2);
    this.y0 = Math.min(y1, y2);
    this.x1 = Math.max(x1, x2);
    this.y1 = Math.max(y1, y2);
    this.isValid = true;
  }

  getCenterPoint(): PointF {
    return { x: f(f(this.x0 + this.x1) / 2), y: f(f(this.y0 + this.y1) / 2) };
  }

  isInside(response: string): boolean {
    if (!this.isValid) {
      // an area we could not parse should never score.
      return false;
    }
    const pointer = getPointsFromResponse(response, this.logContext);
    if (pointer) {
      // a point on the edge counts as inside, like an HTML image map hotspot.
      return pointer.x >= this.x0 && pointer.x <= this.x1 && pointer.y >= this.y0 && pointer.y <= this.y1;
    }
    return false;
  }
}

/** A polygon: 'x1,y1,x2,y2,...'. */
export class Polygon implements ShapeRegion {
  private readonly logContext: ProcessingContext;
  private readonly allPoints: PointF[] = [];

  constructor(coords: string, logContext: ProcessingContext) {
    // Deviation from C#: null coords are read as empty instead of throwing.
    const splittedCoords = (coords ?? '').split(',');
    if (!this.isEven(splittedCoords.length)) {
      logContext.logError(
        'Unexpect number of point in coords, its should contain a x and y and therefor should be an even number',
      );
    }
    let index = 0;
    // Deviation from C#: an odd number of coords made C# read past the end of the array and
    // throw; the last, incomplete point is skipped instead.
    while (index + 1 < splittedCoords.length) {
      const points = getPointsFromResponse(`${splittedCoords[index]} ${splittedCoords[index + 1]}`, logContext);
      if (points) {
        this.allPoints.push(points);
      }
      index += 2;
    }
    this.logContext = logContext;
  }

  /**
   * The centroid of the polygon. This does NOT work for a complex polygon. (0, 0) when
   * something is wrong.
   */
  getCenterPoint(): PointF {
    const poly = this.allPoints;
    let accumulatedArea = 0;
    let centerX = 0;
    let centerY = 0;

    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const pi = poly[i]!;
      const pj = poly[j]!;
      const temp = f(f(pi.x * pj.y) - f(pj.x * pi.y));
      accumulatedArea = f(accumulatedArea + temp);
      centerX = f(centerX + f(f(pi.x + pj.x) * temp));
      centerY = f(centerY + f(f(pi.y + pj.y) * temp));
    }

    if (Math.abs(accumulatedArea) < f(1e-7)) {
      return { x: 0, y: 0 }; // Avoid division by zero
    }

    accumulatedArea = f(accumulatedArea * 3);
    return { x: f(centerX / accumulatedArea), y: f(centerY / accumulatedArea) };
  }

  isEven(value: number): boolean {
    return value % 2 === 0;
  }

  isInside(response: string): boolean {
    const point = getPointsFromResponse(response, this.logContext);
    if (point) {
      return this.isInPolygon(this.allPoints, point);
    }
    return false;
  }

  isInPolygon(poly: PointF[], point: PointF): boolean {
    const coef = poly.slice(1).map((p, i) => {
      const previous = poly[i]!;
      return f(
        f(f(point.y - previous.y) * f(p.x - previous.x)) - f(f(point.x - previous.x) * f(p.y - previous.y)),
      );
    });

    if (coef.some((c) => c === 0)) {
      return true;
    }

    for (let i = 1; i < coef.length; i++) {
      if (f(coef[i]! * coef[i - 1]!) < 0) {
        return false;
      }
    }
    return true;
  }
}

/** Whether a point response ('x y') lies in the area of a shape. */
export function isInsideRegion(
  coords: string,
  pointResponse: string | null | undefined,
  shape: Shape,
  ctx: ProcessingContext,
): boolean {
  if (!pointResponse || !pointResponse.trim()) {
    return false;
  }
  const splittedPoints = pointResponse.split(' ');
  if (splittedPoints.length !== 2) {
    ctx.logError("candidateResponse point should contain out of an x and y value separated by a space: '100 200'");
    return false;
  }
  let region: ShapeRegion | null = null;

  switch (shape) {
    case 'circle':
      region = new Circle(coords, ctx);
      break;
    case 'poly':
      region = new Polygon(coords, ctx);
      break;
    case 'rect':
      region = new Rect(coords, ctx);
      break;
    case 'ellipse':
      ctx.logError('ellipse is deprecated, and scoring is not implemented');
      break;
    case 'default':
      break;
    default:
      ctx.logError('unsupported shape');
      break;
  }
  if (shape === 'default') {
    const point = getPointsFromResponse(pointResponse, ctx);
    return point !== null; // default are all points
  }
  if (!region) {
    return false;
  }
  return region.isInside(pointResponse);
}

/** The point of a point response ('x y'); null when it is empty or not a point. */
export function getPointsFromResponse(
  response: string | null | undefined,
  ctx: ProcessingContext,
): { x: number; y: number } | null {
  if (!response || !response.trim()) {
    return null;
  }
  const splittedPoints = response.split(' ');
  if (splittedPoints.length !== 2) {
    ctx.logError(`Unexpected format of x,y values in response: ${response}`);
    return null;
  }
  const x = tryParseFloat(splittedPoints[0]);
  if (x !== null) {
    const y = tryParseFloat(splittedPoints[1]);
    if (y !== null) {
      return { x, y };
    }
    ctx.logError(`Cannot convert ${splittedPoints[1]} to y value of type float`);
  } else {
    ctx.logError(`Cannot convert ${splittedPoints[0]} to x value of type float`);
  }
  return null;
}
