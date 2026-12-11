import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Card, Chip, Icon, colors, styles } from './ui';
import { TRAINING_STATS, trainingProgress } from './flow.mjs';

const STAGES = ['Starting out', 'Building momentum', 'Growing stronger', 'Standing stronger'];

const STAT_ICONS = { strength: 'barbell-outline', endurance: 'heart-outline', mobility: 'body-outline' };

export function MirrorArtwork({ stage }) {
  return <View accessible accessibilityLabel={`${STAGES[stage]}. Symbolic figure facing a stronger reflection.`} style={art.scene}>
    <Image source={require('./assets/mirror-stages.png')} resizeMode="stretch" style={[art.atlas, {
      left: stage % 2 ? '-100%' : '0%', top: stage > 1 ? '-100%' : '0%',
    }]} />
  </View>;
}

export function TrainingSummary({ attempts }) {
  const progress = trainingProgress(attempts);
  return <Card>
    <View style={styles.row}><Text style={styles.heading}>Your training progress</Text><Text style={styles.eyebrow}>Level {progress.level}</Text></View>
    <View style={art.statGrid}>{TRAINING_STATS.map(stat => <View key={stat} style={art.statTile}>
      <Icon name={STAT_ICONS[stat]} size={21} /><Text style={art.statNumber}>{progress.stats[stat]}</Text><Text style={art.statName}>{stat[0].toUpperCase() + stat.slice(1)}</Text>
    </View>)}</View>
    <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 10, now: progress.total % 10 }} style={art.track}>
      <View style={[art.fill, { width: `${progress.total % 10 * 10}%` }]} />
    </View>
    <Text style={styles.copy}>{progress.toNextLevel} training points to Level {progress.level + 1}</Text>
  </Card>;
}

export default function TrainingStatus({ attempts, simulated = false }) {
  const [previewStage, setPreviewStage] = useState(null);
  const progress = trainingProgress(attempts, simulated);
  const stage = simulated && previewStage !== null ? previewStage : progress.stage;
  return <Card>
    <View style={styles.row}><Text style={styles.heading}>{simulated ? 'Test progression' : 'Your training progress'}</Text><Text style={styles.eyebrow}>Level {progress.level}</Text></View>
    <MirrorArtwork stage={stage} />
    <Text style={styles.heading}>{STAGES[stage]}</Text>
    <Text style={styles.copy}>Mirror stage {stage + 1} of 4 · changes at levels 6, 11 and 16. A symbol of progress, not a body prediction.</Text>
    {simulated && <>
      <Text style={styles.copy}>Preview mirror appearance · points stay unchanged</Text>
      <View style={styles.chips}>
        <Chip label="Current" active={previewStage === null} onPress={() => setPreviewStage(null)} />
        {[1, 6, 11, 16].map((level, index) => <Chip key={level} label={`Level ${level}`} active={previewStage === index} onPress={() => setPreviewStage(index)} />)}
      </View>
    </>}
    {TRAINING_STATS.map(stat => <View key={stat} style={styles.row}>
      <View style={art.statLabel}><Icon name={STAT_ICONS[stat]} /><Text style={styles.copy}>{stat[0].toUpperCase() + stat.slice(1)}</Text></View>
      <Text style={styles.heading}>{progress.stats[stat]} pts</Text>
    </View>)}
    <View accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 10, now: progress.total % 10 }} style={art.track}>
      <View style={[art.fill, { width: `${progress.total % 10 * 10}%` }]} />
    </View>
    <Text style={styles.copy}>{progress.toNextLevel} points to the next level</Text>
    <Text style={styles.copy}>{simulated
      ? 'Simulated workouts only. These points never affect your training level or FIT balance.'
      : '+2 training points per supported camera workout each day. Training scores track activity, not measured physical ability. Manual logs do not earn points.'}</Text>
  </Card>;
}

const art = StyleSheet.create({
  scene: { width: '100%', aspectRatio: 1, backgroundColor: colors.background, borderRadius: 16, overflow: 'hidden' },
  atlas: { position: 'absolute', width: '200%', height: '200%' },
  statGrid: { flexDirection: 'row', gap: 8 },
  statTile: { flex: 1, alignItems: 'center', backgroundColor: '#110F17', borderWidth: 1, borderColor: '#30243F', borderRadius: 14, paddingVertical: 14, gap: 6 },
  statNumber: { color: colors.light, fontSize: 26, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statName: { color: colors.muted, fontSize: 11, fontWeight: '600' },
  statLabel: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { height: 7, backgroundColor: colors.border, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.primary },
});
