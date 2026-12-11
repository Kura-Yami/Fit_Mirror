export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const PUSH_UP_SETS = 3;
export const EXERCISES = ['Push-ups', 'Pull-ups', 'Squats', 'Leg raises', 'Planks', 'Other'];
export const DEMO_WORKOUT = {
  id: 'fit-mirror-pushup', title: 'Push-up practice', creator_name: 'Fit Mirror', category: 'strength', exercise_label: 'Push-ups',
  difficulty: 'beginner', tracker: 'push-up', demo: true, duration_seconds: 90,
  description: 'Complete three sets of ten floor push-ups. Set your phone low and side-on for form feedback.',
};

// Local test content; never published to the creator feed or eligible for FIT.
export const TEST_WORKOUTS = [
  {
    id: 'fit-mirror-endurance-test', title: 'Marching in place · test', creator_name: 'Fit Mirror',
    category: 'cardio', exercise_label: 'Marching in place', difficulty: 'beginner',
    demo: true, test_only: true, training_stat: 'endurance', duration_seconds: 60,
    description: 'A 60-second timed test for the Endurance flow. Movement is not camera-verified.',
    instructions: ['Stand with space around you.', 'Alternate lifting and lowering each foot at a comfortable pace.', 'Keep breathing naturally. Pause or stop whenever you need to.'],
  },
  {
    id: 'fit-mirror-mobility-test', title: 'Shoulder circles · test', creator_name: 'Fit Mirror',
    category: 'mobility', exercise_label: 'Shoulder circles', difficulty: 'beginner',
    demo: true, test_only: true, training_stat: 'mobility', duration_seconds: 30,
    description: 'A 30-second timed test for the Mobility flow. Movement is not camera-verified.',
    instructions: ['Sit or stand comfortably with your arms relaxed.', 'Slowly circle your shoulders forward, then reverse direction halfway through.', 'Use a comfortable range. Stop if it hurts.'],
  },
];

export const BUILT_IN_WORKOUTS = [DEMO_WORKOUT, ...TEST_WORKOUTS];
export const TRAINING_STATS = ['strength', 'endurance', 'mobility'];

function workoutStat(workout) {
  // Prototype scoring is deliberately curated rather than trusting creator labels.
  if (workout.id === DEMO_WORKOUT.id) return 'strength';
  return TEST_WORKOUTS.find(item => item.id === workout.id)?.training_stat;
}

export function trainingProgress(attempts, simulated = false) {
  const stats = Object.fromEntries(TRAINING_STATS.map(stat => [stat, 0]));
  const credited = new Set();
  for (const attempt of attempts) {
    if ((attempt.mode === 'preview') !== simulated) continue;
    if (!simulated && attempt.mode !== 'camera') continue;
    if (!simulated && attempt.workoutId !== DEMO_WORKOUT.id) continue;
    const stat = workoutStat({ id: attempt.workoutId });
    const key = `${attempt.day}:${attempt.workoutId}`;
    if (!stat || credited.has(key)) continue;
    credited.add(key);
    stats[stat] += 2;
  }
  const total = Object.values(stats).reduce((sum, value) => sum + value, 0);
  const level = 1 + Math.floor(total / 10);
  return { stats, total, level, toNextLevel: 10 - total % 10, stage: Math.min(3, Math.floor((level - 1) / 5)) };
}

export const REWARD_ITEMS = [
  { id: 'gym', name: 'Gym day pass', icon: 'barbell-outline' },
  { id: 'equipment', name: 'Workout equipment', icon: 'bag-handle-outline' },
  { id: 'meal', name: 'Meal plan', icon: 'nutrition-outline' },
];

export function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(value => String(value).padStart(2, '0')).join('-');
}

export function emptyFlow() {
  return { saved: {}, liked: [], schedule: {}, attempts: [], downloads: {}, posts: [], transactions: [] };
}

export function scheduleWorkout(state, key, workout) {
  const items = state.schedule[key] || [];
  if (items.some(item => item.id === workout.id)) return state;
  return { ...state, schedule: { ...state.schedule, [key]: [...items, workout] } };
}

export function unscheduleWorkout(state, key, id) {
  const schedule = { ...state.schedule };
  const remaining = (schedule[key] || []).filter(item => item.id !== id);
  if (remaining.length) schedule[key] = remaining;
  else delete schedule[key];
  return { ...state, schedule };
}

export function plannedWorkouts(schedule, date) {
  const day = localDate(date);
  const repeating = (schedule[date.getDay()] || []).map(workout => ({ workout, key: date.getDay() }));
  const dated = (schedule[day] || []).map(workout => ({ workout, key: day }));
  return [...new Map([...repeating, ...dated].map(entry => [entry.workout.id, entry])).values()];
}

export function recordCompletion(state, workout, { day, mode, preview, id, at }) {
  const entries = state.transactions.filter(entry => entry.amount > 0);
  const workoutEntries = entries.filter(entry => entry.workoutId === workout.id);
  const dayTotal = entries.filter(entry => entry.day === day).reduce((sum, entry) => sum + entry.amount, 0);
  const canEarn = preview && !workout.test_only && mode !== 'manual' && dayTotal < 40
    && workoutEntries.length < 20 && !workoutEntries.some(entry => entry.day === day);
  const attempt = {
    id, workoutId: workout.id, title: workout.title, day, mode, at, reward: canEarn ? 5 : 0,
    exercise: workout.exercise_label, category: workout.category,
    ...(workout.tracker === 'push-up' && mode !== 'manual' && { sets: PUSH_UP_SETS }),
    ...(workout.test_only && { testOnly: true, durationSeconds: workout.duration_seconds }),
  };
  const stat = workoutStat(workout);
  const eligible = stat && (mode === 'camera' && workout.tracker === 'push-up' || mode === 'preview');
  const creditedToday = state.attempts.some(item => item.workoutId === workout.id && item.day === day
    && (mode === 'preview' ? item.mode === 'preview' : item.mode === 'camera'));
  attempt.trainingStat = stat || null;
  attempt.trainingPoints = eligible && !creditedToday ? 2 : 0;
  return {
    attempt,
    state: {
      ...state,
      attempts: [attempt, ...state.attempts],
      transactions: canEarn ? [{ id, workoutId: workout.id, title: workout.title, day, amount: 5 }, ...state.transactions] : state.transactions,
    },
  };
}

export function walletBalance(state) {
  return state.transactions.reduce((sum, entry) => sum + entry.amount, 0);
}
