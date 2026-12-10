import { useEffect, useState } from 'react';
import { Download, Play, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { listWorkoutDownloads, removeWorkoutDownload } from '@/lib/workoutDownloads';

function OfflineVideo({ video, title }) {
  const [source, setSource] = useState('');

  useEffect(() => {
    const url = URL.createObjectURL(video);
    setSource(url);
    return () => URL.revokeObjectURL(url);
  }, [video]);

  return source && (
    <video className="mt-3 max-h-96 w-full rounded-xl bg-black" src={source} aria-label={title}
      controls playsInline controlsList="nodownload" />
  );
}

export default function WorkoutDownloads({ userId }) {
  const { toast } = useToast();
  const [downloads, setDownloads] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [playing, setPlaying] = useState(null);

  useEffect(() => {
    let cancelled = false;
    listWorkoutDownloads(userId).then(items => {
      if (!cancelled) setDownloads(items.sort((a, b) => b.downloadedAt - a.downloadedAt));
    }).catch(() => {
      if (!cancelled) setLoadError(true);
    });
    return () => { cancelled = true; };
  }, [userId]);

  const remove = async ({ workoutId }) => {
    try {
      await removeWorkoutDownload(userId, workoutId);
      setDownloads(items => items.filter(item => item.workoutId !== workoutId));
      setPlaying(current => current === workoutId ? null : current);
    } catch {
      toast({ title: 'Could not remove download', variant: 'destructive' });
    }
  };

  const saveToDevice = (download) => {
    if (!download.allowVideoExport) return;
    const url = URL.createObjectURL(download.video);
    const link = document.createElement('a');
    link.href = url;
    link.download = download.filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  };

  if (loadError) return <p role="alert" className="text-sm text-destructive">Could not open downloads on this device.</p>;
  if (!downloads) return <p role="status" className="text-sm text-muted-foreground">Opening downloads…</p>;
  if (!downloads.length) return <p className="text-sm text-muted-foreground">No downloads yet. Add a workout to your schedule to save its video.</p>;

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">Downloads are stored in this browser. Offline viewing earns no FIT.</p>
      {downloads.map(item => (
        <article key={item.workoutId} className="rounded-2xl border border-border bg-card p-4">
          <h2 className="break-words font-semibold">{item.title}</h2>
          {item.creator && <p className="text-sm text-muted-foreground">{item.creator}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setPlaying(playing === item.workoutId ? null : item.workoutId)}>
              <Play className="size-4" />{playing === item.workoutId ? 'Close player' : 'Watch offline'}
            </Button>
            {item.allowVideoExport && (
              <Button size="sm" variant="outline" onClick={() => saveToDevice(item)}>
                <Download className="size-4" />Save to device
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => remove(item)}>
              <Trash2 className="size-4" />Remove download
            </Button>
          </div>
          {playing === item.workoutId && <OfflineVideo video={item.video} title={item.title} />}
        </article>
      ))}
    </div>
  );
}
