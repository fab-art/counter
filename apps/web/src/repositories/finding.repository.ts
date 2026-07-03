import { supabase } from '@/lib/supabase';

export const findingRepository = {
  async findByClaimId(claimId: string) {
    const { data, error } = await supabase
      .from('findings')
      .select('*')
      .eq('claim_id', claimId);

    if (error) throw error;
    return data;
  },

  async create(finding: any) {
    const { data, error } = await supabase
      .from('findings')
      .insert({
        claim_id: finding.claimId,
        case_id: finding.caseId,
        category: finding.category,
        finding_type: finding.findingType,
        description: finding.description,
        adjustment_amount: finding.adjustmentAmount,
        severity: finding.severity,
        status: finding.status,
        created_by: finding.createdBy,
        metadata: finding.metadata
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  async delete(id: string) {
    const { error } = await supabase
      .from('findings')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return true;
  }
};
