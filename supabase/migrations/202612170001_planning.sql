begin;
-- One private weekend. Writes compare the revision so edits cannot overwrite another organiser.
create table public.weekend_plan (
  id boolean primary key default true check (id),
  revision integer not null default 0 check (revision >= 0),
  plan jsonb not null,
  history jsonb not null default '[]'::jsonb
);
alter table public.weekend_plan enable row level security;
revoke all on public.weekend_plan from public, anon, punter, authenticated;
grant select, insert, update on public.weekend_plan to service_role;
commit;
