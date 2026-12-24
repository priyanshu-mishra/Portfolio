// Saves the blog's list of posts to content/articles.json, the copy the site falls back to.
import { writeFileSync } from 'node:fs';
const r = await fetch('https://priyanshu-mishra.github.io/loose-threads/articles.json');
if (!r.ok) throw new Error(`The blog answered ${r.status}`);
const list = await r.json(); if (!Array.isArray(list) || !list.length) throw new Error('The list is empty');
writeFileSync('content/articles.json', JSON.stringify(list)); console.log(`${list.length} posts saved`);
