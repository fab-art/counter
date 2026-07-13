import * as XLSX from 'xlsx';
import { supabase } from '@/lib/supabase';
import { claimRepository } from '@/repositories/claim.repository';

export interface ImportResult {
  total: number;
  success: number;
  errors: Array<{ row: number; message: string }>;
}

export const importService = {
  /**
   * Processes an Excel or CSV file for claim imports
   */
  async processImport(file: File, caseId: string, userId: string): Promise<ImportResult> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = async (e) => {
        try {
          const data = e.target?.result;
          const workbook = XLSX.read(data, { type: 'binary' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const json: any[] = XLSX.utils.sheet_to_json(worksheet);

          const results: ImportResult = {
            total: json.length,
            success: 0,
            errors: []
          };

          // Upload file to Supabase Storage
          const fileExt = file.name.split('.').pop();
          const fileName = `${Math.random()}-${Date.now()}.${fileExt}`;
          const filePath = `imports/${userId}/${fileName}`;

          const { error: uploadError } = await supabase.storage
            .from('uploads')
            .upload(filePath, file);

          if (uploadError) {
            throw new Error(`File upload failed: ${uploadError.message}`);
          }

          // Record import start
          const { data: importRec } = await supabase
            .from('imports')
            .insert({
              file_name: file.name,
              total_records: json.length,
              created_by: userId,
              status: 'PROCESSING'
            } as any)
            .select()
            .single();

          // Record in uploads table as well
          await supabase.from('uploads').insert({
            file_name: file.name,
            file_path: filePath,
            file_size: file.size,
            status: 'COMPLETED',
            uploaded_by: userId
          } as any);

          const claimsToInsert: any[] = [];
          const importErrors: any[] = [];

          // Pre-fetch existing claim numbers to check for duplicates in batch
          const claimNumbers = json.map(row => String(row.claim_number)).filter(Boolean);
          const { data: existingClaims } = await supabase
            .from('claims')
            .select('claim_number')
            .in('claim_number', claimNumbers);

          const existingClaimNumbers = new Set(existingClaims?.map(c => c.claim_number) || []);

          for (let i = 0; i < json.length; i++) {
            const row = json[i];
            try {
              // Basic validation
              if (!row.claim_number || !row.patient_name || !row.total_amount) {
                throw new Error('Missing mandatory fields');
              }

              if (existingClaimNumbers.has(String(row.claim_number))) {
                throw new Error(`Duplicate claim number: ${row.claim_number}`);
              }

              // Transform row to claim schema
              claimsToInsert.push({
                case_id: caseId,
                claim_number: String(row.claim_number),
                patient_name: row.patient_name,
                patient_id: String(row.patient_id || 'UNKNOWN'),
                total_amount: Number(row.total_amount),
                insurance_copayment: Number(row.insurance_amount || (row.total_amount * 0.85)),
                status: 'UNREVIEWED',
                facility_id: row.facility_id,
                dispensing_date: row.date ? new Date(row.date).toISOString().split('T')[0] : null,
              });

            } catch (err: any) {
              results.errors.push({ row: i + 2, message: err.message });

              if (importRec) {
                importErrors.push({
                  import_id: (importRec as any).id,
                  row_number: i + 2,
                  error_message: err.message,
                  raw_data: row
                });
              }
            }
          }

          // Batch insert claims
          if (claimsToInsert.length > 0) {
            const { error: insertError } = await supabase
              .from('claims')
              .insert(claimsToInsert);

            if (insertError) {
              throw insertError;
            }
            results.success = claimsToInsert.length;
          }

          // Batch insert errors
          if (importErrors.length > 0) {
            await supabase.from('import_errors').insert(importErrors);
          }

          // Update import completion
          if (importRec) {
            await supabase.from('imports').update({
                status: results.errors.length === 0 ? 'COMPLETED' : 'COMPLETED_WITH_ERRORS',
                processed_records: results.success,
                error_count: results.errors.length,
                completed_at: new Date().toISOString()
            } as any).eq('id', (importRec as any).id);
          }

          resolve(results);

        } catch (err) {
          reject(err);
        }
      };

      reader.onerror = (err) => reject(err);
      reader.readAsBinaryString(file);
    });
  }
};
