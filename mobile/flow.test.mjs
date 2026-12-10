import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_WORKOUT, emptyFlow, recordCompletion, scheduleWorkout, walletBalance } from './flow.mjs';

function finish(state, day, { workout = DEMO_WORKOUT, mode = 'preview', preview = true } = {}) {
  return recordCompletion(state, workout, { day, mode, preview, id: String(state.attempts.length), at: day });
}

test('a scheduled preview completion creates the dated result and rewards it once per day', () => {
  const planned = scheduleWorkout(emptyFlow(), 1, DEMO_WORKOUT);
  assert.strictEqual(scheduleWorkout(planned, 1, DEMO_WORKOUT), planned);
  const first = finish(planned, '2026-12-07');
  assert.equal(first.attempt.workoutId, planned.schedule[1][0].id);
  assert.equal(first.attempt.day, '2026-12-07');
  assert.equal(first.attempt.reward, 5);
  const repeated = finish(first.state, '2026-12-07');
  assert.equal(repeated.attempt.reward, 0);
  assert.equal(walletBalance(repeated.state), 5);
});

test('daily and per-workout limits still record completed sessions', () => {
  let state = emptyFlow();
  for (let n = 0; n < 9; n++) state = finish(state, '2026-12-07', { workout: { ...DEMO_WORKOUT, id: `workout-${n}` } }).state;
  assert.equal(walletBalance(state), 40);
  assert.equal(state.attempts[0].reward, 0);
  for (let n = 1; n <= 21; n++) state = finish(state, `2027-01-${String(n).padStart(2, '0')}`).state;
  assert.equal(walletBalance(state), 140);
  assert.equal(state.attempts[0].reward, 0);
  assert.equal(state.attempts.length, 30);
});

test('manual workout logs and signed-in practice earn no preview FIT', () => {
  assert.equal(finish(emptyFlow(), '2026-12-07', { mode: 'manual' }).attempt.reward, 0);
  assert.equal(finish(emptyFlow(), '2026-12-07', { mode: 'camera', preview: false }).attempt.reward, 0);
});
