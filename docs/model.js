// A frame is [T, N, B]. Each vector has three components in world coordinates.
const Fiber = (() => {
  'use strict';

  function world([T, N, B], x, y, z) {
    return [
      T[0] * x + N[0] * y + B[0] * z,
      T[1] * x + N[1] * y + B[1] * z,
      T[2] * x + N[2] * y + B[2] * z
    ];
  }

  // Evaluate exp(K) and the integrated tangent for K = u times the
  // Frenet–Serret generator. The straight-segment limit preserves the frame.
  function sample(frame, u, curvature, torsion) {
    const angle = u * Math.hypot(curvature, torsion);
    if (!Number.isFinite(angle)) throw new RangeError('Segment angle overflow');
    let k = u * curvature, t = u * torsion;
    let a, b, c;
    if (angle < 0.01) {
      // Evaluate the coefficients of K and K² without cancellation at zero.
      const z = angle * angle;
      a = 1 - z / 6 + z * z / 120;
      b = 0.5 - z / 24 + z * z / 720;
      c = 1 / 6 - z / 120 + z * z / 5040;
    } else {
      // Use the unit generator K / angle to keep products bounded.
      k /= angle;
      t /= angle;
      a = Math.sin(angle);
      b = 2 * Math.sin(angle / 2) ** 2;
      c = 1 - a / angle;
    }
    const offset = world(frame, 1 - c * k * k,
      (angle < 0.01 ? b : b / angle) * k, c * k * t);
    return {
      step: offset.map(v => u * v),
      axes: [
        world(frame, 1 - b * k * k, a * k, b * k * t),
        world(frame, -a * k, 1 - b * (k * k + t * t), a * t),
        world(frame, b * k * t, -a * t, 1 - b * t * t)
      ]
    };
  }

  // Input rows are [length, curvature, torsion]. Output rows are [s, x, y, z].
  function solve(segments, samples = 40) {
    if (!Array.isArray(segments) || !segments.length) {
      throw new RangeError('Provide at least one segment');
    }
    if (!Number.isSafeInteger(samples) || samples < 1) {
      throw new RangeError('Samples per segment must be a positive integer');
    }
    const points = [[0, 0, 0, 0]];
    const frames = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]]];
    for (const segment of segments) {
      if (!Array.isArray(segment) || segment.length !== 3) {
        throw new TypeError('Expected [length, curvature, torsion]');
      }
      const [h, k, t] = segment;
      if (![h, k, t].every(Number.isFinite) || h <= 0 || k < 0 || (k === 0 && t !== 0)) {
        throw new RangeError('Use finite values, positive length, nonnegative curvature and zero torsion on straight segments');
      }
      // Every sample uses the same starting pose, independently of resolution.
      const [s, x, y, z] = points[points.length - 1];
      const frame = frames[frames.length - 1];
      if (!Number.isFinite(s + h)) throw new RangeError('Arc length overflow');
      for (let i = 1; i <= samples; i++) {
        const u = h * (i / samples);
        const { step, axes } = sample(frame, u, k, t);
        points.push([s + u, x + step[0], y + step[1], z + step[2]]);
        frames.push(axes);
      }
    }
    return { points, frames };
  }

  return Object.freeze({ solve });
})();

if (typeof window !== 'undefined') window.Fiber = Fiber;
if (typeof module !== 'undefined') module.exports = Fiber;
