-- Tapeline database setup. Paste this whole file into Supabase > SQL Editor and press Run.
-- Safe to run more than once.

create table if not exists public.trades (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.journal (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null,
  text text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, date)
);

create table if not exists public.suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  source text not null default 'AI',
  title text not null,
  body text not null,
  trade_id text,
  day date,
  status text not null default 'new' check (status in ('new','read','done','dismissed'))
);

-- Personal keys for AI apps. Only a SHA-256 hash of each key is stored.
create table if not exists public.api_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  label text not null,
  token_hash text not null unique,
  token_hint text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked boolean not null default false
);

alter table public.trades enable row level security;
alter table public.journal enable row level security;
alter table public.suggestions enable row level security;
alter table public.api_tokens enable row level security;

do $$ begin
  drop policy if exists "own trades" on public.trades;
  drop policy if exists "own journal" on public.journal;
  drop policy if exists "own suggestions" on public.suggestions;
  drop policy if exists "own tokens" on public.api_tokens;
end $$;
create policy "own trades" on public.trades for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own journal" on public.journal for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own suggestions" on public.suggestions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own tokens" on public.api_tokens for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Live sync between devices
alter table public.trades replica identity full;
alter table public.journal replica identity full;
alter table public.suggestions replica identity full;
do $$ begin
  begin alter publication supabase_realtime add table public.trades; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.journal; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.suggestions; exception when duplicate_object then null; end;
end $$;

-- Private storage for trade screenshots: each person can only reach their own folder
insert into storage.buckets (id, name, public) values ('screenshots', 'screenshots', false) on conflict (id) do nothing;
do $$ begin
  drop policy if exists "own screenshots read" on storage.objects;
  drop policy if exists "own screenshots write" on storage.objects;
  drop policy if exists "own screenshots delete" on storage.objects;
end $$;
create policy "own screenshots read" on storage.objects for select to authenticated using (bucket_id = 'screenshots' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own screenshots write" on storage.objects for insert to authenticated with check (bucket_id = 'screenshots' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own screenshots delete" on storage.objects for delete to authenticated using (bucket_id = 'screenshots' and (storage.foldername(name))[1] = auth.uid()::text);
