# 07. UI/UX Design System & Dual-Sidebar Architecture

## 1. Design Philosophy: Monochrome SaaS Workspace
**Tuntas** uses a disciplined **Monochromatic Black & White** design system engineered for long-duration focus without visual fatigue:
- **Light Mode**: Crisp white primary surfaces (`#FFFFFF`), soft neutral secondary panels (`#FAFAFA` / `#F4F4F5`), near-black primary text (`#18181B`), and neutral-gray borders (`#E4E4E7`).
- **Dark Mode**: Near-black primary surfaces (`#0A0A0A` / `#121212`), dark charcoal secondary surfaces (`#18181B` / `#202020`), crisp white primary text (`#FAFAFA`), and subtle neutral borders (`#27272A` / `#303030`).
- **Monochrome Active States**: Active navigation pills, primary action buttons, and active tabs invert cleanly between themes (`bg-neutral-900 text-white` in Light Mode; `dark:bg-white dark:text-neutral-900` in Dark Mode) with zero white-on-white or black-on-black contrast collisions.

---

## 2. Theme-Aware Semantic & Note Color Tokens

### A. Status Badges (`src/components/ui/Badge.tsx`)
| Variant | Usage | Visual Intent |
| :--- | :--- | :--- |
| `default` | Drafts, Backlog, Neutral metadata | Neutral gray pill |
| `in_progress` | Submitted, Active work | Subtle slate/blue-tinted badge |
| `in_review` | Under review, Verification | Subtle indigo/purple-tinted badge |
| `warning` | Needs revision, At Risk, High priority | Amber badge with dark-mode contrast |
| `completed` | Approved, Done, On Track | Emerald badge with dark-mode contrast |
| `danger` | Rejected, Off Track, Overdue, Urgent | Rose/red badge with dark-mode contrast |

### B. Theme-Aware Note Surface Palette (`src/components/notes/noteColors.ts`)
Note cards and `NoteEditorModal` map each saved hex color to a low-glare dark charcoal tint in Dark Mode via `getNoteSurfaceBackground(color, isDark)`:
- `#ffffff` -> `#202020` (Dark Default)
- `#fff3cd` -> `#262317` (Dark Amber)
- `#d1e7dd` -> `#16261d` (Dark Emerald)
- `#cfe2ff` -> `#15222e` (Dark Slate Blue)
- `#f8d7da` -> `#2a1923` (Dark Rose)
- `#e2d9f3` -> `#22192d` (Dark Violet)
- `#e2e3e5` -> `#1d2024` (Dark Cool Gray)

---

## 3. Shared Core UI Primitives (`src/components/ui/`)
- **`Button.tsx`**: Variants (`primary`, `secondary`, `outline`, `ghost`, `danger`), sizes (`sm`, `md`, `lg`), loading spinner, and icon slots.
- **`Modal.tsx`**: Accessible dialog with backdrop blur, Escape-key handling, body scroll lock, and `maxWidth` presets.
- **`UserAvatar.tsx`**: Renders uploaded profile images (`object-cover`) with automatic `/storage/` path resolution and `onError` fallback to deterministic 1- or 2-letter user initials.
- **`Badge.tsx`**: Semantic status and priority pills.
- **`Toast.tsx`**: Global toast notification queue (`showToast(message, type)`).
- **`EmptyState.tsx`** & **`Skeleton.tsx`**: Consistent loading skeletons and actionable empty states.

---

## 4. Dual-Sidebar Application Shell (`src/components/layout/`)

```
┌────────┬──────────────────────┬──────────────────────────────────────────┐
│Primary │ Secondary Sidebar    │ Main Workspace Canvas                    │
│Sidebar │                      │                                          │
│ (68px) │ My Tasks             │  [Search...]        [Filter] [+ New Task]│
│        │ Task Submissions     │                                          │
│ [Logo] │                      │  ┌────────┐ ┌────────┐ ┌────────┐        │
│ [Dash] │ PROJECTS             │  │ To-Do  │ │In Prog │ │  Done  │        │
│ [Proj] │  ▼ Alpha Project     │  │        │ │        │ │        │        │
│ [Task] │    • Kanban   (active│  └────────┘ └────────┘ └────────┘        │
│ [Note] │    • Table           │                                          │
│ [Repo] │    • List            │                                          │
│ [Cal]  │    • Timelines       │                                          │
│ ...    │                      │                                          │
│ [Sett] │ CATEGORIES           │                                          │
└────────┴──────────────────────┴──────────────────────────────────────────┘
```

- **`PrimarySidebar.tsx`**:
  - Fixed `68px` icon rail with monochrome active indicator bar (`bg-neutral-900 dark:bg-white`) and inverted active icon tile.
  - `SidebarTooltip.tsx` renders hover tooltips aligned beside each icon rail item rather than clipped at the viewport edge.
- **`SecondarySidebar.tsx`**:
  - Context-aware navigation panel that refreshes automatically on `tuntas:projects-changed` and `tuntas:categories-changed`.
  - Under **Projects**, expanding a project displays its four single-source task presentation views: **Kanban**, **Table**, **List**, and **Timelines** (no duplicate horizontal tab bar inside `/tasks`).
- **`MobileDrawer.tsx`**:
  - Collapsible navigation drawer for tablet and mobile viewports (`< 768px`).

---

## 5. Responsive & Accessibility Standards
- **Tested Breakpoints**: `1920px`, `1440px`, `1024px`, `768px`, `390px`, and `360px` verified with zero horizontal overflow (`scrollWidth <= clientWidth`).
- **RTL Support**: Uses Tailwind logical properties (`ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `rtl:rotate-*`) to support Arabic (`ar`) seamlessly.
- **Keyboard & Focus**: All modal close buttons, icon controls, and dropdowns include `aria-label`, `aria-current="page"` on active links, and visible focus rings.
