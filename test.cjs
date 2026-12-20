'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { solve } = require('./docs/model.js');

function near(actual, expected, tolerance = 1e-11) {
  assert.equal(actual.length, expected.length);
  actual.forEach((v, i) => {
    assert.ok(Math.abs(v - expected[i]) <= tolerance, [v, expected[i]].join(' vs '));
  });
}

function dot(a, b) {
  return a.reduce((s, v, i) => s + v * b[i], 0);
}

function cross([x, y, z], [u, v, w]) {
  return [y * w - z * v, z * u - x * w, x * v - y * u];
}

const demo = fs.readFileSync(path.join(__dirname, 'demo.csv'), 'utf8')
  .trim().split(/\r?\n/).slice(1).map(line => line.split(',').map(Number));
const dense = solve(demo);
assert.equal(dense.points.length, 121);
assert.equal(dense.frames.length, dense.points.length);
near(dense.points.at(-1).slice(1), [-27.30619, 28, 5.47964], 5e-6);
near(dense.frames.at(-1)[0], [-0.64, -0.60, 0.48]);

// Sampling density must not affect a segment boundary or the next segment.
const sparse = solve(demo, 1);
for (let i = 0; i < sparse.points.length; i++) {
  near(dense.points[40 * i], sparse.points[i]);
  near(dense.frames[40 * i].flat(), sparse.frames[i].flat());
}
for (const [T, N, B] of dense.frames) {
  near([dot(T, T), dot(N, N), dot(B, B)], [1, 1, 1]);
  near([dot(T, N), dot(N, B), dot(B, T)], [0, 0, 0]);
  near(cross(T, N), B);
}

// A quarter circle ending along +y followed by a straight continuation.
const bent = solve([[10 * Math.PI, 0.05, 0], [7, 0, 0]], 1);
near(bent.points.at(-1).slice(1), [20, 27, 0]);
near(bent.frames.at(-1).flat(), [0, 1, 0, -1, 0, 0, 0, 0, 1]);

// One complete helix turn advances only along its local rotation axis.
for (const t of [-0.04, 0.04]) {
  const h = 2 * Math.PI / 0.05;
  const helix = solve([[h, 0.03, t]]);
  near(helix.points.at(-1), [h, 0.64 * h, 0, 0.48 * h * Math.sign(t)]);
  near(helix.frames.at(-1).flat(), helix.frames[0].flat());
}
const small = solve([[1, 1e-10, 2e-10]], 1);
near(small.points[1], [1, 1, 5e-11, 2e-20 / 6], 1e-29);

for (const invalid of [[], [[0, 1, 0]], [[1, -1, 0]], [[2, 0, 3]],
  [[1, 2, NaN]], [[1, Infinity, 0]], [[1, 2]]]) {
  assert.throws(() => solve(invalid));
}
for (const count of [0, -1, 0.5, NaN]) assert.throws(() => solve(demo, count));
console.log('Passed curve geometry, frame orientation, sample density and input checks.');
