import { useEffect, useRef, useState } from 'react';
import { Camera, Lock, Upload, Xmark } from 'iconoir-react';
import {
  DEPARTMENT_ORDER,
  DEPARTMENT_YEAR_LEVELS,
  formatPhoneNumber,
  getAvailableCourses,
  getAvailableSections,
  getAvailableStrands,
  getNextDepartment,
  isGraduatingTier,
  type AcademicRecordDTO,
  type Department,
  type StudentWithRecordsDTO,
} from '@api/contracts/students.contract';
import { useJpegCompressor, type CompressedPortraitOutput } from '../../hooks/useJpegCompressor';
import { HoverDropdown } from '../common/HoverDropdown';
import { MorphButton, type MorphButtonStatus } from '../common/MorphButton';
import { UiButton } from '../common/UiButton';

export type StudentModalMode =
  | { type: 'create' }
  | { type: 'edit'; student: StudentWithRecordsDTO; record: AcademicRecordDTO }
  | { type: 'add-level'; student: StudentWithRecordsDTO };

export interface StudentModalSubmitPayload {
  mode: StudentModalMode['type'];
  studentId?: string;
  recordId?: string;
  first_name: string;
  middle_initial: string;
  last_name: string;
  gender: string;
  address: string;
  phone_number: string;
  department: Department;
  year_level: string;
  course_or_strand: string;
  section: string;
  department_student_id: string;
  school_year_graduated: string;
  portraitOutput?: CompressedPortraitOutput | null;
}

interface StudentModalProps {
  mode: StudentModalMode | null;
  availableSchoolYears?: string[];
  onClose: () => void;
  onSubmit: (payload: StudentModalSubmitPayload) => Promise<void> | void;
}

const DEFAULT_SCHOOL_YEARS = [
  '2026-2027',
  '2025-2026',
  '2024-2025',
  '2023-2024',
  '2022-2023',
  '2021-2022',
  '2020-2021',
  '2019-2020',
  '2018-2019',
  '2017-2018',
  '2016-2017',
  '2015-2016',
  '2014-2015',
  '2013-2014',
  '2012-2013',
  '2011-2012',
  '2010-2011',
];

export function StudentModal({
  mode,
  availableSchoolYears = DEFAULT_SCHOOL_YEARS,
  onClose,
  onSubmit,
}: StudentModalProps) {
  const { isCompressing, compressJpeg } = useJpegCompressor();
  const portraitInputRef = useRef<HTMLInputElement | null>(null);
  const [stagedPortrait, setStagedPortrait] = useState<CompressedPortraitOutput | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [morphStatus, setMorphStatus] = useState<MorphButtonStatus>('idle');
  const [firstName, setFirstName] = useState('');
  const [middleInitial, setMiddleInitial] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState('Female');
  const [address, setAddress] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [department, setDepartment] = useState<Department>('College');
  const [yearLevel, setYearLevel] = useState('4th Year');
  const [courseOrStrand, setCourseOrStrand] = useState('');
  const [section, setSection] = useState('');
  const [deptStudentId, setDeptStudentId] = useState('');
  const [schoolYear, setSchoolYear] = useState('2025-2026');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!mode) return;
    setErrorMsg(null);
    setStagedPortrait(null);
    setMorphStatus('idle');

    if (mode.type === 'create') {
      setFirstName('');
      setMiddleInitial('');
      setLastName('');
      setGender('Female');
      setAddress('');
      setPhoneNumber('');
      setDepartment('College');
      setYearLevel('4th Year');
      setCourseOrStrand('');
      setSection('');
      setDeptStudentId('');
      setSchoolYear('2025-2026');
    } else if (mode.type === 'edit') {
      setFirstName(mode.student.first_name);
      setMiddleInitial(mode.student.middle_initial ?? '');
      setLastName(mode.student.last_name);
      setGender(mode.student.gender || 'Female');
      setAddress(mode.student.address);
      setPhoneNumber(mode.student.phone_number ?? '');
      setDepartment(mode.record.department);
      setYearLevel(mode.record.year_level);
      setCourseOrStrand(mode.record.course_or_strand ?? '');
      setSection(mode.record.section ?? '');
      setDeptStudentId(mode.record.department_student_id);
      setSchoolYear(mode.record.school_year_graduated ?? '');
    } else if (mode.type === 'add-level') {
      const latestRecord = mode.student.records[mode.student.records.length - 1];
      const nextDept = latestRecord ? getNextDepartment(latestRecord.department) : 'College';
      const levels = DEPARTMENT_YEAR_LEVELS[nextDept];
      setFirstName(mode.student.first_name);
      setMiddleInitial(mode.student.middle_initial ?? '');
      setLastName(mode.student.last_name);
      setGender(mode.student.gender || 'Female');
      setAddress(mode.student.address);
      setPhoneNumber(mode.student.phone_number ?? '');
      setDepartment(nextDept);
      setYearLevel(levels[levels.length - 1]);
      setCourseOrStrand('');
      setSection('');
      setDeptStudentId((latestRecord?.department_student_id ?? '').replace(/\D/g, '').slice(0, 10));
      setSchoolYear('2025-2026');
    }
  }, [mode]);

  if (!mode) return null;

  const deptOptions = DEPARTMENT_ORDER.map((d) => ({ value: d, label: d }));
  const levelOptions = DEPARTMENT_YEAR_LEVELS[department].map((lvl) => ({
    value: lvl,
    label: lvl,
  }));

  const shsStrandOptions =
    department === 'Senior High'
      ? getAvailableStrands(yearLevel).map((s) => ({ value: s, label: s }))
      : [];

  const courseDropdownOptions =
    department === 'College' || department === 'Masteral'
      ? getAvailableCourses(department).map((c) => ({ value: c, label: c }))
      : [];

  const sectionDropdownOptions =
    department === 'Junior High'
      ? getAvailableSections('Junior High', yearLevel).map((sec) => ({ value: sec, label: sec }))
      : department === 'Senior High'
      ? getAvailableSections('Senior High', yearLevel, courseOrStrand || undefined).map((sec) => ({
          value: sec,
          label: sec,
        }))
      : [];

  const syncCascadeDefaults = (nextDept: Department, nextLevel: string) => {
    if (nextDept === 'Junior High') {
      setCourseOrStrand('Basic Education Curriculum');
      const jhsSections = getAvailableSections('Junior High', nextLevel);
      setSection(jhsSections[0] ?? '');
    } else if (nextDept === 'Senior High') {
      const strands = getAvailableStrands(nextLevel);
      const firstStrand = strands[0] ?? '';
      setCourseOrStrand(firstStrand);
      const shsSections = getAvailableSections('Senior High', nextLevel, firstStrand);
      setSection(shsSections[0] ?? '');
    } else if (nextDept === 'College' || nextDept === 'Masteral') {
      const courses = getAvailableCourses(nextDept);
      setCourseOrStrand(courses[0] ?? '');
      setSection('');
    } else if (nextDept === 'Kinder') {
      setCourseOrStrand('Early Childhood');
      setSection('');
    } else {
      setCourseOrStrand('General Elementary');
      setSection('');
    }
  };

  const handleDepartmentChange = (val: string) => {
    const nextDept = val as Department;
    setDepartment(nextDept);
    const levels = DEPARTMENT_YEAR_LEVELS[nextDept];
    const nextLevel = levels.includes(yearLevel) ? yearLevel : levels[levels.length - 1];
    setYearLevel(nextLevel);
    if (!isGraduatingTier(nextDept, nextLevel)) {
      setStagedPortrait(null);
    }
    syncCascadeDefaults(nextDept, nextLevel);
  };

  const handleYearLevelChange = (nextLevel: string) => {
    setYearLevel(nextLevel);
    if (!isGraduatingTier(department, nextLevel)) {
      setStagedPortrait(null);
    }
    if (department === 'Junior High') {
      const jhsSections = getAvailableSections('Junior High', nextLevel);
      setSection(jhsSections[0] ?? '');
    } else if (department === 'Senior High') {
      const strands = getAvailableStrands(nextLevel);
      const nextStrand = strands.includes(courseOrStrand) ? courseOrStrand : strands[0] ?? '';
      setCourseOrStrand(nextStrand);
      const shsSections = getAvailableSections('Senior High', nextLevel, nextStrand);
      setSection(shsSections[0] ?? '');
    }
  };

  const handleShsStrandChange = (nextStrand: string) => {
    setCourseOrStrand(nextStrand);
    const shsSections = getAvailableSections('Senior High', yearLevel, nextStrand);
    setSection(shsSections[0] ?? '');
  };

  const handlePortraitFileSelect = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressJpeg(file);
      setStagedPortrait(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Only .jpg/.jpeg portrait files are accepted.');
    }
    if (portraitInputRef.current) {
      portraitInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMsg(null);

    if (mode.type === 'add-level') {
      if (!deptStudentId.trim()) {
        setErrorMsg('Student ID is required to attach an academic progression stage.');
        return;
      }
    } else if (!firstName.trim() || !lastName.trim() || !address.trim() || !deptStudentId.trim()) {
      setErrorMsg('First name, last name, address, and student ID are required.');
      return;
    }

    if (!/^\d{10}$/.test(deptStudentId.trim())) {
      setErrorMsg('Student ID must be exactly 10 digits (numbers only, no dashes or spaces).');
      return;
    }

    if (schoolYear.trim() && !/^\d{4}-\d{4}$/.test(schoolYear.trim())) {
      setErrorMsg('School Year Graduated must follow YYYY-YYYY format (e.g., 2025-2026) or remain blank.');
      return;
    }

    setIsSubmitting(true);
    setMorphStatus('loading');
    try {
      await onSubmit({
        mode: mode.type,
        studentId: mode.type === 'create' ? undefined : mode.student.id,
        recordId: mode.type === 'edit' ? mode.record.id : undefined,
        first_name: firstName.trim(),
        middle_initial: middleInitial.trim(),
        last_name: lastName.trim(),
        gender,
        address: address.trim(),
        phone_number: formatPhoneNumber(phoneNumber),
        department,
        year_level: yearLevel,
        course_or_strand: courseOrStrand.trim(),
        section: section.trim(),
        department_student_id: deptStudentId.trim(),
        school_year_graduated: schoolYear.trim(),
        portraitOutput: isGraduatingTier(department, yearLevel) ? stagedPortrait : null,
      });
      setMorphStatus('success');
    } catch (err) {
      setMorphStatus('idle');
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save student record.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const metaLabelMap = {
    create: 'New Student Archival Record',
    edit: 'Edit Student Archival Profile',
    'add-level': 'Add Academic Progression Stage',
  };

  const headingText =
    mode.type === 'edit'
      ? `${lastName || mode.student.last_name}, ${firstName || mode.student.first_name} ${middleInitial || ''}`.trim()
      : mode.type === 'add-level'
        ? `${mode.student.last_name}, ${mode.student.first_name} ${mode.student.middle_initial ?? ''}`.trim()
        : 'Add Student & Academic Record';

  const eligible = isGraduatingTier(department, yearLevel);
  const editRecord = mode.type === 'edit' ? mode.record : null;
  const existingStudent = mode.type === 'create' ? null : mode.student;
  const activePortraitSrc = eligible ? stagedPortrait?.dataUrl ?? editRecord?.photo_url ?? null : null;

  const syPool = Array.from(
    new Set([...availableSchoolYears, ...(schoolYear ? [schoolYear] : [])])
  ).sort((a, b) => b.localeCompare(a));

  const schoolYearDropdownOptions = [
    { value: '', label: 'In Progress (Not Yet Graduated)' },
    ...syPool.map((sy) => ({ value: sy, label: `SY ${sy}` })),
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-modal-title"
    >
      <div className="fixed inset-0 bg-ink-primary/40" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-surface shadow-2xl"
      >
        {/* Header (pinned) */}
        <div className="flex shrink-0 items-center justify-between px-5 py-3">
          <div>
            <p className="typo-meta-header">{metaLabelMap[mode.type]}</p>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5">
              <h3 id="student-modal-title" className="typo-card-heading">
                {headingText}
              </h3>
              <span className="text-[11.5px] text-ink-secondary">
                Fields marked with <span className="font-semibold text-ink-primary">(*)</span> are mandatory.
              </span>
            </div>
          </div>
          <UiButton
            variant="subtle"
            size="icon"
            onClick={onClose}
            aria-label="Close modal"
          >
            <Xmark className="h-4 w-4" />
          </UiButton>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-5 py-1.5">
          {errorMsg && (
            <div className="rounded-xl bg-[#FEF2F2] px-3.5 py-2 text-[12px] font-medium text-[#991B1B]">
              {errorMsg}
            </div>
          )}

          {/* Top Identity + Portrait Summary */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="flex h-[168px] w-36 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#F6F8F6]">
              {activePortraitSrc ? (
                <img
                  src={activePortraitSrc}
                  alt={`${firstName} ${lastName}`}
                  className="pointer-events-none h-full w-full select-none object-cover"
                />
              ) : !eligible ? (
                <div className="flex flex-col items-center gap-1 text-ink-secondary">
                  <Lock className="h-4 w-4" />
                  <span className="text-[10px] font-medium">Locked</span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1 px-2 text-center text-gold-ink">
                  <Camera className="h-4 w-4" />
                  <span className="text-[10.5px] font-medium">Portrait Pending</span>
                </div>
              )}
            </div>

            <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="px-1 py-0.5">
                <label className="typo-meta-header block">First Name *</label>
                <input
                  type="text"
                  value={firstName}
                  disabled={mode.type === 'add-level'}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First name"
                  className="mt-1 w-full rounded-[12px] bg-[#EDF4EF] px-3 py-2 text-[13px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none disabled:opacity-70"
                />
              </div>

              <div className="px-1 py-0.5">
                <label className="typo-meta-header block">Last Name *</label>
                <input
                  type="text"
                  value={lastName}
                  disabled={mode.type === 'add-level'}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Last name"
                  className="mt-1 w-full rounded-[12px] bg-[#EDF4EF] px-3 py-2 text-[13px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none disabled:opacity-70"
                />
              </div>

              <div className="px-1 py-0.5">
                <label className="typo-meta-header block">Middle Initial</label>
                <input
                  type="text"
                  value={middleInitial}
                  disabled={mode.type === 'add-level'}
                  onChange={(e) => setMiddleInitial(e.target.value)}
                  placeholder="Complete Middle Name"
                  className="mt-1 w-full rounded-[12px] bg-[#EDF4EF] px-3 py-2 text-[13px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none disabled:opacity-70"
                />
              </div>

              <div className="px-1 py-0.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="typo-meta-header block">Student ID *</label>
                  <span
                    className={`tabular-nums text-[10.5px] font-semibold ${
                      deptStudentId.length === 10 ? 'text-brand' : 'text-ink-secondary/75'
                    }`}
                  >
                    {deptStudentId.length}/10
                  </span>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={deptStudentId}
                  onChange={(e) =>
                    setDeptStudentId(e.target.value.replace(/\D/g, '').slice(0, 10))
                  }
                  placeholder="2024016485"
                  className="tabular-nums mt-1 w-full rounded-[12px] bg-[#EDF4EF] px-3 py-2 text-[13px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Academic & Contact Cards */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="px-1 py-0.5">
              <label className="typo-meta-header mb-1 block">Department *</label>
              <HoverDropdown
                value={department}
                options={deptOptions}
                onChange={handleDepartmentChange}
              />
            </div>

            <div className="px-1 py-0.5">
              <label className="typo-meta-header mb-1 block">Year Level *</label>
              <HoverDropdown
                value={yearLevel}
                options={levelOptions}
                onChange={handleYearLevelChange}
              />
            </div>

            <div className="px-1 py-0.5">
              <label className="typo-meta-header mb-1 block">
                {department === 'Senior High'
                  ? 'Strand'
                  : department === 'College' || department === 'Masteral'
                    ? 'Course / Degree Program'
                    : 'Course / Strand'}
              </label>
              {department === 'Senior High' ? (
                <HoverDropdown
                  value={courseOrStrand}
                  options={shsStrandOptions}
                  placeholder="Select Strand"
                  onChange={handleShsStrandChange}
                />
              ) : department === 'College' || department === 'Masteral' ? (
                <HoverDropdown
                  value={courseOrStrand}
                  options={courseDropdownOptions}
                  placeholder="Select Degree Program"
                  onChange={setCourseOrStrand}
                />
              ) : (
                <input
                  type="text"
                  value={courseOrStrand}
                  onChange={(e) => setCourseOrStrand(e.target.value)}
                  placeholder={
                    department === 'Junior High'
                      ? 'Basic Education Curriculum'
                      : 'General Education'
                  }
                  className="w-full rounded-[12px] bg-[#EDF4EF] px-3 py-2 text-[13px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                />
              )}
            </div>

            <div className="px-1 py-0.5">
              <label className="typo-meta-header mb-1 block">Section</label>
              {sectionDropdownOptions.length > 0 ? (
                <HoverDropdown
                  value={section}
                  options={sectionDropdownOptions}
                  placeholder="Select Section"
                  onChange={setSection}
                />
              ) : (
                <input
                  type="text"
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  placeholder="Not Assigned"
                  className="w-full rounded-[12px] bg-[#EDF4EF] px-3 py-2 text-[13px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none"
                />
              )}
            </div>

            <div className="px-1 py-0.5">
              <label className="typo-meta-header mb-1 block">Gender</label>
              <HoverDropdown
                value={gender}
                disabled={mode.type === 'add-level'}
                options={[
                  { value: 'Male', label: 'Male' },
                  { value: 'Female', label: 'Female' },
                ]}
                onChange={setGender}
              />
            </div>

            <div className="px-1 py-0.5">
              <label className="typo-meta-header block">Mobile Number</label>
              <input
                type="text"
                value={phoneNumber}
                disabled={mode.type === 'add-level'}
                onBlur={() => setPhoneNumber(formatPhoneNumber(phoneNumber))}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="0917-000-0000"
                className="tabular-nums mt-1 w-full rounded-[12px] bg-[#EDF4EF] px-3 py-2 text-[13px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none disabled:opacity-70"
              />
            </div>

            <div className="px-1 py-0.5">
              <label className="typo-meta-header mb-1 block">SY Graduated</label>
              <HoverDropdown
                value={schoolYear}
                options={schoolYearDropdownOptions}
                placeholder="In Progress (Not Yet Graduated)"
                onChange={setSchoolYear}
              />
            </div>

            <div className="px-1 py-0.5">
              <p className="typo-meta-header mb-1">Graduating Portrait (.JPG / .JPEG)</p>
              {!eligible ? (
                <div className="flex items-center gap-1.5 rounded-[12px] bg-[#EDF4EF] px-3 py-2 text-[13px] font-medium text-ink-secondary">
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span>Locked (Non-Graduating Tier)</span>
                </div>
              ) : (
                <div className="flex min-h-[40px] items-center justify-between gap-2 rounded-[12px] bg-[#EDF4EF] px-3 py-1.5">
                  <span
                    title={
                      stagedPortrait
                        ? `Ready: ${stagedPortrait.compressedKb} KB (${stagedPortrait.width}×${stagedPortrait.height}px)`
                        : undefined
                    }
                    className="tabular-nums min-w-0 truncate text-[12.5px] font-medium text-ink-primary"
                  >
                    {stagedPortrait
                      ? `Ready • ${stagedPortrait.compressedKb} KB`
                      : editRecord?.photo_url
                        ? `Uploaded • ${editRecord.photo_size_kb ?? 0} KB`
                        : 'Pending Portrait'}
                  </span>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <input
                      ref={portraitInputRef}
                      type="file"
                      accept=".jpg,.jpeg,image/jpeg"
                      className="hidden"
                      onChange={(e) => void handlePortraitFileSelect(e.target.files?.[0])}
                    />
                    {stagedPortrait && (
                      <UiButton
                        type="button"
                        variant="subtle"
                        size="sm"
                        onClick={() => setStagedPortrait(null)}
                      >
                        Reset
                      </UiButton>
                    )}
                    <UiButton
                      type="button"
                      variant={activePortraitSrc ? 'secondary' : 'gold'}
                      size="sm"
                      disabled={isCompressing}
                      onClick={() => portraitInputRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {isCompressing
                          ? 'Compressing...'
                          : activePortraitSrc
                            ? 'Replace'
                            : 'Upload'}
                      </span>
                    </UiButton>
                  </div>
                </div>
              )}
            </div>

            <div className="px-1 py-0.5 sm:col-span-2">
              <label className="typo-meta-header block">Residential Address *</label>
              <input
                type="text"
                value={address}
                disabled={mode.type === 'add-level'}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Barangay, City, Province"
                className="mt-1 w-full rounded-[12px] bg-[#EDF4EF] px-3 py-2 text-[13px] font-medium text-ink-primary placeholder:font-normal placeholder:text-ink-secondary/80 focus:bg-[#E4EFE8] focus:outline-none disabled:opacity-70"
              />
            </div>
          </div>

          {/* Archived Academic Levels summary */}
          {existingStudent && existingStudent.records.length > 0 && (
            <div className="pt-0.5">
              <p className="typo-meta-header mb-1.5">
                Archived Academic Levels ({existingStudent.records.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[...existingStudent.records]
                  .sort(
                    (a, b) =>
                      DEPARTMENT_ORDER.indexOf(a.department) -
                      DEPARTMENT_ORDER.indexOf(b.department)
                  )
                  .map((rec) => (
                    <span
                      key={rec.id}
                      className={`tabular-nums rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        editRecord && rec.id === editRecord.id
                          ? 'bg-brand text-white'
                          : 'bg-canvas text-ink-secondary'
                      }`}
                    >
                      {rec.department} ({rec.year_level}) • {rec.department_student_id}
                    </span>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions (pinned) */}
        <div className="flex shrink-0 items-center justify-end gap-2.5 px-5 py-3">
          <UiButton variant="secondary" size="md" disabled={isSubmitting} onClick={onClose}>
            Cancel
          </UiButton>
          <MorphButton
            type="submit"
            status={morphStatus}
            disabled={isSubmitting}
            idleLabel={
              mode.type === 'create'
                ? 'Save Student Record'
                : mode.type === 'edit'
                  ? 'Update Record'
                  : 'Attach Academic Level'
            }
            successLabel="Saved"
          />
        </div>
      </form>
    </div>
  );
}
