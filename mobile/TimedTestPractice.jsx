import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Screen, colors, styles } from './ui';

export default function TimedTestPractice({ workout, onBack, onComplete }) {
  const [remaining, setRemaining] = useState(workout.duration_seconds);
  const [running, setRunning] = useState(false);
  const deadline = useRef(0);
  const submitted = useRef(false);

  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const next = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setRemaining(next);
      if (!next) setRunning(false);
    };
    const interval = setInterval(tick, 200);
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        setRemaining(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
        setRunning(false);
      }
    });
    return () => { clearInterval(interval); subscription.remove(); };
  }, [running]);

  function toggle() {
    if (!running) deadline.current = Date.now() + remaining * 1000;
    setRunning(value => !value);
  }

  return <Screen title={workout.title} intro="Timed test · no camera verification" onBack={onBack}>
    <View style={timer.scene}>
      <View style={[timer.ring, running && timer.running]}>
        <Text style={styles.eyebrow}>{remaining ? 'Time remaining' : 'Complete'}</Text>
        <Text accessibilityRole="timer" style={timer.count}>{remaining}<Text style={timer.unit}>s</Text></Text>
        <Text style={styles.copy}>{running ? 'Go at your own pace' : remaining ? 'Ready when you are' : 'Well done'}</Text>
      </View>
    </View>
    {!!remaining && <Button label={running ? 'Pause timer' : remaining === workout.duration_seconds ? 'Start timer' : 'Resume timer'} icon={running ? 'pause' : 'play'} onPress={toggle} />}
    <Card>
      <Text style={styles.copy}>{!remaining ? 'Timer complete. Confirm below to record a test result.' : running ? 'Go at your own pace.' : 'Start when you are ready. The timer pauses when you leave the app.'}</Text>
      {workout.instructions.map((instruction, index) => <Text key={instruction} style={styles.copy}>{index + 1}. {instruction}</Text>)}
    </Card>
    {!remaining && <Button label="Record test completion" icon="checkmark" onPress={() => {
      if (submitted.current) return;
      submitted.current = true;
      onComplete();
    }} />}
    <Text style={styles.copy}>This only tests the progression flow. No real training points or FIT are awarded.</Text>
  </Screen>;
}

const timer = StyleSheet.create({
  scene: { alignItems: 'center', paddingVertical: 26 },
  ring: { width: '90%', maxWidth: 300, aspectRatio: 1, borderRadius: 180, borderWidth: 7, borderColor: '#64248B', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: '#130C1D' },
  running: { borderColor: colors.primary, shadowColor: colors.primary, shadowOpacity: 0.45, shadowRadius: 22, shadowOffset: { width: 0, height: 0 } },
  count: { color: colors.light, fontSize: 76, fontWeight: '800', fontVariant: ['tabular-nums'], letterSpacing: -3 },
  unit: { fontSize: 38, fontWeight: '600' },
});
