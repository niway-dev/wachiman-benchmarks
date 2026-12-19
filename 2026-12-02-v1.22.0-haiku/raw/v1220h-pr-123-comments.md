# kaipu-bench-wachi-v3#123 [replay] feat(desktop): ready copy shows up in the Library; minimizable export widget - bot inline comments

## apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:80 · github-actions[bot] · 2026-12-02T06:44:30Z

| 👮 **Wachiman** | Show in Finder and drag on the Library ready card leave the copy unseen |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟠 Fix |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

The Library's ready card reveals the file (line 80) and starts the drag (line 93) without calling `markCopySeen`. The same two actions on the bottom-right `ExportReadyCard` do call it first (apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:280 and :293). The header of ready-copies.ts (lines 9-11) says a copy stops being unseen when the user 'acts on its ready card (Show in Finder, drag it out)'. Here it does not: after Show in Finder the card stays, the 'N copies ready' chip (library-page.tsx:171-176) stays, and the copy keeps its outline (library-page.tsx:437). No test covers the clearing; library-page.test.tsx:196-213 checks only the IPC calls. Fix: call `markCopySeen(video.assetId)` in both handlers, as the sibling does.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.tsx:93 · github-actions[bot] · 2026-12-02T06:44:30Z

| 👮 **Wachiman** | Drag passes the raw title, so an untitled copy drags under its vault id |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

The label and file name fall back to the 'untitled' string when the title is empty (lines 37-38, 89: `video.title || tLibrary("untitled")`), but the drag passes `video.title` unchanged. In main, an empty name skips the friendly copy and drags the vault file (apps/kaipu-record/src/main/library/index.ts:169-172). The user is told they drag 'Untitled.mp4' and receives the vault-id file. Passing the same `title` used for `fileName` would avoid this. The sibling passes `recording.title` raw too, so only the fallback case differs.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.module.css:180 · github-actions[bot] · 2026-12-02T06:44:30Z

| 👮 **Wachiman** | Hover uses an undefined token, so its fallback is always used |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | 🐛 bug |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

`var(--bg-hover, rgba(255, 255, 255, 0.06))` names a token that is defined nowhere in the repository. The token the other cards use is `--bg-card-hover` (packages/tokens/css/tokens.css:11 for dark, :62 for light; status-card.module.css:101). Because the fallback is always applied, the hover is a hard-coded white 6% overlay. With the light token values (tokens.css:61-62, `--bg-card: #ffffff`) that overlay is invisible on the card. Use `var(--bg-card-hover)`, as status-card.module.css does.

<!-- wachi:finding -->

## apps/kaipu-record/src/renderer/src/features/library/components/ready-copy-card.module.css:13 · github-actions[bot] · 2026-12-02T06:44:30Z

| 👮 **Wachiman** | Entrance animation has no reduced-motion guard |
|:--|:--|
| **Priority** | **Could** · worth a look; change on the merits |
| **Severity** | 🟡 Consider |
| **Area** | 🧹 cleanup |
| **Confidence** | 🟥🟥⬜ Medium |
| **Track record** | no record yet · seed |

`.card` runs `arrive` for 260 ms, and this file has no `prefers-reduced-motion` query. Sibling modules guard their animations (capture-mode-buttons.module.css:314, tag-panel.module.css:46, capture-overlay.module.css:798, storage-cloud-settings.module.css:342). Add a `@media (prefers-reduced-motion: reduce)` block that sets `animation: none` on `.card`.

<!-- wachi:finding -->

## apps/documentation/src/content/docs/backlog/ready-copy-in-library.md:30 · github-actions[bot] · 2026-12-02T06:44:30Z

| 👮 **Wachiman** | Does acting on a Library ready card count as seen? |
|:--|:--|
| **Priority** | **Should** · a change is expected; answer if you disagree |
| **Severity** | 🟡 Consider |
| **Area** | ❓ question |
| **Confidence** | 🟥🟥🟥 High |
| **Track record** | no record yet · seed |

Lines 30-32 list how the card ends (open it, ✕, or leave the Library). They do not say whether Show in Finder or a drag from the card clears the copy's unseen state. The code does not clear it: ready-copy-card.tsx:79-84 and :88-95 never call markCopySeen, so the chip and outline stay after a reveal or drag. The toast's same two actions do call it (apps/kaipu-record/src/renderer/src/features/status-cards/export-status-cards.tsx:278-295). ready-copies.ts:10-11 says acting on a ready card clears the state, and background-copy-toasts.md:42 says Show in Finder or a drag clears it per copy. Which behaviour is intended? Then the doc and the comment should say the same thing.

<!-- wachi:finding -->
