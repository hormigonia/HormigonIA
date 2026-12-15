-- Esquema multidisciplinario de proyectos y ensayos de laboratorio (HormigónIA)
-- Tablas: public.projects, public.project_members, public.lab_records

-- 1. Obras / Proyectos
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  ubicacion text default '',
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 2. Miembros de obra (equipos multidisciplinarios)
create table if not exists public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'admin'
    check (role in ('admin', 'geologo', 'estructural', 'laboratorista', 'lector')),
  joined_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

-- 3. Ensayos unificados (Suelos, Hormigón, Áridos)
create table if not exists public.lab_records (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  codigo text default '',
  disciplina text not null default 'suelos'
    check (disciplina in ('suelos', 'hormigon', 'aridos')),
  tipo_ensayo text not null,
  muestra text default '',
  profundidad text default '',
  observaciones text default '',
  estado text not null default 'borrador'
    check (estado in ('borrador', 'validado')),
  inputs jsonb not null default '{}'::jsonb,
  resultados jsonb not null default '{}'::jsonb,
  warnings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Índices (incluyendo todas las claves foráneas y filtros frecuentes)
create index if not exists idx_projects_owner on public.projects(owner_id);
create index if not exists idx_project_members_user on public.project_members(user_id);
create index if not exists idx_lab_records_project on public.lab_records(project_id);
create index if not exists idx_lab_records_created_by on public.lab_records(created_by);
create index if not exists idx_lab_records_tipo on public.lab_records(tipo_ensayo);

-- Trigger: el dueño de la obra entra automáticamente como 'admin'
create or replace function public.add_project_owner_as_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.project_members (project_id, user_id, role)
  values (new.id, new.owner_id, 'admin')
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists trg_add_project_owner on public.projects;
create trigger trg_add_project_owner
after insert on public.projects
for each row execute function public.add_project_owner_as_member();

-- Helpers RLS (evitan recursión infinita y usan initplan con (select auth.uid()))
create or replace function public.is_project_member(p_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.project_members
    where project_id = p_id
      and user_id = (select auth.uid())
  );
$$;

create or replace function public.has_project_role(p_id uuid, allowed_roles text[])
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.project_members
    where project_id = p_id
      and user_id = (select auth.uid())
      and role = any(allowed_roles)
  );
$$;

-- Restringir ejecución directa desde anon/public en funciones SECURITY DEFINER
revoke all on function public.add_project_owner_as_member() from public, anon, authenticated;
revoke all on function public.is_project_member(uuid) from public, anon;
grant execute on function public.is_project_member(uuid) to authenticated;
revoke all on function public.has_project_role(uuid, text[]) from public, anon;
grant execute on function public.has_project_role(uuid, text[]) to authenticated;

-- RLS
alter table public.projects enable row level security;
alter table public.project_members enable row level security;
alter table public.lab_records enable row level security;

drop policy if exists "projects_select_member" on public.projects;
create policy "projects_select_member" on public.projects
  for select to authenticated
  using (owner_id = (select auth.uid()) or public.is_project_member(id));

drop policy if exists "projects_insert_owner" on public.projects;
create policy "projects_insert_owner" on public.projects
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "projects_update_admin" on public.projects;
create policy "projects_update_admin" on public.projects
  for update to authenticated
  using (public.has_project_role(id, array['admin']))
  with check (public.has_project_role(id, array['admin']));

drop policy if exists "projects_delete_owner" on public.projects;
create policy "projects_delete_owner" on public.projects
  for delete to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "members_select_same_project" on public.project_members;
create policy "members_select_same_project" on public.project_members
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_project_member(project_id));

drop policy if exists "members_manage_admin" on public.project_members;
create policy "members_manage_admin" on public.project_members
  for all to authenticated
  using (public.has_project_role(project_id, array['admin']))
  with check (public.has_project_role(project_id, array['admin']));

drop policy if exists "records_select_member" on public.lab_records;
create policy "records_select_member" on public.lab_records
  for select to authenticated
  using (public.is_project_member(project_id));

drop policy if exists "records_insert_editor" on public.lab_records;
create policy "records_insert_editor" on public.lab_records
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and public.has_project_role(project_id, array['admin', 'geologo', 'estructural', 'laboratorista'])
  );

drop policy if exists "records_update_editor" on public.lab_records;
create policy "records_update_editor" on public.lab_records
  for update to authenticated
  using (
    public.has_project_role(project_id, array['admin', 'geologo', 'estructural', 'laboratorista'])
  )
  with check (
    public.has_project_role(project_id, array['admin', 'geologo', 'estructural', 'laboratorista'])
  );

drop policy if exists "records_delete_creator_or_admin" on public.lab_records;
create policy "records_delete_creator_or_admin" on public.lab_records
  for delete to authenticated
  using (
    created_by = (select auth.uid()) or public.has_project_role(project_id, array['admin'])
  );
