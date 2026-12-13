import type { ClaimingLogDTO, CreateClaimPayload } from '@api/contracts/claiming.contract';
import type {
  CreateBoardMemberPayload,
  EditorialAuditLogDTO,
  EditorialBoardDTO,
  PublicationRoleDTO,
} from '@api/contracts/editorialBoard.contract';
import type {
  CreateSchoolPaperPayload,
  SchoolPaperDTO,
} from '@api/contracts/schoolPapers.contract';
import {
  isGraduatingTier,
  type AcademicRecordDTO,
  type AddAcademicLevelPayload,
  type CreateStudentPayload,
  type CsvImportResponse,
  type CsvPreviewRow,
  type StudentWithRecordsDTO,
  type UpdateStudentPayload,
} from '@api/contracts/students.contract';
import type { CreateYearbookPayload, YearbookDTO } from '@api/contracts/yearbooks.contract';
import type { CompressedPortraitOutput } from '../hooks/useJpegCompressor';
import { apiFetch } from './apiClient';
import type { ArchiveStoreState } from './seedData';
import { supabaseClient } from './supabaseClient';

const STORAGE_BUCKET = 'graduation-photos';

const STUDENT_COLUMNS =
  'id, first_name, middle_initial, last_name, gender, address, phone_number, rfid_uid, yearbook_claimed, school_papers_claimed, created_at, updated_at';
const ACADEMIC_RECORD_COLUMNS =
  'id, student_id, department, department_student_id, course_or_strand, section, year_level, school_year_graduated, photo_url, photo_size_kb, is_verified, verified_at, yearbook_claimed, yearbook_claimed_at, school_papers_claimed, school_papers_claimed_at, created_at, updated_at';
const STUDENT_WITH_RECORDS_SELECT = `${STUDENT_COLUMNS}, records:student_academic_records(${ACADEMIC_RECORD_COLUMNS})`;
const YEARBOOK_COLUMNS =
  'id, school_year, title, theme, scope, status, pages, editor_in_chief, cover_photo_url, created_at, updated_at';
const SCHOOL_PAPER_COLUMNS =
  'id, volume_issue, school_year, title, headline, category, pages, release_date, managing_editor, status, cover_photo_url, created_at, updated_at';
const EDITORIAL_BOARD_COLUMNS =
  'id, auth_user_id, full_name, staff_id, email, role, division, term_sy, status, can_import_csv, can_upload_photos, can_publish_editions, is_admin, has_completed_onboarding, publication_role_id, avatar_url, auth_provider, created_at, updated_at';
const PUBLICATION_ROLE_COLUMNS =
  'id, role_name, display_order, assigned_user_id, assigned_at';
const AUDIT_LOG_COLUMNS = 'id, actor_id, actor_name, action, action_type, created_at';
const CLAIMING_LOG_COLUMNS =
  'id, student_id, record_id, institutional_student_id, student_full_name, department, course_or_strand, school_year, item_type, verification_method, approved_by_staff_id, approved_by_name, remarks, claimed_at';

function isNetworkFailure(err: unknown): boolean {
  return err instanceof TypeError;
}

async function hydrateClientPortraitUrls(
  students: StudentWithRecordsDTO[]
): Promise<StudentWithRecordsDTO[]> {
  if (!supabaseClient) return students;

  const paths: string[] = [];
  for (const st of students) {
    for (const rec of st.records ?? []) {
      if (
        rec.photo_url &&
        !rec.photo_url.startsWith('http://') &&
        !rec.photo_url.startsWith('https://') &&
        !rec.photo_url.startsWith('data:')
      ) {
        paths.push(rec.photo_url);
      }
    }
  }

  if (paths.length === 0) return students;

  const { data } = await supabaseClient.storage
    .from(STORAGE_BUCKET)
    .createSignedUrls(Array.from(new Set(paths)), 60 * 60 * 24 * 7);

  const signedMap = new Map<string, string>();
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) {
      signedMap.set(item.path, item.signedUrl);
    }
  }

  return students.map((st) => ({
    ...st,
    records: (st.records ?? []).map((rec) => ({
      ...rec,
      photo_url: rec.photo_url ? signedMap.get(rec.photo_url) ?? rec.photo_url : null,
    })),
  }));
}

async function hydrateClientCoverUrls<T extends { cover_photo_url?: string | null }>(
  items: T[]
): Promise<T[]> {
  if (!supabaseClient) return items;
  const paths = items
    .map((item) => item.cover_photo_url)
    .filter(
      (url): url is string =>
        Boolean(url) &&
        !url!.startsWith('http://') &&
        !url!.startsWith('https://') &&
        !url!.startsWith('data:')
    );
  if (paths.length === 0) return items;

  const { data } = await supabaseClient.storage
    .from(STORAGE_BUCKET)
    .createSignedUrls(Array.from(new Set(paths)), 60 * 60 * 24 * 7);

  const signedMap = new Map<string, string>();
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) signedMap.set(item.path, item.signedUrl);
  }

  return items.map((item) => ({
    ...item,
    cover_photo_url: item.cover_photo_url
      ? signedMap.get(item.cover_photo_url) ?? item.cover_photo_url
      : null,
  }));
}

async function insertClientAuditLog(
  action: string,
  actionType: EditorialAuditLogDTO['action_type'],
  actorName: string
): Promise<EditorialAuditLogDTO | null> {
  if (!supabaseClient) return null;
  const { data } = await supabaseClient
    .from('editorial_audit_logs')
    .insert({
      actor_name: actorName,
      action,
      action_type: actionType,
    })
    .select(AUDIT_LOG_COLUMNS)
    .single();
  return (data as EditorialAuditLogDTO | null) ?? null;
}

const SUPABASE_PAGE_SIZE = 1000;

async function fetchAllStudentsClient(): Promise<StudentWithRecordsDTO[]> {
  if (!supabaseClient) return [];

  const { count, error: countErr } = await supabaseClient
    .from('students')
    .select('id', { count: 'exact', head: true });

  if (countErr) throw new Error(countErr.message);
  const total = count ?? 0;
  if (total === 0) return [];

  const totalPages = Math.ceil(total / SUPABASE_PAGE_SIZE);
  const results = await Promise.all(
    Array.from({ length: totalPages }, (_, pageIdx) => {
      const offset = pageIdx * SUPABASE_PAGE_SIZE;
      return supabaseClient!
        .from('students')
        .select(STUDENT_WITH_RECORDS_SELECT)
        .order('last_name', { ascending: true })
        .order('id', { ascending: true })
        .range(offset, offset + SUPABASE_PAGE_SIZE - 1);
    })
  );

  const allStudents: StudentWithRecordsDTO[] = [];
  for (const res of results) {
    if (res.error) throw new Error(res.error.message);
    if (res.data) allStudents.push(...(res.data as StudentWithRecordsDTO[]));
  }

  return allStudents;
}

export async function fetchFullArchive(): Promise<ArchiveStoreState> {
  try {
    const [studentsRes, yearbooksRes, papersRes, boardRes, logsRes] = await Promise.all([
      apiFetch<{ students: StudentWithRecordsDTO[] }>('/api/students'),
      apiFetch<{ yearbooks: YearbookDTO[] }>('/api/yearbooks'),
      apiFetch<{ schoolPapers: SchoolPaperDTO[] }>('/api/school-papers'),
      apiFetch<{ boardMembers: EditorialBoardDTO[] }>('/api/editorial-board'),
      apiFetch<{ logs: EditorialAuditLogDTO[] }>('/api/editorial-board/audit-logs'),
    ]);

    return {
      students: studentsRes.students ?? [],
      yearbooks: yearbooksRes.yearbooks ?? [],
      schoolPapers: papersRes.schoolPapers ?? [],
      boardMembers: boardRes.boardMembers ?? [],
      auditLogs: logsRes.logs ?? [],
    };
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) {
      throw err;
    }

    const [allStudents, yearbooksQ, papersQ, boardQ, logsQ] = await Promise.all([
      fetchAllStudentsClient(),
      supabaseClient.from('yearbooks').select(YEARBOOK_COLUMNS).order('school_year', { ascending: false }),
      supabaseClient.from('school_papers').select(SCHOOL_PAPER_COLUMNS).order('created_at', { ascending: false }),
      supabaseClient
        .from('editorial_board')
        .select(EDITORIAL_BOARD_COLUMNS)
        .order('is_admin', { ascending: false })
        .order('full_name', { ascending: true }),
      supabaseClient
        .from('editorial_audit_logs')
        .select(AUDIT_LOG_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

    if (yearbooksQ.error) throw new Error(yearbooksQ.error.message);
    if (papersQ.error) throw new Error(papersQ.error.message);
    if (boardQ.error) throw new Error(boardQ.error.message);
    if (logsQ.error) throw new Error(logsQ.error.message);

    const [hydratedStudents, hydratedYearbooks, hydratedPapers] = await Promise.all([
      hydrateClientPortraitUrls(allStudents),
      hydrateClientCoverUrls((yearbooksQ.data ?? []) as YearbookDTO[]),
      hydrateClientCoverUrls((papersQ.data ?? []) as SchoolPaperDTO[]),
    ]);

    return {
      students: hydratedStudents,
      yearbooks: hydratedYearbooks,
      schoolPapers: hydratedPapers,
      boardMembers: (boardQ.data ?? []) as EditorialBoardDTO[],
      auditLogs: (logsQ.data ?? []) as EditorialAuditLogDTO[],
    };
  }
}

export async function createStudentInDb(
  payload: CreateStudentPayload,
  actorName: string
): Promise<StudentWithRecordsDTO> {
  try {
    const res = await apiFetch<{ student: StudentWithRecordsDTO }>('/api/students', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.student;
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;

    const { data: student, error: stErr } = await supabaseClient
      .from('students')
      .insert({
        first_name: payload.first_name,
        middle_initial: payload.middle_initial || null,
        last_name: payload.last_name,
        gender: payload.gender || null,
        address: payload.address,
        phone_number: payload.phone_number || null,
      })
      .select(STUDENT_COLUMNS)
      .single();
    if (stErr || !student) throw new Error(stErr?.message ?? 'Failed to create student');

    const { data: record, error: recErr } = await supabaseClient
      .from('student_academic_records')
      .insert({
        student_id: student.id,
        department: payload.department,
        department_student_id: payload.department_student_id,
        course_or_strand: payload.course_or_strand || null,
        section: payload.section || null,
        year_level: payload.year_level,
        school_year_graduated: payload.school_year_graduated || null,
      })
      .select(ACADEMIC_RECORD_COLUMNS)
      .single();
    if (recErr || !record) throw new Error(recErr?.message ?? 'Failed to create academic record');

    await insertClientAuditLog(
      `Added student profile ${payload.first_name} ${payload.last_name} (${payload.department_student_id}).`,
      'Student Record',
      actorName
    );

    return { ...(student as StudentWithRecordsDTO), records: [record as AcademicRecordDTO] };
  }
}

export async function updateStudentInDb(
  studentId: string,
  payload: UpdateStudentPayload,
  actorName: string
): Promise<StudentWithRecordsDTO> {
  try {
    const res = await apiFetch<{ student: StudentWithRecordsDTO }>(`/api/students/${studentId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.student;
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;

    const { data: student, error: stErr } = await supabaseClient
      .from('students')
      .update({
        first_name: payload.first_name,
        middle_initial: payload.middle_initial || null,
        last_name: payload.last_name,
        gender: payload.gender || null,
        address: payload.address,
        phone_number: payload.phone_number || null,
      })
      .eq('id', studentId)
      .select(STUDENT_COLUMNS)
      .single();
    if (stErr || !student) throw new Error(stErr?.message ?? 'Failed to update student');

    if (payload.record_id && payload.department && payload.department_student_id && payload.year_level) {
      const stillEligible = isGraduatingTier(payload.department, payload.year_level);
      const recUpdate: Record<string, unknown> = {
        department: payload.department,
        department_student_id: payload.department_student_id,
        course_or_strand: payload.course_or_strand || null,
        section: payload.section || null,
        year_level: payload.year_level,
        school_year_graduated: payload.school_year_graduated || null,
      };
      if (!stillEligible) {
        recUpdate.photo_url = null;
        recUpdate.photo_size_kb = null;
      }
      const { error: recErr } = await supabaseClient
        .from('student_academic_records')
        .update(recUpdate)
        .eq('id', payload.record_id)
        .eq('student_id', studentId);
      if (recErr) throw new Error(recErr.message);
    }

    const { data: records } = await supabaseClient
      .from('student_academic_records')
      .select(ACADEMIC_RECORD_COLUMNS)
      .eq('student_id', studentId);

    await insertClientAuditLog(
      `Updated profile for ${payload.first_name} ${payload.last_name}.`,
      'Student Record',
      actorName
    );

    const [hydrated] = await hydrateClientPortraitUrls([
      { ...(student as StudentWithRecordsDTO), records: (records ?? []) as AcademicRecordDTO[] },
    ]);
    return hydrated;
  }
}

export async function addAcademicLevelInDb(
  studentId: string,
  payload: AddAcademicLevelPayload,
  actorName: string
): Promise<AcademicRecordDTO> {
  try {
    const res = await apiFetch<{ record: AcademicRecordDTO }>(`/api/students/${studentId}/levels`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.record;
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;

    const { data: record, error } = await supabaseClient
      .from('student_academic_records')
      .insert({
        student_id: studentId,
        department: payload.department,
        department_student_id: payload.department_student_id,
        course_or_strand: payload.course_or_strand || null,
        section: payload.section || null,
        year_level: payload.year_level,
        school_year_graduated: payload.school_year_graduated || null,
      })
      .select(ACADEMIC_RECORD_COLUMNS)
      .single();
    if (error || !record) throw new Error(error?.message ?? 'Could not attach academic level');

    await insertClientAuditLog(
      `Attached ${payload.department} (${payload.year_level}, ${payload.department_student_id}) to alumni profile.`,
      'Student Record',
      actorName
    );
    return record as AcademicRecordDTO;
  }
}

export async function verifyAcademicRecordInDb(
  studentId: string,
  recordId: string,
  isVerified: boolean,
  studentName: string,
  actorName: string
): Promise<AcademicRecordDTO> {
  try {
    const res = await apiFetch<{ record: AcademicRecordDTO }>(
      `/api/students/${studentId}/records/${recordId}/verify`,
      {
        method: 'PATCH',
        body: JSON.stringify({ is_verified: isVerified }),
      }
    );
    return res.record;
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;

    const { data: existing, error: fetchErr } = await supabaseClient
      .from('student_academic_records')
      .select('id, student_id, photo_url')
      .eq('id', recordId)
      .eq('student_id', studentId)
      .single();

    if (fetchErr || !existing) {
      throw new Error(fetchErr?.message ?? 'Academic record not found');
    }

    if (isVerified && (!existing.photo_url || String(existing.photo_url).trim().length === 0)) {
      throw new Error(
        'A graduating portrait photo must be uploaded before verifying a record for the Alumni Archive.'
      );
    }

    const verifiedAt = isVerified ? new Date().toISOString() : null;
    const { data: updated, error: updateErr } = await supabaseClient
      .from('student_academic_records')
      .update({
        is_verified: isVerified,
        verified_at: verifiedAt,
      })
      .eq('id', recordId)
      .eq('student_id', studentId)
      .select(ACADEMIC_RECORD_COLUMNS)
      .single();

    if (updateErr || !updated) {
      throw new Error(updateErr?.message ?? 'Unable to update verification status');
    }

    await insertClientAuditLog(
      `${isVerified ? 'Verified' : 'Unverified'} graduate record for ${studentName} in Alumni Archive.`,
      'Student Record',
      actorName
    );

    return updated as AcademicRecordDTO;
  }
}

export async function commitCsvRowsInDb(
  rows: CsvPreviewRow[],
  actorName: string
): Promise<CsvImportResponse> {
  const validRows = rows.filter((r) => !r.conflictError);
  try {
    return await apiFetch<CsvImportResponse>('/api/students/import/commit', {
      method: 'POST',
      body: JSON.stringify({ rows: validRows }),
    });
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;

    let linkedAlumniCount = 0;
    let newProfilesCount = 0;
    let skippedCount = 0;

    const BATCH_SIZE = 250;
    const rowsToCreate: CsvPreviewRow[] = [];
    const recordsToInsert: Array<{
      student_id: string;
      department: string;
      department_student_id: string;
      course_or_strand: string | null;
      section: string | null;
      year_level: string;
      school_year_graduated: string | null;
    }> = [];

    for (const row of validRows) {
      if (row.matchedStudentId) {
        linkedAlumniCount += 1;
        recordsToInsert.push({
          student_id: row.matchedStudentId,
          department: row.department,
          department_student_id: row.department_student_id.trim(),
          course_or_strand: row.course_or_strand?.trim() || null,
          section: row.section?.trim() || null,
          year_level: row.year_level.trim(),
          school_year_graduated: row.school_year_graduated?.trim() || null,
        });
      } else {
        rowsToCreate.push(row);
      }
    }

    for (let i = 0; i < rowsToCreate.length; i += BATCH_SIZE) {
      const chunk = rowsToCreate.slice(i, i + BATCH_SIZE);
      const studentPayload = chunk.map((row) => ({
        first_name: row.first_name.trim(),
        middle_initial: row.middle_initial || null,
        last_name: row.last_name.trim(),
        gender: row.gender === 'Male' || row.gender === 'Female' ? row.gender : null,
        address: row.address.trim() || 'Cabadbaran City, Agusan del Norte',
        phone_number: row.phone_number || null,
      }));

      const { data: insertedStudents, error: stErr } = await supabaseClient
        .from('students')
        .insert(studentPayload)
        .select('id');

      if (stErr || !insertedStudents) {
        skippedCount += chunk.length;
        continue;
      }

      newProfilesCount += insertedStudents.length;
      for (let j = 0; j < insertedStudents.length; j += 1) {
        const row = chunk[j];
        const stId = insertedStudents[j]?.id as string | undefined;
        if (!row || !stId) continue;
        recordsToInsert.push({
          student_id: stId,
          department: row.department,
          department_student_id: row.department_student_id.trim(),
          course_or_strand: row.course_or_strand?.trim() || null,
          section: row.section?.trim() || null,
          year_level: row.year_level.trim(),
          school_year_graduated: row.school_year_graduated?.trim() || null,
        });
      }
    }

    for (let i = 0; i < recordsToInsert.length; i += BATCH_SIZE) {
      const chunk = recordsToInsert.slice(i, i + BATCH_SIZE);
      const { error: recErr } = await supabaseClient
        .from('student_academic_records')
        .insert(chunk);
      if (recErr) {
        skippedCount += chunk.length;
      }
    }

    await insertClientAuditLog(
      `Committed CSV roster import: ${newProfilesCount} new profiles, ${linkedAlumniCount} alumni linked.`,
      'CSV Import',
      actorName
    );

    const allStudents = await fetchAllStudentsClient();
    const hydrated = await hydrateClientPortraitUrls(allStudents);

    return {
      linkedAlumniCount,
      newProfilesCount,
      skippedCount,
      students: hydrated,
    };
  }
}

export async function uploadPortraitInDb(
  studentId: string,
  recordId: string,
  output: CompressedPortraitOutput,
  actorName: string
): Promise<{ photo_url: string; photo_size_kb: number }> {
  try {
    const form = new FormData();
    const safeName = output.fileName.toLowerCase().endsWith('.jpg') || output.fileName.toLowerCase().endsWith('.jpeg')
      ? output.fileName
      : `${recordId}.jpg`;
    form.append('portrait', output.blob, safeName);

    const res = await apiFetch<{ photo_url: string; photo_size_kb: number }>(
      `/api/portraits/${recordId}`,
      {
        method: 'POST',
        body: form,
      }
    );
    return {
      photo_url: res.photo_url,
      photo_size_kb: res.photo_size_kb,
    };
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;

    const storagePath = `portraits/${studentId}/${recordId}.jpg`;
    const { error: upErr } = await supabaseClient.storage
      .from(STORAGE_BUCKET)
      .upload(storagePath, output.blob, {
        contentType: 'image/jpeg',
        upsert: true,
      });
    if (upErr) throw new Error(upErr.message);

    const { error: recErr } = await supabaseClient
      .from('student_academic_records')
      .update({
        photo_url: storagePath,
        photo_size_kb: output.compressedKb,
      })
      .eq('id', recordId);
    if (recErr) throw new Error(recErr.message);

    const { data: signed } = await supabaseClient.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(storagePath, 60 * 60 * 24 * 7);

    await insertClientAuditLog(
      `Uploaded compressed JPEG portrait (${output.originalKb} KB -> ${output.compressedKb} KB).`,
      'Portrait',
      actorName
    );

    return {
      photo_url: signed?.signedUrl ?? output.dataUrl,
      photo_size_kb: output.compressedKb,
    };
  }
}

export async function saveYearbookInDb(
  payload: CreateYearbookPayload,
  existingId: string | undefined,
  actorName: string
): Promise<YearbookDTO> {
  try {
    const res = await apiFetch<{ yearbook: YearbookDTO }>(
      existingId ? `/api/yearbooks/${existingId}` : '/api/yearbooks',
      {
        method: existingId ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      }
    );
    return res.yearbook;
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;

    const query = existingId
      ? supabaseClient.from('yearbooks').update(payload).eq('id', existingId).select(YEARBOOK_COLUMNS).single()
      : supabaseClient.from('yearbooks').insert(payload).select(YEARBOOK_COLUMNS).single();

    const { data, error } = await query;
    if (error || !data) throw new Error(error?.message ?? 'Failed to save yearbook');

    await insertClientAuditLog(
      `${existingId ? 'Updated' : 'Created'} Yearbook "${payload.title}" (${payload.status}).`,
      'Yearbook',
      actorName
    );
    return data as YearbookDTO;
  }
}

export async function saveSchoolPaperInDb(
  payload: CreateSchoolPaperPayload,
  existingId: string | undefined,
  actorName: string
): Promise<SchoolPaperDTO> {
  const normalized = {
    ...payload,
    release_date: payload.release_date || null,
  };
  try {
    const res = await apiFetch<{ schoolPaper: SchoolPaperDTO }>(
      existingId ? `/api/school-papers/${existingId}` : '/api/school-papers',
      {
        method: existingId ? 'PATCH' : 'POST',
        body: JSON.stringify(normalized),
      }
    );
    return res.schoolPaper;
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;

    const query = existingId
      ? supabaseClient
          .from('school_papers')
          .update(normalized)
          .eq('id', existingId)
          .select(SCHOOL_PAPER_COLUMNS)
          .single()
      : supabaseClient.from('school_papers').insert(normalized).select(SCHOOL_PAPER_COLUMNS).single();

    const { data, error } = await query;
    if (error || !data) throw new Error(error?.message ?? 'Failed to save school paper');

    await insertClientAuditLog(
      `${existingId ? 'Updated' : 'Logged'} ${payload.category} "${payload.title}" (${payload.volume_issue}).`,
      'School Paper',
      actorName
    );
    return data as SchoolPaperDTO;
  }
}

export async function uploadPublicationCoverInDb(
  kind: 'yearbooks' | 'school-papers',
  entityId: string,
  coverBlob: Blob,
  actorName: string
): Promise<string> {
  const formData = new FormData();
  formData.append('cover', coverBlob, `${entityId}-cover.jpg`);

  try {
    const res = await apiFetch<{ cover_photo_url: string }>(`/api/${kind}/${entityId}/cover`, {
      method: 'POST',
      body: formData,
    });
    return res.cover_photo_url;
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;

    const storagePath = `covers/${kind}/${entityId}.jpg`;
    const { error: uploadErr } = await supabaseClient.storage
      .from(STORAGE_BUCKET)
      .upload(storagePath, coverBlob, {
        contentType: 'image/jpeg',
        upsert: true,
        cacheControl: '3600',
      });
    if (uploadErr) throw new Error(uploadErr.message);

    const table = kind === 'yearbooks' ? 'yearbooks' : 'school_papers';
    const { error: updateErr } = await supabaseClient
      .from(table)
      .update({ cover_photo_url: storagePath })
      .eq('id', entityId);
    if (updateErr) throw new Error(updateErr.message);

    const { data: signed } = await supabaseClient.storage
      .from(STORAGE_BUCKET)
      .createSignedUrl(storagePath, 60 * 60 * 24 * 7);

    await insertClientAuditLog(
      `Uploaded cover photo for ${kind === 'yearbooks' ? 'Yearbook' : 'School Paper'} (${entityId.slice(0, 8)}).`,
      kind === 'yearbooks' ? 'Yearbook' : 'School Paper',
      actorName
    );

    return signed?.signedUrl ?? storagePath;
  }
}

export async function saveBoardMemberInDb(
  payload: CreateBoardMemberPayload,
  existingId: string | undefined,
  actorName: string
): Promise<EditorialBoardDTO> {
  try {
    const res = await apiFetch<{ boardMember: EditorialBoardDTO }>(
      existingId ? `/api/editorial-board/${existingId}` : '/api/editorial-board',
      {
        method: existingId ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      }
    );
    return res.boardMember;
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;

    const query = existingId
      ? supabaseClient
          .from('editorial_board')
          .update(payload)
          .eq('id', existingId)
          .select(EDITORIAL_BOARD_COLUMNS)
          .single()
      : supabaseClient.from('editorial_board').insert(payload).select(EDITORIAL_BOARD_COLUMNS).single();

    const { data, error } = await query;
    if (error || !data) throw new Error(error?.message ?? 'Failed to save board member');

    await insertClientAuditLog(
      `${existingId ? 'Updated RBAC permissions for' : 'Assigned'} ${payload.full_name} (${payload.role}).`,
      'RBAC',
      actorName
    );
    return data as EditorialBoardDTO;
  }
}

export async function toggleBoardMemberStatusInDb(
  memberId: string,
  nextStatus: 'Active' | 'Suspended',
  memberName: string,
  actorName: string
): Promise<EditorialBoardDTO> {
  try {
    const res = await apiFetch<{ boardMember: EditorialBoardDTO }>(
      `/api/editorial-board/${memberId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      }
    );
    return res.boardMember;
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;

    const { data, error } = await supabaseClient
      .from('editorial_board')
      .update({ status: nextStatus })
      .eq('id', memberId)
      .select(EDITORIAL_BOARD_COLUMNS)
      .single();
    if (error || !data) throw new Error(error?.message ?? 'Failed to toggle status');

    await insertClientAuditLog(
      `Changed account status for ${memberName} to ${nextStatus}.`,
      'RBAC',
      actorName
    );
    return data as EditorialBoardDTO;
  }
}

export async function deleteBoardMemberInDb(
  memberId: string,
  memberName: string,
  actorName: string
): Promise<void> {
  try {
    await apiFetch(`/api/editorial-board/${memberId}`, { method: 'DELETE' });
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;

    const { error } = await supabaseClient
      .from('editorial_board')
      .delete()
      .eq('id', memberId);
    if (error) throw new Error(error.message);

    await insertClientAuditLog(
      `Removed ${memberName} from Editorial Board.`,
      'RBAC',
      actorName
    );
  }
}

export async function fetchClaimingLogsInDb(): Promise<ClaimingLogDTO[]> {
  try {
    const res = await apiFetch<{ logs: ClaimingLogDTO[] }>('/api/claiming');
    return res.logs ?? [];
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;
    const { data, error } = await supabaseClient
      .from('claiming_logs')
      .select(CLAIMING_LOG_COLUMNS)
      .order('claimed_at', { ascending: false })
      .limit(1000);
    if (error) throw new Error(error.message);
    return (data ?? []) as ClaimingLogDTO[];
  }
}

export async function createClaimInDb(payload: CreateClaimPayload): Promise<ClaimingLogDTO> {
  try {
    const res = await apiFetch<{ claimLog: ClaimingLogDTO }>('/api/claiming', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return res.claimLog;
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;

    const nowIso = new Date().toISOString();
    const claimsYearbook = payload.item_type === 'yearbook' || payload.item_type === 'both';
    const claimsPapers = payload.item_type === 'school_papers' || payload.item_type === 'both';

    if (payload.record_id) {
      const { data: rec, error: recFetchErr } = await supabaseClient
        .from('student_academic_records')
        .select('id, yearbook_claimed, school_papers_claimed')
        .eq('id', payload.record_id)
        .eq('student_id', payload.student_id)
        .single();

      if (recFetchErr || !rec) throw new Error(recFetchErr?.message ?? 'Student record not found');
      if (claimsYearbook && rec.yearbook_claimed) {
        throw new Error('Yearbook has already been claimed for this student record.');
      }
      if (claimsPapers && rec.school_papers_claimed) {
        throw new Error('School Papers have already been claimed for this student record.');
      }
    }

    const recUpdate: Record<string, unknown> = {};
    if (claimsYearbook) {
      recUpdate.yearbook_claimed = true;
      recUpdate.yearbook_claimed_at = nowIso;
    }
    if (claimsPapers) {
      recUpdate.school_papers_claimed = true;
      recUpdate.school_papers_claimed_at = nowIso;
    }

    const studentUpdate: Record<string, unknown> = {};
    if (claimsYearbook) studentUpdate.yearbook_claimed = true;
    if (claimsPapers) studentUpdate.school_papers_claimed = true;

    const [recUpdateRes, _studentUpdateRes, logInsertRes] = await Promise.all([
      payload.record_id && Object.keys(recUpdate).length > 0
        ? supabaseClient
            .from('student_academic_records')
            .update(recUpdate)
            .eq('id', payload.record_id)
            .eq('student_id', payload.student_id)
        : Promise.resolve({ error: null }),
      Object.keys(studentUpdate).length > 0
        ? supabaseClient.from('students').update(studentUpdate).eq('id', payload.student_id)
        : Promise.resolve({ error: null }),
      supabaseClient
        .from('claiming_logs')
        .insert({
          student_id: payload.student_id,
          record_id: payload.record_id ?? null,
          institutional_student_id: payload.institutional_student_id,
          student_full_name: payload.student_full_name,
          department: payload.department,
          course_or_strand: payload.course_or_strand ?? null,
          school_year: payload.school_year ?? null,
          item_type: payload.item_type,
          verification_method: payload.verification_method,
          approved_by_staff_id: payload.approved_by_staff_id ?? null,
          approved_by_name: payload.approved_by_name,
          remarks: payload.remarks || null,
          claimed_at: nowIso,
        })
        .select(CLAIMING_LOG_COLUMNS)
        .single(),
    ]);

    if (recUpdateRes.error) throw new Error(recUpdateRes.error.message);
    const { data: claimLog, error: logErr } = logInsertRes;

    if (logErr || !claimLog) throw new Error(logErr?.message ?? 'Unable to record claim log');

    const itemLabel =
      payload.item_type === 'both'
        ? 'Yearbook & School Papers'
        : payload.item_type === 'yearbook'
          ? 'Yearbook'
          : 'School Papers';

    await insertClientAuditLog(
      `Released ${itemLabel} to ${payload.student_full_name} (${payload.institutional_student_id}) via ${
        payload.verification_method === 'rfid_tap' ? 'RFID Tap' : 'Manual Search'
      }.`,
      payload.item_type === 'school_papers' ? 'School Paper' : 'Yearbook',
      payload.approved_by_name
    );

    return claimLog as ClaimingLogDTO;
  }
}

export async function bindStudentRfidInDb(studentId: string, rfidUid: string): Promise<void> {
  try {
    await apiFetch(`/api/claiming/rfid/${studentId}`, {
      method: 'PATCH',
      body: JSON.stringify({ rfid_uid: rfidUid.trim() }),
    });
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;
    const { error } = await supabaseClient
      .from('students')
      .update({ rfid_uid: rfidUid.trim() })
      .eq('id', studentId);
    if (error) throw new Error(error.message);
  }
}

export async function fetchPublicationRolesInDb(): Promise<PublicationRoleDTO[]> {
  try {
    const res = await apiFetch<{ roles: PublicationRoleDTO[] }>(
      '/api/editorial-board/publication-roles'
    );
    return (res.roles ?? []).filter((r) => !r.assigned_user_id);
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;
    const { data, error } = await supabaseClient
      .from('publication_roles')
      .select(PUBLICATION_ROLE_COLUMNS)
      .is('assigned_user_id', null)
      .order('display_order', { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as PublicationRoleDTO[];
  }
}

export async function uploadProfileAvatarInDb(userId: string, file: File): Promise<string> {
  if (!supabaseClient) {
    throw new Error('Supabase storage is not configured.');
  }
  const allowedTypes = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
  if (!allowedTypes.has(file.type)) {
    throw new Error('Please choose a JPG, PNG, or WebP image file.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Profile photo must be 5 MB or smaller.');
  }

  const ext =
    file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const storagePath = `${userId}/profile.${ext}`;

  const { error: uploadErr } = await supabaseClient.storage
    .from('avatars')
    .upload(storagePath, file, {
      contentType: file.type === 'image/jpg' ? 'image/jpeg' : file.type,
      upsert: true,
      cacheControl: '3600',
    });

  if (uploadErr) {
    throw new Error(uploadErr.message);
  }

  const { data } = supabaseClient.storage.from('avatars').getPublicUrl(storagePath);
  const publicUrl = `${data.publicUrl}?t=${Date.now()}`;

  // Silently persist into editorial_board right away
  await supabaseClient
    .from('editorial_board')
    .update({ avatar_url: publicUrl })
    .eq('auth_user_id', userId);

  return publicUrl;
}

export async function claimPublicationRoleInDb(
  roleId: string,
  avatarUrl?: string | null
): Promise<{ role: PublicationRoleDTO; boardMember: EditorialBoardDTO | null }> {
  try {
    const res = await apiFetch<{ role: PublicationRoleDTO; boardMember: EditorialBoardDTO }>(
      '/api/editorial-board/onboarding/claim-role',
      {
        method: 'POST',
        body: JSON.stringify({
          role_id: roleId,
          ...(avatarUrl ? { avatar_url: avatarUrl } : {}),
        }),
      }
    );
    return res;
  } catch (err) {
    if (!isNetworkFailure(err) || !supabaseClient) throw err;

    const { data, error } = await supabaseClient.rpc('claim_publication_role', {
      p_role_id: roleId,
      p_avatar_url: avatarUrl ?? null,
    });
    if (error) {
      if (error.message.includes('ROLE_ALREADY_TAKEN')) {
        throw new Error(
          'This role was just claimed by another user. Please choose another available position.'
        );
      }
      if (error.message.includes('USER_ALREADY_ASSIGNED_ROLE')) {
        throw new Error('You have already claimed an exclusive publication role.');
      }
      throw new Error(error.message);
    }

    const claimedRow = Array.isArray(data) ? data[0] : data;
    const claimedRole: PublicationRoleDTO = {
      id: claimedRow.role_id,
      role_name: claimedRow.role_name,
      display_order: claimedRow.display_order,
      assigned_user_id: claimedRow.assigned_user_id,
      assigned_at: claimedRow.assigned_at,
    };

    const { data: sessionData } = await supabaseClient.auth.getSession();
    const uid = sessionData.session?.user?.id;
    let boardMember: EditorialBoardDTO | null = null;
    if (uid) {
      const { data: member } = await supabaseClient
        .from('editorial_board')
        .select(EDITORIAL_BOARD_COLUMNS)
        .eq('auth_user_id', uid)
        .maybeSingle();
      boardMember = (member as EditorialBoardDTO | null) ?? null;
    }

    return { role: claimedRole, boardMember };
  }
}
