import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { BUILT_IN_WORKOUTS, DAYS, localDate, plannedWorkouts } from './flow.mjs';
import { Button, Card, Chip, Icon, Screen, colors, styles } from './ui';

const dateLabel = date => date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
const fromKey = key => new Date(key + 'T12:00:00');

function CalendarArrow({ label, icon, onPress }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={plan.arrow}>
    <Icon name={icon} />
  </Pressable>;
}

export default function Plan({ state, open, remove, schedule, initialWorkout, back }) {
  const [selected, setSelected] = useState(() => new Date());
  const [agenda, setAgenda] = useState(false);
  const [picking, setPicking] = useState(Boolean(initialWorkout));
  const [chosen, setChosen] = useState(initialWorkout ? [initialWorkout] : []);
  const [repeat, setRepeat] = useState(false);
  const [weekdays, setWeekdays] = useState([]);
  const [notice, setNotice] = useState('');
  const year = selected.getFullYear(), month = selected.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const monthDates = Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, index) => new Date(year, month, index + 1));
  const monthLabel = selected.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const day = localDate(selected);
  const today = localDate();
  const options = [...new Map([...BUILT_IN_WORKOUTS, ...Object.values(state.saved), ...(initialWorkout ? [initialWorkout] : [])]
    .map(workout => [workout.id, workout])).values()];
  const dateKeys = agenda ? [...new Set([...monthDates.map(localDate), ...Object.keys(state.schedule).filter(key => key.length === 10)])].sort() : [day];
  const groups = dateKeys.map(key => {
    const date = fromKey(key);
    const entries = plannedWorkouts(state.schedule, date).filter(entry => !agenda || typeof entry.key === 'string'
      || (date.getMonth() === month && date.getFullYear() === year));
    return { key, date, entries };
  }).filter(group => group.entries.length);
  const count = groups.reduce((sum, group) => sum + group.entries.length, 0);

  function beginPicking() {
    setChosen(initialWorkout ? [initialWorkout] : []);
    setWeekdays([selected.getDay()]);
    setRepeat(false);
    setPicking(true);
    setAgenda(false);
    setNotice('');
  }

  function addWorkouts() {
    schedule(repeat ? weekdays : [day], chosen);
    setPicking(false);
    setNotice(repeat ? 'Weekly workouts added to your plan.' : 'Added to ' + dateLabel(selected) + '.');
  }

  return <Screen title="Your plan" onBack={back} headerAction={<Button label="Add workout" icon="add" onPress={beginPicking} />}>
    <View style={plan.segment}>
      <Chip label="Calendar" active={!agenda} onPress={() => setAgenda(false)} />
      <Chip label="All workouts" active={agenda} onPress={() => { setAgenda(true); setPicking(false); }} />
    </View>
    <Card style={plan.calendar}>
      <View style={styles.row}>
        <CalendarArrow label="Previous month" icon="chevron-back" onPress={() => setSelected(new Date(year, month - 1, 1))} />
        <Text style={styles.heading}>{monthLabel}</Text>
        <CalendarArrow label="Next month" icon="chevron-forward" onPress={() => setSelected(new Date(year, month + 1, 1))} />
      </View>
      {!agenda && <View style={plan.grid}>
        {DAYS.map(weekday => <View key={weekday} style={plan.cell}><Text style={plan.weekday}>{weekday.slice(0, 1)}</Text></View>)}
        {Array.from({ length: firstDay }, (_, index) => <View key={'blank-' + index} style={plan.cell} />)}
        {monthDates.map(date => {
          const key = localDate(date);
          const total = plannedWorkouts(state.schedule, date).length;
          return <View key={key} style={plan.cell}>
            <Pressable accessibilityRole="button" accessibilityLabel={dateLabel(date) + (total ? ', ' + total + ' scheduled' : '')}
              accessibilityState={{ selected: key === day }} onPress={() => { setSelected(date); if (!repeat) setWeekdays([date.getDay()]); }}
              style={[plan.date, today === key && plan.today, day === key && plan.selected]}>
              <Text style={plan.dateText}>{date.getDate()}</Text>
              {!!total && <View style={plan.dot} />}
            </Pressable>
          </View>;
        })}
      </View>}
      {agenda && <Text style={styles.copy}>Shows all dated workouts and weekly repeats for {monthLabel}.</Text>}
    </Card>

    {picking && <Card>
      <Text style={styles.heading}>Add to {dateLabel(selected)}</Text>
      {options.map(workout => <Chip key={workout.id} label={workout.title} active={chosen.some(item => item.id === workout.id)} onPress={() =>
        setChosen(items => items.some(item => item.id === workout.id) ? items.filter(item => item.id !== workout.id) : [...items, workout])} />)}
      <View style={styles.chips}>
        <Chip label="Once" active={!repeat} onPress={() => setRepeat(false)} />
        <Chip label="Repeat weekly" active={repeat} onPress={() => { setRepeat(true); if (!weekdays.length) setWeekdays([selected.getDay()]); }} />
      </View>
      {repeat && <View style={styles.chips}>{DAYS.map((name, index) =>
        <Chip key={name} label={name} active={weekdays.includes(index)} onPress={() =>
          setWeekdays(days => days.includes(index) ? days.filter(value => value !== index) : [...days, index])} />)}</View>}
      <Button label="Save to plan" disabled={!chosen.length || (repeat && !weekdays.length)} onPress={addWorkouts} />
      <Button label="Cancel" kind="quiet" onPress={() => setPicking(false)} />
    </Card>}
    {!!notice && <Text accessibilityLiveRegion="polite" style={styles.copy}>{notice}</Text>}
    <View style={styles.row}>
      <Text accessibilityRole="header" style={styles.heading}>{agenda ? 'Scheduled workouts' : dateLabel(selected)}</Text>
      <Text style={styles.copy}>{count} {count === 1 ? 'workout' : 'workouts'}</Text>
    </View>
    {!count && <Card><Text style={styles.copy}>{agenda ? 'No workouts scheduled yet.' : 'No workouts scheduled for this day.'}</Text></Card>}
    {groups.map(group => <View key={group.key} style={styles.section}>
      {agenda && <Text style={styles.copy}>{dateLabel(group.date)} · {group.date.getFullYear()}</Text>}
      {group.entries.map(({ workout, key }) => {
        const attempt = state.attempts.find(item => item.day === group.key && item.workoutId === workout.id && item.mode !== 'preview')
          || state.attempts.find(item => item.day === group.key && item.workoutId === workout.id);
        const status = attempt ? (attempt.mode === 'preview' ? 'Previewed' : 'Done') : 'Planned';
        const recurring = typeof key === 'number';
        return <View key={workout.id} style={plan.workout}>
          <Pressable accessibilityRole="button" accessibilityLabel={workout.title + ', ' + status} onPress={() => open(workout)} style={plan.workoutMain}>
            <View style={plan.tile}><Icon name={workout.test_only ? 'timer-outline' : 'fitness-outline'} /></View>
            <View style={plan.details}><Text style={styles.heading}>{workout.title}</Text>
              <Text style={styles.copy}>{workout.tracker ? '3 sets × 10 reps' : workout.test_only ? workout.duration_seconds + ' seconds' : workout.difficulty || 'Workout'}{recurring ? ' · Weekly' : ''}</Text></View>
            <Text style={[plan.status, status === 'Done' && plan.done]}>{status}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={'Options for ' + workout.title} style={plan.more} onPress={() =>
            Alert.alert(workout.title, recurring ? 'This workout repeats every ' + group.date.toLocaleDateString(undefined, { weekday: 'long' }) + '.' : dateLabel(group.date), [
              { text: 'Cancel', style: 'cancel' },
              { text: recurring ? 'Remove weekly repeat' : 'Remove from date', style: 'destructive', onPress: () => remove(key, workout.id) },
            ])}><Icon name="ellipsis-horizontal" size={18} /></Pressable>
        </View>;
      })}
    </View>)}
  </Screen>;
}

const plan = StyleSheet.create({
  segment: { flexDirection: 'row', gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 4, backgroundColor: '#15111D' },
  calendar: { padding: 10, gap: 6 },
  arrow: { width: 44, height: 44, borderRadius: 11, backgroundColor: '#251830', alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.28%', padding: 1, alignItems: 'center' },
  weekday: { color: colors.muted, fontSize: 12, paddingVertical: 4 },
  date: { width: '100%', minHeight: 41, paddingBottom: 5, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'transparent' },
  today: { borderColor: '#673087' },
  selected: { backgroundColor: '#491769', borderColor: colors.primary },
  dateText: { color: colors.light, fontSize: 14, fontWeight: '700' },
  dot: { position: 'absolute', bottom: 5, height: 4, width: 4, borderRadius: 2, backgroundColor: '#DF8DFF' },
  workout: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 13 },
  workoutMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10 },
  tile: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#321744', alignItems: 'center', justifyContent: 'center' },
  details: { flex: 1, gap: 3 },
  status: { color: '#E292FF', fontSize: 11, fontWeight: '700' },
  done: { color: '#87E6BA' },
  more: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
