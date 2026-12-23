import { defineCollection, defineConfig } from '@content-collections/core';
import { compileMDX } from '@content-collections/mdx';
import { noteSchema, projectSchema } from './lib/schema';
import { numberCites, readingMinutes } from './components/writing/text';

const projects = defineCollection({
  name: 'projects',
  directory: 'content/projects',
  include: '*.mdx',
  schema: projectSchema,
  transform: async (doc, context) => ({ ...doc, slug: doc._meta.path, mdx: await compileMDX(context, doc) }),
});

/** Only *.mdx is built; content/writing/_template.mdx.example documents the frontmatter and is ignored. */
const notes = defineCollection({
  name: 'notes',
  directory: 'content/writing',
  include: '*.mdx',
  schema: noteSchema,
  transform: async (doc, context) => {
    // Numbers each <Cite> so the source list can link back to it, and fails the build on an unknown id.
    const content = numberCites(doc.content, doc.sources.map((s) => s.id));
    return { ...doc, slug: doc._meta.path, minutes: readingMinutes(doc.content), mdx: await compileMDX(context, { ...doc, content }) };
  },
});

export default defineConfig({ content: [projects, notes] });
