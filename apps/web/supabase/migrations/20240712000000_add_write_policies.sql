-- Additional RLS Policies for Write Operations and Storage

-- Helper function to check if user has a specific role
CREATE OR REPLACE FUNCTION public.has_role(target_role text)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.user_roles ur
    JOIN public.roles r ON ur.role_id = r.id
    WHERE ur.user_id = auth.uid() AND r.name::text = target_role
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- FACILITIES: Authenticated users can view, only admins can manage
DO $$ BEGIN
  CREATE POLICY "Facilities are viewable by authenticated users" ON facilities
    FOR SELECT USING (auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can manage facilities" ON facilities
    FOR ALL USING (public.has_role('ADMIN'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- BRANCHES: Authenticated users can view, only admins can manage
DO $$ BEGIN
  CREATE POLICY "Branches are viewable by authenticated users" ON branches
    FOR SELECT USING (auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Admins can manage branches" ON branches
    FOR ALL USING (public.has_role('ADMIN'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- CASES: Authenticated users can insert, and update if they are the creator or assigned to it
DO $$ BEGIN
  CREATE POLICY "Authenticated users can insert cases" ON cases
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Creators and assignees can update cases" ON cases
    FOR UPDATE USING (
      auth.uid() = created_by_id OR
      auth.uid() = assigned_to_id OR
      public.has_role('ADMIN') OR
      public.has_role('MANAGER')
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- CLAIMS: Authenticated users can insert (via imports), and update (via verification)
DO $$ BEGIN
  CREATE POLICY "Authenticated users can insert claims" ON claims
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Authenticated users can update claims" ON claims
    FOR UPDATE USING (auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- FINDINGS: Authenticated users can insert, and update/delete if they created it
DO $$ BEGIN
  CREATE POLICY "Authenticated users can insert findings" ON findings
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Creators can update findings" ON findings
    FOR UPDATE USING (auth.uid() = created_by OR public.has_role('ADMIN'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Creators can delete findings" ON findings
    FOR DELETE USING (auth.uid() = created_by OR public.has_role('ADMIN'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- UPLOADS: Authenticated users can manage their own uploads
DO $$ BEGIN
  CREATE POLICY "Users can view own uploads" ON uploads
    FOR SELECT USING (auth.uid() = uploaded_by OR public.has_role('ADMIN'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Users can insert own uploads" ON uploads
    FOR INSERT WITH CHECK (auth.uid() = uploaded_by);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- AUDIT LOGS: Authenticated users can insert audit logs
DO $$ BEGIN
  CREATE POLICY "Authenticated users can insert audit logs" ON audit_logs
    FOR INSERT WITH CHECK (auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- STORAGE: Policies for 'uploads' bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('uploads', 'uploads', false)
ON CONFLICT (id) DO NOTHING;

DO $$ BEGIN
  CREATE POLICY "Authenticated users can upload files" ON storage.objects
    FOR INSERT WITH CHECK (bucket_id = 'uploads' AND auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY "Authenticated users can view uploaded files" ON storage.objects
    FOR SELECT USING (bucket_id = 'uploads' AND auth.role() = 'authenticated');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
