-- ============================================================================
-- HormigónIA — Migración local de endurecimiento RLS, Storage y SECURITY DEFINER
-- Archivo: supabase/migrations/20261227_security_rls_hardening.sql
--
-- IMPORTANTE: Este script es SOLO LOCAL para revisión humana previa.
-- NO se ejecutó automáticamente en el proyecto remoto (tjhdjmwcesrwrfbubtbs).
-- Es idempotente: puede re-ejecutarse de forma segura.
--
-- Hallazgos que corrige:
--   1. [CRÍTICO - BOLA/IDOR] En las 10 tablas public.colab_*, la política
--      `colab_select_authenticated` tenía `USING (true)`, permitiendo que
--      cualquier usuario autenticado lea filas, correos y coordenadas de otros.
--      Se reemplaza por aislamiento estricto `created_by = (select auth.uid())`.
--   2. [ALTO - Reasignación de dueño] En public.saved_mixes, la política UPDATE
--      carecía de `WITH CHECK`, y las 4 políticas usaban el rol `{public}`.
--      Se acotan a `TO authenticated` con `(select auth.uid()) = user_id` tanto
--      en `USING` como en `WITH CHECK`, y se activa `FORCE ROW LEVEL SECURITY`.
--   3. [MEDIO - Defensa en profundidad] FORCE RLS en projects, project_members
--      y lab_records, y separación de `members_manage_admin` (FOR ALL) en
--      políticas INSERT/UPDATE/DELETE para evitar solapamiento en SELECT.
--   4. [MEDIO - Storage] Límites explícitos de tamaño (30 MB) y MIME PDF en
--      el bucket `curso-tecnico`, más política explícita solo SELECT.
--   5. [WARN Advisors] Revocación de EXECUTE a PUBLIC/anon/authenticated en
--      funciones trigger SECURITY DEFINER y `SET search_path = ''` calificado.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Aislamiento estricto por usuario en las 10 tablas public.colab_*
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_table text;
  v_tables text[] := ARRAY[
    'colab_aggregate_specs',
    'colab_cement_specs',
    'colab_compaction_controls',
    'colab_compression_tests',
    'colab_dcp_surveys',
    'colab_fresh_concrete_logs',
    'colab_irrigation_logs',
    'colab_mix_designs',
    'colab_placements',
    'colab_soil_samples'
  ];
BEGIN
  FOREACH v_table IN ARRAY v_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', v_table);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', v_table);

    -- Elimina lectura global entre usuarios autenticados (BOLA/IDOR)
    EXECUTE format('DROP POLICY IF EXISTS "colab_select_authenticated" ON public.%I;', v_table);
    EXECUTE format('DROP POLICY IF EXISTS "colab_select_own" ON public.%I;', v_table);
    EXECUTE format(
      'CREATE POLICY "colab_select_own" ON public.%I FOR SELECT TO authenticated USING (created_by = (select auth.uid()));',
      v_table
    );

    -- Normaliza INSERT/UPDATE/DELETE con initplan `(select auth.uid())`
    EXECUTE format('DROP POLICY IF EXISTS "colab_insert_own" ON public.%I;', v_table);
    EXECUTE format(
      'CREATE POLICY "colab_insert_own" ON public.%I FOR INSERT TO authenticated WITH CHECK (created_by = (select auth.uid()));',
      v_table
    );

    EXECUTE format('DROP POLICY IF EXISTS "colab_update_own" ON public.%I;', v_table);
    EXECUTE format(
      'CREATE POLICY "colab_update_own" ON public.%I FOR UPDATE TO authenticated USING (created_by = (select auth.uid())) WITH CHECK (created_by = (select auth.uid()));',
      v_table
    );

    EXECUTE format('DROP POLICY IF EXISTS "colab_delete_own" ON public.%I;', v_table);
    EXECUTE format(
      'CREATE POLICY "colab_delete_own" ON public.%I FOR DELETE TO authenticated USING (created_by = (select auth.uid()));',
      v_table
    );
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- 2. Endurecimiento de public.saved_mixes (TO authenticated + WITH CHECK)
-- ----------------------------------------------------------------------------
ALTER TABLE public.saved_mixes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_mixes FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Permitir lectura propia" ON public.saved_mixes;
DROP POLICY IF EXISTS "Permitir inserción propia" ON public.saved_mixes;
DROP POLICY IF EXISTS "Permitir actualización propia" ON public.saved_mixes;
DROP POLICY IF EXISTS "Permitir borrado propio" ON public.saved_mixes;

DROP POLICY IF EXISTS "saved_mixes_select_own" ON public.saved_mixes;
CREATE POLICY "saved_mixes_select_own" ON public.saved_mixes
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "saved_mixes_insert_own" ON public.saved_mixes;
CREATE POLICY "saved_mixes_insert_own" ON public.saved_mixes
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "saved_mixes_update_own" ON public.saved_mixes;
CREATE POLICY "saved_mixes_update_own" ON public.saved_mixes
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "saved_mixes_delete_own" ON public.saved_mixes;
CREATE POLICY "saved_mixes_delete_own" ON public.saved_mixes
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- Nota: si en el futuro se habilita compartir por ?mixId=<uuid> para usuarios sin sesión,
-- agregar una columna booleana explícita `is_public_shared boolean NOT NULL DEFAULT false`
-- y crear una política SELECT separada con `USING (is_public_shared = true)` (nunca `true` global).

-- ----------------------------------------------------------------------------
-- 3. Defensa en profundidad: projects, project_members, lab_records
-- ----------------------------------------------------------------------------
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects FORCE ROW LEVEL SECURITY;

ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members FORCE ROW LEVEL SECURITY;

ALTER TABLE public.lab_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_records FORCE ROW LEVEL SECURITY;

-- Evita que `FOR ALL` solape con `members_select_same_project` en SELECT
DROP POLICY IF EXISTS "members_manage_admin" ON public.project_members;

DROP POLICY IF EXISTS "members_insert_admin" ON public.project_members;
CREATE POLICY "members_insert_admin" ON public.project_members
  FOR INSERT TO authenticated
  WITH CHECK (public.has_project_role(project_id, ARRAY['admin'::text]));

DROP POLICY IF EXISTS "members_update_admin" ON public.project_members;
CREATE POLICY "members_update_admin" ON public.project_members
  FOR UPDATE TO authenticated
  USING (public.has_project_role(project_id, ARRAY['admin'::text]))
  WITH CHECK (public.has_project_role(project_id, ARRAY['admin'::text]));

DROP POLICY IF EXISTS "members_delete_admin" ON public.project_members;
CREATE POLICY "members_delete_admin" ON public.project_members
  FOR DELETE TO authenticated
  USING (public.has_project_role(project_id, ARRAY['admin'::text]));

-- ----------------------------------------------------------------------------
-- 4. Storage: endurecer bucket público de solo lectura `curso-tecnico`
-- ----------------------------------------------------------------------------
UPDATE storage.buckets
SET
  file_size_limit = 31457280, -- 30 MB
  allowed_mime_types = ARRAY['application/pdf']
WHERE id = 'curso-tecnico';

-- Política explícita de solo lectura pública del PDF del curso.
-- NO existen políticas INSERT, UPDATE ni DELETE para anon/authenticated
-- (las cargas solo se permiten vía Dashboard / service_role).
DROP POLICY IF EXISTS "curso_tecnico_public_read_only" ON storage.objects;
CREATE POLICY "curso_tecnico_public_read_only" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'curso-tecnico');

-- ----------------------------------------------------------------------------
-- 5. Funciones SECURITY DEFINER: search_path vacío y revocación de EXECUTE
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.add_project_owner_as_member()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.project_members (project_id, user_id, role)
  VALUES (NEW.id, NEW.owner_id, 'admin')
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_colab_audit_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL THEN
      NEW.created_by := auth.uid();
    END IF;
    IF NEW.created_by_email IS NULL AND auth.jwt() ? 'email' THEN
      NEW.created_by_email := auth.jwt() ->> 'email';
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.created_by := OLD.created_by;
    NEW.created_by_email := OLD.created_by_email;
    RETURN NEW;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_project_member(p_id uuid)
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

CREATE OR REPLACE FUNCTION public.has_project_role(p_id uuid, allowed_roles text[])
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

-- Revoca ejecución RPC directa sobre triggers SECURITY DEFINER (elimina avisos de Advisors)
REVOKE ALL ON FUNCTION public.add_project_owner_as_member() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_colab_audit_columns() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;

-- Asegura que solo `authenticated` pueda invocar los helpers de pertenencia/rol
REVOKE ALL ON FUNCTION public.is_project_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_project_member(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.has_project_role(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_project_role(uuid, text[]) TO authenticated;

-- NOTA OPCIONAL (para eliminar también los 2 WARN `authenticated_security_definer_function_executable`):
-- Se pueden mover `is_project_member(uuid)` y `has_project_role(uuid, text[])` a un esquema
-- no expuesto en PostgREST (por ejemplo `CREATE SCHEMA IF NOT EXISTS private;`) y referenciarlas
-- como `private.is_project_member(...)` y `private.has_project_role(...)` en las políticas RLS.

-- ----------------------------------------------------------------------------
-- 6. Acción manual en Supabase Dashboard (no ejecutable vía SQL)
-- ----------------------------------------------------------------------------
-- Authentication -> Settings -> Password Security -> Activar:
--   "Prevent the use of leaked passwords" (HaveIBeenPwned.org)
-- Esto resuelve el aviso `auth_leaked_password_protection` del Security Advisor.
