// Helper functions for TaxCaseFormModal
export function formatDateForInput(date: string | undefined): string {
  return date ?? '';
}

export function parseInputToNumber(value: string): number {
  const num = parseFloat(value.replace(/,/g, ''));
  return isNaN(num) ? 0 : num;
}