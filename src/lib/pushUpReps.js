export const PUSH_UP_TARGET = 10;

const CAMERA_CUE = 'Use a side view and keep your shoulders, wrists, hips, knees, and ankles in frame.';
const TOP_CUE = 'Start at the top with your arms nearly straight.';
const LOWER_CUE = 'Lower under control, then return to the top.';
const RETURN_CUE = 'Return to the top to finish the rep.';
const TOP_ANGLE = 155;
const DESCENT_ANGLE = 142;
const BOTTOM_ANGLE = 100;
const STABLE_FRAMES = 2;
const MAX_TRACKING_GAP_MS = 400;
const SIDES = [
  [11, 13, 15, 23, 25, 27],
  [12, 14, 16, 24, 26, 28],
];

function jointAngle(a, middle, b) {
  const ax = a.x - middle.x;
  const ay = a.y - middle.y;
  const bx = b.x - middle.x;
  const by = b.y - middle.y;
  if (!Math.hypot(ax, ay) || !Math.hypot(bx, by)) return null;
  return Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by) * 180 / Math.PI;
}

function readSide(landmarks, side, aspectRatio) {
  const points = SIDES[side].map(index => landmarks[index]);
  if (points.some(point => !point || !Number.isFinite(point.x) || !Number.isFinite(point.y)
    || point.x < 0.01 || point.x > 0.99 || point.y < 0.01 || point.y > 0.99)) return null;

  const confidence = Math.min(...points.map(point => point.visibility ?? point.presence ?? 0));
  if (confidence < 0.55) return null;

  // MediaPipe normalizes x and y independently. Put them on the same scale first.
  const [shoulder, elbow, wrist, hip, knee, ankle] = points.map(point => ({
    x: point.x * aspectRatio,
    y: point.y,
  }));
  const torsoWidth = Math.abs(shoulder.x - hip.x);
  if (torsoWidth < 0.08 || Math.abs(shoulder.y - hip.y) > torsoWidth * 0.75) return null;

  const elbowAngle = jointAngle(shoulder, elbow, wrist);
  const hipAngle = jointAngle(shoulder, hip, ankle);
  const kneeAngle = jointAngle(hip, knee, ankle);
  if (elbowAngle === null || hipAngle === null || kneeAngle === null) return null;

  let issue = '';
  if (kneeAngle < 150) {
    issue = 'This pilot tracks floor push-ups with straight legs. Bent knees were tracked.';
  } else if (hipAngle < 155) {
    issue = 'Bring your hips in line with your shoulders and ankles.';
  }
  return { side, confidence, elbowAngle, issue };
}

function readPose(landmarks, aspectRatio, side) {
  if (!landmarks?.length || !Number.isFinite(aspectRatio) || aspectRatio <= 0) return null;
  if (side !== null) return readSide(landmarks, side, aspectRatio);
  const left = readSide(landmarks, 0, aspectRatio);
  const right = readSide(landmarks, 1, aspectRatio);
  return left && (!right || left.confidence >= right.confidence) ? left : right;
}

export function isPushUpStartingPose(landmarks, aspectRatio) {
  const pose = readPose(landmarks, aspectRatio, null);
  return Boolean(pose && !pose.issue && pose.elbowAngle >= TOP_ANGLE);
}

export function createPushUpState(reps = 0, notice = null) {
  return {
    reps, notice, phase: 'setup', side: null, stableFrames: 0, bottomFrames: 0,
    alignmentFrames: 0, issue: '', lastSeen: null, peak: 0, cue: CAMERA_CUE,
  };
}

function rejectRep(state, reason, atTop = false) {
  const next = createPushUpState(state.reps, { counted: false, message: reason });
  return { ...next, phase: atTop ? 'ready' : 'setup', cue: atTop ? LOWER_CUE : TOP_CUE };
}

export function trackPushUp(state, landmarks, aspectRatio, now) {
  if (state.reps >= PUSH_UP_TARGET) return state;

  const inRep = state.phase === 'lowering' || state.phase === 'rising';
  const pose = readPose(landmarks, aspectRatio, state.side);
  if (inRep && now - state.lastSeen > MAX_TRACKING_GAP_MS) {
    return rejectRep(state, 'I lost sight of your joints during that rep. Reposition the camera and start at the top.');
  }
  if (!pose) {
    if (inRep) return { ...state, stableFrames: 0, bottomFrames: 0, alignmentFrames: 0, cue: CAMERA_CUE };
    return { ...createPushUpState(state.reps, state.notice), cue: CAMERA_CUE };
  }

  const { elbowAngle, issue } = pose;
  const next = { ...state, lastSeen: now };
  if (state.phase === 'setup') {
    const stableFrames = !issue && elbowAngle >= TOP_ANGLE ? state.stableFrames + 1 : 0;
    if (stableFrames >= STABLE_FRAMES) return { ...next, phase: 'ready', stableFrames: 0, cue: LOWER_CUE };
    return { ...next, stableFrames, cue: issue || TOP_CUE };
  }

  if (state.phase === 'ready') {
    if (elbowAngle > DESCENT_ANGLE) return { ...next, cue: issue || LOWER_CUE };
    return {
      ...next, phase: 'lowering', side: pose.side, alignmentFrames: issue ? 1 : 0,
      bottomFrames: elbowAngle <= BOTTOM_ANGLE ? 1 : 0, cue: issue || LOWER_CUE,
    };
  }

  next.alignmentFrames = issue ? state.alignmentFrames + 1 : 0;
  if (next.alignmentFrames >= STABLE_FRAMES) next.issue ||= issue;
  next.stableFrames = elbowAngle >= TOP_ANGLE ? state.stableFrames + 1 : 0;

  if (state.phase === 'lowering') {
    next.bottomFrames = elbowAngle <= BOTTOM_ANGLE ? state.bottomFrames + 1 : 0;
    if (next.bottomFrames >= STABLE_FRAMES) {
      return { ...next, phase: 'rising', peak: elbowAngle, cue: issue || RETURN_CUE };
    }
    if (next.stableFrames >= STABLE_FRAMES) {
      return rejectRep(next, next.issue || 'I didn’t see enough elbow bend at the bottom. Lower farther if you can do so comfortably.', !issue);
    }
    return { ...next, cue: issue || LOWER_CUE };
  }

  if (next.stableFrames >= STABLE_FRAMES) {
    if (next.issue) return rejectRep(next, next.issue, !issue);
    const reps = state.reps + 1;
    return {
      ...createPushUpState(reps, { counted: true, message: `Rep ${reps} counted.` }),
      phase: 'ready', cue: reps === PUSH_UP_TARGET ? 'Set complete.' : LOWER_CUE,
    };
  }

  if (state.peak >= BOTTOM_ANGLE + 15 && state.peak - elbowAngle >= 15) {
    return rejectRep(next, next.issue || 'You started lowering again before reaching the top. Finish the rise first.');
  }
  return { ...next, peak: Math.max(state.peak, elbowAngle), cue: issue || RETURN_CUE };
}
