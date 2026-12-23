# Where to publish

**Decision: the site is the home. Use Substack, if at all, to send an email that points back.** Checked 23 December 2026.

## Why the site
- The pieces use computed figures, sidenotes, two-way citations and live widgets. Substack's editor takes raster images (not SVG) and URL embeds from supported services ([media help][m], updated December 2024). I infer that none of the custom parts would survive.
- Your domain already exists. A custom domain on Substack costs $50 once, and its emails still come from a substack.com address ([domain help][d], updated 8 December 2026).

## What Substack offers
- Publishing is free; paid subscriptions cost 10% plus Stripe's fees ([costs][c], 29 October 2026).
- It sends email, which this site cannot. Its app may bring readers; I have no evidence how many.

## The catch in "just import the feed"
- Import is a manual step (Settings, Import/Export, paste the URL), not a live sync. Imported posts may need tidying ([import help][i], 13 July 2026).
- I found no Substack setting for a canonical link back to the original: a search of its help centre for "canonical" returned nothing.
- Google advises against relying on canonical for syndicated copies; it says partners should block indexing ([Google][g]). A full copy can therefore compete with yours.

So do not import full posts by default. For each piece, send a short Substack post: the first few paragraphs, one figure as a PNG, and the link.

## The feed
`/feed.xml` carries published posts with full text, sources and a link where each figure was. It serves feed readers now, and Substack's importer if you change your mind.

## Revisit if
You want paid subscriptions, or six months pass with no readers arriving.

[m]: https://support.substack.com/hc/en-us/articles/360037832971
[d]: https://support.substack.com/hc/en-us/articles/360051222571
[c]: https://support.substack.com/hc/en-us/articles/360037607131
[i]: https://support.substack.com/hc/en-us/articles/360037830351
[g]: https://developers.google.com/search/docs/crawling-indexing/canonicalization-troubleshooting
