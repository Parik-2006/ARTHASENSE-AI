# ArthaSense AI · design system

## Direction

Indian Economic Intelligence, Clearly Explained. Start each analytical page with its subject, scope and qualification. Use a restrained editorial headline and compact sans-serif controls. Give source, period, unit and uncertainty a consistent place near the figure. The Overview cover uses deep teal, warm type and a brass rule. Keep technical evidence available in details and downloads.

## Theme and contrast

Use app/globals.css for semantic values. app/foundation.css sets shared content rules. app/shell.css owns navigation. The palette pairs below are light then dark.

| Purpose | Economic Editorial | Midnight Intelligence |
|---|---|---|
| Page | #F5F3EE | #0D1415 |
| Secondary background | #EFEDE7 | #111B1C |
| Surface | #FFFFFF | #152122 |
| Raised surface | #FCFBF8 | #1B292A |
| Text | #172322 | #F1F1E9 |
| Secondary | #40534F | #C0CCC8 |
| Muted | #53645E | #A1B6B1 |
| Accent and focus | #08675F | #61C5B4 |
| Accent hover | #07554F | #82DACB |
| Accent fill | #DDEDE8 | #203C39 |
| Brass reference | #805820 | #E2BD79 |
| Divider | #DCDED6 | #324445 |
| Input edge | #788780 | #738985 |

Use ok for verified state, warn for caution, demo for synthetic labels and the separate up and down hues for direction. Explain whether a rise is desirable in context. Pair color with text or a mark. Aim for 4.5 to 1 for body text and 3 to 1 for large text and necessary control edges. Decorative dividers alone cannot identify an action.

The head initializer resolves the saved light, dark or system preference before paint. The Appearance select observes system changes and storage events. Storage denial leaves the current document usable. Preserve the existing arthasense-theme key. Use the original approved PNG for the cover and its compact WebP derivative in the header and loading panels. Use the transparent icon derivative for browser identity.

## Typography and numbers

Newsreader Variable for identity and main headings. IBM Plex Sans 400, 500 and 600 for controls, prose and aligned figures. Fontsource serves local assets under SIL OFL 1.1. Preserve the package license files and project notices. Use system monospace for identifiers. Body 16 px, research prose around 15 px, tables 14 px, typical metadata 12–14 px. Main titles scale from 31 to 48 px and research headings from 22 to 28 px. Key figures scale from 32 to 40 px.

Retain en-IN grouping, explicit ₹ units, existing precision and signed values. Convert crore to lakh crore once via inLakhCrore. Zero is a value. Render missing numbers with an em dash or a specific unavailable label. Preserve the distinction between percentages and percentage points. Date-only values are calendar dates. Use indiaStamp for offset instants, keep the original in time or technical details and never change a machine field to its display label. displayName maps verified model and evaluation names. CSV, URL values and model identifiers remain raw.

## Layout and control contracts

Use a 4 px spacing basis and steps 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 and 80. The common frame caps at 1504 px with fluid 16–72 px gutters. Section spacing 24–44 px, panels 16–28 px, 12 px surface radius, 7–8 px controls. Keep paragraphs near 70–80 characters. Use available horizontal room for tables and plots. Retain 640, 768, 1024 and 1280 px content breakpoints. The masthead responds to its own width around 66.24 rem, including larger text. Leave room for safe-area insets.

Use PageHeader, Panel, StatTile, StatusPill, Box, Select, Table, Tabs and Plot before adding another variant. Primary actions use accent and accent-ink, secondary actions use outlined surfaces, contextual actions use underlined links, icons require accessible names. Keep loading, disabled and error states explicit. Native form behavior, visible labels, tabular inputs and a clear outline take precedence. Keep mobile text entry at 16 px. Aim for 44 px touch areas. Use a keyboard-focusable scroll region around large tables, sticky headers and paged rows where supported. Preserve complete filtered downloads.

## Navigation, motion and accessibility

Desktop disclosures use buttons with expanded state, native links, Tab and Escape. The compact header opens a modal dialog. Keep Close reachable, restore focus, prevent background scroll and test rotation. Preserve skip navigation, URL parameters and browser history. Use short transitions for control states (160 ms) and disclosure entry (210 ms). Prefer opacity and small translations. Reduced motion disables CSS animation and transitions. Avoid decorative chart motion, scroll interception and delayed navigation.

Use LoadingPanel only as a temporary fallback. Match service rows and reserve room for long research streams. Empty states explain missing matches. API failures retain Retry and status access. Avoid exposing exception details.

## Charts and later phases

Keep chart coordinates, ordering, gaps, units and evidence thresholds independent from styling. Use solid observations, dashed predictions, a neutral dotted baseline and labeled alternatives. Reference the shared seriesStyle and interval colors. Pair each series with a name, legible line pattern and accessible numerical alternative. Plot uses a 600 × 200 viewBox. Adapt labels separately for each chart family. Keep navigation and domain selection reversible and preserve retrospective versus issued evaluations.

Before shipping visual edits, test both themes, system changes, keyboard focus, reduced motion, text enlargement, touch and 320–2560 px layouts. Run npm run typecheck, npm run test, npm run lint and npm run build in apps/web. Run tools/e2e/local_research.py against the official local environment. Inspect /design and the real research pages. Record transfer bytes, layout shifts and any remaining device gaps.
