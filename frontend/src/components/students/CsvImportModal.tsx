import { useState } from 'react';
import Papa from 'papaparse';
import { Download, Table2Columns, Upload, Xmark } from 'iconoir-react';
import {
  DEPARTMENT_ORDER,
  formatPhoneNumber,
  normalizeMiddleInitial,
  type CsvImportRowInput,
  type CsvPreviewRow,
  type Department,
  type StudentWithRecordsDTO,
} from '@api/contracts/students.contract';

interface CsvImportModalProps {
  open: boolean;
  existingStudents: StudentWithRecordsDTO[];
  onClose: () => void;
  onCommitImport: (rows: CsvPreviewRow[]) => void;
  onErrorToast: (title: string, message: string) => void;
}

const TEMPLATE_CSV =
  'First Name,Middle Initial,Last Name,Address,Phone Number,Department,Course/Strand,Year Level,Department Student ID,School Year Graduated\n';

export function CsvImportModal({
  open,
  existingStudents,
  onClose,
  onCommitImport,
  onErrorToast,
}: CsvImportModalProps) {
  const [previewRows, setPreviewRows] = useState<CsvPreviewRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);

  if (!open) return null;

  const classifyRows = (rawRows: CsvImportRowInput[]): CsvPreviewRow[] => {
    const identityMap = new Map<string, string>();
    const usedIds = new Set<string>();

    for (const st of existingStudents) {
      const key = `${st.first_name.trim().toLowerCase()}|${normalizeMiddleInitial(
        st.middle_initial
      ).toLowerCase()}|${st.last_name.trim().toLowerCase()}`;
      identityMap.set(key, st.id);
      for (const rec of st.records) {
        usedIds.add(`${rec.department}::${rec.department_student_id.trim().toUpperCase()}`);
      }
    }

    return rawRows.map((row, idx) => {
      const mi = normalizeMiddleInitial(row.middle_initial);
      const phone = formatPhoneNumber(row.phone_number);
      const key = `${row.first_name.trim().toLowerCase()}|${mi.toLowerCase()}|${row.last_name
        .trim()
        .toLowerCase()}`;

      const matchedStudentId = identityMap.get(key);
      const deptValid = DEPARTMENT_ORDER.includes(row.department);
      const deptKey = `${row.department}::${row.department_student_id.trim().toUpperCase()}`;

      let conflictError: string | undefined;
      if (!row.first_name.trim() || !row.last_name.trim() || !row.department_student_id.trim()) {
        conflictError = 'Missing required identity or student ID field';
      } else if (!deptValid) {
        conflictError = `Unknown department "${row.department}"`;
      } else if (usedIds.has(deptKey)) {
        conflictError = `Duplicate ID ${row.department_student_id} in ${row.department}`;
      } else {
        usedIds.add(deptKey);
      }

      return {
        ...row,
        middle_initial: mi,
        phone_number: phone,
        rowIndex: idx + 1,
        matchStatus: matchedStudentId ? 'Link to Existing Alumni' : 'New Student Profile',
        matchedStudentId,
        conflictError,
      };
    });
  };

  const parseCsvString = (csvText: string, sourceLabel: string) => {
    const result = Papa.parse<Record<string, string>>(csvText, {
      header: true,
      skipEmptyLines: true,
    });

    if (result.errors.length > 0 && result.data.length === 0) {
      onErrorToast('CSV Parse Error', result.errors[0].message);
      return;
    }

    const mapped: CsvImportRowInput[] = result.data.map((r) => ({
      first_name: (r['First Name'] ?? r['first_name'] ?? '').trim(),
      middle_initial: (r['Middle Initial'] ?? r['middle_initial'] ?? '').trim(),
      last_name: (r['Last Name'] ?? r['last_name'] ?? '').trim(),
      address: (r['Address'] ?? r['address'] ?? '').trim(),
      phone_number: (r['Phone Number'] ?? r['phone_number'] ?? '').trim(),
      department: (r['Department'] ?? r['department'] ?? '').trim() as Department,
      course_or_strand: (r['Course/Strand'] ?? r['course_or_strand'] ?? '').trim(),
      year_level: (r['Year Level'] ?? r['year_level'] ?? '').trim(),
      department_student_id: (r['Department Student ID'] ?? r['department_student_id'] ?? '').trim(),
      school_year_graduated: (r['School Year Graduated'] ?? r['school_year_graduated'] ?? '').trim(),
    }));

    setFileName(sourceLabel);
    setPreviewRows(classifyRows(mapped));
  };

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      onErrorToast('Invalid File', 'Please select a .csv roster file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      parseCsvString(String(reader.result ?? ''), file.name);
    };
    reader.readAsText(file);
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([TEMPLATE_CSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'norminian-roster-template.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const validRows = previewRows.filter((r) => !r.conflictError);
  const alumniCount = validRows.filter((r) => r.matchStatus === 'Link to Existing Alumni').length;
  const newCount = validRows.filter((r) => r.matchStatus === 'New Student Profile').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-ink-primary/40" onClick={onClose} />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-hairline bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-hairline px-5 py-4">
          <div>
            <h3 className="typo-card-heading">Bulk CSV Roster Import &amp; Alumni Linking</h3>
            <p className="mt-0.5 text-[12.5px] text-ink-secondary">
              Normalizes middle initials &amp; 11-digit phones, and automatically links matching alumni profiles.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-ink-secondary hover:bg-canvas hover:text-ink-primary"
          >
            <Xmark className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-dashed border-hairline bg-canvas p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <Table2Columns className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[13px] font-semibold text-ink-primary">
                  {fileName ? `Loaded: ${fileName}` : 'Upload Student Roster CSV'}
                </p>
                <p className="text-[12px] text-ink-secondary">
                  Headers: First Name, Middle Initial, Last Name, Address, Phone Number, Department, Course/Strand, Year Level, Department Student ID, School Year Graduated
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="btn-tactile inline-flex items-center gap-1.5 rounded-lg bg-brand-soft px-3 py-1.5 text-[12.5px] font-medium text-ink-primary hover:text-brand"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Template CSV</span>
              </button>
              <label className="btn-tactile inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-brand-hover">
                <Upload className="h-3.5 w-3.5" />
                <span>Choose CSV</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          {previewRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
                <span className="tabular-nums rounded-full bg-brand-soft px-2.5 py-0.5 font-medium text-brand">
                  {newCount} New Student Profile
                </span>
                <span className="tabular-nums rounded-full bg-gold-soft px-2.5 py-0.5 font-medium text-gold-ink">
                  {alumniCount} Link to Existing Alumni
                </span>
                {previewRows.length - validRows.length > 0 && (
                  <span className="tabular-nums rounded-full bg-[#FEF2F2] px-2.5 py-0.5 font-medium text-[#991B1B]">
                    {previewRows.length - validRows.length} Conflict / Skipped
                  </span>
                )}
              </div>

              <div className="overflow-x-auto rounded-lg border border-hairline">
                <table className="min-w-full border-collapse text-left text-[12.5px]">
                  <thead>
                    <tr className="border-b border-hairline bg-canvas">
                      <th className="typo-meta-header px-3 py-2">#</th>
                      <th className="typo-meta-header px-3 py-2">Normalized Student</th>
                      <th className="typo-meta-header px-3 py-2">Phone</th>
                      <th className="typo-meta-header px-3 py-2">Stage &amp; ID</th>
                      <th className="typo-meta-header px-3 py-2">Match Classification</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((row) => (
                      <tr key={row.rowIndex}>
                        <td className="tabular-nums px-3 py-2 text-ink-secondary">{row.rowIndex}</td>
                        <td className="px-3 py-2 font-medium text-ink-primary">
                          {row.first_name} {row.middle_initial} {row.last_name}
                        </td>
                        <td className="tabular-nums px-3 py-2 text-ink-secondary">
                          {row.phone_number || '—'}
                        </td>
                        <td className="tabular-nums px-3 py-2 text-ink-primary">
                          {row.department} ({row.year_level}) • {row.department_student_id}
                        </td>
                        <td className="px-3 py-2">
                          {row.conflictError ? (
                            <span className="rounded-full bg-[#FEF2F2] px-2 py-0.5 text-[11px] font-medium text-[#991B1B]">
                              {row.conflictError}
                            </span>
                          ) : row.matchStatus === 'Link to Existing Alumni' ? (
                            <span className="rounded-full bg-gold-soft px-2 py-0.5 text-[11px] font-medium text-gold-ink">
                              Link to Existing Alumni
                            </span>
                          ) : (
                            <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand">
                              New Student Profile
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-hairline px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile rounded-lg border border-hairline bg-surface px-4 py-2 text-[13.5px] font-medium text-ink-primary hover:bg-canvas"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={validRows.length === 0}
            onClick={() => {
              onCommitImport(validRows);
              setPreviewRows([]);
              setFileName(null);
            }}
            className="btn-tactile rounded-lg bg-brand px-4 py-2 text-[13.5px] font-medium text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            Commit Import ({validRows.length})
          </button>
        </div>
      </div>
    </div>
  );
}
