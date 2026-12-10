const STORE = 'videos';

async function openDownloads() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('fit-mirror-downloads', 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: ['userId', 'workoutId'] });
      store.createIndex('userId', 'userId');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function useDownloads(mode, operation) {
  const database = await openDownloads();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = operation(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error || request.error);
    });
  } finally {
    database.close();
  }
}

export async function hasWorkoutDownload(userId, workoutId) {
  return !!(await useDownloads('readonly', store => store.getKey([userId, workoutId])));
}

export function listWorkoutDownloads(userId) {
  return useDownloads('readonly', store => store.index('userId').getAll(userId));
}

export function removeWorkoutDownload(userId, workoutId) {
  return useDownloads('readwrite', store => store.delete([userId, workoutId]));
}

export async function downloadWorkout(userId, workout) {
  const response = await fetch(workout.video_url);
  if (!response.ok) throw new Error('The video could not be downloaded.');
  const video = await response.blob();
  if (!video.size || (video.type && !/^(video\/|application\/octet-stream)/i.test(video.type))) {
    throw new Error('The video is unavailable.');
  }

  const extension = new URL(workout.video_url, window.location.href).pathname.match(/\.([a-z0-9]{1,8})$/i)?.[1];
  return useDownloads('readwrite', store => store.put({
    userId,
    workoutId: workout.id,
    title: workout.title,
    creator: workout.creator_name,
    allowVideoExport: workout.allow_video_export === true,
    downloadedAt: Date.now(),
    filename: `${workout.title.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-').trim() || 'workout'}.${extension || 'mp4'}`,
    video,
  }));
}
