# Product photo update - 28 November 2026

Added 13 exact-SKU manufacturer/distributor photographs: nine previously missing photos, three clearer Caltex pack replacements, and one Caltex DOT 4 grade correction. No production database records were changed. Store-uploaded photos retain their existing priority.

## Installed photos

- Laugfs Velomatic ATF Dexron III 4L, Sinopec Xplore SN/MA2 10W-40 1L, and Valvoline All Fleet E500 15W-40 5L. The imported Valvoline name spells the family ES500; the distributor's bottle reads All Fleet E500. Only the 5L SKU receives that 5L photograph; the 1L and loose entries are excluded.
- Toyota 04152-YZZA1 and 04152-YZZA6 element kits, from Toyota's own parts image host. The two filter photographs remain distinct. Retired 04152-37010, 04152-40060 and 90915-10003 requests returned the same generic placeholder and were rejected. A superseding filter's photo was not assigned to an old code.
- Royal Super Chain Grease Spray 100ml, Handy Multi-Purpose 100ml, Dashboard Shine 225ml and Tyre Shine 225ml, from the current manufacturer product galleries. The 225ml Dashboard Shine bottle is not assigned to the separately listed 100ml dashboard/leather spray.
- Caltex Texamatic 1888 1L and Havoline Fully Synthetic CVT 1L use native 2126 x 3661 originals. Havoline Formula 10W-30 4L uses a native 910 x 1280 original. Other capacities do not inherit these photographs.
- Caltex DOT 4 500ml now shows a DOT 4 bottle rather than the previous shared DOT 3 picture. Its official source is only 250 x 350, so this is an identity correction, not a high-resolution upgrade. The 250ml SKU does not receive the 500ml picture.

`image-upgrades-2026-11-28.json` records exact source page/image URLs, source hashes, native and visible dimensions, output dimensions and review notes. Standard-resolution originals remain marked as such. Output processing only flattens transparency, trims surrounding whitespace, adds a white margin and encodes WebP. It never enlarges or redraws labels. Photographs may show newer or regional packaging.

## Remaining catalogue gaps

The read-only audit of 313 active database products reports 107 missing photos (previously 116), 84 logo-only displays (previously 93), 33 low-detail photos and no unreadable local assets. New standard-resolution photos can still be flagged for quality review, so the low-detail count does not measure only old images.

The remaining rows are retained in `product-image-upload-list-2026-11-28.csv`. They include unbranded accessories, shop-decanted loose oils, incomplete filter identities and products without an accessible exact photograph. The ABRO catalogue identifies gallon coolant packs as 3.785L; these were not silently assigned to the shop's 4L entries. Waxpol's public sites rejected image-source requests, the Fuji agent site did not resolve, and available alternate Wurth cleaner packs were 500ml rather than the listed 600ml. Those gaps remain visible instead of being filled with a wrong brand, size or grade.

## Verification

- Fifteen existing asset-decoding and image-selection unit checks passed, including all newly installed files.
- Sixteen product-gallery browser checks passed across desktop and mobile, including Laugfs, Toyota, Royal Super and the larger Caltex original. Images loaded at their recorded native output widths without horizontal overflow.
- Regenerate the audit with `pnpm --use-node-version=22.16.0 exec node --conditions=react-server --import tsx scripts/content/export-live-image-audit.ts 2026-11-28`.
