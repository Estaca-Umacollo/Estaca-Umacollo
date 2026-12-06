-- Ejecutar en Supabase: SQL Editor → New query → Run (se puede repetir sin error)
-- Roles: 'secretario' (puede editar las pestañas de secretaría) y 'usuario' (solo las ve).
-- Entrevistas, Fichas y Misioneros NO cambian: siguen editables por todos los que inician sesión.

create table if not exists public.perfiles (
  user_id uuid primary key references auth.users on delete cascade,
  rol     text not null default 'usuario' check (rol in ('usuario','secretario'))
);
alter table public.perfiles enable row level security;
drop policy if exists "ver mi perfil" on public.perfiles;
create policy "ver mi perfil" on public.perfiles
  for select to authenticated using (user_id = auth.uid());
-- Sin políticas de escritura: nadie puede darse el rol a sí mismo desde la página.
grant select on public.perfiles to authenticated;

create or replace function public.es_secretario() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from public.perfiles where user_id = auth.uid() and rol = 'secretario');
$$;
revoke execute on function public.es_secretario() from public, anon;
grant  execute on function public.es_secretario() to authenticated;

-- ► Dar el rol de secretario (cambia los correos por los reales):
-- insert into public.perfiles (user_id, rol)
--   select id, 'secretario' from auth.users where email in ('secretario1@correo.com', 'secretario2@correo.com')
--   on conflict (user_id) do update set rol = 'secretario';

-- ► PLANTILLA para cada tabla nueva de secretaría (reemplaza NOMBRE_TABLA):
-- alter table public.NOMBRE_TABLA enable row level security;
-- create policy "todos ven"        on public.NOMBRE_TABLA for select to authenticated using (true);
-- create policy "secretarios editan" on public.NOMBRE_TABLA for all    to authenticated
--   using (public.es_secretario()) with check (public.es_secretario());
-- grant select, insert, update, delete on public.NOMBRE_TABLA to authenticated;
