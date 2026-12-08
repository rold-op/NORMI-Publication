export type Department =
  | 'Kinder'
  | 'Elementary'
  | 'Junior High'
  | 'Senior High'
  | 'College'
  | 'Masteral';

export const DEPARTMENT_ORDER: readonly Department[] = [
  'Kinder',
  'Elementary',
  'Junior High',
  'Senior High',
  'College',
  'Masteral',
] as const;

export const GRADUATING_TIER_MAP: Record<Department, string> = {
  Kinder: 'Kinder',
  Elementary: 'Grade 6',
  'Junior High': 'Grade 10',
  'Senior High': 'Grade 12',
  College: '4th Year',
  Masteral: 'Masteral',
};

export const DEPARTMENT_YEAR_LEVELS: Record<Department, readonly string[]> = {
  Kinder: ['Kinder'],
  Elementary: ['Grade 1', 'Grade 2', 'Grade 3', 'Grade 4', 'Grade 5', 'Grade 6'],
  'Junior High': ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10'],
  'Senior High': ['Grade 11', 'Grade 12'],
  College: ['1st Year', '2nd Year', '3rd Year', '4th Year'],
  Masteral: ['Masteral'],
};

// ============================================================================
// Standardized Alphabetically Sorted Academic Hierarchy (A-Z)
// ============================================================================

export const MASTER_SECTIONS = [
  'A',
  'B',
  'C',
  'Beige',
  'Blue',
  'Green',
  'Red',
  'Yellow',
] as const;

export type MasterSection = (typeof MASTER_SECTIONS)[number];

export const JHS_SECTION_COLORS = ['Beige', 'Blue', 'Green', 'Red', 'Yellow'] as const;

export const JHS_GRADE_SECTIONS: Record<string, readonly string[]> = {
  'Grade 7': JHS_SECTION_COLORS.map((c) => `Grade 7 - ${c}`),
  'Grade 8': JHS_SECTION_COLORS.map((c) => `Grade 8 - ${c}`),
  'Grade 9': JHS_SECTION_COLORS.map((c) => `Grade 9 - ${c}`),
  'Grade 10': JHS_SECTION_COLORS.map((c) => `Grade 10 - ${c}`),
};

export const SHS_STRANDS_BY_GRADE: Record<'Grade 11' | 'Grade 12', readonly string[]> = {
  'Grade 11': ['ASSH', 'B.E', 'H.T', 'ICT', 'STEM'],
  'Grade 12': ['ABM', 'GAS', 'H.E', 'HUMSS', 'ICT', 'STEM'],
};

export const SHS_SECTION_LETTERS = ['A', 'B', 'C'] as const;

export const SHS_SECTIONS_BY_GRADE: Record<'Grade 11' | 'Grade 12', readonly string[]> = {
  'Grade 11': SHS_STRANDS_BY_GRADE['Grade 11'].flatMap((strand) =>
    SHS_SECTION_LETTERS.map((letter) => `${strand} - ${letter}`)
  ),
  'Grade 12': SHS_STRANDS_BY_GRADE['Grade 12'].flatMap((strand) =>
    SHS_SECTION_LETTERS.map((letter) => `${strand} - ${letter}`)
  ),
};

export const COLLEGE_COURSES: readonly string[] = [
  'BS Business Administration - Major in Financial Management',
  'BS Business Administration - Major in Human Resource Development Management',
  'BS Business Administration - Marketing Management',
  'BS Criminology',
  'BS Elementary Education',
  'BS Hospitality Management',
  'BS Information Technology',
  'BS Secondary Education - Major in English',
  'BS Secondary Education - Major in Filipino',
  'BS Secondary Education - Major in Mathematics',
] as const;

export const GRADUATE_COURSES: readonly string[] = ['MAEd - Educational Management'] as const;

export const COLLEGE_AND_GRADUATE_COURSES: readonly string[] = [
  ...COLLEGE_COURSES,
  ...GRADUATE_COURSES,
];

export function getAvailableStrands(yearLevel?: string): string[] {
  if (yearLevel === 'Grade 11') return [...SHS_STRANDS_BY_GRADE['Grade 11']];
  if (yearLevel === 'Grade 12') return [...SHS_STRANDS_BY_GRADE['Grade 12']];
  return Array.from(
    new Set([...SHS_STRANDS_BY_GRADE['Grade 11'], ...SHS_STRANDS_BY_GRADE['Grade 12']])
  ).sort((a, b) => a.localeCompare(b));
}

export const COLLEGE_DEPARTMENTS: Record<string, readonly string[]> = {
  'College of Business Administration': [
    'BS Business Administration - Major in Financial Management',
    'BS Business Administration - Major in Human Resource Development Management',
    'BS Business Administration - Marketing Management',
  ],
  'College of Criminology': ['BS Criminology'],
  'College of Education': [
    'BS Elementary Education',
    'BS Secondary Education - Major in English',
    'BS Secondary Education - Major in Filipino',
    'BS Secondary Education - Major in Mathematics',
  ],
  'College of Hospitality Management': ['BS Hospitality Management'],
  'College of Information Technology': ['BS Information Technology'],
};

export const COLLEGE_DEPARTMENT_NAMES: readonly string[] = Object.keys(COLLEGE_DEPARTMENTS).sort(
  (a, b) => a.localeCompare(b)
);

export function getCollegeCoursesByDepartment(collegeDept?: string): string[] {
  if (collegeDept && collegeDept !== 'ALL' && COLLEGE_DEPARTMENTS[collegeDept]) {
    return [...COLLEGE_DEPARTMENTS[collegeDept]];
  }
  return [...COLLEGE_COURSES];
}

export function getCollegeDepartmentForCourse(course?: string | null): string | null {
  if (!course) return null;
  for (const [deptName, courses] of Object.entries(COLLEGE_DEPARTMENTS)) {
    if (courses.includes(course)) return deptName;
  }
  return null;
}

export type CsvExportMode = 'complete' | 'filtered';
export type CsvExportListType = 'all' | 'graduating';

export interface CsvExportOptions {
  mode: CsvExportMode;
  level: Department | 'ALL';
  collegeDepartment: string; // 'ALL' or key of COLLEGE_DEPARTMENTS
  course: string; // 'ALL' or specific course
  strand: string; // 'ALL' or specific SHS strand
  gradeYearLevel: string; // 'ALL' or specific year_level
  section: string; // 'ALL' or master section / section string
  listType: CsvExportListType;
  schoolYear: string; // 'ALL' | 'IN_PROGRESS' | 'YYYY-YYYY'
}

export function filterRecordsForCsvExport(
  students: StudentWithRecordsDTO[],
  options: CsvExportOptions
): Array<{ student: StudentWithRecordsDTO; record: AcademicRecordDTO }> {
  const flat = students.flatMap((student) =>
    student.records.map((record) => ({ student, record }))
  );

  return flat.filter(({ record }) => {
    if (options.listType === 'graduating' && !isGraduatingTier(record.department, record.year_level)) {
      return false;
    }

    if (options.schoolYear === 'IN_PROGRESS' && record.school_year_graduated) {
      return false;
    }
    if (
      options.schoolYear !== 'ALL' &&
      options.schoolYear !== 'IN_PROGRESS' &&
      record.school_year_graduated !== options.schoolYear
    ) {
      return false;
    }

    if (options.mode === 'complete') {
      return true;
    }

    if (options.level !== 'ALL' && record.department !== options.level) {
      return false;
    }

    if (options.gradeYearLevel !== 'ALL' && record.year_level !== options.gradeYearLevel) {
      return false;
    }

    if (options.level === 'College') {
      if (options.collegeDepartment !== 'ALL') {
        const deptCourses = COLLEGE_DEPARTMENTS[options.collegeDepartment] ?? [];
        if (!record.course_or_strand || !deptCourses.includes(record.course_or_strand)) {
          return false;
        }
      }
      if (options.course !== 'ALL' && (record.course_or_strand ?? '') !== options.course) {
        return false;
      }
    } else if (options.level === 'Masteral') {
      if (options.course !== 'ALL' && (record.course_or_strand ?? '') !== options.course) {
        return false;
      }
    } else if (options.level === 'Senior High') {
      if (
        options.strand !== 'ALL' &&
        (record.course_or_strand ?? '') !== options.strand &&
        !(record.section ?? '').startsWith(`${options.strand} - `)
      ) {
        return false;
      }
      if (!matchesSectionFilter(record.section, options.section)) {
        return false;
      }
    } else if (options.level === 'Junior High' || options.level === 'Elementary') {
      if (!matchesSectionFilter(record.section, options.section)) {
        return false;
      }
    } else if (options.level === 'ALL') {
      if (!matchesSectionFilter(record.section, options.section)) {
        return false;
      }
    }

    return true;
  });
}

function slugSegment(val: string): string {
  return val
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

const COLLEGE_DEPT_ABBR: Record<string, string> = {
  'College of Business Administration': 'CBA',
  'College of Criminology': 'CCrim',
  'College of Education': 'CoEd',
  'College of Hospitality Management': 'CHM',
  'College of Information Technology': 'CIT',
};

export function buildExportCsvFilename(options: CsvExportOptions, date = new Date()): string {
  const dateStamp = date.toISOString().slice(0, 10);
  const listSuffix =
    options.listType === 'graduating' ? 'Candidates_For_Graduation' : 'Students';

  if (options.mode === 'complete') {
    const base =
      options.listType === 'graduating'
        ? 'Complete_Graduating_Masterlist'
        : 'Complete_Student_Masterlist';
    const syPart =
      options.schoolYear !== 'ALL' ? `_${slugSegment(options.schoolYear)}` : '';
    return `${base}${syPart}_${dateStamp}.csv`;
  }

  const parts: string[] = [];

  if (options.level === 'College') {
    if (options.collegeDepartment !== 'ALL') {
      parts.push(COLLEGE_DEPT_ABBR[options.collegeDepartment] ?? slugSegment(options.collegeDepartment));
    } else {
      parts.push('College');
    }
    if (options.course !== 'ALL') parts.push(slugSegment(options.course));
    if (options.gradeYearLevel !== 'ALL') parts.push(slugSegment(options.gradeYearLevel));
  } else if (options.level === 'Senior High') {
    parts.push('SHS');
    if (options.gradeYearLevel !== 'ALL') parts.push(slugSegment(options.gradeYearLevel));
    if (options.strand !== 'ALL') parts.push(slugSegment(options.strand));
    if (options.section !== 'ALL') parts.push(`Section_${slugSegment(options.section)}`);
  } else if (options.level === 'Junior High' || options.level === 'Elementary') {
    if (options.gradeYearLevel !== 'ALL') {
      parts.push(slugSegment(options.gradeYearLevel));
    } else {
      parts.push(slugSegment(options.level));
    }
    if (options.section !== 'ALL') parts.push(`Section_${slugSegment(options.section)}`);
  } else if (options.level !== 'ALL') {
    parts.push(slugSegment(options.level));
    if (options.course !== 'ALL') parts.push(slugSegment(options.course));
  } else {
    parts.push('Filtered');
  }

  parts.push(listSuffix);
  if (options.schoolYear !== 'ALL') parts.push(slugSegment(options.schoolYear));
  parts.push(dateStamp);

  return `${parts.filter(Boolean).join('_')}.csv`;
}

export function getAvailableCourses(department?: Department | 'ALL'): string[] {
  if (department === 'College') return [...COLLEGE_COURSES];
  if (department === 'Masteral') return [...GRADUATE_COURSES];
  return [...COLLEGE_AND_GRADUATE_COURSES];
}

export function getAvailableBaseSections(department?: Department | 'ALL'): string[] {
  if (department === 'Junior High') return [...JHS_SECTION_COLORS];
  if (department === 'Senior High') return [...SHS_SECTION_LETTERS];
  if (
    department === 'Kinder' ||
    department === 'Elementary' ||
    department === 'College' ||
    department === 'Masteral'
  ) {
    return [];
  }
  return [...MASTER_SECTIONS];
}

export function matchesSectionFilter(recordSection: string | null | undefined, filterSection: string): boolean {
  if (!filterSection || filterSection === 'ALL') return true;
  if (!recordSection) return false;
  return recordSection === filterSection || recordSection.endsWith(` - ${filterSection}`);
}

export function getAvailableSections(
  department?: Department | 'ALL',
  yearLevel?: string,
  strand?: string
): string[] {
  const activeStrand = strand && strand !== 'ALL' ? strand : undefined;
  const activeYear = yearLevel && yearLevel !== 'ALL' ? yearLevel : undefined;

  if (department === 'Junior High') {
    if (activeYear && JHS_GRADE_SECTIONS[activeYear]) {
      return [...JHS_GRADE_SECTIONS[activeYear]];
    }
    return [
      ...JHS_GRADE_SECTIONS['Grade 7'],
      ...JHS_GRADE_SECTIONS['Grade 8'],
      ...JHS_GRADE_SECTIONS['Grade 9'],
      ...JHS_GRADE_SECTIONS['Grade 10'],
    ];
  }

  if (department === 'Senior High') {
    if (activeYear === 'Grade 11' || activeYear === 'Grade 12') {
      const list = SHS_SECTIONS_BY_GRADE[activeYear];
      return activeStrand
        ? list.filter((sec) => sec.startsWith(`${activeStrand} - `))
        : [...list];
    }
    const allShs = Array.from(
      new Set([...SHS_SECTIONS_BY_GRADE['Grade 11'], ...SHS_SECTIONS_BY_GRADE['Grade 12']])
    ).sort((a, b) => a.localeCompare(b));
    return activeStrand ? allShs.filter((sec) => sec.startsWith(`${activeStrand} - `)) : allShs;
  }

  if (department === 'Kinder' || department === 'Elementary' || department === 'College' || department === 'Masteral') {
    return [];
  }

  // ALL departments: return all JHS + SHS sections in clean grouped A-Z order
  const allShs = Array.from(
    new Set([...SHS_SECTIONS_BY_GRADE['Grade 11'], ...SHS_SECTIONS_BY_GRADE['Grade 12']])
  ).sort((a, b) => a.localeCompare(b));

  if (activeStrand) {
    return allShs.filter((sec) => sec.startsWith(`${activeStrand} - `));
  }

  if (activeYear && JHS_GRADE_SECTIONS[activeYear]) {
    return [...JHS_GRADE_SECTIONS[activeYear]];
  }
  if (activeYear === 'Grade 11' || activeYear === 'Grade 12') {
    return [...SHS_SECTIONS_BY_GRADE[activeYear]];
  }

  return [
    ...JHS_GRADE_SECTIONS['Grade 7'],
    ...JHS_GRADE_SECTIONS['Grade 8'],
    ...JHS_GRADE_SECTIONS['Grade 9'],
    ...JHS_GRADE_SECTIONS['Grade 10'],
    ...allShs,
  ];
}

export const ALUMNI_ARCHIVE_DEPARTMENTS: readonly Department[] = [
  'Elementary',
  'Junior High',
  'Senior High',
  'College',
] as const;

export function isGraduatingTier(department: Department, yearLevel: string): boolean {
  return GRADUATING_TIER_MAP[department] === yearLevel;
}

export function isVerifiedAlumniArchiveRecord(record: AcademicRecordDTO): boolean {
  return (
    record.is_verified === true &&
    Boolean(record.photo_url && record.photo_url.trim().length > 0) &&
    ALUMNI_ARCHIVE_DEPARTMENTS.includes(record.department)
  );
}

export function getNextDepartment(department: Department): Department {
  const idx = DEPARTMENT_ORDER.indexOf(department);
  if (idx === -1 || idx >= DEPARTMENT_ORDER.length - 1) return 'Masteral';
  return DEPARTMENT_ORDER[idx + 1];
}

export function normalizeMiddleInitial(raw: string | null | undefined): string {
  const cleaned = (raw ?? '').trim().replace(/\.+$/, '');
  if (!cleaned) return '';
  return `${cleaned.charAt(0).toUpperCase()}.`;
}

export function formatPhoneNumber(raw: string | null | undefined): string {
  const digits = (raw ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 11 && digits.startsWith('09')) {
    return `${digits.slice(0, 4)}-${digits.slice(4, 7)}-${digits.slice(7, 11)}`;
  }
  if (digits.length === 10 && digits.startsWith('9')) {
    return `0${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
  }
  return (raw ?? '').trim();
}

export interface StudentDTO {
  id: string;
  first_name: string;
  middle_initial: string | null;
  last_name: string;
  gender?: string | null;
  address: string;
  phone_number: string | null;
  rfid_uid?: string | null;
  yearbook_claimed?: boolean;
  school_papers_claimed?: boolean;
  created_at: string;
  updated_at: string;
}

export interface AcademicRecordDTO {
  id: string;
  student_id: string;
  department: Department;
  department_student_id: string;
  course_or_strand: string | null;
  section?: string | null;
  year_level: string;
  school_year_graduated: string | null;
  photo_url: string | null;
  photo_size_kb: number | null;
  is_verified?: boolean;
  verified_at?: string | null;
  yearbook_claimed?: boolean;
  yearbook_claimed_at?: string | null;
  school_papers_claimed?: boolean;
  school_papers_claimed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface StudentWithRecordsDTO extends StudentDTO {
  records: AcademicRecordDTO[];
}

export interface CreateStudentPayload {
  first_name: string;
  middle_initial?: string | null;
  last_name: string;
  gender?: string | null;
  address: string;
  phone_number?: string | null;
  department: Department;
  department_student_id: string;
  course_or_strand?: string | null;
  section?: string | null;
  year_level: string;
  school_year_graduated?: string | null;
}

export interface UpdateStudentPayload {
  first_name: string;
  middle_initial?: string | null;
  last_name: string;
  gender?: string | null;
  address: string;
  phone_number?: string | null;
  record_id?: string;
  department?: Department;
  department_student_id?: string;
  course_or_strand?: string | null;
  section?: string | null;
  year_level?: string;
  school_year_graduated?: string | null;
}

export interface AddAcademicLevelPayload {
  department: Department;
  department_student_id: string;
  course_or_strand?: string | null;
  section?: string | null;
  year_level: string;
  school_year_graduated?: string | null;
}

export interface CsvImportRowInput {
  first_name: string;
  middle_initial?: string | null;
  last_name: string;
  gender?: string | null;
  address: string;
  phone_number?: string | null;
  department: Department;
  course_or_strand?: string | null;
  section?: string | null;
  year_level: string;
  department_student_id: string;
  school_year_graduated?: string | null;
}

export interface CsvPreviewRow extends CsvImportRowInput {
  rowIndex: number;
  matchStatus: 'Link to Existing Alumni' | 'New Student Profile';
  matchedStudentId?: string;
  conflictError?: string;
}

export interface CsvImportRequest {
  rows: CsvImportRowInput[];
}

export interface CsvImportResponse {
  linkedAlumniCount: number;
  newProfilesCount: number;
  skippedCount: number;
  students: StudentWithRecordsDTO[];
}
