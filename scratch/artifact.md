# PriceHunt report template contract

## Reference and evidence

- Reference: `D:\C++\Project Report Format_2026-27.docx`
- SHA-256: `7aa9f14addba64c3bcdab0dc263c7070e092432e1d86e0dd03901a72710920ab`
- Word package metadata reports 14 pages and 2 sections.
- Page rendering was attempted with the bundled `render_docx.py` helper. It stopped because `soffice.exe` is not present in the runtime or on PATH; no rendered pages were available for visual comparison.
- Structural evidence: `python-docx` section/style/paragraph/table inspection; the original template has 2 inline institutional images, 5 tables, and a 216-child body with a final section property.

## Page system

- Letter portrait, 8.5 × 11 inches.
- All margins: 1 inch.
- Header distance: 0 inches; footer distance: approximately 0.492 inches.
- Two sections, both configured to start on a new page.
- The delivered report retains the template sections and institutional marks, and uses a centered page-number field in the footer. The first section suppresses the cover-page footer.

## Typography and components

- The template explicitly requires Times New Roman 12 pt for normal text. Existing body paragraphs use direct Times New Roman formatting; the Normal style itself is Georgia, so the report uses the template's Times New Roman `Body` role for new prose.
- Existing visible roles include a large centered project title, 14 pt report label, 15.5 pt front-matter headings, Heading 1/2/3 styles, and 12 pt captions.
- Figure captions belong below figures; table captions belong above tables. Figure and table references must occur in body text.
- The cover contains two institutional marks. Front matter includes approval, certificate, declaration, acknowledgment, similarity-report page, abstract, contents, lists of figures/tables, and abbreviations.
- The source template's sample chapter outline and instruction text are removed from the delivered report.

## Content and edit slots

- Cover title and report title: rewritten for PriceHunt.
- Student slots: Jay Patel (23CP038) and Prince (23CP204); third-student slot left blank per the two-student request.
- Approval, certificate, declaration, acknowledgment, and similarity-report slot: rewritten for PriceHunt; the institutional similarity result is explicitly left for the approved institute process.
- Abstract, contents, figure list, table list, abbreviations, and Chapters 1–5: authored for the supplied code and screenshots.
- Design figures: system architecture, UML use-case model, context DFD, level-1 DFD, ER/document model, and activity diagrams.
- Implementation captures: search, product details, history, comparison, alert, deals, and profile. Profile and alert email/account identifiers are masked; unrelated 2024 betting-site capture is excluded.
- References: IEEE-style numbered sources; technical facts cite primary documentation and project-source observations cite the supplied archive.

## Package preservation and fidelity gates

- The original template remains unchanged at its recorded path and hash.
- Preserve its page size, margins, two-section structure, front-matter order, institutional marks, and supervisor/HOD tables.
- The report must retain the chapter order and figure/table caption positions stated by the format.
- Final gate normally requires rendering and page-by-page visual inspection. This gate remains unverified because the bundled LibreOffice executable is unavailable in this runtime.

## Package-part inventory

- `[Content_Types].xml` ? 2848 bytes; SHA-256 `5320ce291f561d5dca14b167895240497ea32ad82508f38ae0350ef61ca06e1d`.
- `_rels/.rels` ? 737 bytes; SHA-256 `c30fe099dbcfed4ecc4ae544ccf82f432c8d3bb665e2a301df283738b196d803`.
- `word/_rels/document.xml.rels` ? 2879 bytes; SHA-256 `954304e7eb9dd5536efdc7ab99382402196084a9f38e8c347bc6a4d735dc1520`.
- `word/document.xml` ? 120130 bytes; SHA-256 `77e3e5c04aac1d375d0bf30227cfec209252fd4abe2c98029474606da93e00e5`.
- `word/footnotes.xml` ? 1643 bytes; SHA-256 `6fd8a94cfde089263517de55ab4f1a4736b5b6f1f6b9dc3d0d4cbe39cbed7a0a`.
- `word/footer1.xml` ? 1757 bytes; SHA-256 `d5bfa767d69c73e259d29193441f53f327dd180c021f83a0b7ed7eaf5bc7b110`.
- `word/footer2.xml` ? 1389 bytes; SHA-256 `cfb006618fc2fbcca1387696f3356174aa62f36b6f119454ef1fb2986ee07a05`.
- `word/footer3.xml` ? 1756 bytes; SHA-256 `03a8370d0d025f5cfa6116ab933210c148f415b68b77ee75dc2e323a1c597c55`.
- `word/endnotes.xml` ? 1637 bytes; SHA-256 `9a1b5c17627a727501bdf966e9b3e0e2298ec6b1d18e0f9524152a259f6cda8d`.
- `word/theme/theme1.xml` ? 6992 bytes; SHA-256 `bf4992e3fa7832e5c68fdbc4ec5189c8e5d347fef03c5ba2522ad704bde5078f`.
- `word/media/image2.png` ? 20310 bytes; SHA-256 `040b58dc8ec157b45092de1294c8a60829aa2f893a2671d78dec4f37e1786310`.
- `word/media/image1.jpeg` ? 20167 bytes; SHA-256 `a279b364de0d6a224ee9c04e52ea41452e7cef35bfcc3eb982965eeae05b49fb`.
- `word/settings.xml` ? 2824 bytes; SHA-256 `f0ef5d671d011a000cd76b24892410f27522b5be43eaa7b76c875bb591d4ac3b`.
- `docProps/app.xml` ? 989 bytes; SHA-256 `fd2db5e2f1d5451ee5bbae65134be4298099c82ac4aaa4cd9a286fecbace6c65`.
- `customXml/itemProps2.xml` ? 425 bytes; SHA-256 `ca40d8f3cf07bcbbe02001264bc46606cd1408a9f4062c34c66247cf38581288`.
- `docProps/custom.xml` ? 402 bytes; SHA-256 `2bb43ff7255ec2722689524564a95bfa4b384b8e3a20707823b14b19a8a7f8bb`.
- `customXml/itemProps1.xml` ? 1149 bytes; SHA-256 `0844c618268c6e6dcc3e5920f367d29294a0e63e9c43780dc2d94616d6330a67`.
- `customXml/_rels/item4.xml.rels` ? 296 bytes; SHA-256 `3c0d4d955517fe8112c945b1e56f63d5bef3c0005ccb627e40acda432e1cdc1d`.
- `customXml/_rels/item3.xml.rels` ? 296 bytes; SHA-256 `3aa4054f7f463c6d441102c960783aa7f937d6945a0a885b624a66aafaeedb6c`.
- `customXml/_rels/item2.xml.rels` ? 296 bytes; SHA-256 `2a6aee4c8a9714223a3568077411a0c82d11b484b1c9ab93a19d50b99c57baa5`.
- `customXml/_rels/item1.xml.rels` ? 296 bytes; SHA-256 `80482f86e196171d66001e0e74d1900408a3aaf2463e54005d251b5f2db9a0b0`.
- `customXml/item2.xml` ? 290 bytes; SHA-256 `ec2f193ea76ec11f0f6d1470f703dae17aa8d8ac1874f97a959950ab81a4defb`.
- `customXml/item1.xml` ? 10210 bytes; SHA-256 `9cf24d13fa53638e99a8a2d653c4caf089df630cd27f0929a48f3c5b0855b973`.
- `word/fontTable.xml` ? 3250 bytes; SHA-256 `277503ff521e54f3c2ea2080cb597936d7af96961b42b89ee7aa5759c985b30b`.
- `customXml/item3.xml` ? 257 bytes; SHA-256 `f7d16f66d125439e65fabe46d0d71720a107bce73e5b51164ccee778188f2357`.
- `customXml/itemProps3.xml` ? 335 bytes; SHA-256 `5abce2bf94379f10366879641b03905b2d63af83bb1c943d2500c8e652baa3b1`.
- `customXml/item4.xml` ? 294 bytes; SHA-256 `3ea3ce0c5f768743ddb2948575b65c029face3ac5626657dd6d8dbd27d94eb32`.
- `customXml/itemProps4.xml` ? 341 bytes; SHA-256 `3cb601edc4c452e9dae6720b08829c2aece215fbf8ae3447668925b7846abcec`.
- `word/numbering.xml` ? 8814 bytes; SHA-256 `310716e15f8b5fdf542c0a067db61fe867b35879761202f64b232726c9dc0e7a`.
- `word/styles.xml` ? 42460 bytes; SHA-256 `fec4522056132135fc1a6941bd9ce06d327da4734c8aedbda39212495e59bfb2`.
- `word/webSettings.xml` ? 446 bytes; SHA-256 `2564f2d66dbd54fec37023f2c4121ddc6224bd7a68c4018459efbfb2e768c4a2`.
- `docProps/core.xml` ? 803 bytes; SHA-256 `ab25f9011802fe0e55b944cdccdd309210d619250051802b0aff544ef407f050`.
