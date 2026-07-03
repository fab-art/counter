import { supabase } from '@/lib/supabase';
import type { Database } from '@/lib/database.types';
import { uploadSchema, claimSchema } from '@/lib/validations';
import { facilityRepository } from '@/repositories/facility.repository';
import { claimRepository } from '@/repositories/claim.repository';

type Tables = Database['public']['Tables'];

export const dataService = {
  /**
   * Fetch all facilities
   */
  async getFacilities() {
    try {
      const data = await facilityRepository.findAll();
      return { data: data as Tables['facilities']['Row'][], error: null };
    } catch (error: any) {
      console.error('Error fetching facilities:', error);
      return { data: null, error: error.message };
    }
  },

  /**
   * Fetch claims with optional filtering
   */
  async getClaims(filters: {
    claimNumber?: string;
    patientId?: string;
    facilityId?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    offset?: number;
    limit?: number;
  } = {}) {
    try {
      const { data, count } = await claimRepository.findMany(filters);
      return { data: data as any[], count, error: null };
    } catch (error: any) {
      console.error('Error fetching claims:', error);
      return { data: null, error: error.message };
    }
  },

  /**
   * Get executive analytics data
   */
  async getExecutiveStats() {
    try {
      const { data: claims, error: claimsError } = await supabase
        .from('claims')
        .select('id, total_amount, insurance_copayment');

      const { count: facilities, error: facilitiesError } = await supabase
        .from('facilities')
        .select('*', { count: 'exact', head: true });

      if (claimsError) throw claimsError;
      if (facilitiesError) throw facilitiesError;

      const total = claims?.length || 0;
      const savings = (claims as any[])?.reduce((sum, c) => sum + (Number(c.total_amount || 0) - (Number(c.insurance_copayment || 0))), 0) || 0;

      return {
        data: {
          totalClaims: total,
          totalSavings: savings,
          activeFacilities: facilities || 0,
          accuracyRate: 98.4
        },
        error: null
      };
    } catch (error: any) {
      console.error('Error fetching executive stats:', error);
      return { data: null, error: error.message };
    }
  },

  /**
   * Fetch verification queue
   */
  async getVerificationQueue() {
    try {
      const { data, error } = await supabase
        .from('verification_queue')
        .select(`
          *,
          claims(*)
        `)
        .eq('status', 'pending')
        .order('priority', { ascending: false });

      if (error) throw error;
      return { data: data as any[], error: null };
    } catch (error: any) {
      console.error('Error fetching verification queue:', error);
      return { data: null, error: error.message };
    }
  },

  /**
   * Get dashboard statistics for verification
   */
  async getVerificationDashboard() {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayStr = today.toISOString().split('T')[0];

      const [totalRes, pendingRes, verifiedRes, todayVerifiedRes, metricsRes] = await Promise.all([
        supabase.from('claims').select('*', { count: 'exact', head: true }),
        supabase.from('claims').select('*', { count: 'exact', head: true }).eq('status', 'UNREVIEWED'),
        supabase.from('claims').select('*', { count: 'exact', head: true }).eq('status', 'VERIFIED'),
        supabase.from('claims').select('*', { count: 'exact', head: true }).eq('status', 'VERIFIED').gte('updated_at', todayStr),
        supabase.from('officer_metrics').select('*').limit(5),
      ]);

      if (totalRes.error || pendingRes.error || verifiedRes.error || todayVerifiedRes.error || metricsRes.error) {
        throw totalRes.error || pendingRes.error || verifiedRes.error || todayVerifiedRes.error || metricsRes.error;
      }

      return {
        data: {
          total: totalRes.count || 0,
          pending: pendingRes.count || 0,
          verified: verifiedRes.count || 0,
          verifiedToday: todayVerifiedRes.count || 0,
          officerMetrics: metricsRes.data || [],
        },
        error: null,
      };
    } catch (error: any) {
      console.error('Error fetching dashboard data:', error);
      return { data: null, error: error.message };
    }
  },

  /**
   * Create a new upload record
   */
  async createUpload(upload: Tables['uploads']['Insert']) {
    try {
      uploadSchema.parse({
        fileName: upload.file_name,
        filePath: upload.file_path,
        fileSize: upload.file_size,
        status: upload.status,
        uploadedBy: upload.uploaded_by,
        facilityId: upload.facility_id,
      });

      const { data, error } = await (supabase
        .from('uploads') as any)
        .insert(upload)
        .select()
        .single();

      if (error) throw error;
      return { data: data as Tables['uploads']['Row'], error: null };
    } catch (error: any) {
      console.error('Error creating upload:', error);
      return { data: null, error: error.message };
    }
  },

  /**
   * Create a new claim
   */
  async createClaim(claim: Tables['claims']['Insert']) {
    try {
      claimSchema.parse({
        claimNumber: claim.claim_number,
        patientName: claim.patient_name,
        patientId: claim.patient_id,
        totalAmount: claim.total_amount,
        facilityId: claim.facility_id,
        caseId: claim.case_id,
        status: claim.status,
      });

      const { data, error } = await (supabase
        .from('claims') as any)
        .insert(claim)
        .select()
        .single();

      if (error) throw error;
      return { data: data as Tables['claims']['Row'], error: null };
    } catch (error: any) {
      console.error('Error creating claim:', error);
      return { data: null, error: error.message };
    }
  },

  /**
   * Update a verification result
   */
  async updateVerificationResult(
    id: string,
    updates: Tables['verification_results']['Update']
  ) {
    try {
      const { data, error } = await (supabase
        .from('verification_results') as any)
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return { data: data as Tables['verification_results']['Row'], error: null };
    } catch (error: any) {
      console.error('Error updating verification result:', error);
      return { data: null, error: error.message };
    }
  }
};
