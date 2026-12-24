-- ============================================================================
-- MiraLabs Laundromat Management Platform — Supabase PostgreSQL RLS Policies
-- Enforces multi-tenant org_id isolation + Role Matrix across all 14 tables.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Helper Functions (SECURITY DEFINER + STABLE + initPlan-friendly auth calls)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rls_jwt_org_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF((SELECT auth.jwt() ->> 'org_id'), '')::uuid;
$$;

CREATE OR REPLACE FUNCTION public.rls_org_role(p_org_id uuid)
RETURNS public.org_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.role
  FROM public.org_memberships m
  WHERE m.org_id = p_org_id
    AND m.user_id = (SELECT auth.uid())
    AND (
      public.rls_jwt_org_id() IS NULL
      OR public.rls_jwt_org_id() = p_org_id
    )
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.rls_is_org_member(p_org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.rls_org_role(p_org_id) IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.rls_is_branch_assigned(p_org_id uuid, p_branch_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.branch_assignments ba
    WHERE ba.org_id = p_org_id
      AND ba.branch_id = p_branch_id
      AND ba.user_id = (SELECT auth.uid())
  );
$$;

-- ============================================================================
-- 1. organizations
-- ============================================================================
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS organizations_select ON public.organizations;
CREATE POLICY organizations_select ON public.organizations
  FOR SELECT TO authenticated
  USING (public.rls_is_org_member(id));

DROP POLICY IF EXISTS organizations_update ON public.organizations;
CREATE POLICY organizations_update ON public.organizations
  FOR UPDATE TO authenticated
  USING (public.rls_org_role(id) = 'owner')
  WITH CHECK (public.rls_org_role(id) = 'owner');

DROP POLICY IF EXISTS organizations_delete ON public.organizations;
CREATE POLICY organizations_delete ON public.organizations
  FOR DELETE TO authenticated
  USING (public.rls_org_role(id) = 'owner');

-- ============================================================================
-- 2. branches
-- ============================================================================
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS branches_select ON public.branches;
CREATE POLICY branches_select ON public.branches
  FOR SELECT TO authenticated
  USING (
    public.rls_org_role(org_id) IN ('owner', 'manager')
    OR (
      public.rls_org_role(org_id) IN ('maid', 'technician')
      AND public.rls_is_branch_assigned(org_id, id)
    )
  );

DROP POLICY IF EXISTS branches_insert ON public.branches;
CREATE POLICY branches_insert ON public.branches
  FOR INSERT TO authenticated
  WITH CHECK (public.rls_org_role(org_id) = 'owner');

DROP POLICY IF EXISTS branches_update ON public.branches;
CREATE POLICY branches_update ON public.branches
  FOR UPDATE TO authenticated
  USING (
    public.rls_org_role(org_id) = 'owner'
    OR (
      public.rls_org_role(org_id) = 'manager'
      AND public.rls_is_branch_assigned(org_id, id)
    )
  )
  WITH CHECK (
    public.rls_org_role(org_id) = 'owner'
    OR (
      public.rls_org_role(org_id) = 'manager'
      AND public.rls_is_branch_assigned(org_id, id)
    )
  );

DROP POLICY IF EXISTS branches_delete ON public.branches;
CREATE POLICY branches_delete ON public.branches
  FOR DELETE TO authenticated
  USING (public.rls_org_role(org_id) = 'owner');

-- ============================================================================
-- 3. users
-- ============================================================================
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS users_select ON public.users;
CREATE POLICY users_select ON public.users
  FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.org_memberships target_m
      WHERE target_m.user_id = users.id
        AND public.rls_org_role(target_m.org_id) IN ('owner', 'manager')
    )
  );

DROP POLICY IF EXISTS users_update_self ON public.users;
CREATE POLICY users_update_self ON public.users
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid()))
  WITH CHECK (id = (SELECT auth.uid()));

-- ============================================================================
-- 4. user_identities
-- ============================================================================
ALTER TABLE public.user_identities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_identities_select ON public.user_identities;
CREATE POLICY user_identities_select ON public.user_identities
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS user_identities_manage_self ON public.user_identities;
CREATE POLICY user_identities_manage_self ON public.user_identities
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- ============================================================================
-- 5. org_memberships
-- ============================================================================
ALTER TABLE public.org_memberships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_memberships_select ON public.org_memberships;
CREATE POLICY org_memberships_select ON public.org_memberships
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.rls_org_role(org_id) IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS org_memberships_owner_manage ON public.org_memberships;
CREATE POLICY org_memberships_owner_manage ON public.org_memberships
  FOR ALL TO authenticated
  USING (public.rls_org_role(org_id) = 'owner')
  WITH CHECK (public.rls_org_role(org_id) = 'owner');

-- ============================================================================
-- 6. branch_assignments
-- ============================================================================
ALTER TABLE public.branch_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS branch_assignments_select ON public.branch_assignments;
CREATE POLICY branch_assignments_select ON public.branch_assignments
  FOR SELECT TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR public.rls_org_role(org_id) IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS branch_assignments_manage ON public.branch_assignments;
CREATE POLICY branch_assignments_manage ON public.branch_assignments
  FOR ALL TO authenticated
  USING (public.rls_org_role(org_id) IN ('owner', 'manager'))
  WITH CHECK (public.rls_org_role(org_id) IN ('owner', 'manager'));

-- ============================================================================
-- 7. attendance_logs
-- Owner: full | Manager: read/update in org | Maid: own rows | Technician: none
-- ============================================================================
ALTER TABLE public.attendance_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS attendance_logs_select ON public.attendance_logs;
CREATE POLICY attendance_logs_select ON public.attendance_logs
  FOR SELECT TO authenticated
  USING (
    public.rls_org_role(org_id) IN ('owner', 'manager')
    OR (
      public.rls_org_role(org_id) = 'maid'
      AND user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS attendance_logs_insert ON public.attendance_logs;
CREATE POLICY attendance_logs_insert ON public.attendance_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    public.rls_org_role(org_id) = 'owner'
    OR (
      public.rls_org_role(org_id) = 'maid'
      AND user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS attendance_logs_update ON public.attendance_logs;
CREATE POLICY attendance_logs_update ON public.attendance_logs
  FOR UPDATE TO authenticated
  USING (
    public.rls_org_role(org_id) IN ('owner', 'manager')
    OR (
      public.rls_org_role(org_id) = 'maid'
      AND user_id = (SELECT auth.uid())
    )
  )
  WITH CHECK (
    public.rls_org_role(org_id) IN ('owner', 'manager')
    OR (
      public.rls_org_role(org_id) = 'maid'
      AND user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS attendance_logs_delete ON public.attendance_logs;
CREATE POLICY attendance_logs_delete ON public.attendance_logs
  FOR DELETE TO authenticated
  USING (public.rls_org_role(org_id) = 'owner');

-- ============================================================================
-- 8. checklist_templates
-- ============================================================================
ALTER TABLE public.checklist_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS checklist_templates_select ON public.checklist_templates;
CREATE POLICY checklist_templates_select ON public.checklist_templates
  FOR SELECT TO authenticated
  USING (public.rls_org_role(org_id) IN ('owner', 'manager', 'maid'));

DROP POLICY IF EXISTS checklist_templates_manage ON public.checklist_templates;
CREATE POLICY checklist_templates_manage ON public.checklist_templates
  FOR ALL TO authenticated
  USING (public.rls_org_role(org_id) IN ('owner', 'manager'))
  WITH CHECK (public.rls_org_role(org_id) IN ('owner', 'manager'));

-- ============================================================================
-- 9. shift_reports
-- ============================================================================
ALTER TABLE public.shift_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shift_reports_select ON public.shift_reports;
CREATE POLICY shift_reports_select ON public.shift_reports
  FOR SELECT TO authenticated
  USING (
    public.rls_org_role(org_id) IN ('owner', 'manager')
    OR (
      public.rls_org_role(org_id) = 'maid'
      AND submitted_by = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS shift_reports_insert ON public.shift_reports;
CREATE POLICY shift_reports_insert ON public.shift_reports
  FOR INSERT TO authenticated
  WITH CHECK (
    public.rls_org_role(org_id) = 'owner'
    OR (
      public.rls_org_role(org_id) = 'maid'
      AND submitted_by = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS shift_reports_update ON public.shift_reports;
CREATE POLICY shift_reports_update ON public.shift_reports
  FOR UPDATE TO authenticated
  USING (public.rls_org_role(org_id) IN ('owner', 'manager'))
  WITH CHECK (public.rls_org_role(org_id) IN ('owner', 'manager'));

DROP POLICY IF EXISTS shift_reports_delete ON public.shift_reports;
CREATE POLICY shift_reports_delete ON public.shift_reports
  FOR DELETE TO authenticated
  USING (public.rls_org_role(org_id) = 'owner');

-- ============================================================================
-- 10. shift_report_items
-- ============================================================================
ALTER TABLE public.shift_report_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shift_report_items_select ON public.shift_report_items;
CREATE POLICY shift_report_items_select ON public.shift_report_items
  FOR SELECT TO authenticated
  USING (
    public.rls_org_role(org_id) IN ('owner', 'manager')
    OR (
      public.rls_org_role(org_id) = 'maid'
      AND EXISTS (
        SELECT 1
        FROM public.shift_reports sr
        WHERE sr.id = shift_report_items.shift_report_id
          AND sr.org_id = shift_report_items.org_id
          AND sr.submitted_by = (SELECT auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS shift_report_items_insert ON public.shift_report_items;
CREATE POLICY shift_report_items_insert ON public.shift_report_items
  FOR INSERT TO authenticated
  WITH CHECK (
    public.rls_org_role(org_id) = 'owner'
    OR (
      public.rls_org_role(org_id) = 'maid'
      AND EXISTS (
        SELECT 1
        FROM public.shift_reports sr
        WHERE sr.id = shift_report_items.shift_report_id
          AND sr.org_id = shift_report_items.org_id
          AND sr.submitted_by = (SELECT auth.uid())
      )
    )
  );

DROP POLICY IF EXISTS shift_report_items_delete ON public.shift_report_items;
CREATE POLICY shift_report_items_delete ON public.shift_report_items
  FOR DELETE TO authenticated
  USING (public.rls_org_role(org_id) = 'owner');

-- ============================================================================
-- 11. assets
-- Owner/Manager: CRUD | Maid/Technician: read
-- ============================================================================
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS assets_select ON public.assets;
CREATE POLICY assets_select ON public.assets
  FOR SELECT TO authenticated
  USING (public.rls_is_org_member(org_id));

DROP POLICY IF EXISTS assets_manage ON public.assets;
CREATE POLICY assets_manage ON public.assets
  FOR ALL TO authenticated
  USING (public.rls_org_role(org_id) IN ('owner', 'manager'))
  WITH CHECK (public.rls_org_role(org_id) IN ('owner', 'manager'));

-- ============================================================================
-- 12. tickets
-- Owner/Manager: CRUD | Maid: read + create | Technician: read + update
-- ============================================================================
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tickets_select ON public.tickets;
CREATE POLICY tickets_select ON public.tickets
  FOR SELECT TO authenticated
  USING (public.rls_is_org_member(org_id));

DROP POLICY IF EXISTS tickets_insert ON public.tickets;
CREATE POLICY tickets_insert ON public.tickets
  FOR INSERT TO authenticated
  WITH CHECK (
    public.rls_org_role(org_id) IN ('owner', 'manager', 'maid')
    AND reported_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS tickets_update ON public.tickets;
CREATE POLICY tickets_update ON public.tickets
  FOR UPDATE TO authenticated
  USING (public.rls_org_role(org_id) IN ('owner', 'manager', 'technician'))
  WITH CHECK (public.rls_org_role(org_id) IN ('owner', 'manager', 'technician'));

DROP POLICY IF EXISTS tickets_delete ON public.tickets;
CREATE POLICY tickets_delete ON public.tickets
  FOR DELETE TO authenticated
  USING (public.rls_org_role(org_id) = 'owner');

-- ============================================================================
-- 13. transactions
-- Owner/Manager: SELECT/INSERT/UPDATE | NO DELETE (Audit Trail AC 4.1)
-- Maid/Technician: no access
-- ============================================================================
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS transactions_select ON public.transactions;
CREATE POLICY transactions_select ON public.transactions
  FOR SELECT TO authenticated
  USING (public.rls_org_role(org_id) IN ('owner', 'manager'));

DROP POLICY IF EXISTS transactions_insert ON public.transactions;
CREATE POLICY transactions_insert ON public.transactions
  FOR INSERT TO authenticated
  WITH CHECK (
    public.rls_org_role(org_id) IN ('owner', 'manager')
    AND created_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS transactions_update ON public.transactions;
CREATE POLICY transactions_update ON public.transactions
  FOR UPDATE TO authenticated
  USING (public.rls_org_role(org_id) IN ('owner', 'manager'))
  WITH CHECK (public.rls_org_role(org_id) IN ('owner', 'manager'));

-- ============================================================================
-- 14. documents
-- Owner: full | Manager: SELECT/INSERT/UPDATE | Technician: manuals only | Maid: none
-- ============================================================================
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS documents_select ON public.documents;
CREATE POLICY documents_select ON public.documents
  FOR SELECT TO authenticated
  USING (
    public.rls_org_role(org_id) IN ('owner', 'manager')
    OR (
      public.rls_org_role(org_id) = 'technician'
      AND doc_type = 'manual'
    )
  );

DROP POLICY IF EXISTS documents_insert ON public.documents;
CREATE POLICY documents_insert ON public.documents
  FOR INSERT TO authenticated
  WITH CHECK (
    public.rls_org_role(org_id) IN ('owner', 'manager')
    AND uploaded_by = (SELECT auth.uid())
  );

DROP POLICY IF EXISTS documents_update ON public.documents;
CREATE POLICY documents_update ON public.documents
  FOR UPDATE TO authenticated
  USING (public.rls_org_role(org_id) IN ('owner', 'manager'))
  WITH CHECK (public.rls_org_role(org_id) IN ('owner', 'manager'));

DROP POLICY IF EXISTS documents_delete ON public.documents;
CREATE POLICY documents_delete ON public.documents
  FOR DELETE TO authenticated
  USING (public.rls_org_role(org_id) = 'owner');
