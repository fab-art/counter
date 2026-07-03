import { supabase } from '@/lib/supabase';

export const facilityRepository = {
  async findAll() {
    const { data, error } = await supabase
      .from('facilities')
      .select('*')
      .order('name');

    if (error) throw error;
    return data;
  },

  async findById(id: string) {
    const { data, error } = await supabase
      .from('facilities')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  },

  async getMetrics() {
    const { data, error } = await supabase
      .from('facility_metrics')
      .select('*, facilities(name)');

    if (error) throw error;
    return data;
  }
};
