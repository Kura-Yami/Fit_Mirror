import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

export const colors = {
  background: '#0C0B10', surface: '#19171F', border: '#37323F', primary: '#C045FF',
  action: '#8B16E8', onAction: '#FFFFFF',
  light: '#F5F2FA', muted: '#BBB5C6', dark: '#190B2C', error: '#FFBEB2',
};

export function Icon({ name, size = 20, color = colors.primary }) {
  return <Ionicons name={name} size={size} color={color} />;
}

export function Screen({ title, intro, onBack, brand = false, headerAction, children }) {
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.screen}>
      {brand && <View style={styles.brandRow}>
        <View style={styles.brandRow}><Image source={require('./assets/icon.png')} style={styles.brandIcon} /><Text style={styles.wordmark}>FIT MIRROR</Text></View>
        <Text style={styles.eyebrow}>{new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
      </View>}
      {onBack ? <View style={styles.row}><Button label="Back" icon="chevron-back" kind="quiet" onPress={onBack} />{headerAction}</View> : null}
      <View style={styles.row}>
        <Text accessibilityRole="header" style={[styles.title, { flexShrink: 1 }]}>{title}</Text>
        {!onBack && headerAction}
      </View>
      {!!intro && <Text style={styles.copy}>{intro}</Text>}
      {children}
    </ScrollView>
  );
}

export function Button({ label, icon, onPress, kind = 'primary', disabled = false }) {
  const primary = kind === 'primary';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, primary ? styles.primary : kind === 'quiet' ? styles.quiet : styles.secondary, (pressed || disabled) && styles.dim]}>
      {icon && <Icon name={icon} size={19} color={primary ? colors.onAction : colors.primary} />}
      <Text style={[styles.buttonText, primary && styles.primaryText]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, active, onPress }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}
    style={[styles.chip, active && styles.chipActive]}><Text style={[styles.chipText, active && styles.primaryText]}>{label}</Text></Pressable>;
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Notice({ children, error = false }) {
  return <Text accessibilityLiveRegion="polite" style={error ? styles.error : styles.copy}>{children}</Text>;
}

export function Loader() {
  return <ActivityIndicator color={colors.primary} style={{ margin: 16 }} />;
}

export function WorkoutRow({ workout, onPress, checked = false }) {
  const image = workout.thumbnail_url && { uri: workout.thumbnail_url };
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={checked ? `${workout.title}, completed` : workout.title} onPress={onPress}
      style={({ pressed }) => [styles.workoutRow, pressed && styles.dim]}>
      <View style={styles.thumb}>{image ? <Image source={image} style={StyleSheet.absoluteFill} /> : <Icon name="barbell-outline" />}</View>
      <View style={styles.rowText}>
        <Text numberOfLines={2} style={styles.heading}>{workout.title}</Text>
        <Text numberOfLines={1} style={styles.copy}>{[workout.creator_name, workout.difficulty || workout.category].filter(Boolean).join(' · ')}</Text>
        <Text numberOfLines={1} style={styles.copy}>{workout.test_only ? `Timed test · ${workout.duration_seconds}s · ${workout.training_stat}` : workout.tracker ? 'Camera tracking · Strength' : 'Watch and log manually'}</Text>
      </View>
      <Icon name={checked ? 'checkmark-circle' : 'chevron-forward'} size={19} />
    </Pressable>
  );
}

export const styles = StyleSheet.create({
  body: { flex: 1, backgroundColor: colors.background },
  screen: { padding: 20, paddingBottom: 32, gap: 16, width: '100%', maxWidth: 700, alignSelf: 'center' },
  brandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  brandIcon: { width: 38, height: 38, borderRadius: 11 },
  wordmark: { color: colors.light, fontSize: 16, fontWeight: '900', letterSpacing: 1.2, fontStyle: 'italic' },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.4, textTransform: 'uppercase' },
  title: { color: colors.light, fontSize: 33, fontWeight: '800', letterSpacing: -0.9 },
  heading: { color: colors.light, fontSize: 17, fontWeight: '700' },
  copy: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  error: { color: colors.error, fontSize: 14, lineHeight: 20 },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 20, padding: 17, gap: 12 },
  button: { paddingHorizontal: 16, paddingVertical: 13, minHeight: 50, borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 9 },
  primary: { backgroundColor: colors.action, borderWidth: 1, borderColor: '#B43FFF', shadowColor: colors.primary, shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 3 } },
  primaryText: { color: colors.onAction },
  secondary: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  quiet: { alignSelf: 'flex-start', paddingHorizontal: 4 },
  buttonText: { color: colors.light, fontWeight: '700', fontSize: 15, flexShrink: 1 },
  dim: { opacity: 0.65 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, minHeight: 44, paddingHorizontal: 14, justifyContent: 'center' },
  chipActive: { backgroundColor: colors.action, borderColor: colors.primary },
  chipText: { color: colors.light, fontSize: 13, fontWeight: '700' },
  workoutRow: { minHeight: 71, backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 11 },
  thumb: { width: 48, height: 48, borderRadius: 10, backgroundColor: '#2A2038', justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  rowText: { flex: 1, gap: 3 },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, backgroundColor: colors.background, color: colors.light, paddingHorizontal: 12, paddingVertical: 10, minHeight: 45, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  section: { gap: 9 },
});
