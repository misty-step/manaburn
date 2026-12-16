# Bespoke assets spike

## Arrow 2.5

The offline planner reads the kit lock and prints JSON. It has no network path. Run `node scripts/icon-request.mjs explore Inbox Search Archive` for a first sheet. After approval, use `generate Calendar` or `edit local.svg` with the same script.

A future authenticated build tool can send the body to [generation](https://docs.quiver.ai/api-reference/icons/generate-icons) at POST /v1/icons/generations. Apply a spend cap and keep the bearer key out of the browser, files and logs. Ask to save the style only for exploration. Confirm storage rights and record the approved returned sRef in the manifest. A missing sRef blocks production requests. Never send style alongside sRef.

For [edits](https://docs.quiver.ai/api-reference/icons/edit-icon) at POST /v1/icons/edits, supply one reviewed SVG as base64, the locked stroke and attributes.viewBox. Keep prompt changes separate from numeric stroke edits. Reject active content, external references and embedded images using an XML parser with external entities disabled. Permit only the drawing subset used by the icon library. Inspect clipping, optical weight and recognition at 16, 20 and 24px in both themes. Replace monochrome ink with currentColor after review. Keep accepted files in icons/ with model, style, subject and digest in the generation record. Never submit the studio mark.

## Astra 6.3 display face

Begin with a rights-cleared brief and an original proof of H O n o a e R S V A T y, space and period. Ask for one closed cubic Bézier SVG per glyph at 1000 units per em, explicit Unicode and advance, a common baseline at SVG y=800, cap height 700 and x-height 480. Record left and right bearings. Avoid auto-fitting individual glyphs. These are trial metrics.

1. Validate path commands, closed contours, winding, extrema, counterforms and side bearings. Transform (x,y) to (x,800−y) once with a fontTools TransformPen. Write outlines, advances, name records, licensing, ascender 800 and descender −200 to a versioned .ufo with ufoLib2. Add .notdef and space.
2. Set kerning groups, pairs and features. Compile cubic CFF with [ufo2ft](https://github.com/googlefonts/ufo2ft) compileOTF. Set the resulting TTFont flavor to woff2 and save with [fontTools](https://fonttools.readthedocs.io/en/latest/ttLib/ttFont.html) and Brotli. Reopen the file and check cmap, glyph count, metrics, outlines and GPOS. Pin these tools in the asset workshop only.
3. Proof HOHO, nono, AVA, To, Ty, Sora and real titles at 32, 64 and 112px on both papers. Compare kerning on/off. Critique color, rhythm, diagonals, overshoot, joins and the worst pair before expanding the alphabet. Recheck all supported languages and fallback line breaks. Ship only after rights, complete coverage, human approval and an accompanying license. Keep the existing OFL lettering until then.
