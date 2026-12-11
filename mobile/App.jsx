import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { File } from 'expo-file-system';
import PushUpPractice, { localPracticeDay, practiceStorageKey } from './PushUpPractice';
import TimedTestPractice from './TimedTestPractice';
import { TrainingSummary } from './TrainingStatus';
import { Account, Create, Feed, Library, Profile, Result, Wallet, Workout } from './screens';
import Plan from './Plan';
import { Button, Card, Icon, Loader, Screen, WorkoutRow, colors, styles } from './ui';
import { downloadMedia, loadEngagement, loadFeed, supabase, updateEngagement, useAccount } from './data';
import { BUILT_IN_WORKOUTS, DEMO_WORKOUT, TEST_WORKOUTS, PUSH_UP_SETS, emptyFlow, localDate, plannedWorkouts, recordCompletion, scheduleWorkout, unscheduleWorkout, walletBalance } from './flow.mjs';

const TABS = [
  { key: 'home', label: 'Home', icon: 'home-outline' },
  { key: 'exercise', label: 'Exercise', icon: 'fitness-outline' },
  { key: 'plan', label: 'Plan', icon: 'calendar-outline' },
  { key: 'activity', label: 'Activity', icon: 'pulse-outline' },
  { key: 'profile', label: 'Profile', icon: 'person-outline' },
];

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function useFlowState(owner) {
  const storageKey = `fit-mirror:mobile-flow:${owner}`;
  const [state, setState] = useState(null);
  const current = useRef(null);
  const writes = useRef(Promise.resolve());

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(storageKey).then(raw => ({ ...emptyFlow(), ...JSON.parse(raw) })).catch(emptyFlow).then(saved => {
      if (!mounted) return;
      current.current = saved;
      setState(saved);
    });
    return () => { mounted = false; };
  }, [storageKey]);

  const update = useCallback(transform => {
    if (!current.current) return;
    const next = transform(current.current);
    if (next === current.current) return;
    current.current = next;
    setState(next);
    const content = JSON.stringify(next);
    writes.current = writes.current.then(() => AsyncStorage.setItem(storageKey, content)).catch(error => {
      console.warn('Could not save Fit Mirror progress on this device.', error.message);
    });
  }, [storageKey]);

  return { state, update };
}

function FitMirror({ user }) {
  const owner = user?.id || 'preview';
  const demo = !user;
  const { state, update } = useFlowState(owner);
  const [tab, setTab] = useState('home');
  const [stack, setStack] = useState([]);
  const [online, setOnline] = useState([]);
  const [loadingFeed, setLoadingFeed] = useState(Boolean(supabase));
  const [feedError, setFeedError] = useState('');
  const [accountEngagement, setAccountEngagement] = useState(null);
  const [inProgress, setInProgress] = useState(false);
  const fetchedEngagement = useRef(false);
  const currentAttempt = useRef(null);
  const page = stack.at(-1);

  useEffect(() => {
    if (tab !== 'activity' || page) return;
    let active = true;
    AsyncStorage.getItem(practiceStorageKey(owner, DEMO_WORKOUT.id)).then(raw => {
      const progress = JSON.parse(raw);
      if (active) setInProgress(Boolean(progress?.day === localPracticeDay() && progress.sets < PUSH_UP_SETS && (progress.sets || progress.reps)));
    }).catch(() => { if (active) setInProgress(false); });
    return () => { active = false; };
  }, [owner, page, tab]);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;
    loadFeed().then(rows => { if (mounted) setOnline(rows || []); })
      .catch(() => { if (mounted) setFeedError('The online feed is unavailable. You can still try the built-in workout.'); })
      .finally(() => { if (mounted) setLoadingFeed(false); });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!state || !user || fetchedEngagement.current) return;
    fetchedEngagement.current = true;
    loadEngagement(user.id).then(setAccountEngagement).catch(() => {
      setFeedError('Saved workouts could not sync. Your phone still has your local plan.');
    });
  }, [state, user]);

  // Hydrate saved metadata once both the account records and feed are available.
  useEffect(() => {
    if (!accountEngagement || loadingFeed) return;
    update(model => {
      const local = Object.fromEntries(Object.entries(model.saved).filter(([, workout]) => workout.demo));
      for (const row of accountEngagement.saves) {
        local[row.workout_id] = online.find(workout => workout.id === row.workout_id) || {
          id: row.workout_id, title: row.workout_title, category: row.workout_category, thumbnail_url: row.thumbnail_url,
        };
      }
      return { ...model, saved: local, liked: [...new Set([...model.liked.filter(id => BUILT_IN_WORKOUTS.some(workout => workout.id === id)), ...accountEngagement.likes.map(row => row.workout_id)])] };
    });
    setAccountEngagement(null);
  }, [accountEngagement, loadingFeed, online, update]);

  const back = useCallback(() => setStack(previous => previous.slice(0, -1)), []);
  useEffect(() => {
    if (!page) return;
    const handler = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => handler.remove();
  }, [back, page]);

  const go = next => setStack(previous => [...previous, next]);
  const open = workout => go({ name: 'workout', workout });
  const select = (next, child) => { setTab(next); setStack(child ? [{ name: child }] : []); };

  async function save(workout) {
    const enabled = !state.saved[workout.id];
    if (user && !workout.demo) await updateEngagement('saved_workouts', workout, user.id, enabled);
    update(model => {
      const saved = { ...model.saved };
      if (enabled) saved[workout.id] = workout;
      else delete saved[workout.id];
      return { ...model, saved };
    });
  }

  async function like(workout) {
    const enabled = !state.liked.includes(workout.id);
    if (user && !workout.demo) await updateEngagement('workout_likes', workout, user.id, enabled);
    update(model => ({ ...model, liked: enabled
      ? [...new Set([...model.liked, workout.id])] : model.liked.filter(id => id !== workout.id) }));
  }

  async function download(workout) {
    const item = await downloadMedia(owner, workout);
    update(model => ({ ...model, downloads: { ...model.downloads, [workout.id]: item } }));
  }

  function removeDownload(workout) {
    try {
      const file = new File(workout.uri);
      if (file.exists) file.delete();
      update(model => {
        const downloads = { ...model.downloads };
        delete downloads[workout.id];
        return { ...model, downloads };
      });
    } catch (error) { Alert.alert('Could not remove download', error.message); }
  }

  function complete(workout, mode) {
    const now = new Date();
    let attempt;
    update(model => {
      const result = recordCompletion(model, workout, { day: localDate(now), mode, preview: demo, id: makeId(), at: now.toISOString() });
      attempt = result.attempt;
      return result.state;
    });
    return attempt;
  }

  function showCompletion(workout, mode) {
    const attempt = complete(workout, mode);
    if (attempt) go({ name: 'result', attempt });
  }

  function start(workout) {
    currentAttempt.current = null;
    go({ name: 'practice', workout });
  }

  function tip(workout) {
    update(model => {
      if (walletBalance(model) < 5) throw new Error('Earn 5 test FIT before tipping.');
      return { ...model, transactions: [{ id: makeId(), title: `Tip to ${workout.creator_name}`, day: localDate(), amount: -5 }, ...model.transactions] };
    });
  }

  function finish(post) {
    if (demo) update(model => ({ ...model, posts: [post, ...model.posts] }));
    else setOnline(rows => [post, ...rows]);
    select('exercise');
    open(post);
  }

  if (!state) return <SafeAreaView style={styles.body}><Loader /></SafeAreaView>;

  if (page?.name === 'practice' && page.workout.test_only) {
    return <SafeAreaView style={styles.body}><TimedTestPractice key={page.workout.id} workout={page.workout} onBack={back} onComplete={() => {
      const attempt = complete(page.workout, 'preview');
      if (attempt) setStack(previous => [...previous.slice(0, -1), { name: 'result', attempt }]);
    }} /></SafeAreaView>;
  }

  if (page?.name === 'practice') {
    const trackKey = practiceStorageKey(owner, page.workout.id);
    return <PushUpPractice storageKey={trackKey} testMode={demo} onBack={back} onComplete={() => {
      currentAttempt.current = complete(page.workout, 'camera');
    }} onReview={() => {
      const attempt = currentAttempt.current || state.attempts.find(item => item.workoutId === page.workout.id && item.day === localDate() && item.mode === 'camera' && item.sets === PUSH_UP_SETS);
      if (attempt) go({ name: 'result', attempt });
      else showCompletion(page.workout, 'camera');
    }} />;
  }

  let content;
  if (page?.name === 'workout') {
    const workout = online.find(row => row.id === page.workout.id) || page.workout;
    content = <Workout key={workout.id} workout={workout} state={state} demo={demo} back={back} save={save} like={like}
      schedule={() => go({ name: 'schedule-workout', workout })} download={download}
      start={() => start(workout)} preview={() => showCompletion(workout, 'preview')} log={() => showCompletion(workout, 'manual')} tip={tip} />;
  } else if (page?.name === 'result') {
    content = <Result attempt={page.attempt} back={back} showPlan={() => select('plan')} showWallet={() => select('profile', 'wallet')}
      showProgress={() => select('profile', page.attempt.mode === 'preview' ? 'test-progress' : undefined)} />;
  } else if (page?.name === 'test-progress') {
    content = <Profile user={user} state={state} go={name => go({ name })} initialSimulated />;
  } else if (page?.name === 'account') {
    content = <Account user={user} back={back} />;
  } else if (page?.name === 'wallet') {
    content = <Wallet state={state} demo={demo} back={back} />;
  } else if (page?.name === 'achievements') {
    const goals = [
      ['First session', state.attempts.length, 1],
      ['Three days planned', Object.values(state.schedule).filter(items => items.length).length, 3],
      ['Push-up challenge', state.attempts.filter(attempt => attempt.mode === 'camera' && attempt.workoutId === DEMO_WORKOUT.id).length, 1],
    ];
    content = <Screen title="Achievements" onBack={back}>
      {goals.map(([name, count, target]) => <Card key={name}>
        <Icon name={count >= target ? 'checkmark-circle' : 'medal-outline'} />
        <Text style={styles.heading}>{name}</Text>
        <Text style={styles.copy}>{Math.min(count, target)} / {target}</Text>
      </Card>)}
    </Screen>;
  } else if (page?.name === 'challenge') {
    const best = state.attempts.some(attempt => attempt.mode === 'camera' && attempt.workoutId === DEMO_WORKOUT.id);
    content = <Screen title="Push-up challenge" intro="Complete three sets of 10 tracked push-ups." onBack={back}>
      <Card><Icon name={best ? 'trophy' : 'flag-outline'} size={36} /><Text style={styles.heading}>{best ? 'Challenge completed' : 'Ready when you are'}</Text></Card>
      <Button label="Open challenge" onPress={() => open(DEMO_WORKOUT)} />
    </Screen>;
  } else if (page?.name === 'schedule-workout' || (!page && tab === 'plan')) {
    content = <Plan state={state} open={open} initialWorkout={page?.workout} back={page ? back : undefined}
      schedule={(days, workouts) => update(model => days.reduce((plan, day) => workouts.reduce((next, workout) =>
        scheduleWorkout(next, day, workout), plan), model))}
      remove={(day, id) => update(model => unscheduleWorkout(model, day, id))} />;
  } else if (page) {
    content = <Library section={page.name} state={state} back={back} open={open} removeDownload={removeDownload} />;
  } else if (tab === 'create') {
    content = <Create user={user} finish={finish} makeId={makeId} />;
  } else if (tab === 'profile') {
    content = <Profile user={user} state={state} go={name => go({ name })} />;
  } else if (tab === 'activity') {
    const realAttempts = state.attempts.filter(attempt => attempt.mode !== 'preview');
    const groups = new Map();
    for (const workout of Object.values(state.saved)) {
      const label = workout.exercise_label || workout.title;
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(workout);
    }
    content = <Screen title="Activity" intro={`${new Set(realAttempts.map(attempt => attempt.day)).size} active days · ${realAttempts.length} workouts logged`}>
      <Button label="Achievements" icon="medal-outline" onPress={() => go({ name: 'achievements' })} />
      <Button label="Workout history" icon="pulse-outline" kind="secondary" onPress={() => go({ name: 'history' })} />
      <Text style={styles.heading}>Progression</Text>
      {!groups.size && <Text style={styles.copy}>Save an exercise to follow it here.</Text>}
      {[...groups].map(([label, workouts]) => <Card key={label}>
        <Text style={styles.heading}>{label}</Text>
        {workouts.map(workout => {
          const attempt = realAttempts.find(item => item.workoutId === workout.id);
          const status = workout.id === DEMO_WORKOUT.id && inProgress ? 'In progress'
            : attempt ? (attempt.mode === 'manual' ? 'Manually logged' : 'Completed') : 'Saved';
          return <Button key={workout.id} label={`${workout.title} · ${status}`} kind="quiet" onPress={() => open(workout)} />;
        })}
      </Card>)}
    </Screen>;
  } else if (tab === 'home') {
    const now = new Date();
    const today = plannedWorkouts(state.schedule, now).map(entry => entry.workout);
    const done = new Set(state.attempts.filter(attempt => attempt.day === localDate(now)).map(attempt => attempt.workoutId));
    const nextWorkout = today.find(workout => !done.has(workout.id)) || DEMO_WORKOUT;
    const weekDays = Array.from({ length: 7 }, (_, index) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay() + index));
    const activeDays = new Set(state.attempts.filter(attempt => attempt.mode !== 'preview').map(attempt => attempt.day));
    const weekCount = weekDays.filter(day => activeDays.has(localDate(day))).length;
    content = <Screen title="Your next step" intro="Train. Progress. Grow." brand>
      <Card style={nav.featured}>
        <View style={styles.row}><Text style={styles.eyebrow}>Your next workout</Text><Icon name={nextWorkout.test_only ? 'timer-outline' : 'fitness-outline'} size={30} /></View>
        <Text style={nav.workoutTitle}>{nextWorkout.title}</Text>
        <Text style={styles.copy}>{today.some(workout => workout.id === nextWorkout.id) ? 'From your plan' : 'Suggested practice'} · {nextWorkout.difficulty || 'Workout'}</Text>
        <Text style={styles.copy}>{nextWorkout.tracker ? '3 sets × 10 reps · Camera guidance' : nextWorkout.test_only ? `${nextWorkout.duration_seconds} seconds · Timed test` : 'Train at your own pace'}</Text>
        <Button label="Open workout" icon="play" onPress={() => open(nextWorkout)} />
      </Card>
      <Card>
        <View style={styles.row}><Text style={styles.heading}>This week</Text><Text style={styles.copy}>{weekCount} active {weekCount === 1 ? 'day' : 'days'}</Text></View>
        <View style={nav.week}>{weekDays.map(day => <View key={localDate(day)} style={nav.weekDay}>
          <View style={[nav.dayDot, activeDays.has(localDate(day)) && nav.dayDone, localDate(day) === localDate(now) && nav.dayToday]}>
            {activeDays.has(localDate(day)) && <Icon name="checkmark" size={16} color={colors.onAction} />}
          </View>
          <Text style={nav.dayLabel}>{day.toLocaleDateString(undefined, { weekday: 'narrow' })}</Text>
        </View>)}</View>
      </Card>
      <TrainingSummary attempts={state.attempts} />
      <Card><Text style={styles.heading}>Today’s plan</Text>
        {today.length ? today.map(workout => <Button key={workout.id} label={`${done.has(workout.id) ? '✓ ' : ''}${workout.title}`} kind="secondary" onPress={() => open(workout)} />)
          : <Text style={styles.copy}>You have no workouts scheduled today.</Text>}
        <Button label="Open plan" icon="calendar-outline" kind="quiet" onPress={() => select('plan')} />
      </Card>
      {!!state.attempts.find(attempt => attempt.mode !== 'preview') && <Button label="See recent activity" icon="pulse-outline" kind="quiet" onPress={() => select('activity')} />}
      <Text style={styles.heading}>Try the other stats</Text>
      <Text style={styles.copy}>Local timed tests. Results appear under Profile → Test progression.</Text>
      {TEST_WORKOUTS.map(workout => <WorkoutRow key={workout.id} workout={workout} onPress={() => open(workout)} />)}
      <Button label="Browse exercises" icon="fitness-outline" kind="secondary" onPress={() => select('exercise')} />
      <Button label="Create a workout" icon="add-circle-outline" kind="secondary" onPress={() => select('create')} />
    </Screen>;
  } else {
    content = <Feed workouts={[...state.posts, ...online]} demo={demo} open={open} loading={loadingFeed} error={feedError} />;
  }

  return (
    <SafeAreaView style={styles.body}>
      <StatusBar barStyle="light-content" />
      <View style={styles.body}>{content}</View>
      <View style={nav.bar} accessibilityRole="tablist">
        {TABS.map(item => <Pressable key={item.key} accessibilityRole="tab" accessibilityState={{ selected: item.key === tab }}
          accessibilityLabel={item.label} onPress={() => select(item.key)} style={nav.item}>
          {item.key === tab && <View style={nav.activeMark} />}
          <View style={[nav.iconWrap, item.key === tab && nav.activeIcon]}><Icon name={item.icon} size={22} color={item.key === tab ? colors.primary : colors.muted} /></View>
          <Text style={[nav.label, item.key === tab && nav.selected]}>{item.label}</Text>
        </Pressable>)}
      </View>
    </SafeAreaView>
  );
}

function Root() {
  const { session, loading } = useAccount();
  if (loading) return <SafeAreaView style={styles.body}><Loader /></SafeAreaView>;
  return <FitMirror key={session?.user.id || 'preview'} user={session?.user} />;
}

export default function App() {
  return <SafeAreaProvider><Root /></SafeAreaProvider>;
}

const nav = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 1, borderColor: '#30203F', backgroundColor: '#121016' },
  item: { flex: 1, minHeight: 66, alignItems: 'center', justifyContent: 'center', gap: 2 },
  activeMark: { position: 'absolute', top: 0, width: 30, height: 2, borderRadius: 2, backgroundColor: colors.primary },
  iconWrap: { width: 40, height: 30, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  activeIcon: { backgroundColor: '#2D123F' },
  label: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  selected: { color: colors.primary },
  featured: { borderColor: '#8430BA', backgroundColor: '#21112F', gap: 14 },
  workoutTitle: { color: colors.light, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.6 },
  week: { flexDirection: 'row', justifyContent: 'space-between', gap: 6 },
  weekDay: { alignItems: 'center', gap: 8, flex: 1 },
  dayDot: { height: 28, width: 28, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  dayDone: { backgroundColor: colors.action, borderColor: colors.primary },
  dayToday: { borderColor: colors.primary, borderWidth: 2 },
  dayLabel: { color: colors.muted, fontSize: 11, fontWeight: '600' },
});
