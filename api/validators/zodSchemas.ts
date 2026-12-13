import { z } from 'zod';
import {
  DEPARTMENT_YEAR_LEVELS,
  formatPhoneNumber,
  getAvailableBaseSections,
  getAvailableCourses,
  getAvailableSections,
  getAvailableStrands,
  MASTER_SECTIONS,
  normalizeMiddleInitial,
  type Department,
} from '../contracts/students.contract';

export const masterSectionSchema = z.enum(MASTER_SECTIONS);
export const genderSchema = z.enum(['Male', 'Female']).optional().nullable();
export const sectionSchema = z.string().trim().max(100).optional().nullable();

export const departmentSchema = z.enum([
  'Kinder',
  'Elementary',
  'Junior High',
  'Senior High',
  'College',
  'Masteral',
]);

export const schoolYearSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{4}$/, 'School year must follow YYYY-YYYY format (e.g., 2025-2026)')
  .optional()
  .or(z.literal(''))
  .nullable();

export const phoneSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((val) => (val ? formatPhoneNumber(val) : ''));

export const middleInitialSchema = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((val) => normalizeMiddleInitial(val));

function validateDepartmentYearLevel(department: Department, yearLevel: string): boolean {
  const validLevels = DEPARTMENT_YEAR_LEVELS[department];
  return validLevels.includes(yearLevel);
}

function validateAcademicHierarchy(
  department?: Department,
  yearLevel?: string,
  courseOrStrand?: string | null,
  section?: string | null
): { ok: true } | { ok: false; path: string[]; message: string } {
  if (!department || !yearLevel) return { ok: true };

  if (department === 'Junior High' && section) {
    const validBase = getAvailableBaseSections('Junior High');
    const validFull = getAvailableSections('Junior High', yearLevel);
    if (!validBase.includes(section) && !validFull.includes(section)) {
      return {
        ok: false,
        path: ['section'],
        message: `Section must be one of the ${yearLevel} sections (${validBase.join(', ')})`,
      };
    }
  }

  if (department === 'Senior High') {
    if (courseOrStrand) {
      const validStrands = getAvailableStrands(yearLevel);
      if (!validStrands.includes(courseOrStrand)) {
        return {
          ok: false,
          path: ['course_or_strand'],
          message: `Strand must be valid for ${yearLevel} (${validStrands.join(', ')})`,
        };
      }
    }
    if (section) {
      const validBase = getAvailableBaseSections('Senior High');
      const validFull = getAvailableSections('Senior High', yearLevel, courseOrStrand || undefined);
      if (!validBase.includes(section) && !validFull.includes(section)) {
        return {
          ok: false,
          path: ['section'],
          message: `Section must be one of ${validBase.join(', ')} for ${yearLevel}`,
        };
      }
    }
  }

  if ((department === 'College' || department === 'Masteral') && courseOrStrand) {
    const validCourses = getAvailableCourses(department);
    if (!validCourses.includes(courseOrStrand)) {
      return {
        ok: false,
        path: ['course_or_strand'],
        message: `Course must be a valid ${department} degree program`,
      };
    }
  }

  return { ok: true };
}

export const createStudentSchema = z
  .object({
    first_name: z.string().trim().min(1, 'First name is required').max(100),
    middle_initial: middleInitialSchema,
    last_name: z.string().trim().min(1, 'Last name is required').max(100),
    gender: genderSchema,
    address: z.string().trim().min(3, 'Address is required'),
    phone_number: phoneSchema,
    department: departmentSchema,
    department_student_id: z.string().trim().min(2, 'Department Student ID is required').max(50),
    course_or_strand: z.string().trim().max(150).optional().nullable(),
    section: sectionSchema,
    year_level: z.string().trim().min(1, 'Year level is required').max(50),
    school_year_graduated: schoolYearSchema,
  })
  .superRefine((data, ctx) => {
    if (!validateDepartmentYearLevel(data.department, data.year_level)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Year level does not belong to the selected department',
        path: ['year_level'],
      });
      return;
    }
    const hierarchy = validateAcademicHierarchy(
      data.department,
      data.year_level,
      data.course_or_strand,
      data.section
    );
    if (!hierarchy.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: hierarchy.message,
        path: hierarchy.path,
      });
    }
  });

export const updateStudentSchema = z
  .object({
    first_name: z.string().trim().min(1).max(100),
    middle_initial: middleInitialSchema,
    last_name: z.string().trim().min(1).max(100),
    gender: genderSchema,
    address: z.string().trim().min(3),
    phone_number: phoneSchema,
    record_id: z.string().uuid().optional(),
    department: departmentSchema.optional(),
    department_student_id: z.string().trim().min(2).max(50).optional(),
    course_or_strand: z.string().trim().max(150).optional().nullable(),
    section: sectionSchema,
    year_level: z.string().trim().min(1).max(50).optional(),
    school_year_graduated: schoolYearSchema,
  })
  .superRefine((data, ctx) => {
    if (data.department && data.year_level) {
      if (!validateDepartmentYearLevel(data.department, data.year_level)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Year level does not belong to the selected department',
          path: ['year_level'],
        });
        return;
      }
      const hierarchy = validateAcademicHierarchy(
        data.department,
        data.year_level,
        data.course_or_strand,
        data.section
      );
      if (!hierarchy.ok) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: hierarchy.message,
          path: hierarchy.path,
        });
      }
    }
  });

export const addAcademicLevelSchema = z
  .object({
    department: departmentSchema,
    department_student_id: z.string().trim().min(2, 'Department Student ID is required').max(50),
    course_or_strand: z.string().trim().max(150).optional().nullable(),
    section: sectionSchema,
    year_level: z.string().trim().min(1, 'Year level is required').max(50),
    school_year_graduated: schoolYearSchema,
  })
  .superRefine((data, ctx) => {
    if (!validateDepartmentYearLevel(data.department, data.year_level)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Year level does not belong to the selected department',
        path: ['year_level'],
      });
      return;
    }
    const hierarchy = validateAcademicHierarchy(
      data.department,
      data.year_level,
      data.course_or_strand,
      data.section
    );
    if (!hierarchy.ok) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: hierarchy.message,
        path: hierarchy.path,
      });
    }
  });

export const csvExportQuerySchema = z.object({
  mode: z.enum(['complete', 'filtered']).default('complete'),
  level: z
    .enum(['ALL', 'Kinder', 'Elementary', 'Junior High', 'Senior High', 'College', 'Masteral'])
    .default('ALL'),
  collegeDepartment: z.string().trim().max(150).default('ALL'),
  course: z.string().trim().max(180).default('ALL'),
  strand: z.string().trim().max(80).default('ALL'),
  gradeYearLevel: z.string().trim().max(50).default('ALL'),
  section: z.string().trim().max(100).default('ALL'),
  listType: z.enum(['all', 'graduating']).default('all'),
  schoolYear: z.string().trim().max(30).default('ALL'),
});

export const csvImportRowSchema = z.object({
  first_name: z.string().trim().min(1, 'First name is required').max(100),
  middle_initial: middleInitialSchema,
  last_name: z.string().trim().min(1, 'Last name is required').max(100),
  gender: genderSchema,
  address: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : 'Cabadbaran City, Agusan del Norte')),
  phone_number: phoneSchema,
  department: departmentSchema,
  department_student_id: z.string().trim().min(2, 'Student ID is required').max(50),
  course_or_strand: z.string().trim().max(150).optional().nullable(),
  section: sectionSchema,
  year_level: z.string().trim().min(1, 'Year level is required').max(50),
  school_year_graduated: schoolYearSchema,
});

export const csvImportCommitSchema = z.object({
  rows: z.array(csvImportRowSchema).min(1, 'At least one student row is required'),
});

export const createYearbookSchema = z.object({
  school_year: z.string().trim().regex(/^\d{4}-\d{4}$/, 'Batch SY must follow YYYY-YYYY'),
  title: z.string().trim().min(2, 'Yearbook title is required').max(200),
  theme: z.string().trim().max(250).optional().nullable(),
  scope: z.string().trim().min(2).max(100),
  status: z.enum(['Drafting', 'Layout Review', 'For Printing', 'Published']),
  pages: z.coerce.number().int().min(1, 'Page count must be greater than 0'),
  editor_in_chief: z.string().trim().min(2, 'Editor-in-Chief is required').max(150),
  cover_photo_url: z.string().trim().max(2_000_000).optional().nullable(),
});

export const updateYearbookSchema = createYearbookSchema.partial();

export const createSchoolPaperSchema = z.object({
  volume_issue: z.string().trim().min(2, 'Volume & Issue is required').max(60),
  school_year: z.string().trim().regex(/^\d{4}-\d{4}$/, 'School Year must follow YYYY-YYYY'),
  title: z.string().trim().min(2, 'Edition title is required').max(200),
  headline: z.string().trim().min(2, 'Cover headline is required').max(300),
  category: z.enum([
    'Campus Newspaper',
    'Literary Folio',
    'Official Magazine',
    'Special Supplement',
  ]),
  pages: z.coerce.number().int().min(1, 'Pages must be at least 1'),
  release_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Release date must be YYYY-MM-DD')
    .optional()
    .or(z.literal(''))
    .nullable(),
  managing_editor: z.string().trim().min(2, 'Managing Editor is required').max(150),
  status: z.enum(['Layouting', 'Copyediting', 'Published']),
  cover_photo_url: z.string().trim().max(2_000_000).optional().nullable(),
});

export const updateSchoolPaperSchema = createSchoolPaperSchema.partial();

export const createBoardMemberSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(150),
  staff_id: z.string().trim().min(3, 'Institutional ID is required').max(50),
  email: z.string().trim().email('Valid institutional email is required').max(200),
  role: z.string().trim().min(2, 'Editorial role is required').max(100),
  division: z.enum([
    'Faculty Oversight',
    'Executive Board',
    'Photojournalism & Archive',
    'Layout & Production',
  ]),
  term_sy: z.string().trim().regex(/^\d{4}-\d{4}$/, 'Term SY must follow YYYY-YYYY'),
  status: z.enum(['Active', 'Suspended']),
  can_import_csv: z.boolean(),
  can_upload_photos: z.boolean(),
  can_publish_editions: z.boolean(),
  is_admin: z.boolean(),
});

export const updateBoardMemberSchema = createBoardMemberSchema.partial();
