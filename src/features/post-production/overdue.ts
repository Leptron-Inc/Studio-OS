/**
 * A deliverable is overdue when it is not done, has a due date, and that date is before today.
 * Due today is NOT overdue. Both dates are "YYYY-MM-DD" (IST calendar days), so plain string
 * comparison is correct. `today` comes from todayIST(); the database uses today_ist() for the same rule.
 */
export function isOverdue(d: { status: string; due_date: string | null }, today: string): boolean {
  return d.status !== "done" && d.due_date !== null && d.due_date < today;
}
