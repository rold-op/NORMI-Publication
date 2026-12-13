import { useEffect, useMemo, useState } from 'react';
import { CheckCircle, Download, Page, Table2Columns, Xmark } from 'iconoir-react';
import type { ClaimingLogDTO } from '@api/contracts/claiming.contract';
import { HoverDropdown } from '../common/HoverDropdown';
import { UiButton } from '../common/UiButton';

export type ClaimExportFormat = 'csv' | 'xlsx' | 'pdf';

interface ClaimExportModalProps {
  open: boolean;
  logs: ClaimingLogDTO[];
  schoolYearOptions: Array<{ value: string; label: string }>;
  initialItemFilter: string;
  initialDepartmentFilter: string;
  initialSchoolYearFilter: string;
  onClose: () => void;
  onExportComplete: (message: string) => void;
}

const ITEM_OPTIONS = [
  { value: 'ALL', label: 'All Claimed Items' },
  { value: 'yearbook', label: 'Yearbook' },
  { value: 'school_papers', label: 'School Papers' },
] as const;

const DEPARTMENT_OPTIONS = [
  { value: 'ALL', label: 'All Departments' },
  { value: 'Elementary', label: 'Elementary' },
  { value: 'Junior High', label: 'Junior High School' },
  { value: 'Senior High', label: 'Senior High School' },
  { value: 'College', label: 'College' },
] as const;

const EXPORT_HEADERS = [
  'Claim ID',
  'Date & Time Claimed',
  'Student ID',
  'Full Name',
  'Department',
  'Course / Strand',
  'School Year',
  'Item Claimed',
  'Verification Method',
  'Approved By',
  'Remarks',
] as const;

function formatItemLabel(item: ClaimingLogDTO['item_type']): string {
  if (item === 'both') return 'Both (Yearbook & School Papers)';
  if (item === 'yearbook') return 'Yearbook';
  return 'School Papers';
}

function formatMethodLabel(method: ClaimingLogDTO['verification_method']): string {
  return method === 'rfid_tap' ? 'RFID Tap' : 'Manual Name Search';
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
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

export function ClaimExportModal({
  open,
  logs,
  schoolYearOptions,
  initialItemFilter,
  initialDepartmentFilter,
  initialSchoolYearFilter,
  onClose,
  onExportComplete,
}: ClaimExportModalProps) {
  const [itemFilter, setItemFilter] = useState(initialItemFilter);
  const [departmentFilter, setDepartmentFilter] = useState(initialDepartmentFilter);
  const [schoolYearFilter, setSchoolYearFilter] = useState(initialSchoolYearFilter);
  const [format, setFormat] = useState<ClaimExportFormat>('csv');

  useEffect(() => {
    if (!open) return;
    setItemFilter(initialItemFilter);
    setDepartmentFilter(initialDepartmentFilter);
    setSchoolYearFilter(initialSchoolYearFilter);
  }, [open, initialItemFilter, initialDepartmentFilter, initialSchoolYearFilter]);

  const matchedLogs = useMemo(() => {
    return logs.filter((log) => {
      if (itemFilter === 'yearbook' && log.item_type !== 'yearbook' && log.item_type !== 'both') {
        return false;
      }
      if (
        itemFilter === 'school_papers' &&
        log.item_type !== 'school_papers' &&
        log.item_type !== 'both'
      ) {
        return false;
      }
      if (departmentFilter !== 'ALL' && log.department !== departmentFilter) {
        return false;
      }
      if (schoolYearFilter !== 'ALL' && (log.school_year ?? '') !== schoolYearFilter) {
        return false;
      }
      return true;
    });
  }, [logs, itemFilter, departmentFilter, schoolYearFilter]);

  if (!open) return null;

  const handleConfirmExport = () => {
    if (matchedLogs.length === 0) return;

    const rows = matchedLogs.map((log) => [
      log.id,
      formatDateTime(log.claimed_at),
      log.institutional_student_id,
      log.student_full_name,
      log.department,
      log.course_or_strand ?? '—',
      log.school_year ? `SY ${log.school_year}` : '—',
      formatItemLabel(log.item_type),
      formatMethodLabel(log.verification_method),
      log.approved_by_name,
      log.remarks ?? '',
    ]);

    const stamp = new Date().toISOString().slice(0, 10);
    const baseFilename = `normi-claim-logs_${itemFilter.toLowerCase()}_${stamp}`;

    if (format === 'csv') {
      const csvLines = [
        EXPORT_HEADERS.map((h) => escapeCsvCell(h)).join(','),
        ...rows.map((r) => r.map((c) => escapeCsvCell(c)).join(',')),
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
      onExportComplete(`Exported ${rows.length} claiming log records as CSV.`);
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
  <Worksheet ss:Name="NORMI Claiming Logs">
    <Table>${xmlRows}</Table>
  </Worksheet>
</Workbook>`;

      const blob = new Blob([workbookXml], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${baseFilename}.xls`;
      link.click();
      URL.revokeObjectURL(url);
      onExportComplete(`Exported ${rows.length} claiming log records for Excel.`);
      onClose();
      return;
    }

    const printWin = window.open('', '_blank', 'width=1100,height=768');
    if (!printWin) {
      onExportComplete('Pop-up blocked — allow pop-ups to print the PDF report.');
      return;
    }
    printWin.opener = null;
    const tableRowsHtml = rows
      .map((r) => `<tr>${r.map((cell) => `<td>${escapeXml(cell)}</td>`).join('')}</tr>`)
      .join('');
    printWin.document.write(`<!doctype html>
<html>
  <head>
    <title>NORMI Claiming & Release Logs</title>
    <style>
      body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #111827; padding: 24px; }
      h1 { margin: 0; font-size: 19px; color: #17582D; }
      p { margin: 4px 0 16px; font-size: 12px; color: #4B5563; }
      table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
      th { background: #17582D; color: #fff; text-align: left; padding: 7px 8px; }
      td { border-bottom: 1px solid #E5E7EB; padding: 6px 8px; }
      tr:nth-child(even) td { background: #F8FAF8; }
      @media print { body { padding: 0; } }
    </style>
  </head>
  <body>
    <h1>Northern Mindanao Colleges, Inc. — Yearbook &amp; School Papers Claiming Logs</h1>
    <p>Total Claim Records: ${rows.length} • Generated: ${escapeXml(formatDateTime(new Date().toISOString()))}</p>
    <table>
      <thead><tr>${EXPORT_HEADERS.map((h) => `<th>${escapeXml(h)}</th>`).join('')}</tr></thead>
      <tbody>${tableRowsHtml}</tbody>
    </table>
    <script>window.onload = function() { window.print(); };</script>
  </body>
</html>`);
    printWin.document.close();
    onExportComplete(`Opened printable PDF report for ${rows.length} claiming logs.`);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="claim-export-modal-title"
    >
      <div className="fixed inset-0 bg-ink-primary/40" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg rounded-2xl bg-[#FFFFFF] p-6 shadow-2xl overflow-visible">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="typo-meta-header">Release Audit Export</p>
            <h3 id="claim-export-modal-title" className="typo-card-heading mt-0.5">
              Export Claim Logs
            </h3>
          </div>
          <UiButton variant="subtle" size="icon" onClick={onClose} aria-label="Close export modal">
            <Xmark className="h-4 w-4" />
          </UiButton>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="typo-meta-header mb-1.5 block">Claimed Item</label>
            <HoverDropdown
              value={itemFilter}
              options={ITEM_OPTIONS}
              placeholder="All Claimed Items"
              onChange={setItemFilter}
            />
          </div>

          <div>
            <label className="typo-meta-header mb-1.5 block">Department</label>
            <HoverDropdown
              value={departmentFilter}
              options={DEPARTMENT_OPTIONS}
              placeholder="All Departments"
              onChange={setDepartmentFilter}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="typo-meta-header mb-1.5 block">School Year</label>
            <HoverDropdown
              value={schoolYearFilter}
              options={schoolYearOptions}
              placeholder="All School Years"
              onChange={setSchoolYearFilter}
            />
          </div>
        </div>

        <div className="mt-5">
          <p className="typo-meta-header mb-2">File Format</p>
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

        <div
          className={`mt-5 flex items-center gap-2.5 rounded-[12px] px-4 py-3 text-[13px] font-medium ${
            matchedLogs.length > 0 ? 'bg-brand-soft text-brand' : 'bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          <CheckCircle className="h-4 w-4 shrink-0" />
          <span className="tabular-nums">
            {matchedLogs.length > 0
              ? `Ready to export ${matchedLogs.length.toLocaleString()} claiming log ${
                  matchedLogs.length === 1 ? 'record' : 'records'
                }`
              : 'No claiming logs match the selected filters'}
          </span>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <UiButton variant="secondary" size="md" onClick={onClose}>
            Cancel
          </UiButton>
          <UiButton
            variant="primary"
            size="md"
            disabled={matchedLogs.length === 0}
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
