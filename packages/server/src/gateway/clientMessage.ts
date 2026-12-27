import { COLUMNS, GOOD_IDS, HALVES, HOLE_SHAPES, LONGEST_TIMER_MINUTES, LOOK_PARTS, TIMER_KINDS, WALLS, type ClientMessage, type Hole, type OfficeAction, type WorkOrder } from "@office/core";
import { z } from "zod";

const id = z.string().min(1).max(500);
const words = z.string().trim().min(1).max(100_000);

/** No room is this large. */
const metres = z.number().min(-50).max(50);
const half = z.enum(HALVES).nullable();
const minutes = z.number().int().min(1).max(LONGEST_TIMER_MINUTES);
const holeSchema = z.object({ id: z.string().min(1).max(40), wall: z.enum(WALLS), along: metres, shape: z.enum(HOLE_SHAPES) }) satisfies z.ZodType<Hole>;

const orderSchema = z.object({
  model: id.nullable(),
  effort: id.nullable(),
  worktree: z.object({ from: id, branch: id.nullable() }).nullable(),
}) satisfies z.ZodType<WorkOrder>;

const actionSchema = z.discriminatedUnion("do", [
  z.object({ do: z.literal("ask"), agentId: id, text: words }),
  z.object({ do: z.literal("ask-aside"), agentId: id }),
  z.object({ do: z.literal("add-note"), source: id, text: words, projectId: id.nullable(), order: orderSchema, start: z.boolean() }),
  z.object({ do: z.literal("move-card"), cardId: id, to: z.enum([...COLUMNS, "archive"]) }),
  z.object({ do: z.literal("review"), recommendationId: id, verdict: z.enum(["board", "agent", "dismissed"]) }),
  z.object({ do: z.literal("connect-this-computer"), half }),
  z.object({ do: z.literal("connect-computer"), place: z.string().trim().min(1).max(30), link: z.string().trim().min(1).max(2_000), half }),
  z.object({ do: z.literal("move-furniture"), piece: z.string().min(1).max(40), to: z.object({ x: metres, z: metres, facing: z.number().min(-100).max(100) }) }),
  z.object({ do: z.literal("put-furniture-back") }),
  z.object({ do: z.literal("break-wall"), hole: holeSchema }),
  z.object({ do: z.literal("repair-wall"), holeId: z.string().max(40).nullable() }),
  z.object({ do: z.literal("buy"), good: z.enum(GOOD_IDS) }),
  z.object({ do: z.literal("use-look"), part: z.enum(LOOK_PARTS), good: z.enum(GOOD_IDS).nullable() }),
  z.object({ do: z.literal("start-timer"), kind: z.enum(TIMER_KINDS), minutes, about: z.string().trim().min(1).max(200).nullable() }),
  z.object({ do: z.literal("extend-timer"), minutes }),
  z.object({ do: z.literal("stop-timer") }),
  z.object({ do: z.literal("close-away") }),
]) satisfies z.ZodType<OfficeAction>;

/** A browser's word is never taken for granted: anything that doesn't fit is ignored. */
export const clientMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("here") }),
  z.object({ type: z.literal("listen"), leadId: id.nullable() }),
  z.object({ type: z.literal("act"), requestId: z.number(), action: actionSchema }),
  z.object({ type: z.literal("read-log"), requestId: z.number(), before: z.number().nullable(), agentId: id.nullable() }),
  z.object({ type: z.literal("read-report"), requestId: z.number(), agentId: id }),
  z.object({ type: z.literal("read-branches"), requestId: z.number(), source: id, projectId: id }),
  z.object({ type: z.literal("find-stations"), requestId: z.number(), words: z.string().trim().min(1).max(60) }),
  z.object({ type: z.literal("dictate"), requestId: z.number() }),
  z.object({ type: z.literal("stop-dictating"), keep: z.boolean() }),
]) satisfies z.ZodType<ClientMessage>;
