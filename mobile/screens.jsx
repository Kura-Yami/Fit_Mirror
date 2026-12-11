import { useMemo, useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { File } from 'expo-file-system';
import { useVideoPlayer, VideoView } from 'expo-video';
import { Button, Card, Chip, Icon, Loader, Notice, Screen, WorkoutRow, colors, styles } from './ui';
import { BUILT_IN_WORKOUTS, DEMO_WORKOUT, EXERCISES, TEST_WORKOUTS, REWARD_ITEMS, walletBalance } from './flow.mjs';
import TrainingStatus from './TrainingStatus';
import { publishWorkout, requireData, supabase } from './data';

const FILTERS = ['All', 'Strength', 'Cardio', 'Mobility', 'HIIT', 'Yoga', 'Calisthenics', 'Coaching'];

function Video({ uri, autoPlay = false }) {
  const player = useVideoPlayer(uri, player => {
    if (autoPlay) player.play();
  });
  return <VideoView player={player} style={layout.video} contentFit="contain" nativeControls />;
}

function PushUpPreview() {
  const [playing, setPlaying] = useState(false);
  return <Card style={layout.previewCard}>
    {playing ? <Video uri={require('./assets/push-up-preview.mp4')} autoPlay /> : (
      <Pressable accessibilityRole="button" accessibilityLabel="Play push-up demonstration" onPress={() => setPlaying(true)} style={layout.previewPoster}>
        <Image source={require('./assets/push-up-preview.jpg')} resizeMode="contain" style={layout.posterImage} />
        <View style={layout.previewPlay}><Icon name="play" size={26} color={colors.onAction} /></View>
      </Pressable>
    )}
    <View style={styles.row}>
      <Text style={styles.heading}>Watch the demo</Text>
      <Text style={styles.eyebrow}>0:10</Text>
    </View>
  </Card>;
}

export function Feed({ workouts, open, loading, error, demo }) {
  const [filter, setFilter] = useState('All');
  const [order, setOrder] = useState(() => Math.random());
  const shuffled = useMemo(() => {
    const items = [...BUILT_IN_WORKOUTS, ...workouts.filter(workout => !BUILT_IN_WORKOUTS.some(item => item.id === workout.id))];
    let seed = Math.floor(order * 2147483646) + 1;
    for (let index = items.length - 1; index > 0; index--) {
      seed = seed * 16807 % 2147483647;
      const other = seed % (index + 1);
      [items[index], items[other]] = [items[other], items[index]];
    }
    return items;
  }, [workouts, order]);
  const items = filter === 'All' ? shuffled : shuffled.filter(workout => workout.exercise_label === filter);
  return (
    <Screen title="Exercise" intro={demo ? 'Preview posts stay on this phone.' : undefined}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {['All', ...EXERCISES, ...TEST_WORKOUTS.map(workout => workout.exercise_label)].map(item => <Chip key={item} label={item} active={filter === item} onPress={() => setFilter(item)} />)}
      </ScrollView>
      {filter === 'All' && items.length > 1 && <Button label="Shuffle feed" icon="shuffle-outline" kind="quiet" onPress={() => setOrder(Math.random())} />}
      {loading && <Loader />}
      {!!error && <Notice error>{error}</Notice>}
      {!loading && !items.length && <Notice>There are no workouts in this category yet.</Notice>}
      {items.map(workout => <WorkoutRow key={workout.id} workout={workout} onPress={() => open(workout)} />)}
    </Screen>
  );
}

export function Workout({ workout, state, demo, back, save, like, schedule, download, start, preview, log, tip }) {
  const [more, setMore] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const saved = Boolean(state.saved[workout.id]);
  const liked = state.liked.includes(workout.id);
  const downloaded = state.downloads[workout.id];
  const uri = downloaded?.uri && new File(downloaded.uri).exists ? downloaded.uri : workout.video_url;
  const showPushUpPreview = workout.id === DEMO_WORKOUT.id;

  async function run(action, message) {
    setBusy(true);
    setNotice(null);
    try { await action(); setNotice({ message }); }
    catch (error) { setNotice({ message: error.message || 'Try again.', error: true }); }
    finally { setBusy(false); }
  }

  function fromMenu(action) {
    setMore(false);
    action();
  }

  return (
    <Screen title={workout.title} intro={showPushUpPreview ? 'Strength · Beginner · 3 sets × 10 reps' : `${workout.creator_name || 'Fit Mirror'} · ${workout.difficulty || 'Workout'}`}
      onBack={back} headerAction={<Pressable accessibilityRole="button" accessibilityLabel="More workout actions" style={layout.menuTrigger} onPress={() => setMore(true)}>
        <Icon name="ellipsis-horizontal" />
      </Pressable>}>
      {!!uri && <Video key={uri} uri={uri} />}
      {!showPushUpPreview && !!workout.description && <Text style={styles.copy}>{workout.description}</Text>}
      {workout.instructions?.map((instruction, index) => <Text key={instruction} style={styles.copy}>{index + 1}. {instruction}</Text>)}
      {showPushUpPreview && <PushUpPreview />}
      {workout.test_only ? <Button label={`Start ${workout.duration_seconds}s test`} icon="timer-outline" onPress={start} />
        : workout.tracker ? <Button label="Start camera practice" icon="camera-outline" onPress={start} />
        : <Button label="Log workout" icon="checkmark" onPress={log} />}
      <View style={layout.actions}>
        <View style={layout.scheduleAction}><Button label="Add to plan" icon="calendar-outline" kind="secondary" onPress={schedule} /></View>
        <Button label={saved ? 'Saved' : 'Save'} icon={saved ? 'bookmark' : 'bookmark-outline'} kind="secondary" disabled={busy}
          onPress={() => run(() => save(workout), saved ? 'Removed from Saved.' : 'Added to Saved.')} />
      </View>
      {showPushUpPreview && <View style={layout.tips}>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: showTips }} onPress={() => setShowTips(value => !value)} style={[styles.row, layout.tipToggle]}>
          <Text style={styles.heading}>Form tips</Text><Icon name={showTips ? 'chevron-up' : 'chevron-down'} />
        </Pressable>
        {showTips && <View style={styles.section}>
          <Text style={styles.copy}>Start with your hands under your shoulders. Keep your body straight as you lower your chest and press back up.</Text>
          <Text style={styles.copy}>For camera feedback, set your phone low and side-on.</Text>
        </View>}
      </View>}
      {busy && <Loader />}
      {notice && <Notice error={notice.error}>{notice.message}</Notice>}
      <Modal visible={more} transparent animationType="fade" onRequestClose={() => setMore(false)}>
        <View style={layout.menuBackdrop}>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss more actions" style={StyleSheet.absoluteFill} onPress={() => setMore(false)} />
          <Card style={layout.menu}>
            <Text style={styles.heading}>More actions</Text>
            <Button label={liked ? 'Unlike workout' : 'Like workout'} icon={liked ? 'heart' : 'heart-outline'} kind="secondary" disabled={busy}
              onPress={() => fromMenu(() => run(() => like(workout), liked ? 'Like removed.' : 'Workout liked.'))} />
            {!!workout.video_url && !downloaded && <Button label="Watch offline" icon="download-outline" kind="secondary" disabled={busy}
              onPress={() => fromMenu(() => run(() => download(workout), 'Saved in Downloads.'))} />}
            {(workout.test_only || (workout.demo && workout.tracker)) && <Button label={workout.test_only ? 'Simulate completion now' : 'Preview a completed workout'}
              icon="flask-outline" kind="secondary" onPress={() => fromMenu(preview)} />}
            {demo && !workout.test_only && workout.creator_name !== 'You' && <Button label="Tip 5 test FIT" icon="heart-circle-outline" kind="secondary" disabled={busy}
              onPress={() => fromMenu(() => run(() => tip(workout), `Sent 5 test FIT to ${workout.creator_name}.`))} />}
            <Button label="Close" kind="quiet" onPress={() => setMore(false)} />
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}

export function Result({ attempt, back, showPlan, showWallet, showProgress }) {
  return (
    <Screen title={attempt.mode === 'preview' ? 'Preview complete' : 'Workout complete'} intro={attempt.title} onBack={back}>
      <Card style={layout.hero}>
        <View style={layout.completionHalo}><Icon name="checkmark" size={42} color={colors.light} /></View>
        <Text style={layout.heroTitle}>{attempt.testOnly ? `${attempt.durationSeconds}s test recorded` : attempt.mode === 'manual' ? 'Session logged' : `${attempt.sets || 1} ${attempt.sets > 1 ? 'sets' : 'set'} of 10 reps`}</Text>
        <Text style={styles.copy}>{attempt.testOnly ? 'Test data only. This result does not change your training level or FIT balance.' : attempt.mode === 'preview' ? 'This was a simulated set. Your plan and test balance reflect the preview.'
          : attempt.mode === 'manual' ? 'This was logged manually.' : 'Your camera practice was recorded for today.'}</Text>
        {!!attempt.trainingStat && <Text style={styles.heading}>{attempt.trainingStat[0].toUpperCase() + attempt.trainingStat.slice(1)} +{attempt.trainingPoints || 0}{attempt.mode === 'preview' ? ' test points' : ' training points'}</Text>}
        {!!attempt.trainingStat && !attempt.trainingPoints && <Text style={styles.copy}>{attempt.mode === 'manual' ? 'Manual logs do not award training points.' : 'Points for this workout were already recorded today. You can keep practicing.'}</Text>}
        {!!attempt.reward && <Text style={layout.eyebrow}>+{attempt.reward} TEST FIT</Text>}
      </Card>
      <Button label="See your plan" icon="calendar-outline" onPress={showPlan} />
      <Button label={attempt.mode === 'preview' ? 'View test progress' : 'View training progress'} icon="trending-up-outline" kind="secondary" onPress={showProgress} />
      {!attempt.testOnly && <Button label="View wallet" icon="wallet-outline" kind="quiet" onPress={showWallet} />}
    </Screen>
  );
}

export function Profile({ user, state, go, initialSimulated = false }) {
  const [simulated, setSimulated] = useState(initialSimulated);
  const name = user?.user_metadata?.username || user?.email || 'Preview profile';
  const sessions = state.attempts.filter(attempt => attempt.mode !== 'preview');
  const days = new Set(sessions.map(attempt => attempt.day));
  return (
    <Screen title="Your progress">
      <Card><Text style={layout.eyebrow}>{user ? 'FIT MIRROR ACCOUNT' : 'PREVIEW MODE'}</Text><Text style={layout.heroTitle}>{name}</Text>
        <Text style={styles.copy}>{sessions.length} completed sessions · {Object.keys(state.saved).length} saved workouts</Text></Card>
      <View style={styles.chips}>
        <Chip label="Training" active={!simulated} onPress={() => setSimulated(false)} />
        <Chip label="Test progression" active={simulated} onPress={() => setSimulated(true)} />
      </View>
      <TrainingStatus attempts={state.attempts} simulated={simulated} />
      <Text style={styles.copy}>Consistency · {days.size} active days</Text>
      {[
        ['saved', 'Saved workouts', 'bookmark-outline'], ['history', 'Workout history', 'pulse-outline'], ['achievements', 'Achievements', 'medal-outline'],
        ['downloads', 'Downloads', 'download-outline'], ['wallet', 'FIT wallet', 'wallet-outline'],
        ['challenge', 'Push-up challenge', 'trophy-outline'], ['account', user ? 'Account settings' : 'Sign in or create an account', 'person-circle-outline'],
      ].map(([key, title, icon]) => <Button key={key} label={title} icon={icon} kind="secondary" onPress={() => go(key)} />)}
    </Screen>
  );
}

export function Library({ section, state, back, open, removeDownload }) {
  const saved = Object.values(state.saved);
  const downloads = Object.values(state.downloads);
  const history = state.attempts;
  return (
    <Screen title={section === 'saved' ? 'Saved workouts' : section === 'downloads' ? 'Downloads' : 'Workout history'} onBack={back}>
      {section === 'saved' && (saved.length ? saved.map(workout => <WorkoutRow key={workout.id} workout={workout} onPress={() => open(workout)} />)
        : <Notice>Save a workout from the feed to see it here.</Notice>)}
      {section === 'history' && (history.length ? history.map(attempt => <Card key={attempt.id}>
        <Text style={styles.heading}>{attempt.title}</Text><Text style={styles.copy}>{attempt.day} · {attempt.mode === 'preview' ? 'Simulated' : attempt.mode === 'manual' ? 'Manually logged' : `${(attempt.sets || 1) * 10} tracked reps`}</Text>
      </Card>) : <Notice>Your completed sessions will appear here.</Notice>)}
      {section === 'downloads' && (downloads.length ? downloads.map(workout => (
        <Card key={workout.id}>
          <Text style={styles.heading}>{workout.title}</Text>
          <Button label="Watch offline" icon="play" kind="secondary" onPress={() => open(workout)} />
          {workout.allow_video_export === true && <Button label="Save to device" icon="share-outline" kind="secondary" onPress={async () => {
            try {
              if (!new File(workout.uri).exists) throw new Error('Download the video again to save a copy.');
              if (!(await Sharing.isAvailableAsync())) throw new Error('This device cannot export the file.');
              await Sharing.shareAsync(workout.uri);
            } catch (error) { Alert.alert('Could not export', error.message); }
          }} />}
          <Button label="Remove download" kind="quiet" onPress={() => removeDownload(workout)} />
        </Card>
      )) : <Notice>Download a creator video to watch it offline here.</Notice>)}
    </Screen>
  );
}

export function Wallet({ state, back, demo }) {
  return (
    <Screen title="FIT wallet" intro="Explore how earning, tipping, and redemption would work." onBack={back}>
      <Card style={layout.hero}>
        <Text style={layout.eyebrow}>TEST BALANCE</Text>
        <Text style={layout.heroTitle}>{walletBalance(state)} FIT</Text>
        <Text style={styles.copy}>{demo ? 'Earn up to 40 test FIT per day and 100 per workout in this preview.' : 'Your preview balance is available when signed out. Device testing uses simulated payouts.'}</Text>
      </Card>
      <Text style={styles.heading}>Redemption preview</Text>
      {REWARD_ITEMS.map(item => <Button key={item.id} label={item.name} icon={item.icon} kind="secondary" onPress={() => Alert.alert(item.name, 'This is a preview of a future reward.')} />)}
      <Text style={styles.heading}>Activity</Text>
      {state.transactions.length ? state.transactions.map(item => <Card key={item.id}><View style={styles.row}>
        <View style={layout.heroText}><Text style={styles.heading}>{item.title}</Text><Text style={styles.copy}>{item.day}</Text></View>
        <Text style={layout.eyebrow}>{item.amount > 0 ? '+' : ''}{item.amount} FIT</Text>
      </View></Card>) : <Notice>No test transactions yet.</Notice>}
    </Screen>
  );
}

const categories = FILTERS.slice(1, -1);

export function Create({ user, finish, makeId }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('strength');
  const [difficulty, setDifficulty] = useState('beginner');
  const [exercise, setExercise] = useState(null);
  const [video, setVideo] = useState(null);
  const [mayExport, setMayExport] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function pick() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], allowsEditing: false });
      if (!result.canceled) setVideo(result.assets[0]);
    } catch (err) { setError(err.message); }
  }

  async function publish() {
    if (!title.trim() || !video || !exercise) { setError('Enter a title, choose an exercise, and select a workout video.'); return; }
    setBusy(true);
    setError('');
    try {
      finish(await publishWorkout({ user, id: makeId(), video, fields: {
        title: title.trim(), description: description.trim(), category, difficulty, exercise_label: exercise, allow_video_export: mayExport,
        target_muscle: 'full_body', pass_threshold: 75, duration_seconds: Math.max(1, Math.round((video.duration || 30000) / 1000)),
      } }));
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <Screen title="Create a workout" intro={user ? 'Publish a video to the Fit Mirror feed.' : 'Create a preview post that stays on this phone.'}>
      <TextInput value={title} onChangeText={setTitle} accessibilityLabel="Workout title" placeholder="Workout title" placeholderTextColor={colors.muted} maxLength={100} style={styles.input} />
      <TextInput multiline value={description} onChangeText={setDescription} accessibilityLabel="Description" placeholder="Description" placeholderTextColor={colors.muted} maxLength={1000} style={[styles.input, layout.textArea]} />
      <Text style={styles.heading}>Category</Text>
      <View style={styles.chips}>{categories.map(label => <Chip key={label} label={label} active={category === label.toLowerCase()} onPress={() => setCategory(label.toLowerCase())} />)}</View>
      <Text style={styles.heading}>Exercise label</Text>
      <View style={styles.chips}>{EXERCISES.map(label => <Chip key={label} label={label} active={exercise === label} onPress={() => setExercise(label)} />)}</View>
      <Text style={styles.heading}>Difficulty</Text>
      <View style={styles.chips}>{['beginner', 'intermediate', 'advanced'].map(level => <Chip key={level} label={level} active={level === difficulty} onPress={() => setDifficulty(level)} />)}</View>
      <Button label={video ? video.fileName || 'Change selected video' : 'Choose video'} icon="videocam-outline" kind="secondary" onPress={pick} disabled={busy} />
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: mayExport }} onPress={() => setMayExport(value => !value)} style={styles.row}>
        <Text style={styles.copy}>Allow viewers to save a copy outside Fit Mirror</Text><Icon name={mayExport ? 'checkbox' : 'square-outline'} />
      </Pressable>
      {!!error && <Notice error>{error}</Notice>}
      <Button label={busy ? 'Publishing…' : user ? 'Publish workout' : 'Publish preview'} icon="cloud-upload-outline" onPress={publish} disabled={busy} />
    </Screen>
  );
}

export function Account({ user, back }) {
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  async function submit() {
    setNotice(null);
    setBusy(true);
    try {
      if (!supabase) throw new Error('This build is set up for preview mode only.');
      if (user) requireData(await supabase.auth.signOut({ scope: 'local' }));
      else if (signup) {
        const data = requireData(await supabase.auth.signUp({ email: email.trim(), password, options: { data: { username: name.trim() } } }));
        if (!data.session) setNotice({ message: 'Check your email to confirm the account, then sign in here.' });
      } else requireData(await supabase.auth.signInWithPassword({ email: email.trim(), password }));
    } catch (err) { setNotice({ message: err.message, error: true }); }
    finally { setBusy(false); }
  }

  return (
    <Screen title={user ? 'Account settings' : signup ? 'Create an account' : 'Sign in'} onBack={back}>
      {user ? <Card><Text style={styles.heading}>{user.email}</Text><Text style={styles.copy}>Plan dates follow your phone’s time zone.</Text></Card> : <>
        {signup && <TextInput accessibilityLabel="Username" placeholder="Username" placeholderTextColor={colors.muted} value={name} onChangeText={setName} autoCapitalize="none" style={styles.input} />}
        <TextInput accessibilityLabel="Email" placeholder="Email" placeholderTextColor={colors.muted} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" style={styles.input} />
        <TextInput accessibilityLabel="Password" placeholder="Password" placeholderTextColor={colors.muted} value={password} onChangeText={setPassword} secureTextEntry style={styles.input} />
      </>}
      {!!notice && <Notice error={notice.error}>{notice.message}</Notice>}
      <Button label={busy ? 'Please wait…' : user ? 'Sign out' : signup ? 'Create account' : 'Sign in'} disabled={busy || (!user && (!email.trim() || !password || (signup && !name.trim())))} onPress={submit} />
      {!user && <Button label={signup ? 'Use an existing account' : 'Create an account'} kind="quiet" onPress={() => { setSignup(!signup); setNotice(null); }} />}
    </Screen>
  );
}

const layout = StyleSheet.create({
  previewCard: { borderColor: '#7637A2' },
  previewPoster: { width: '100%', aspectRatio: 16 / 9, borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  posterImage: { width: '100%', height: '100%', position: 'absolute' },
  previewPlay: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.action, borderColor: colors.primary, borderWidth: 1 },
  completionHalo: { width: 82, height: 82, borderRadius: 41, borderWidth: 2, borderColor: colors.primary, alignItems: 'center', justifyContent: 'center', backgroundColor: '#381052', alignSelf: 'center', shadowColor: colors.primary, shadowOpacity: 0.5, shadowRadius: 18, shadowOffset: { width: 0, height: 0 }, marginVertical: 10 },
  hero: { backgroundColor: '#260F3D', borderColor: '#8133B8', gap: 15 },
  heroText: { flex: 1, gap: 5 },
  heroTitle: { color: colors.light, fontSize: 25, fontWeight: '800', letterSpacing: -0.4 },
  eyebrow: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1.1 },
  logo: { width: 62, height: 62, borderRadius: 14 },
  video: { width: '100%', aspectRatio: 16 / 9, backgroundColor: '#080D0C', borderRadius: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  scheduleAction: { flex: 1 },
  menuTrigger: { width: 46, height: 46, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  tips: { borderTopWidth: 1, borderColor: colors.border },
  tipToggle: { minHeight: 48 },
  menuBackdrop: { flex: 1, justifyContent: 'flex-end', padding: 18, paddingBottom: 34, backgroundColor: '#09060DBC' },
  menu: { maxWidth: 500, width: '100%', alignSelf: 'center' },
  textArea: { minHeight: 95, textAlignVertical: 'top' },
});
