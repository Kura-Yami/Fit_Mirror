import assert from 'node:assert/strict';
import test from 'node:test';
import { updateStartCountdown } from './pushUpFraming.mjs';

test('the set arms only after three continuous seconds of valid frames', () => {
  let hold = null;
  for (let time = 0; time < 3000; time += 100) {
    hold = updateStartCountdown(hold, true, time);
    assert.ok(hold.seconds > 0);
  }
  assert.equal(updateStartCountdown(hold, true, 3000).seconds, 0);
});

test('an invalid pose or missing frames resets the countdown', () => {
  const first = updateStartCountdown(null, true, 0);
  const second = updateStartCountdown(first, true, 200);
  assert.equal(updateStartCountdown(second, false, 300), null);
  assert.equal(updateStartCountdown(second, true, 500).since, 500);
});
