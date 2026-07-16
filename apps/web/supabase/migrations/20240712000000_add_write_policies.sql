-- Migration: Add Write Policies for Row Level Security
-- Date: 2024-07-12
-- Scope: Comprehensive write permission control for core ERP tables

-- 1. CASES
CREATE POLICY "Authenticated users can insert cases" ON cases
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can update cases" ON cases
  FOR UPDATE USING (auth.role() = 'authenticated');

-- 2. CLAIMS
CREATE POLICY "Authenticated users can insert claims" ON claims
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can update claims" ON claims
  FOR UPDATE USING (auth.role() = 'authenticated');

-- 3. FINDINGS
CREATE POLICY "Authenticated users can insert findings" ON findings
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can update findings" ON findings
  FOR UPDATE USING (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can delete findings" ON findings
  FOR DELETE USING (auth.role() = 'authenticated');

-- 4. UPLOADS
CREATE POLICY "Authenticated users can insert uploads" ON uploads
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can update uploads" ON uploads
  FOR UPDATE USING (auth.role() = 'authenticated');

-- 5. AUDIT LOGS
CREATE POLICY "Authenticated users can insert audit logs" ON audit_logs
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- 6. NOTIFICATIONS
CREATE POLICY "Authenticated users can insert notifications" ON notifications
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- 7. SYSTEM SETTINGS
-- Only admins can manage settings
CREATE POLICY "Admins can view settings" ON system_settings
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM user_roles ur
      JOIN roles r ON ur.role_id = r.id
      WHERE ur.user_id = auth.uid() AND r.name = 'ADMIN'
    )
  );

CREATE POLICY "Admins can update settings" ON system_settings
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM user_roles ur
      JOIN roles r ON ur.role_id = r.id
      WHERE ur.user_id = auth.uid() AND r.name = 'ADMIN'
    )
  );
