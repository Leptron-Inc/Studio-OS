import { z } from "zod";
import { validateReceipt } from "./schedule";

// razorpay is reserved for v1.1 (the database already accepts it)
export const PAYMENT_METHODS = ["upi", "cash", "bank", "card", "cheque", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const METHOD_LABELS: Record<string, string> = {
  upi: "UPI",
  cash: "Cash",
  bank: "Bank transfer",
  card: "Card",
  cheque: "Cheque",
  razorpay: "Razorpay",
  other: "Other",
};

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date");
const rupees = z.number({ error: "Enter an amount" }).int("Whole rupees only").max(1_000_000_000, "That's too large");

/** The Server Action input for "mark received". */
export const receiptInputSchema = z.object({
  project_id: z.uuid(),
  payment_id: z.uuid(),
  amount: rupees.min(1, "Enter an amount above ₹0"),
  received_on: isoDate,
  method: z.enum(PAYMENT_METHODS, { error: "Choose how it was received" }),
  reference: z.string().trim().max(80, "Keep the reference under 80 characters"),
  idempotency_key: z.string().min(8).max(80),
});
export type ReceiptInput = z.infer<typeof receiptInputSchema>;

/** The dialog's form: same fields, checked against this instalment's balance and today (IST). */
export function receiptFormSchema(balance: number, today: string) {
  return z
    .object({
      amount: rupees.min(1, "Enter an amount above ₹0"),
      received_on: isoDate,
      method: z.enum(PAYMENT_METHODS, { error: "Choose how it was received" }),
      reference: z.string().trim().max(80, "Keep the reference under 80 characters"),
    })
    .superRefine((v, ctx) => {
      const r = validateReceipt({ amount: v.amount, balance, receivedOn: v.received_on, today });
      if (!r.ok) ctx.addIssue({ code: "custom", path: [r.field], message: r.error });
    });
}
export type ReceiptFormValues = z.input<ReturnType<typeof receiptFormSchema>>;

export const voidInputSchema = z.object({
  project_id: z.uuid(),
  receipt_id: z.uuid(),
  reason: z.string().trim().min(3, "Give a short reason").max(200, "Keep the reason under 200 characters"),
});
export type VoidInput = z.infer<typeof voidInputSchema>;
export const voidFormSchema = voidInputSchema.pick({ reason: true });

export const scheduleRowSchema = z.object({
  id: z.uuid().nullable(),
  name: z.string().trim().min(1, "Name this instalment").max(60, "Keep it under 60 characters"),
  amount: rupees.min(1, "Must be above ₹0"),
  due_date: z.string().refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Pick a date"),
});
export const scheduleInputSchema = z.object({
  project_id: z.uuid(),
  rows: z.array(scheduleRowSchema).min(1, "Add at least one instalment").max(20, "At most 20 instalments"),
});
export type ScheduleInput = z.infer<typeof scheduleInputSchema>;

/** The sheet's form rows also carry what's already received (to stop cutting below it). */
export const scheduleFormSchema = z.object({
  rows: z.array(scheduleRowSchema.extend({ paid: z.number(), has_receipts: z.boolean() })).min(1).max(20),
});
export type ScheduleFormValues = z.input<typeof scheduleFormSchema>;

// ---------- expenses & payouts ----------
export const EXPENSE_CATEGORIES = ["travel", "equipment", "food", "album", "software", "rent", "other"] as const;
export const CATEGORY_LABELS: Record<string, string> = {
  travel: "Travel",
  equipment: "Equipment",
  food: "Food",
  album: "Album",
  software: "Software",
  rent: "Rent",
  other: "Other",
};

export const expenseFormSchema = z.object({
  category: z.enum(EXPENSE_CATEGORIES, { error: "Choose a category" }),
  description: z.string().trim().max(200, "Keep it under 200 characters"),
  amount: rupees.min(1, "Enter an amount above ₹0"),
  spent_on: isoDate,
});
export type ExpenseFormValues = z.input<typeof expenseFormSchema>;
export const expenseInputSchema = expenseFormSchema.extend({ project_id: z.uuid(), expense_id: z.uuid().nullable() });
export type ExpenseInput = z.infer<typeof expenseInputSchema>;

export const payoutAmountFormSchema = z.object({ amount: rupees.min(1, "Enter an amount above ₹0") });
export type PayoutAmountValues = z.input<typeof payoutAmountFormSchema>;
