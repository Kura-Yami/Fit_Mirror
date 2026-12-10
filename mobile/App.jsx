import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { File } from 'expo-file-system';
import PushUpPractice, { localPracticeDay, practiceStorageKey } from './PushUpPractice';
import { Account, Create, Feed, Library, Plan, Profile, Result, Wallet, Workout } from './screens';
import { Button, Card, Icon, Loader, Screen, colors, styles } from './ui';
import { downloadMedia, loadEngagement, loadFeed, supabase, updateEngagement, useAccount } from './data';
import { DEMO_WORKOUT, PUSH_UP_SETS, emptyFlow, localDate, recordCompletion, scheduleWorkout, unscheduleWorkout, walletBalance } from './flow.mjs';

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
      return { ...model, saved: local, liked: [...new Set([...model.liked.filter(id => id === DEMO_WORKOUT.id), ...accountEngagement.likes.map(row => row.workout_id)])] };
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
      schedule={(day, item) => update(model => scheduleWorkout(model, day, item))} download={download}
      start={() => start(workout)} preview={() => showCompletion(workout, 'preview')} log={() => showCompletion(workout, 'manual')} tip={tip} />;
  } else if (page?.name === 'result') {
    content = <Result attempt={page.attempt} back={back} showPlan={() => select('plan')} showWallet={() => select('profile', 'wallet')} />;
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
  } else if (page) {
    content = <Library section={page.name} state={state} back={back} open={open} removeDownload={removeDownload} />;
  } else if (tab === 'plan') {
    content = <Plan state={state} open={open} browse={() => select('exercise')}
      schedule={(days, ids) => update(model => days.reduce((plan, day) => ids.reduce((next, id) => {
        const workout = model.saved[id];
        return workout ? scheduleWorkout(next, day, workout) : next;
      }, plan), model))}
      remove={(day, id) => update(model => unscheduleWorkout(model, day, id))} />;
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
    const today = state.schedule[now.getDay()] || [];
    const done = new Set(state.attempts.filter(attempt => attempt.day === localDate(now)).map(attempt => attempt.workoutId));
    content = <Screen title="Fit Mirror">
      <Card><Text style={styles.heading}>Today’s plan</Text>
        {today.length ? today.map(workout => <Button key={workout.id} label={`${done.has(workout.id) ? '✓ ' : ''}${workout.title}`} kind="secondary" onPress={() => open(workout)} />)
          : <Text style={styles.copy}>You have no workouts scheduled today.</Text>}
        <Button label="Open plan" icon="calendar-outline" kind="quiet" onPress={() => select('plan')} />
      </Card>
      {!!state.attempts.find(attempt => attempt.mode !== 'preview') && <Button label="See recent activity" icon="pulse-outline" kind="quiet" onPress={() => select('activity')} />}
      <Button label="Open push-up practice" icon="play" onPress={() => open(DEMO_WORKOUT)} />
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
          onPress={() => select(item.key)} style={nav.item}>
          <Icon name={item.icon} size={22} color={item.key === tab ? colors.primary : colors.muted} />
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
  bar: { flexDirection: 'row', borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  item: { flex: 1, minHeight: 54, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  selected: { color: colors.primary },
});
