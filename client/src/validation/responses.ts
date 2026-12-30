import { z } from "zod";
import { roomIdSchema } from "./rooms";

const documentSchema = z.looseObject({
  type: z.literal("doc"),
  content: z.array(z.looseObject({ type: z.string() })).default([]),
});

const metadata = z.object({ id: roomIdSchema, title: z.string().nullable() });
export const roomDetailsSchema = z.discriminatedUnion("protected", [
  metadata.extend({ protected: z.literal(true) }),
  metadata.extend({ protected: z.literal(false), document: documentSchema }),
]);

export const unlockedSchema = z.object({ document: documentSchema });
export const createdSchema = z
  .object({ id: roomIdSchema, path: z.string() })
  .refine(({ id, path }) => path === `/room/${id}`);
export const tokenResponseSchema = z.object({ token: z.string().min(1) });
export const summaryResponseSchema = z.object({ summary: z.string().min(1) });
export const errorResponseSchema = z.object({
  message: z.string().optional(),
  retryAfter: z.number().int().positive().optional(),
});

export type RoomDetails = z.infer<typeof roomDetailsSchema>;
export type RoomDocument = z.infer<typeof documentSchema>;
