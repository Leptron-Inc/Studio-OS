import { toCsv } from "../calendar/csv.ts";
import { TX_LABELS, type Tx } from "./transactions.ts";

/**
 * CSV rows for the three finance tabs. Whole rupees as plain numbers (no symbol, no commas) so a
 * spreadsheet can add them up. Client names appear only in "By project"; no phone numbers or emails
 * anywhere. Cell escaping and the formula guard come from calendar/csv.ts.
 */
export type ProjectCsvRow = {
  project: string; client: string; contract: number; received: number; balance_due: number;
  overdue: number; expenses: number; payouts: number; profit: number;
};
export type ExpenseCsvRow = { date: string; category: string; description: string | null; amount: number };

export const BY_PROJECT_HEADER = ["Project", "Client", "Contract", "Received", "Balance due", "Overdue", "Expenses", "Crew payouts", "Profit"] as const;
export const COMPANY_HEADER = ["Date", "Category", "Description", "Amount"] as const;
export const TRANSACTIONS_HEADER = ["Date", "Type", "Project", "Description", "Method", "Reference", "In", "Out"] as const;

export const byProjectCsv = (rows: readonly ProjectCsvRow[]) =>
  toCsv([BY_PROJECT_HEADER, ...rows.map((r) => [r.project, r.client, r.contract, r.received, r.balance_due, r.overdue, r.expenses, r.payouts, r.profit])]);

export const companyCsv = (rows: readonly ExpenseCsvRow[]) =>
  toCsv([COMPANY_HEADER, ...rows.map((r) => [r.date, r.category, r.description, r.amount])]);

export const transactionsCsv = (rows: readonly Tx[]) =>
  toCsv([
    TRANSACTIONS_HEADER,
    ...rows.map((r) => [r.date, TX_LABELS[r.type], r.project_name ?? "Company", r.description, r.method, r.reference, r.type === "received" ? r.amount : "", r.type === "received" ? "" : r.amount]),
  ]);
