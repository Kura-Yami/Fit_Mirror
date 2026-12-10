function visible(point) {
  return point && Number.isFinite(point.x) && Number.isFinite(point.y)
    && point.x >= 0.01 && point.x <= 0.99 && point.y >= 0.01 && point.y <= 0.99
    && point.visibility >= 0.55;
}

export function updateStartCountdown(previous, valid, now) {
  if (!valid) return null;
  // Treat a gap in camera frames like a lost pose, even if the next frame looks valid.
  const since = previous && now - previous.last <= 250 ? previous.since : now;
  return { since, last: now, seconds: Math.max(0, Math.ceil((3000 - (now - since)) / 1000)) };
}

export function framingCue(points) {
  const groups = [
    { name: 'shoulders', joints: [11, 12] },
    { name: 'hands', joints: [15, 16] },
    { name: 'hips', joints: [23, 24] },
    { name: 'knees', joints: [25, 26] },
    { name: 'feet', joints: [27, 28] },
  ];
  const seen = groups.filter(group => group.joints.some(index => visible(points?.[index])));
  if (seen.length < 2) return 'I can’t see enough of your body. Move farther from the phone and turn sideways.';
  const nearTop = seen.some(group => group.joints.some(index => visible(points[index]) && points[index].y < 0.06));
  const nearBottom = seen.some(group => group.joints.some(index => visible(points[index]) && points[index].y > 0.94));
  const missing = groups.filter(group => !seen.includes(group));
  if (missing.length === 1) {
    const [{ name }] = missing;
    if (name === 'hands' && nearBottom) return 'I can’t see your hands. Tilt the camera slightly down.';
    if (name === 'shoulders' && nearTop) return 'I can’t see your shoulders. Tilt the camera slightly up.';
    return `I can’t see your ${name}. Move farther from the phone so your whole body fits.`;
  }
  if (missing.length) {
    if (seen.some(group => group.name === 'shoulders') && !seen.some(group => group.name === 'feet')) {
      return 'I can see your upper body. Move farther from the phone until your feet fit too.';
    }
    return 'Move farther from the phone so your shoulders, hands, and feet all fit.';
  }
  return 'I can see your body. Turn sideways and get into the top of a push-up.';
}
