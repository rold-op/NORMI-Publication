import { useEffect, useMemo, useState } from 'react';
import { CheckCircle, Download, Page, Table2Columns, Xmark } from 'iconoir-react';
import {
  isVerifiedAlumniArchiveRecord,
  type AcademicRecordDTO,
  type Department,
  type StudentWithRecordsDTO,
} from '@api/contracts/students.contract';
import { HoverDropdown } from '../common/HoverDropdown';
import { UiButton } from '../common/UiButton';

export interface AlumniFilterState {
  search: string;
  department: 'ALL' | 'Elementary' | 'Junior High' | 'Senior High' | 'College';
  schoolYear: string;
  strand: string;
  course: string;
}

export type AlumniExportFormat = 'csv' | 'xlsx' | 'pdf';

export interface VerifiedAlumniEntry {
  student: StudentWithRecordsDTO;
  record: AcademicRecordDTO;
  fullName: string;
  strand: string;
  course: string;
  yearGraduated: string;
  verifiedDateLabel: string;
}

interface AlumniExportModalProps {
  open: boolean;
  verifiedEntries: VerifiedAlumniEntry[];
  initialFilters: AlumniFilterState;
  schoolYearOptions: Array<{ value: string; label: string }>;
  strandOptions: Array<{ value: string; label: string }>;
  courseOptions: Array<{ value: string; label: string }>;
  onClose: () => void;
  onExportComplete: (message: string) => void;
}

const DEPARTMENT_OPTIONS = [
  { value: 'ALL', label: 'All Departments' },
  { value: 'Elementary', label: 'Elementary' },
  { value: 'Junior High', label: 'Junior High School' },
  { value: 'Senior High', label: 'Senior High School' },
  { value: 'College', label: 'College' },
] as const;

const EXPORT_HEADERS = [
  'Student ID',
  'Full Name',
  'Department',
  'Strand',
  'Course / Program',
  'School Year Graduated',
  'Year Graduated',
  'Verification Date',
] as const;

function displayDepartmentLabel(dept: Department): string {
  if (dept === 'Junior High') return 'Junior High School';
  if (dept === 'Senior High') return 'Senior High School';
  return dept;
}

function escapeCsvCell(val: string): string {
  return val.includes(',') || val.includes('"') || val.includes('\n') || val.includes('\r')
    ? `"${val.replace(/"/g, '""')}"`
    : val;
}

function escapeXml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildRowsForExport(entries: VerifiedAlumniEntry[]): string[][] {
  return entries
    .filter(({ record }) => isVerifiedAlumniArchiveRecord(record))
    .map(({ record, fullName, strand, course, yearGraduated, verifiedDateLabel }) => [
      record.department_student_id,
      fullName,
      displayDepartmentLabel(record.department),
      strand,
      course,
      record.school_year_graduated ? `SY ${record.school_year_graduated}` : '—',
      yearGraduated || '—',
      verifiedDateLabel,
    ]);
}

export function AlumniExportModal({
  open,
  verifiedEntries,
  initialFilters,
  schoolYearOptions,
  strandOptions,
  courseOptions,
  onClose,
  onExportComplete,
}: AlumniExportModalProps) {
  const [department, setDepartment] = useState<AlumniFilterState['department']>(
    initialFilters.department
  );
  const [schoolYear, setSchoolYear] = useState<string>(initialFilters.schoolYear);
  const [strand, setStrand] = useState<string>(initialFilters.strand);
  const [course, setCourse] = useState<string>(initialFilters.course);
  const [format, setFormat] = useState<AlumniExportFormat>('csv');

  useEffect(() => {
    if (!open) return;
    setDepartment(initialFilters.department);
    setSchoolYear(initialFilters.schoolYear);
    setStrand(
      initialFilters.department === 'ALL' || initialFilters.department === 'Senior High'
        ? initialFilters.strand
        : 'ALL'
    );
    setCourse(
      initialFilters.department === 'ALL' || initialFilters.department === 'College'
        ? initialFilters.course
        : 'ALL'
    );
  }, [open, initialFilters]);

  const strandDisabled = department !== 'ALL' && department !== 'Senior High';
  const courseDisabled = department !== 'ALL' && department !== 'College';

  const handleDepartmentChange = (nextVal: string) => {
    const nextDept = nextVal as AlumniFilterState['department'];
    setDepartment(nextDept);
    if (nextDept !== 'ALL' && nextDept !== 'Senior High') {
      setStrand('ALL');
    }
    if (nextDept !== 'ALL' && nextDept !== 'College') {
      setCourse('ALL');
    }
  };

  const matchedEntries = useMemo(() => {
    return verifiedEntries.filter((entry) => {
      if (!isVerifiedAlumniArchiveRecord(entry.record)) return false;
      if (department !== 'ALL' && entry.record.department !== department) return false;
      if (schoolYear !== 'ALL' && (entry.record.school_year_graduated ?? '') !== schoolYear) {
        return false;
      }
      if (!strandDisabled && strand !== 'ALL' && entry.strand !== strand) return false;
      if (!courseDisabled && course !== 'ALL' && entry.course !== course) return false;
      return true;
    });
  }, [verifiedEntries, department, schoolYear, strand, course, strandDisabled, courseDisabled]);

  if (!open) return null;

  const handleConfirmExport = () => {
    if (matchedEntries.length === 0) return;

    const rows = buildRowsForExport(matchedEntries);
    const stamp = new Date().toISOString().slice(0, 10);
    const deptSlug =
      department === 'ALL' ? 'all-departments' : department.toLowerCase().replace(/\s+/g, '-');
    const sySlug = schoolYear === 'ALL' ? 'all-sy' : `sy-${schoolYear}`;
    const baseFilename = `normi-alumni-archive_${deptSlug}_${sySlug}_${stamp}`;

    if (format === 'csv') {
      const csvLines = [
        EXPORT_HEADERS.map((h) => escapeCsvCell(h)).join(','),
        ...rows.map((r) => r.map((cell) => escapeCsvCell(cell)).join(',')),
      ];
      const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${baseFilename}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      onExportComplete(`Exported ${rows.length} verified alumni records as CSV.`);
      onClose();
      return;
    }

    if (format === 'xlsx') {
      const xmlRows = [
        `<Row ss:StyleID="Header">${EXPORT_HEADERS.map(
          (h) => `<Cell><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`
        ).join('')}</Row>`,
        ...rows.map(
          (r) =>
            `<Row>${r
              .map((cell) => `<Cell><Data ss:Type="String">${escapeXml(cell)}</Data></Cell>`)
              .join('')}</Row>`
        ),
      ].join('');

      const workbookXml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Header">
      <Font ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#17582D" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="NORMI Alumni Archive">
    <Table>${xmlRows}</Table>
  </Worksheet>
</Workbook>`;

      const blob = new Blob([workbookXml], {
        type: 'application/vnd.ms-excel;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${baseFilename}.xls`;
      link.click();
      URL.revokeObjectURL(url);
      onExportComplete(`Exported ${rows.length} verified alumni records for Excel.`);
      onClose();
      return;
    }

    // Printable PDF Report via clean print window
    const printWin = window.open('', '_blank', 'width=1024,height=768');
    if (!printWin) {
      onExportComplete('Pop-up blocked — please allow pop-ups to print the PDF report.');
      return;
    }
    printWin.opener = null;

    const tableRowsHtml = rows
      .map(
        (r) =>
          `<tr>${r.map((cell) => `<td>${escapeXml(cell)}</td>`).join('')}</tr>`
      )
      .join('');

    printWin.document.write(`<!doctype html>
<html>
  <head>
    <title>NORMI Alumni Archive Report</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; padding: 28px; }
      h1 { margin: 0; font-size: 20px; color: #17582D; }
      p { margin: 4px 0 18px; font-size: 12px; color: #4B5563; }
      table { width: 100%; border-collapse: collapse; font-size: 11px; }
      th { background: #17582D; color: #fff; text-align: left; padding: 8px 10px; font-weight: 600; }
      td { border-bottom: 1px solid #E5E7EB; padding: 7px 10px; }
      tr:nth-child(even) td { background: #F8FAF8; }
      @media print { body { padding: 0; } }
    </style>
  </head>
  <body>
    <h1>Northern Mindanao Colleges, Inc. — Verified Alumni Archive</h1>
    <p>Department: ${escapeXml(department === 'ALL' ? 'All Departments' : displayDepartmentLabel(department))} • School Year: ${escapeXml(schoolYear === 'ALL' ? 'All School Years' : `SY ${schoolYear}`)} • Total Verified Alumni: ${rows.length}</p>
    <table>
      <thead>
        <tr>${EXPORT_HEADERS.map((h) => `<th>${escapeXml(h)}</th>`).join('')}</tr>
      </thead>
      <tbody>${tableRowsHtml}</tbody>
    </table>
    <script>window.onload = function() { window.print(); };</script>
  </body>
</html>`);
    printWin.document.close();
    onExportComplete(`Opened printable PDF report for ${rows.length} verified alumni records.`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="alumni-export-modal-title"
    >
      <div className="fixed inset-0 bg-ink-primary/40" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl rounded-2xl bg-[#FFFFFF] p-6 shadow-2xl overflow-visible">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="typo-meta-header">Verified Graduate Export</p>
            <h3 id="alumni-export-modal-title" className="typo-card-heading mt-0.5">
              Export Alumni Records
            </h3>
            <p className="mt-1 text-[12.5px] text-ink-secondary">
              Strictly exports verified graduates with uploaded graduating portraits.
            </p>
          </div>
          <UiButton variant="subtle" size="icon" onClick={onClose} aria-label="Close export modal">
            <Xmark className="h-4 w-4" />
          </UiButton>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="typo-meta-header mb-1.5 block">Department</label>
            <HoverDropdown
              value={department}
              options={DEPARTMENT_OPTIONS}
              placeholder="All Departments"
              onChange={handleDepartmentChange}
            />
          </div>

          <div>
            <label className="typo-meta-header mb-1.5 block">School Year</label>
            <HoverDropdown
              value={schoolYear}
              options={schoolYearOptions}
              placeholder="All School Years"
              onChange={setSchoolYear}
            />
          </div>

          <div>
            <label className="typo-meta-header mb-1.5 block">SHS Strand</label>
            <HoverDropdown
              value={strand}
              options={strandOptions}
              placeholder="All Strands"
              disabled={strandDisabled}
              onChange={setStrand}
            />
          </div>

          <div>
            <label className="typo-meta-header mb-1.5 block">College Course / Program</label>
            <HoverDropdown
              value={course}
              options={courseOptions}
              placeholder="All Courses"
              disabled={courseDisabled}
              onChange={setCourse}
            />
          </div>
        </div>

        {/* Export Format Selector */}
        <div className="mt-5">
          <p className="typo-meta-header mb-2">Export Format</p>
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { id: 'csv', label: 'CSV (.csv)', icon: Table2Columns },
                { id: 'xlsx', label: 'Excel (.xls)', icon: Table2Columns },
                { id: 'pdf', label: 'PDF Report', icon: Page },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = format === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormat(opt.id)}
                  className={`flex items-center justify-center gap-2 rounded-[12px] px-3 py-2.5 text-[12.5px] font-semibold transition-colors ${
                    active
                      ? 'bg-brand text-white'
                      : 'bg-[#EDF4EF] text-ink-primary hover:bg-[#E0ECE4]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Record Preview Count */}
        <div
          className={`mt-5 flex items-center gap-2.5 rounded-[12px] px-4 py-3 text-[13px] font-medium ${
            matchedEntries.length > 0
              ? 'bg-brand-soft text-brand'
              : 'bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          <CheckCircle className="h-4 w-4 shrink-0" />
          <span className="tabular-nums">
            {matchedEntries.length > 0
              ? `Ready to export ${matchedEntries.length.toLocaleString()} verified alumni ${
                  matchedEntries.length === 1 ? 'record' : 'records'
                }`
              : 'No verified alumni records match these export criteria'}
          </span>
        </div>

        {/* Footer Actions */}
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <UiButton variant="secondary" size="md" onClick={onClose}>
            Cancel
          </UiButton>
          <UiButton
            variant="primary"
            size="md"
            disabled={matchedEntries.length === 0}
            onClick={handleConfirmExport}
          >
            <Download className="h-4 w-4" />
            <span>Confirm Export</span>
          </UiButton>
        </div>
      </div>
    </div>
  );
}
