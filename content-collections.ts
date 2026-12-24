import { defineCollection, defineConfig } from '@content-collections/core';
import { compileMDX } from '@content-collections/mdx';
import { projectSchema } from './lib/schema';

const projects = defineCollection({
  name: 'projects',
  directory: 'content/projects',
  include: '*.mdx',
  schema: projectSchema,
  transform: async (doc, context) => ({ ...doc, slug: doc._meta.path, mdx: await compileMDX(context, doc) }),
});

export default defineConfig({ content: [projects] });
