import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const kapitel = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/kapitel' }),
  schema: z.object({
    title: z.string(),
    /** Kurzes Label für die Kopfnavigation, z. B. „Hash“; fehlt es, wird `title` verwendet. */
    navTitle: z.string().optional(),
    order: z.number(),
    summary: z.string(),
    /** Frage in Alltagsworten, auf die das Kapitel antwortet (Startseite und Kapitelkopf). */
    frage: z.string(),
    /** Antwort in zwei bis drei einfachen Sätzen, steht im Kapitelkopf unter „Kurz gesagt“. */
    kurz: z.string(),
    /** Passende Stelle in der Werkstatt, am Kapitelende verlinkt: Pfad unter /werkstatt/ und Linktext. */
    werkstatt: z.object({ ziel: z.string(), text: z.string() }).optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { kapitel };
