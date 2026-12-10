alter table public.workouts
  add column if not exists allow_video_export boolean not null default false;
