export type ClaimItemType = 'yearbook' | 'school_papers' | 'both';
export type ClaimVerificationMethod = 'rfid_tap' | 'manual_search';

export interface ClaimingLogDTO {
  id: string;
  student_id: string;
  record_id: string | null;
  institutional_student_id: string;
  student_full_name: string;
  department: string;
  course_or_strand: string | null;
  school_year: string | null;
  item_type: ClaimItemType;
  verification_method: ClaimVerificationMethod;
  approved_by_staff_id: string | null;
  approved_by_name: string;
  remarks: string | null;
  claimed_at: string;
}

export interface CreateClaimPayload {
  student_id: string;
  record_id?: string | null;
  institutional_student_id: string;
  student_full_name: string;
  department: string;
  course_or_strand?: string | null;
  school_year?: string | null;
  item_type: ClaimItemType;
  verification_method: ClaimVerificationMethod;
  approved_by_staff_id?: string | null;
  approved_by_name: string;
  remarks?: string | null;
}
