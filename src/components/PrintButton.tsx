'use client';

/** Opens the browser's print dialog, where "Save as PDF" makes the PDF. */
export function PrintButton({ label = 'PDF татах / Хэвлэх' }: { label?: string }) {
  return <button className="btn dark small press" onClick={() => window.print()}>{label}</button>;
}
