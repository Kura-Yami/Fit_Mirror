import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, ScrollView, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LANDMARK_STRIDE, PoseCamera, useCameraPermission } from 'react-native-pose-detection';
import * as Speech from 'expo-speech';
import { createPushUpState, isPushUpStartingPose, PUSH_UP_TARGET, trackPushUp } from '../src/lib/pushUpReps';
import { PUSH_UP_SETS } from './flow.mjs';
import { framingCue, updateStartCountdown } from './pushUpFraming.mjs';
import { colors } from './ui';

const DATA = { mode: 'throttled', throttleMs: 85 };
const OVERLAY = { color: colors.primary, lineWidth: 2, pointRadius: 3 };

export function localPracticeDay() {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export function practiceStorageKey(owner, workoutId) {
  return owner === 'preview' && workoutId === 'fit-mirror-pushup'
    ? 'fit-mirror:push-up-practice' : `fit-mirror:practice:${owner}:${workoutId}`;
}

function cameraAspect(size, landscape) {
  if (!(size?.width > 0 && size?.height > 0)) return null;
  const longSide = Math.max(size.width, size.height);
  const shortSide = Math.min(size.width, size.height);
  return landscape ? longSide / shortSide : shortSide / longSide;
}

function usePushUpPractice(landscape, storageKey, onComplete) {
  const [progress, setProgress] = useState(createPushUpState);
  const [sets, setSets] = useState(0);
  const [restUntil, setRestUntil] = useState(0);
  const [restoring, setRestoring] = useState(true);
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [previewAspect, setPreviewAspect] = useState(null);
  const [framing, setFraming] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [counting, setCounting] = useState(false);
  const [error, setError] = useState('');
  const day = useRef(localPracticeDay());
  const tracker = useRef(progress);
  const gate = useRef({ started: false, hold: null });
  const completedSets = useRef(0);
  const restDeadline = useRef(0);
  const activeSession = useRef(null);
  const nextSession = useRef(0);
  const previousOrientation = useRef(landscape);
  const aspect = useRef(null);
  const lastPose = useRef(0);
  const writes = useRef(Promise.resolve());

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(storageKey).then(raw => {
      if (!mounted) return;
      const saved = JSON.parse(raw);
      if (saved?.day === localPracticeDay() && Number.isInteger(saved.reps) && saved.reps >= 0 && saved.reps < PUSH_UP_TARGET
        && Number.isInteger(saved.sets) && saved.sets >= 0 && saved.sets <= PUSH_UP_SETS) {
        day.current = saved.day;
        tracker.current = createPushUpState(saved.reps);
        completedSets.current = saved.sets;
        restDeadline.current = saved.restUntil || 0;
        setSets(saved.sets);
        setRestUntil(restDeadline.current);
        setProgress(tracker.current);
      }
    }).catch(() => {}).finally(() => { if (mounted) setRestoring(false); });
    return () => { mounted = false; };
  }, [storageKey]);

  const persist = useCallback((reps) => {
    const value = JSON.stringify({ day: day.current, reps, sets: completedSets.current, restUntil: restDeadline.current });
    writes.current = writes.current.then(() => AsyncStorage.setItem(storageKey, value)).catch(() => {});
  }, [storageKey]);

  const resetGate = useCallback(() => {
    gate.current = { started: false, hold: null };
    setCounting(false);
    setCountdown(null);
  }, []);

  const pause = useCallback(() => {
    activeSession.current = null;
    setSession(null);
    setReady(false);
    setFraming(null);
    resetGate();
  }, [resetGate]);

  const checkDay = useCallback(() => {
    const today = localPracticeDay();
    if (day.current === today) return;
    day.current = today;
    completedSets.current = 0;
    restDeadline.current = 0;
    setSets(0);
    setRestUntil(0);
    tracker.current = createPushUpState();
    setProgress(tracker.current);
    resetGate();
    persist(0);
  }, [persist, resetGate]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') checkDay();
      else if (activeSession.current !== null) pause();
    });
    const midnightCheck = setInterval(checkDay, 10000);
    return () => { subscription.remove(); clearInterval(midnightCheck); };
  }, [checkDay, pause]);

  const start = useCallback(() => {
    checkDay();
    if (completedSets.current === PUSH_UP_SETS) {
      completedSets.current = 0;
      setSets(0);
    }
    restDeadline.current = 0;
    setRestUntil(0);
    tracker.current = createPushUpState(tracker.current.reps);
    setProgress(tracker.current);
    persist(tracker.current.reps);
    setError('');
    setReady(false);
    setFraming(null);
    resetGate();
    setPreviewAspect(null);
    aspect.current = null;
    lastPose.current = performance.now();
    activeSession.current = ++nextSession.current;
    setSession(activeSession.current);
  }, [checkDay, persist, resetGate]);

  useEffect(() => {
    if (previousOrientation.current === landscape) return;
    previousOrientation.current = landscape;
    // Restart tracking in the new camera orientation while keeping completed reps.
    if (activeSession.current !== null) start();
  }, [landscape, start]);

  const updatePose = useCallback((landmarks, now) => {
    checkDay();
    const previous = tracker.current;
    if (!gate.current.started) {
      const valid = isPushUpStartingPose(landmarks, aspect.current);
      const hold = updateStartCountdown(gate.current.hold, valid, now);
      gate.current.hold = hold;
      setCountdown(hold?.seconds || null);
      if (hold?.seconds !== 0) {
        // A fresh setup probe gives form cues without advancing or counting a rep.
        const setup = trackPushUp(createPushUpState(previous.reps), landmarks, aspect.current, now);
        setFraming(setup.lastSeen === now ? '' : framingCue(landmarks));
        if (previous.cue !== setup.cue) {
          tracker.current = setup;
          setProgress(setup);
        }
        return;
      }
      gate.current.started = true;
      tracker.current = { ...createPushUpState(previous.reps), phase: 'ready', lastSeen: now, cue: 'Go! Lower under control.' };
      setProgress(tracker.current);
      setFraming('');
      setCounting(true);
      return;
    }
    const next = trackPushUp(previous, landmarks, aspect.current, now);
    if (next.lastSeen !== previous.lastSeen && next.lastSeen === now) setFraming('');
    else if (!next.lastSeen || now - next.lastSeen > 400) setFraming(framingCue(landmarks));
    if (next.reps === PUSH_UP_TARGET) {
      completedSets.current += 1;
      const done = completedSets.current === PUSH_UP_SETS;
      restDeadline.current = done ? 0 : Date.now() + 60000;
      tracker.current = createPushUpState();
      setProgress(tracker.current);
      setSets(completedSets.current);
      setRestUntil(restDeadline.current);
      persist(0);
      pause();
      if (done) onComplete?.();
      return;
    }
    tracker.current = next;
    if (next.reps !== previous.reps) persist(next.reps);
    if (next.reps !== previous.reps || next.cue !== previous.cue || next.notice !== previous.notice) setProgress(next);
  }, [checkDay, onComplete, pause, persist]);

  useEffect(() => {
    if (!ready) return;
    const watchdog = setInterval(() => {
      const now = performance.now();
      if (activeSession.current === session && now - lastPose.current > 250) updatePose(null, now);
    }, 125);
    return () => clearInterval(watchdog);
  }, [ready, session, updatePose]);

  function readCameraSize(id, { analysisResolution, resolution }, cameraReady = false) {
    if (activeSession.current !== id) return;
    const analysisAspect = cameraAspect(analysisResolution, landscape);
    if (analysisAspect) aspect.current = analysisAspect;
    const viewAspect = cameraAspect(resolution, landscape);
    if (viewAspect) setPreviewAspect(viewAspect);
    if (cameraReady) {
      aspect.current ??= viewAspect;
      setReady(true);
    }
  }

  function onPose(id, frame) {
    if (activeSession.current !== id || !aspect.current) return;
    const now = performance.now();
    lastPose.current = now;
    const values = frame.landmarks;
    if (!values?.length) {
      updatePose(null, now);
      return;
    }
    const landmarks = [];
    for (let offset = 0; offset < values.length; offset += LANDMARK_STRIDE) {
      landmarks.push({ x: values[offset], y: values[offset + 1], visibility: values[offset + 3] });
    }
    updatePose(landmarks, now);
  }

  function onError(id, event) {
    if (activeSession.current !== id || !event.fatal) return;
    setError(event.code === 'PERMISSION_DENIED' ? 'Allow camera access in Settings to continue.' : event.message);
    pause();
  }

  return { progress, sets, restUntil, restoring, session, ready, previewAspect, framing, countdown, counting, error, start, pause, onPose, onError, readCameraSize };
}

export default function PushUpPractice({ onBack, onComplete, onReview, storageKey, testMode }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const landscape = width > height;
  const practice = usePushUpPractice(landscape, storageKey, onComplete);
  const permission = useCameraPermission({ ask: false });
  const [permissionMessage, setPermissionMessage] = useState('');
  const [requesting, setRequesting] = useState(false);
  const [previewBounds, setPreviewBounds] = useState({ width: 0, height: 0 });
  const [voice, setVoice] = useState(true);
  const [facing, setFacing] = useState('back');
  const [now, setNow] = useState(Date.now);
  const spoken = useRef({ at: 0, message: '' });
  const previousSets = useRef(0);
  const announcedNotice = useRef(null);
  const announcedReady = useRef(false);
  const complete = practice.sets === PUSH_UP_SETS;
  const running = practice.session !== null;
  const rest = Math.max(0, Math.ceil((practice.restUntil - now) / 1000));
  const { reps, cue, notice } = practice.progress;
  useEffect(() => {
    if (!practice.restUntil) return;
    setNow(Date.now());
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= practice.restUntil) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [practice.restUntil]);

  useEffect(() => {
    if (!voice) { void Speech.stop(); return; }
    return () => { void Speech.stop(); };
  }, [voice]);

  useEffect(() => {
    if (!running) { announcedReady.current = false; return; }
    if (!voice || !practice.ready || practice.framing === null || practice.framing === '') {
      if (!voice || !practice.ready || practice.framing !== '' || announcedReady.current) return;
      const timer = setTimeout(() => {
        announcedReady.current = true;
        spoken.current = { at: Date.now(), message: 'Your body is in frame. Hold the top position for three seconds.' };
        Speech.speak(spoken.current.message);
      }, 700);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      if (Date.now() - spoken.current.at < 2500) return;
      spoken.current = { at: Date.now(), message: practice.framing };
      void Speech.stop().then(() => Speech.speak(practice.framing));
    }, 1400);
    return () => clearTimeout(timer);
  }, [running, practice.ready, practice.framing, voice]);

  useEffect(() => {
    if (!voice || !practice.counting) return;
    void Speech.stop().then(() => Speech.speak('Go.'));
  }, [voice, practice.counting]);

  useEffect(() => {
    const setFinished = !practice.restoring && practice.sets > previousSets.current && running === false;
    previousSets.current = practice.sets;
    const newNotice = Boolean(notice && notice !== announcedNotice.current);
    announcedNotice.current = notice;
    if (!voice) return;
    const message = setFinished ? (complete ? 'Workout complete.' : `Set ${practice.sets} complete. Rest, then start the next set when ready.`)
      : running && newNotice && !notice.counted ? notice.message : '';
    if (!message) return;
    const time = Date.now();
    if (!setFinished && time - spoken.current.at < (message === spoken.current.message ? 8000 : 3000)) return;
    spoken.current = { at: time, message };
    void Speech.stop().then(() => Speech.speak(message, { rate: 0.95 }));
  }, [voice, practice.sets, practice.restoring, running, complete, notice]);
  const needSettings = !permission.granted && !permission.canAskAgain && permission.status !== 'undetermined';
  const previewHeight = landscape
    ? Math.max(150, height - insets.top - insets.bottom - 100)
    : Math.min(330, Math.max(210, Math.round(height * 0.4)));
  const sourceAspect = practice.previewAspect ?? (landscape ? 16 / 9 : 9 / 16);
  // The native preview fills its view. Fit that view to the feed so edges stay visible.
  const cameraWidth = Math.max(0, Math.min(previewBounds.width - 2, (previewBounds.height - 2) * sourceAspect));

  async function handlePress() {
    if (running) { practice.pause(); return; }
    setPermissionMessage('');
    if (needSettings) {
      await Linking.openSettings().catch(() => setPermissionMessage('Open your phone settings and enable the camera for Fit Mirror Practice.'));
      return;
    }
    if (permission.granted) { practice.start(); return; }
    setRequesting(true);
    try {
      const result = await permission.request();
      if (result.granted) practice.start();
      else setPermissionMessage('Camera access is needed to count reps.');
    } catch {
      setPermissionMessage('Could not request camera access. Try again or check Settings.');
    } finally {
      setRequesting(false);
    }
  }

  const buttonText = running ? 'Pause' : needSettings ? 'Open Settings' : complete ? 'Start another workout'
    : reps ? 'Resume set' : practice.sets ? 'Start next set' : 'Start camera';

  function flipCamera() {
    setFacing(current => current === 'back' ? 'front' : 'back');
    announcedReady.current = false;
    if (running) practice.start();
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={[styles.screen, landscape && styles.landscapeScreen]}>
        <Pressable accessibilityRole="button" onPress={onBack} hitSlop={8}><Text style={styles.brand}>‹ BACK</Text></Pressable>
        <Text accessibilityRole="header" style={[styles.title, landscape && styles.landscapeTitle]}>Push-up practice</Text>
        <Text style={styles.copy}>{landscape ? 'Set the phone low and to your side. Keep your whole body in frame.' : 'Turn your phone sideways for a wider view. Set it low and to your side.'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Flip camera. ${facing === 'back' ? 'Rear' : 'Front'} camera selected`}
          onPress={flipCamera} style={styles.flip}>
          <Text style={styles.label}>⇄ Flip camera · {facing === 'back' ? 'Rear' : 'Front'}</Text>
        </Pressable>

        <View style={[styles.practiceLayout, landscape && styles.landscapeLayout]}>
          <View style={[styles.preview, landscape && styles.landscapePreview, { height: previewHeight }]}
            onLayout={event => setPreviewBounds(event.nativeEvent.layout)}>
            {running && cameraWidth > 0 ? (
              <PoseCamera key={practice.session} style={{ width: cameraWidth, height: cameraWidth / sourceAspect }} facing={facing} overlay={OVERLAY} data={DATA}
                onReady={event => practice.readCameraSize(practice.session, event, true)}
                onPerformanceChange={event => practice.readCameraSize(practice.session, event)}
                onPose={frame => practice.onPose(practice.session, frame)}
                onError={event => practice.onError(practice.session, event)} />
            ) : null}
            {!practice.ready && (
              <View pointerEvents="none" style={styles.previewPlaceholder}>
                {running && <ActivityIndicator color={colors.primary} />}
                <Text style={styles.muted}>{running ? 'Starting tracking…' : 'Camera off'}</Text>
              </View>
            )}
          </View>

          <View style={[styles.card, landscape && styles.landscapeCard]}>
            {Array.from({ length: PUSH_UP_SETS }, (_, index) => (
              <Text key={index} accessibilityLabel={`Set ${index + 1}, ${index < practice.sets ? 'complete' : '10 push-ups'}`} style={index < practice.sets ? styles.success : styles.muted}>
                {index < practice.sets ? '✓' : '○'} Set {index + 1} · 10 push-ups
              </Text>
            ))}
            <View style={styles.headingRow}>
              <Text style={styles.label}>Reps counted</Text>
              <Text style={styles.count}>{reps}<Text style={styles.total}> / {PUSH_UP_TARGET}</Text></Text>
            </View>
            <View style={styles.progressTrack} accessibilityRole="progressbar" accessibilityLabel="Reps counted"
              accessibilityValue={{ min: 0, max: PUSH_UP_TARGET, now: reps }}>
              <View style={[styles.progressFill, { width: `${reps / PUSH_UP_TARGET * 100}%` }]} />
            </View>
            <View style={styles.feedback} accessibilityLiveRegion="polite">
              <Text style={complete ? styles.success : styles.label}>
                {complete ? 'Workout complete' : practice.countdown ? `Hold the top position · ${practice.countdown}`
                  : running && practice.ready ? practice.framing || cue : reps ? 'Paused. Resume when you’re ready.'
                  : practice.sets && !running ? (rest > 0 ? `Suggested rest · ${Math.min(rest, 60)}s` : 'Start when you’re ready.') : 'Start at the top with your arms nearly straight.'}
              </Text>
              {running && practice.ready && notice && (
                <Text style={styles.muted}>{notice.counted ? '' : 'Rep didn’t count. '}{notice.message}</Text>
              )}
            </View>
            {!!(permissionMessage || practice.error) && <Text accessibilityRole="alert" style={styles.error}>{permissionMessage || practice.error}</Text>}
            <View style={styles.headingRow}>
              <Pressable accessibilityRole="switch" accessibilityState={{ checked: voice }} onPress={() => setVoice(value => !value)}><Text style={styles.muted}>Voice {voice ? 'on' : 'off'}</Text></Pressable>
            </View>
            <Pressable accessibilityRole="button" disabled={requesting || permission.pending || practice.restoring}
              onPress={handlePress} style={({ pressed }) => [styles.button, (pressed || requesting || permission.pending || practice.restoring) && styles.pressed]}>
              <Text style={styles.buttonText}>{requesting ? 'Requesting camera…' : buttonText}</Text>
            </Pressable>
            {complete && <Pressable accessibilityRole="button" onPress={onReview} style={styles.review}><Text style={styles.success}>View result</Text></Pressable>}
            <Text style={styles.note}>{testMode ? 'Practice mode uses test FIT.' : 'Pause anytime. Your completed reps are kept for today.'}</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  screen: { width: '100%', maxWidth: 560, alignSelf: 'center', padding: 20, paddingTop: 12, gap: 10 },
  landscapeScreen: { maxWidth: 1050, padding: 12, gap: 5 },
  brand: { color: colors.primary, fontSize: 13, fontWeight: '800', letterSpacing: 2 },
  title: { color: colors.light, fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -1 },
  landscapeTitle: { fontSize: 25, lineHeight: 30 },
  flip: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 8, borderColor: colors.border, borderWidth: 1, borderRadius: 10 },
  copy: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  practiceLayout: { gap: 10, marginTop: 6 },
  landscapeLayout: { flexDirection: 'row', alignItems: 'flex-start' },
  preview: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.background },
  landscapePreview: { flex: 1 },
  previewPlaceholder: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 10 },
  card: { padding: 16, gap: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 18, backgroundColor: colors.surface },
  landscapeCard: { width: '32%', minWidth: 200, maxWidth: 300, padding: 12, gap: 8 },
  headingRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  label: { color: colors.light, fontSize: 15, fontWeight: '600', lineHeight: 21 },
  count: { color: colors.light, fontSize: 32, fontWeight: '800', fontVariant: ['tabular-nums'] },
  total: { color: colors.muted, fontSize: 19, fontWeight: '600' },
  progressTrack: { height: 6, overflow: 'hidden', borderRadius: 3, backgroundColor: colors.border },
  progressFill: { height: 6, backgroundColor: colors.primary },
  feedback: { minHeight: 55, gap: 5 },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 19 },
  success: { color: colors.primary, fontSize: 18, fontWeight: '700' },
  error: { color: colors.error, fontSize: 14, lineHeight: 19 },
  button: { alignItems: 'center', justifyContent: 'center', minHeight: 48, padding: 12, borderRadius: 12, backgroundColor: colors.action },
  pressed: { opacity: 0.67 },
  review: { alignItems: 'center', padding: 7 },
  buttonText: { color: colors.onAction, fontSize: 16, fontWeight: '800' },
  note: { color: colors.muted, fontSize: 12, lineHeight: 17 },
});
