import { toPng } from 'html-to-image';
import * as XLSX from 'xlsx';

export async function exportElementToPng(
  element: HTMLElement,
  filename: string,
  preferShare = false
): Promise<'shared' | 'downloaded'> {
  const dataUrl = await toPng(element, {
    pixelRatio: 2,
    cacheBust: true,
    backgroundColor: '#ffffff',
  });

  if (preferShare && navigator.share && navigator.canShare) {
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ title: filename, files: [file] });
        return 'shared';
      }
    } catch {
      // fallback to download
    }
  }

  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  return 'downloaded';
}

export interface ExcelSheetDef {
  name: string;
  rows: Record<string, string | number>[];
}

export function exportToExcel(sheets: ExcelSheetDef[], filename: string): void {
  const wb = XLSX.utils.book_new();
  if (!wb.Workbook) wb.Workbook = {};
  wb.Workbook.Views = [{ RTL: true }];

  for (const sheet of sheets) {
    const ws = XLSX.utils.json_to_sheet(sheet.rows.length > 0 ? sheet.rows : [{ پیام: 'داده‌ای ثبت نشده است' }]);
    const safeName = sheet.name.slice(0, 31).replace(/[\\/?*[\]:]/g, ' ');
    XLSX.utils.book_append_sheet(wb, ws, safeName);
  }
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export async function shareOrCopyText(text: string, title = 'معلم‌یار'): Promise<'shared' | 'copied'> {
  if (navigator.share) {
    try {
      await navigator.share({ title, text });
      return 'shared';
    } catch {
      // fallback to clipboard
    }
  }
  await navigator.clipboard.writeText(text);
  return 'copied';
}
