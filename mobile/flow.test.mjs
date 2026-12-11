import assert from 'node:assert/strict';
import test from 'node:test';
import { DEMO_WORKOUT, TEST_WORKOUTS, emptyFlow, plannedWorkouts, recordCompletion, scheduleWorkout, trainingProgress, unscheduleWorkout, walletBalance } from './flow.mjs';

test('calendar dates preserve weekly plans and show a dated workout only once', () => {
  const friday = new Date(2026, 11, 11);
  const nextFriday = new Date(2026, 11, 18);
  const recurring = scheduleWorkout(emptyFlow(), friday.getDay(), DEMO_WORKOUT);
  const dated = scheduleWorkout(recurring, '2026-12-11', DEMO_WORKOUT);
  const combined = scheduleWorkout(dated, '2026-12-11', TEST_WORKOUTS[0]);
  assert.deepEqual(plannedWorkouts(combined.schedule, friday).map(entry => entry.workout.id), [DEMO_WORKOUT.id, TEST_WORKOUTS[0].id]);
  assert.deepEqual(plannedWorkouts(combined.schedule, nextFriday).map(entry => entry.workout.id), [DEMO_WORKOUT.id]);
  const removed = unscheduleWorkout(combined, '2026-12-11', DEMO_WORKOUT.id);
  assert.equal(plannedWorkouts(removed.schedule, friday)[0].key, friday.getDay());
  assert.equal(plannedWorkouts(removed.schedule, new Date(2026, 11, 12)).length, 0);
});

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

test('test exercises award their own simulated stat without FIT or real training progress', () => {
  let state = emptyFlow();
  for (const workout of TEST_WORKOUTS) {
    const result = finish(state, '2026-12-11', { workout });
    assert.equal(result.attempt.trainingStat, workout.training_stat);
    assert.equal(result.attempt.trainingPoints, 2);
    assert.equal(result.attempt.durationSeconds, workout.duration_seconds);
    assert.equal(result.attempt.sets, undefined);
    state = result.state;
  }
  assert.deepEqual(trainingProgress(state.attempts, true).stats, { strength: 0, endurance: 2, mobility: 2 });
  assert.equal(trainingProgress(state.attempts).total, 0);
  assert.equal(walletBalance(state), 0);
});

test('daily stat credit is separate for simulation and camera practice; manual logs do not earn it', () => {
  let state = finish(emptyFlow(), '2026-12-11', { mode: 'manual' }).state;
  state = finish(state, '2026-12-11').state;
  const camera = finish(state, '2026-12-11', { mode: 'camera', preview: false });
  assert.equal(camera.attempt.trainingPoints, 2);
  const repeat = finish(camera.state, '2026-12-11', { mode: 'camera', preview: false });
  assert.equal(repeat.attempt.trainingPoints, 0);
  assert.equal(trainingProgress(repeat.state.attempts).stats.strength, 2);
  assert.equal(trainingProgress(repeat.state.attempts, true).stats.strength, 2);
  const tomorrow = finish(repeat.state, '2026-12-12', { mode: 'camera', preview: false });
  assert.equal(trainingProgress(tomorrow.state.attempts).stats.strength, 4);
});

test('unknown exercises and unsupported camera workouts cannot create stat points', () => {
  const unknown = finish(emptyFlow(), '2026-12-11', { workout: { ...DEMO_WORKOUT, id: 'creator-post', training_stat: 'strength' }, mode: 'camera' });
  assert.equal(unknown.attempt.trainingPoints, 0);
  assert.equal(trainingProgress(unknown.state.attempts).total, 0);
  const unsupported = finish(emptyFlow(), '2026-12-11', { workout: TEST_WORKOUTS[0], mode: 'camera' });
  assert.equal(unsupported.attempt.trainingPoints, 0);
  assert.equal(trainingProgress(unsupported.state.attempts).total, 0);
});

test('levels and mirror stages advance from distinct credited workouts and stop at stage four', () => {
  let state = emptyFlow();
  for (let index = 0; index < 100; index++) {
    state = finish(state, `day-${index}`, { mode: 'camera', preview: false }).state;
    if (index === 4) assert.equal(trainingProgress(state.attempts).level, 2);
    if (index === 23) assert.equal(trainingProgress(state.attempts).stage, 0);
    if (index === 24) assert.equal(trainingProgress(state.attempts).stage, 1);
    if (index === 49) assert.equal(trainingProgress(state.attempts).stage, 2);
    if (index === 74) assert.equal(trainingProgress(state.attempts).stage, 3);
  }
  assert.equal(trainingProgress(state.attempts).stage, 3);
  assert.equal(trainingProgress(state.attempts).toNextLevel, 10);
});

test('legacy camera attempts retain daily credit without stored stat fields', () => {
  const attempt = { workoutId: DEMO_WORKOUT.id, day: '2026-12-11', mode: 'camera' };
  assert.equal(trainingProgress([attempt, attempt]).stats.strength, 2);
});
