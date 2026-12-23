import { z } from 'zod';
import { THREAD_IDS } from './threads';

const thread = z.enum(THREAD_IDS);

export const projectSchema = z.object({
  title: z.string().min(1),
  order: z.number().int(),
  /** First line of the Work row. */
  summary: z.string().min(1),
  /** The honest second line of the Work row. */
  caveat: z.string().min(1),
  /** Right-hand mono label, e.g. "Python / live study". */
  label: z.string().min(1),
  /** One-line metric ribbon under the row (Geist Mono). */
  ribbon: z.string().min(1),
  /** One-sentence thesis at the top of the case-study room. */
  thesis: z.string().min(1),
  /** Public live demo or study, when there is one. */
  live: z.url().optional(),
  /** Public source repository, when there is one. */
  code: z.url().optional(),
  threads: z.array(thread).default([]),
  /** What the terrain shows for this project; read out in the HUD. */
  terrain: z.string().min(1),
  /** Index of the terrain shape in the particle shader (0..7). */
  terrainIndex: z.number().int().min(0).max(7),
  /** When the work started (YYYY-MM or YYYY-MM-DD); sorts the thread in Work. */
  began: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/),
  /** The dates as shown, e.g. "Jan to Aug 2025". */
  when: z.string().min(1),
  /** Date (YYYY-MM-DD) the project went on the site; read by the return-visit line. */
  added: z.iso.date().optional(),
  /** MDX body; the case-study room (Phase C). */
  content: z.string(),
});

export const noteSchema = z.object({
  title: z.string().min(1),
  date: z.iso.date(),
  summary: z.string().min(1),
  threads: z.array(thread).default([]),
  draft: z.boolean().default(false),
  /** Date of the last substantive change, if any. */
  updated: z.iso.date().optional(),
  /** Numbered in this order at the foot of the piece; cite in the body with <Cite id="..." />. */
  sources: z
    .array(z.object({ id: z.string().regex(/^[a-z0-9-]+$/), title: z.string().min(1), author: z.string().min(1), year: z.number().int(), url: z.url() }))
    .default([]),
  content: z.string(),
});

export type ProjectFrontmatter = z.infer<typeof projectSchema>;
export type NoteFrontmatter = z.infer<typeof noteSchema>;
