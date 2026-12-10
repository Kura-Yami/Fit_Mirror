export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const PUSH_UP_SETS = 3;
export const EXERCISES = ['Push-ups', 'Pull-ups', 'Squats', 'Leg raises', 'Planks', 'Other'];
export const DEMO_WORKOUT = {
  id: 'fit-mirror-pushup', title: 'Push-up practice', creator_name: 'Fit Mirror', category: 'strength', exercise_label: 'Push-ups',
  difficulty: 'beginner', tracker: 'push-up', demo: true, duration_seconds: 90,
  description: 'Complete three sets of ten floor push-ups. Set your phone low and side-on for form feedback.',
};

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

export function scheduleWorkout(state, weekday, workout) {
  const items = state.schedule[weekday] || [];
  if (items.some(item => item.id === workout.id)) return state;
  return { ...state, schedule: { ...state.schedule, [weekday]: [...items, workout] } };
}

export function unscheduleWorkout(state, weekday, id) {
  return { ...state, schedule: { ...state.schedule, [weekday]: (state.schedule[weekday] || []).filter(item => item.id !== id) } };
}

export function recordCompletion(state, workout, { day, mode, preview, id, at }) {
  const entries = state.transactions.filter(entry => entry.amount > 0);
  const workoutEntries = entries.filter(entry => entry.workoutId === workout.id);
  const dayTotal = entries.filter(entry => entry.day === day).reduce((sum, entry) => sum + entry.amount, 0);
  const canEarn = preview && mode !== 'manual' && dayTotal < 40
    && workoutEntries.length < 20 && !workoutEntries.some(entry => entry.day === day);
  const attempt = {
    id, workoutId: workout.id, title: workout.title, day, mode, at, reward: canEarn ? 5 : 0,
    exercise: workout.exercise_label, category: workout.category, ...(mode !== 'manual' && { sets: PUSH_UP_SETS }),
  };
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
