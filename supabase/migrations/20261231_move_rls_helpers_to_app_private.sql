-- ============================================================================
-- HormigónIA — Migración idempotente y atómica: mover helpers RLS a app_private
-- Archivo: supabase/migrations/20261231_move_rls_helpers_to_app_private.sql
-- Proyecto Supabase: tjhdjmwcesrwrfbubtbs
--
-- Objetivo:
--   Cerrar el warning `0029_authenticated_security_definer_function_executable`
--   de Supabase Security Advisors moviendo `is_project_member(uuid)` y
--   `has_project_role(uuid, text[])` desde el esquema expuesto `public` al
--   esquema privado `app_private` (no expuesto por PostgREST).
--
-- Garantías de seguridad:
--   1. Transacción atómica (`BEGIN; ... COMMIT;`).
--   2. Idempotente: puede re-ejecutarse de forma segura.
--   3. Re-apunta las 10 políticas RLS dependientes (13 aristas en pg_depend)
--      ANTES de eliminar las copias en `public`.
--   4. DROP FUNCTION sin `CASCADE` al final: PostgreSQL aborta la transacción
--      automáticamente si quedara cualquier dependencia olvidada.
--   5. Sin llamadas RPC directas desde frontend (index.html, src/, public/)
--      ni backend (backend/).
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Crear esquema privado no expuesto a PostgREST y restringir permisos
-- ----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS app_private;

REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA app_private TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Crear helpers SECURITY DEFINER en app_private con search_path vacío
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_private.is_project_member(p_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.project_members
    WHERE project_id = p_id
      AND user_id = (SELECT auth.uid())
  );
$$;

CREATE OR REPLACE FUNCTION app_private.has_project_role(p_id uuid, allowed_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.project_members
    WHERE project_id = p_id
      AND user_id = (SELECT auth.uid())
      AND role = ANY(allowed_roles)
  );
$$;

-- Revocar EXECUTE otorgado por defecto a PUBLIC y anon en funciones nuevas
REVOKE ALL ON FUNCTION app_private.is_project_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_private.is_project_member(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION app_private.has_project_role(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_private.has_project_role(uuid, text[]) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 3. Re-apuntar las 10 políticas RLS dependientes (USING / WITH CHECK intactos)
-- ----------------------------------------------------------------------------

-- 3.1 public.projects (2 políticas)
DROP POLICY IF EXISTS "projects_select_member" ON public.projects;
CREATE POLICY "projects_select_member" ON public.projects
  FOR SELECT TO authenticated
  USING ((owner_id = (SELECT auth.uid())) OR app_private.is_project_member(id));

DROP POLICY IF EXISTS "projects_update_admin" ON public.projects;
CREATE POLICY "projects_update_admin" ON public.projects
  FOR UPDATE TO authenticated
  USING (app_private.has_project_role(id, ARRAY['admin'::text]))
  WITH CHECK (app_private.has_project_role(id, ARRAY['admin'::text]));

-- 3.2 public.project_members (4 políticas)
DROP POLICY IF EXISTS "members_select_same_project" ON public.project_members;
CREATE POLICY "members_select_same_project" ON public.project_members
  FOR SELECT TO authenticated
  USING ((user_id = (SELECT auth.uid())) OR app_private.is_project_member(project_id));

DROP POLICY IF EXISTS "members_insert_admin" ON public.project_members;
CREATE POLICY "members_insert_admin" ON public.project_members
  FOR INSERT TO authenticated
  WITH CHECK (app_private.has_project_role(project_id, ARRAY['admin'::text]));

DROP POLICY IF EXISTS "members_update_admin" ON public.project_members;
CREATE POLICY "members_update_admin" ON public.project_members
  FOR UPDATE TO authenticated
  USING (app_private.has_project_role(project_id, ARRAY['admin'::text]))
  WITH CHECK (app_private.has_project_role(project_id, ARRAY['admin'::text]));

DROP POLICY IF EXISTS "members_delete_admin" ON public.project_members;
CREATE POLICY "members_delete_admin" ON public.project_members
  FOR DELETE TO authenticated
  USING (app_private.has_project_role(project_id, ARRAY['admin'::text]));

-- 3.3 public.lab_records (4 políticas)
DROP POLICY IF EXISTS "records_select_member" ON public.lab_records;
CREATE POLICY "records_select_member" ON public.lab_records
  FOR SELECT TO authenticated
  USING (app_private.is_project_member(project_id));

DROP POLICY IF EXISTS "records_insert_editor" ON public.lab_records;
CREATE POLICY "records_insert_editor" ON public.lab_records
  FOR INSERT TO authenticated
  WITH CHECK (
    (created_by = (SELECT auth.uid()))
    AND app_private.has_project_role(
      project_id,
      ARRAY['admin'::text, 'geologo'::text, 'estructural'::text, 'laboratorista'::text]
    )
  );

DROP POLICY IF EXISTS "records_update_editor" ON public.lab_records;
CREATE POLICY "records_update_editor" ON public.lab_records
  FOR UPDATE TO authenticated
  USING (
    app_private.has_project_role(
      project_id,
      ARRAY['admin'::text, 'geologo'::text, 'estructural'::text, 'laboratorista'::text]
    )
  )
  WITH CHECK (
    app_private.has_project_role(
      project_id,
      ARRAY['admin'::text, 'geologo'::text, 'estructural'::text, 'laboratorista'::text]
    )
  );

DROP POLICY IF EXISTS "records_delete_creator_or_admin" ON public.lab_records;
CREATE POLICY "records_delete_creator_or_admin" ON public.lab_records
  FOR DELETE TO authenticated
  USING (
    (created_by = (SELECT auth.uid()))
    OR app_private.has_project_role(project_id, ARRAY['admin'::text])
  );

-- ----------------------------------------------------------------------------
-- 4. Eliminar copias antiguas en public SIN CASCADE
--    (aborta la transacción si quedara alguna dependencia olvidada)
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.is_project_member(uuid);
DROP FUNCTION IF EXISTS public.has_project_role(uuid, text[]);

COMMIT;
