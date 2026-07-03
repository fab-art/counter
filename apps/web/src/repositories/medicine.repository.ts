import { supabase } from '@/lib/supabase';

export const medicineRepository = {
  async getMetrics(limit = 10) {
    const { data, error } = await supabase
      .from('medicine_metrics')
      .select('*')
      .order('utilization_count', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return data;
  }
};
