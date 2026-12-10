import assert from 'node:assert/strict';
import test from 'node:test';
import { createPushUpState, isPushUpStartingPose, PUSH_UP_TARGET, trackPushUp } from './pushUpReps.js';

const VALID_REP = [170, 170, 135, 110, 92, 94, 120, 146, 166, 170];

function landmarks(elbowAngle, { hipOffset = 0, kneeOffset = 0, aspect = 16 / 9, side = 'left', mirrored = false } = {}) {
  const angle = elbowAngle * Math.PI / 180;
  const shoulderX = 0.46 - Math.sin(angle) * 0.17;
  const shoulderY = 0.58 + Math.cos(angle) * 0.17;
  const points = [
    [shoulderX, shoulderY], [0.46, 0.58], [0.46, 0.76],
    [shoulderX + 0.32, shoulderY + hipOffset], [shoulderX + 0.55, shoulderY + kneeOffset], [shoulderX + 0.78, shoulderY],
  ];
  const indices = side === 'left' ? [11, 13, 15, 23, 25, 27] : [12, 14, 16, 24, 26, 28];
  const result = [];
  points.forEach(([x, y], index) => {
    result[indices[index]] = { x: mirrored ? 1 - x / aspect : x / aspect, y, visibility: 0.95 };
  });
  return result;
}

function practice(state = createPushUpState(), options) {
  let now = 0;
  return {
    add(...frames) {
      for (const frame of frames) {
        const pose = typeof frame === 'number' ? landmarks(frame, options) : frame;
        state = trackPushUp(state, pose, options?.aspect ?? 16 / 9, now += 90);
      }
      return state;
    },
  };
}

test('a complete floor push-up counts once and the set finishes at 10', () => {
  const session = practice();
  for (let rep = 1; rep <= PUSH_UP_TARGET; rep++) {
    assert.equal(session.add(...VALID_REP).reps, rep);
  }
  const complete = session.add(...VALID_REP);
  assert.equal(complete.reps, PUSH_UP_TARGET);
  assert.equal(complete.cue, 'Set complete.');
});

test('automatic start requires a fully visible, aligned top position', () => {
  const aspect = 16 / 9;
  assert.equal(isPushUpStartingPose(landmarks(170), aspect), true);
  assert.equal(isPushUpStartingPose(landmarks(94), aspect), false);
  assert.equal(isPushUpStartingPose(landmarks(170, { hipOffset: -0.10 }), aspect), false);
  const cropped = landmarks(170);
  delete cropped[27];
  assert.equal(isPushUpStartingPose(cropped, aspect), false);
});

test('a shallow rep shows a depth cue and a single noisy depth frame cannot pass', () => {
  const session = practice();
  const result = session.add(170, 170, 135, 115, 99, 117, 140, 162, 170);
  assert.equal(result.reps, 0);
  assert.match(result.notice.message, /elbow bend at the bottom/);
  assert.equal(session.add(...VALID_REP).reps, 1);
});

test('a rep needs a visible start and a return to the top', () => {
  const session = practice();
  assert.equal(session.add(92, 92, 118, 145, 165, 170).reps, 0);
  const incomplete = session.add(130, 95, 95, 125, 145, 140, 126);
  assert.equal(incomplete.reps, 0);
  assert.match(incomplete.notice.message, /before reaching the top/);
});

test('persistent hip or knee alignment issues explain why the rep did not count', () => {
  for (const [options, cue] of [[{ hipOffset: -0.10 }, /hips in line/], [{ kneeOffset: 0.17 }, /Bent knees/]]) {
    const session = practice();
    const result = session.add(170, 170, 130, landmarks(94, options), landmarks(95, options), 118, 145, 165, 170);
    assert.equal(result.reps, 0);
    assert.match(result.notice.message, cue);
  }
});

test('losing the pose rejects only the current rep and preserves paused progress', () => {
  const session = practice(createPushUpState(7));
  const result = session.add(170, 170, 130, 94, 94, null, null, null, null, 170);
  assert.equal(result.reps, 7);
  assert.match(result.notice.message, /lost sight/);
  assert.equal(session.add(...VALID_REP).reps, 8);
});

test('a mirrored portrait feed using the right-side joints preserves angles', () => {
  const session = practice(undefined, { aspect: 0.85, side: 'right', mirrored: true });
  // A portrait frame must still fit the full side-on pose.
  const frames = VALID_REP.map(angle => landmarks(angle, { aspect: 1.6, side: 'right', mirrored: true })
    .map(point => ({ ...point, x: 0.5 + (point.x - 0.5) * 1.6 * 0.7 / 0.85, y: 0.5 + (point.y - 0.5) * 0.7 })));
  assert.equal(session.add(...frames).reps, 1);
});
