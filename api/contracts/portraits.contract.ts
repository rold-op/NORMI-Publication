import type { Department } from './students.contract';

export interface PortraitUploadResponse {
  record_id: string;
  student_id: string;
  department: Department;
  year_level: string;
  photo_url: string;
  photo_size_kb: number;
  original_size_kb: number;
  dimensions: {
    width: number;
    height: number;
  };
}

export interface PortraitStorageQuotaDTO {
  total_portraits: number;
  total_size_kb: number;
  quota_limit_mb: number;
  average_kb: number;
}
