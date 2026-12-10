alter table public.workouts
  add column if not exists exercise_label text
  check (exercise_label in ('Push-ups', 'Pull-ups', 'Squats', 'Leg raises', 'Planks', 'Other'));
