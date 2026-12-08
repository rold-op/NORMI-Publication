import { parse } from 'csv-parse/sync';
import {
  formatPhoneNumber,
  normalizeMiddleInitial,
  type CsvImportRowInput,
  type CsvPreviewRow,
  type Department,
} from '../../../api/contracts/students.contract';
import { csvImportRowSchema } from '../../../api/validators/zodSchemas';
import { getSupabaseAdmin } from '../config/supabaseAdmin';

export function normalizeStudentIdentityKey(
  firstName: string,
  middleInitial: string | null | undefined,
  lastName: string
): string {
  const fn = firstName.trim().toLowerCase();
  const mi = normalizeMiddleInitial(middleInitial).toLowerCase();
  const ln = lastName.trim().toLowerCase();
  return `${fn}|${mi}|${ln}`;
}

export function parseCsvBufferToRows(csvContent: string): CsvImportRowInput[] {
  const rawRecords = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Array<Record<string, string>>;

  return rawRecords.map((row) => ({
    first_name: row['First Name'] ?? row['first_name'] ?? '',
    middle_initial: normalizeMiddleInitial(row['Middle Initial'] ?? row['middle_initial'] ?? ''),
    last_name: row['Last Name'] ?? row['last_name'] ?? '',
    gender: (row['Gender'] ?? row['gender'] ?? '') || null,
    address: row['Address'] ?? row['address'] ?? '',
    phone_number: formatPhoneNumber(row['Phone Number'] ?? row['phone_number'] ?? ''),
    department: (row['Department'] ?? row['department'] ?? '') as Department,
    course_or_strand: row['Course/Strand'] ?? row['course_or_strand'] ?? '',
    section: (row['Section'] ?? row['section'] ?? '') || null,
    year_level: row['Year Level'] ?? row['year_level'] ?? '',
    department_student_id: row['Department Student ID'] ?? row['department_student_id'] ?? '',
    school_year_graduated: row['School Year Graduated'] ?? row['school_year_graduated'] ?? '',
  }));
}

export async function previewCsvRows(rows: CsvImportRowInput[]): Promise<CsvPreviewRow[]> {
  const supabase = getSupabaseAdmin();

  const [{ data: existingStudents, error: studentsErr }, { data: existingRecords, error: recordsErr }] =
    await Promise.all([
      supabase.from('students').select('id, first_name, middle_initial, last_name'),
      supabase.from('student_academic_records').select('department, department_student_id'),
    ]);

  if (studentsErr) throw new Error(studentsErr.message);
  if (recordsErr) throw new Error(recordsErr.message);

  const studentByIdentity = new Map<string, string>();
  for (const st of existingStudents ?? []) {
    const key = normalizeStudentIdentityKey(st.first_name, st.middle_initial, st.last_name);
    studentByIdentity.set(key, st.id);
  }

  const usedDeptIds = new Set<string>();
  for (const rec of existingRecords ?? []) {
    usedDeptIds.add(`${rec.department}::${rec.department_student_id.trim().toUpperCase()}`);
  }

  return rows.map((rawRow, idx) => {
    const normalizedRow: CsvImportRowInput = {
      ...rawRow,
      middle_initial: normalizeMiddleInitial(rawRow.middle_initial),
      phone_number: formatPhoneNumber(rawRow.phone_number),
    };

    const parsed = csvImportRowSchema.safeParse(normalizedRow);
    const key = normalizeStudentIdentityKey(
      normalizedRow.first_name,
      normalizedRow.middle_initial,
      normalizedRow.last_name
    );
    const matchedStudentId = studentByIdentity.get(key);
    const deptKey = `${normalizedRow.department}::${normalizedRow.department_student_id
      .trim()
      .toUpperCase()}`;

    let conflictError: string | undefined;
    if (!parsed.success) {
      conflictError = parsed.error.issues[0]?.message ?? 'Invalid row fields';
    } else if (usedDeptIds.has(deptKey)) {
      conflictError = `Duplicate ID ${normalizedRow.department_student_id} in ${normalizedRow.department}`;
    } else {
      usedDeptIds.add(deptKey);
    }

    return {
      ...normalizedRow,
      rowIndex: idx + 1,
      matchStatus: matchedStudentId ? 'Link to Existing Alumni' : 'New Student Profile',
      matchedStudentId,
      conflictError,
    };
  });
}

export async function commitCsvRows(rows: CsvImportRowInput[]): Promise<{
  linkedAlumniCount: number;
  newProfilesCount: number;
  skippedCount: number;
}> {
  const preview = await previewCsvRows(rows);
  const supabase = getSupabaseAdmin();

  let linkedAlumniCount = 0;
  let newProfilesCount = 0;
  let skippedCount = 0;

  const BATCH_SIZE = 250;
  const sessionUniqueNew = new Map<
    string,
    {
      studentPayload: {
        first_name: string;
        middle_initial: string | null;
        last_name: string;
        gender: 'Male' | 'Female' | null;
        address: string;
        phone_number: string | null;
      };
      records: Array<{
        department: string;
        department_student_id: string;
        course_or_strand: string | null;
        section: string | null;
        year_level: string;
        school_year_graduated: string | null;
      }>;
    }
  >();

  const recordsToInsert: Array<{
    student_id: string;
    department: string;
    department_student_id: string;
    course_or_strand: string | null;
    section: string | null;
    year_level: string;
    school_year_graduated: string | null;
  }> = [];

  for (const row of preview) {
    if (row.conflictError) {
      skippedCount += 1;
      continue;
    }

    const recordData = {
      department: row.department,
      department_student_id: row.department_student_id.trim(),
      course_or_strand: row.course_or_strand?.trim() || null,
      section: row.section?.trim() || null,
      year_level: row.year_level.trim(),
      school_year_graduated: row.school_year_graduated?.trim() || null,
    };

    if (row.matchedStudentId) {
      linkedAlumniCount += 1;
      recordsToInsert.push({ student_id: row.matchedStudentId, ...recordData });
      continue;
    }

    const identityKey = normalizeStudentIdentityKey(
      row.first_name,
      row.middle_initial,
      row.last_name
    );
    const existingGroup = sessionUniqueNew.get(identityKey);
    if (existingGroup) {
      linkedAlumniCount += 1;
      existingGroup.records.push(recordData);
    } else {
      sessionUniqueNew.set(identityKey, {
        studentPayload: {
          first_name: row.first_name.trim(),
          middle_initial: row.middle_initial || null,
          last_name: row.last_name.trim(),
          gender: row.gender === 'Male' || row.gender === 'Female' ? row.gender : null,
          address: row.address.trim() || 'Cabadbaran City, Agusan del Norte',
          phone_number: row.phone_number || null,
        },
        records: [recordData],
      });
    }
  }

  const newEntries = Array.from(sessionUniqueNew.values());
  for (let i = 0; i < newEntries.length; i += BATCH_SIZE) {
    const chunk = newEntries.slice(i, i + BATCH_SIZE);
    const { data: insertedStudents, error: insertErr } = await supabase
      .from('students')
      .insert(chunk.map((entry) => entry.studentPayload))
      .select('id');

    if (insertErr || !insertedStudents) {
      skippedCount += chunk.reduce((sum, entry) => sum + entry.records.length, 0);
      continue;
    }

    newProfilesCount += insertedStudents.length;
    for (let j = 0; j < insertedStudents.length; j += 1) {
      const studentId = insertedStudents[j]?.id as string | undefined;
      const entry = chunk[j];
      if (!studentId || !entry) continue;
      for (const rec of entry.records) {
        recordsToInsert.push({ student_id: studentId, ...rec });
      }
    }
  }

  for (let i = 0; i < recordsToInsert.length; i += BATCH_SIZE) {
    const chunk = recordsToInsert.slice(i, i + BATCH_SIZE);
    const { error: recErr } = await supabase.from('student_academic_records').insert(chunk);
    if (recErr) {
      skippedCount += chunk.length;
    }
  }

  return { linkedAlumniCount, newProfilesCount, skippedCount };
}
