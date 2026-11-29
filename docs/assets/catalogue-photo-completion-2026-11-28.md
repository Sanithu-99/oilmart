# Complete catalogue photo coverage - 28 November 2026

The owner explicitly approved clearly labelled representative photos when an exact online photograph cannot be verified. This batch fills all 107 remaining image gaps: two exact product matches and 105 representative category photos. Combined with existing photographs, every one of the 313 active catalogue products now has a product or category photograph; none is left empty or showing only a brand logo.

## Exact matches

- Petromin ATF III H 1L (`INV-B1E1348722`), from the Sri Lankan distributor Lethbridge's product catalogue. The bottle label and catalogue both identify the 1L pack.
- MAG Silk 8000 20W-50 4L (`INV-E4089C6636`), from Electrical Trading Group's product listing. The page identifies 6 x 4L packaging and shows the same product family and viscosity.

Exact pack/part photos and shop uploads retain priority. Representative photos are used only for the explicitly reviewed SKU list, after existing product images. No product, price, stock or database image record was changed.

## Representative images

The 105 remaining listings use product-category photos: oil, coolant, filter elements, air filters, cleaning supplies, cloths, fuses, a cutter, suction cups, grease, an air freshener, battery servicing or a tool case. These are examples, not assertions about the actual supplied brand, grade, quantity, colour, packaging, condition or part shape. Ambiguous names such as Paybel and Renault Kwid use a general workshop-accessory illustration rather than an invented part identity.

“Representative photo” labels appear on catalogue cards, related-product cards, product galleries and cart entries. The product page explains that the exact item may differ and links to `/en/photo-credits`. Equivalent labels are available in Sinhala and Tamil. Representative images are excluded from exact-product JSON-LD images and product Open Graph images.

Photographs are stored locally as WebP. Wikimedia source pages, authors, licences, source dimensions, file hashes and conversion notes are retained in `catalogue-photo-sources-2026-11-28.json`. The public photo-credits page includes source/attribution links, licence links and downloadable converted files. Creative Commons adaptations retain their source licence. Existing Caltex DOT 3 photography is used only as a labelled brake-fluid example. No product label or watermark was removed, and no image was enlarged to invent detail.

## Audit and validation

`product-image-audit-live-2026-11-28-complete.json` records a read-only check of the active database catalogue: 313 products, zero missing photos, zero logo-only displays, 105 representative photos and zero unreadable local images. The remaining 34 low-detail exact/reference images are reported honestly. Filling image gaps does not turn every available original into a high-resolution photograph.

The admin image audit includes a separate Representative filter and count. Its upload worksheet retains those entries for eventual exact shop photographs; they are not classified as verified packs. Existing owner-upload priority is preserved.

- Every previously missing SKU has a real decodable local image at the recorded dimensions.
- Representative selection, owner-image priority and source/credit checks pass.
- Six browser flows pass across desktop and mobile, covering four representative product pages, labelled catalogue search results, credit links, exact matches and exclusion from exact-product structured images.

Regenerate the live report with `pnpm --use-node-version=22.16.0 exec node --conditions=react-server --import tsx scripts/content/export-live-image-audit.ts 2026-11-28 complete`.
