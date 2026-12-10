import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Camera, Check, Loader2, Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { clearPoseCanvas, createMediaPipePoseLandmarker, detectMediaPipePose, drawMediaPipePose } from '@/lib/mediapipePose';
import { createPushUpState, PUSH_UP_TARGET, trackPushUp } from '@/lib/pushUpReps';

const SAMPLE_INTERVAL_MS = 85;

function localDay() {
  const date = new Date();
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function readProgress(key, day) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.day === day && Number.isInteger(saved.reps) && saved.reps >= 0 && saved.reps <= PUSH_UP_TARGET) {
      return saved.reps;
    }
  } catch {
    // The live count remains available even when browser storage is blocked.
  }
  return 0;
}

function saveProgress(key, day, reps) {
  try {
    localStorage.setItem(key, JSON.stringify({ day, reps }));
  } catch {
    // Practice can continue without persistence.
  }
}

export default function PushUpPractice({ userId }) {
  const storageKey = `fit-mirror:push-up-practice:${userId}`;
  const [initial] = useState(() => {
    const day = localDay();
    return { day, progress: createPushUpState(readProgress(storageKey, day)) };
  });
  const [progress, setProgress] = useState(initial.progress);
  const [phase, setPhase] = useState('idle');
  const [error, setError] = useState('');
  const [aspect, setAspect] = useState(16 / 9);
  const [startRequest, setStartRequest] = useState(0);
  const dayRef = useRef(initial.day);
  const progressRef = useRef(initial.progress);
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const landmarkerRef = useRef(null);

  // The detector is created on first use and reused when the camera is paused.
  useEffect(() => () => {
    landmarkerRef.current?.close();
    landmarkerRef.current = null;
  }, []);

  useEffect(() => {
    if (!startRequest) return;

    let cancelled = false;
    let stream;
    let animation;
    let lastSample = 0;
    let lastVideoTime = -1;
    const video = videoRef.current;
    const canvas = canvasRef.current;

    function stopCamera() {
      cancelAnimationFrame(animation);
      stream?.getTracks().forEach(track => track.stop());
      if (video.srcObject === stream) video.srcObject = null;
      clearPoseCanvas(canvas);
    }

    function sample(now) {
      const day = localDay();
      if (day !== dayRef.current) {
        dayRef.current = day;
        const reset = createPushUpState();
        progressRef.current = reset;
        setProgress(reset);
        saveProgress(storageKey, day, 0);
      }

      if (now - lastSample >= SAMPLE_INTERVAL_MS && video.currentTime !== lastVideoTime && video.readyState >= 2) {
        lastSample = now;
        lastVideoTime = video.currentTime;
        const pose = detectMediaPipePose(landmarkerRef.current, video, now);
        const before = progressRef.current;
        const next = trackPushUp(before, pose?.landmarks?.[0], video.videoWidth / video.videoHeight, now);
        progressRef.current = next;
        if (next.reps !== before.reps) saveProgress(storageKey, dayRef.current, next.reps);
        if (next.cue !== before.cue || next.notice !== before.notice || next.reps !== before.reps) setProgress(next);
        drawMediaPipePose(pose, canvas, { mirror: true });

        if (next.reps === PUSH_UP_TARGET) {
          stopCamera();
          setPhase('idle');
          return;
        }
      }
      animation = requestAnimationFrame(sample);
    }

    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Camera access needs a secure browser page. Open Fit Mirror over HTTPS.');
        }
        if (!landmarkerRef.current) {
          const landmarker = await createMediaPipePoseLandmarker();
          if (cancelled) {
            landmarker.close();
            return;
          }
          landmarkerRef.current = landmarker;
        }
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: {
          facingMode: 'user', width: { ideal: 960 }, height: { ideal: 540 },
        } });
        if (cancelled) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        video.srcObject = stream;
        await video.play();
        if (cancelled) return;
        setAspect(video.videoWidth / video.videoHeight || 16 / 9);
        setPhase('running');
        animation = requestAnimationFrame(sample);
      } catch (err) {
        if (cancelled) return;
        stopCamera();
        setPhase('idle');
        setError(err.name === 'NotAllowedError'
          ? 'Allow camera access in your browser, then try again.'
          : err.message || 'Could not start live tracking.');
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [startRequest, storageKey]);

  useEffect(() => {
    const checkDay = () => {
      const day = localDay();
      if (day === dayRef.current) return;
      dayRef.current = day;
      const reset = createPushUpState(readProgress(storageKey, day));
      progressRef.current = reset;
      setProgress(reset);
    };
    const timer = window.setInterval(checkDay, 15000);
    window.addEventListener('focus', checkDay);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', checkDay);
    };
  }, [storageKey]);

  const start = () => {
    const day = localDay();
    const reps = day === dayRef.current && progress.reps < PUSH_UP_TARGET ? progress.reps : 0;
    dayRef.current = day;
    progressRef.current = createPushUpState(reps);
    setProgress(progressRef.current);
    saveProgress(storageKey, day, reps);
    setError('');
    setPhase('starting');
    setStartRequest(request => request + 1);
  };

  const pause = () => {
    setStartRequest(0);
    setPhase('idle');
  };

  const complete = progress.reps === PUSH_UP_TARGET;
  const running = phase === 'running';
  const starting = phase === 'starting';

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-8 sm:py-8">
      <Link to="/" className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to feed
      </Link>
      <h1 className="mt-3 font-space text-3xl font-bold tracking-tight sm:text-4xl">Push-up practice</h1>
      <p className="mt-2 text-sm text-muted-foreground">Set your camera low and to your side. The pilot tracks standard floor push-ups.</p>

      <div className="mt-5 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="relative overflow-hidden rounded-2xl border border-border bg-zinc-950" style={{ aspectRatio: aspect }}>
          <video ref={videoRef} aria-label="Live camera preview" muted playsInline className="absolute inset-0 size-full -scale-x-100" />
          <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />
          {!running && (
            <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 text-sm text-zinc-300">
              {starting ? <Loader2 className="size-6 animate-spin" /> : <Camera className="size-6" />}
              {starting ? 'Starting live tracking…' : 'Camera off'}
            </div>
          )}
        </div>

        <section className="rounded-2xl border border-border bg-card p-4 sm:p-5" aria-label="Push-up progress">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-sm font-semibold">Reps counted</h2>
            <p className="font-space text-3xl font-bold tabular-nums"><span>{progress.reps}</span><span className="text-lg text-muted-foreground"> / {PUSH_UP_TARGET}</span></p>
          </div>
          <progress className="mt-3 h-2 w-full accent-primary" aria-label="Reps counted" value={progress.reps} max={PUSH_UP_TARGET} />

          <div className="mt-4 min-h-20 text-sm" role="status">
            {complete ? (
              <p className="flex items-center gap-2 font-semibold text-primary"><Check className="size-5" /> Set complete</p>
            ) : (
              <>
                <p className="font-medium">{running ? progress.cue : progress.reps ? 'Paused. Resume when you’re ready.' : 'Keep your full body in frame, then start at the top.'}</p>
                {running && progress.notice && (
                  <p className="mt-2 text-muted-foreground">{progress.notice.counted ? '' : 'Rep didn’t count. '}{progress.notice.message}</p>
                )}
              </>
            )}
          </div>

          {error && <p role="alert" className="mb-3 text-sm text-destructive">{error}</p>}
          <Button className="mt-2 min-h-11 w-full gap-2" onClick={running ? pause : start} disabled={starting}>
            {running ? <Pause className="size-4" /> : <Play className="size-4" />}
            {starting ? 'Starting…' : running ? 'Pause' : complete ? 'Start another set' : progress.reps ? 'Resume' : 'Start camera'}
          </Button>
          <p className="mt-3 text-xs text-muted-foreground">Finish all 10 at your own pace. This practice set earns no FIT.</p>
        </section>
      </div>
    </div>
  );
}
