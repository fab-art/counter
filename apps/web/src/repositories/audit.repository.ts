import { supabase } from '@/lib/supabase';

export const auditRepository = {
  async findMany(limit = 50) {
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*, users(full_name)')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return data;
  },

  async create(entry: any) {
    const { data, error } = await supabase
      .from('audit_logs')
      .insert(entry)
      .select()
      .single();

    if (error) throw error;
    return data;
  }
};
