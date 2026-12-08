import { z } from "zod";
import { IMPORT_FIELDS } from "./fields";
import { MAX_BYTES, MAX_COLUMNS } from "./limits";

const csvText = z.string().min(1, "Choose a CSV file").max(MAX_BYTES + 1024, "That file is too big (2 MB is the limit)");
const colIndex = z.number().int().min(0).max(MAX_COLUMNS - 1).nullable();

export const mappingSchema = z.object(Object.fromEntries(IMPORT_FIELDS.map((f) => [f, colIndex])) as Record<(typeof IMPORT_FIELDS)[number], typeof colIndex>);

export const analyzeSchema = z.object({ csvText });
export const previewSchema = z.object({ csvText, mapping: mappingSchema });
export const confirmSchema = previewSchema.extend({ filename: z.string().trim().max(200).default("") });
export const undoSchema = z.object({ batchId: z.uuid() });
