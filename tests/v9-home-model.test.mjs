import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  scoreBrief,
  normalizedShares,
  redistributePercentages,
  presets,
  clearCount,
} from '../src/scripts/v9/home/model.mjs';

test('home brief presets retain independently calculated handoff verdicts', () => {
  for (const [name, score, label] of [
    ['brief', 39, 'Select'],
    ['detect', 40, 'Select'],
    ['llm', 33, 'Grey'],
    ['own', 41, 'Select'],
  ]) {
    assert.equal(scoreBrief(presets[name]).score, score);
    assert.equal(scoreBrief(presets[name]).label, label);
  }
});
test('home scoring handles empty brief, normalization and exact rounded verdict boundaries', () => {
  assert.deepEqual(scoreBrief(Array(9).fill(0)), { score: 0, total: 0, label: 'Reject', band: 'b-rej' });
  // Skill A scores 5/5; skill C scores 2/5. These mixes straddle both verdict boundaries.
  for (const [high, low, score, label] of [
    [2, 9, 25, 'Reject'],
    [1, 4, 26, 'Grey'],
    [4, 5, 33, 'Grey'],
    [7, 8, 34, 'Select'],
  ]) {
    const weights = [high, 0, low, 0, 0, 0, 0, 0, 0];
    assert.equal(scoreBrief(weights).score, score);
    assert.equal(scoreBrief(weights).label, label);
  }
  assert.equal(scoreBrief(presets.brief.map((w) => w * 2)).score, 39);
  assert.throws(() => scoreBrief([1]), /Invalid/);
  assert.throws(() => scoreBrief([NaN, ...Array(8).fill(0)]), /Invalid/);
});
test('home hiring bar includes exact matches and narrows the same eight people', () => {
  assert.equal(clearCount(24), 7);
  assert.equal(clearCount(34), 3);
  assert.equal(clearCount(37), 3);
  assert.equal(clearCount(38), 2);
  assert.equal(clearCount(42), 1);
});

test('integer shares retain the stated total, including equal fractional shares', () => {
  assert.deepEqual(normalizedShares(Array(9).fill(1)), [12, 11, 11, 11, 11, 11, 11, 11, 11]);
  assert.deepEqual(normalizedShares(Array(9).fill(0)), Array(9).fill(0));
  for (const weights of Object.values(presets)) {
    assert.equal(
      normalizedShares(weights).reduce((sum, value) => sum + value, 0),
      100
    );
  }
});

test('percentage changes preserve the selected value and redistribute proportionally with integer rounding', () => {
  const original = [20, 15, 10, 5, 10, 10, 10, 10, 10];
  assert.deepEqual(redistributePercentages(original, 0, 40), [40, 11, 8, 4, 8, 8, 7, 7, 7]);
  assert.deepEqual(original, [20, 15, 10, 5, 10, 10, 10, 10, 10], 'Do not mutate the previous brief');
  assert.deepEqual(redistributePercentages(original, 0, 20), original, 'An unchanged input is a no-op');
  assert.deepEqual(
    redistributePercentages([10, 10, 10, 10, 10, 10, 10, 10, 20], 8, 0),
    [13, 13, 13, 13, 12, 12, 12, 12, 0]
  );
});

test('redistribution caps other skills and gives zero-weight skills the remaining capacity', () => {
  assert.deepEqual(redistributePercentages([40, 40, 20, 0, 0, 0, 0, 0, 0], 2, 0), [40, 40, 0, 4, 4, 3, 3, 3, 3]);
  assert.equal(redistributePercentages(presets.brief, 0, 99)[0], 40);
  assert.equal(redistributePercentages(presets.brief, 0, -1)[0], 0);
  for (const [weights, index, value] of [
    [Array(9).fill(0), 0, 20],
    [presets.brief, 9, 20],
    [presets.brief, 1, NaN],
    [[50, 40, 10, 0, 0, 0, 0, 0, 0], 0, 30],
  ])
    assert.throws(() => redistributePercentages(weights, index, value), /Invalid percentage allocation/);
});

test('repeated manual adjustments keep every brief at 100%, within bounds, with fixed preset verdicts', () => {
  let seed = 709;
  const next = () => (seed = (seed * 16807) % 2147483647);
  for (const [name, expected] of [
    ['brief', 39],
    ['detect', 40],
    ['llm', 33],
    ['own', 41],
  ]) {
    let weights = normalizedShares(presets[name]);
    assert.equal(scoreBrief(weights).score, expected);
    for (let step = 0; step < 1000; step++) {
      const index = next() % 9;
      const value = next() % 41;
      weights = redistributePercentages(weights, index, value);
      assert.equal(weights[index], value);
      assert.equal(
        weights.reduce((sum, weight) => sum + weight, 0),
        100
      );
      assert.ok(weights.every((weight) => Number.isInteger(weight) && weight >= 0 && weight <= 40));
    }
  }
});
