-- Pegar esto en Supabase > SQL Editor > New query > Run
create table if not exists public.carvi_records (
  id text primary key,
  collection text not null,
  value jsonb not null,
  created_at timestamptz default now()
);
alter table public.carvi_records enable row level security;
-- Políticas para que la app pueda leer/escribir con la anon key (app de clientes, sin login de Supabase)
create policy "Lectura publica" on public.carvi_records for select using (true);
create policy "Insertar" on public.carvi_records for insert with check (true);
create policy "Actualizar" on public.carvi_records for update using (true) with check (true);
create policy "Borrar" on public.carvi_records for delete using (true);
