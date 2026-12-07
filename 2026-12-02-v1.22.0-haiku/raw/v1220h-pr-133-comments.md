# kaipu-bench-wachi-v3#133 [replay r3] feat(desktop): ready copy shows up in the Library; minimizable export widget - bot inline comments

## apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:80 · github-actions[bot] · 2026-12-02T06:45:06Z

| 👮 **Wachiman** | Acting on a Library ready card does not mark the copy seen |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

Show in Finder (line 80) and the drag (line 93) call the IPC without markCopySeen. The export card does this (apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:280-281 and 293), and the store header documents it: a copy is unseen until the user opens it or acts on its ready card, Show in Finder or drag it out (apps/kaipu-record/src/renderer/src/features/video-editor/export/ready-copies.ts:9-11). As written, after the user reveals or drags the file from the Library card, the N copies ready chip (apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:171-176) and the outline stay until the copy is opened. Fix: call markCopySeen(video.assetId) in both handlers, as the export card does. That also removes the card, which matches the export card.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:199 · github-actions[bot] · 2026-12-02T06:45:07Z

| 👮 **Wachiman** | Minimized pill: the button's aria-label hides the percentage from assistive tech |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The pill is a button with aria-label set to expand (line 202), so its accessible name replaces its content. The percent and the inner role=progressbar (line 216) are therefore not exposed by name. Per ARIA in HTML, button children are presentational, so the progressbar's aria-valuenow is not exposed either. A screen-reader user hears only Show the export's progress, with no progress. Consider putting the percent in the button's label (for example via aria-label built from the pill text) and dropping the nested progressbar role.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/video-editor/export/ready-copies.ts:98 · github-actions[bot] · 2026-12-02T06:45:07Z

| 👮 **Wachiman** | Leaving the Library retires cards the Library never showed |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

retireReadyCards (lines 97-100) clears every card flag. The Library shows a card only for a copy that is in visibleItems (apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:126-132). So a copy that finished while a filter hid it loses its card when the user leaves the Library, and the next visit shows none, though the chip and outline remain. The doc says every card it showed (lines 93-96). Either retire only the cards that were shown, or correct the doc. Intent is a question for the author.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/pages/library/library-page.tsx:446 · github-actions[bot] · 2026-12-02T06:45:07Z

| 👮 **Wachiman** | List view has no ready cards, destination tags or outlines |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The grid branch gets the ready cards and destination tags (lines 407-445). The list branch (lines 446-470) passes neither destination nor justReady, so a copy in list view shows its kind badge, not where it is going, and no ready card. The chip (lines 171-176) still says N copies ready, and nothing in list view points to the copy. If list view is meant to be a plain view, say so in the doc. Otherwise pass the destination and the outline through.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/backlog/ready-copy-in-library.md:8 · github-actions[bot] · 2026-12-02T06:45:07Z

| 👮 **Wachiman** | Status is 🟡 In progress for a feature whose work is complete and waiting on owner QA |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 📜 rules |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The status line and the index row (apps/documentation/src/content/docs/backlog/index.mdx:36) say 🟡 In progress. The body says unit and component tests pass, nothing has run in Electron and owner QA is pending. CLAUDE.md's legend moves a backlog feature to 🟢 Ready to validate when it ships, and the sibling background-copy-toasts doc is 🟢 in the same QA state. Keep 🟡 only if this branch is not yet shipped; otherwise flip the doc and the index row.

<!-- wachi:finding -->

## packages/i18n/messages/en.json:1431 · github-actions[bot] · 2026-12-02T06:45:07Z

| 👮 **Wachiman** | destinationTag has no explicit archive case, unlike the other destination selects |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🧹 cleanup |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

progressTitle, readyTitle, pill and dragTo (en.json:1413, 1418, 1429, 1430) each name archive. destinationTag does not, so archive reaches its `other {Archive copy}` branch only because it is the one DestinationId not listed (apps/kaipu-record/src/renderer/src/features/prepare/destinations.ts:36-43). A destination added later would show as “Archive copy” on its poster with no error. Name archive explicitly here, and make the same change in packages/i18n/messages/es.json:1431.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.module.css:13 · github-actions[bot] · 2026-12-02T06:45:07Z

| 👮 **Wachiman** | New entrance animation and ring transition have no prefers-reduced-motion guard |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 📜 rules |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The card's `arrive` animation (line 13) runs with no reduced-motion guard. export-status-cards.module.css:122 (the ring's stroke-dashoffset transition) is the same. Other modules guard their motion with @media (prefers-reduced-motion: reduce), for example tag-panel.module.css:46 and capture-overlay.module.css:798. The existing stripe animation in export-status-cards.module.css:31 also lacks a guard, so the convention is not applied uniformly. Add the guard to the new motion, or to all of it.

<!-- wachi:finding -->
