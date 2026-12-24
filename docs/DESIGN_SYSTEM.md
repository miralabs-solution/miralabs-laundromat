# MiraLabs Laundry — UI Design System v1.0

> **Status:** Accepted, 2026-11-03. The brand colours and type scale were chosen by the product owner; the remaining values were designed to fit them.
> **Scope:** `apps/web`, covering all three surfaces: Customer, Staff and Owner. All three use **one shared system**.
> **Stack:** Next.js App Router, Tailwind CSS and shadcn/ui (Radix). Do not add MUI or any other component library.
> **Related:** [Brand CI v0.1](miralabs-laundry-mini-brand-ci-v0.1.md) covers positioning and logo. [Customer UI](Customer-UI.md) covers flows. The team UX/UI checklist lives in `standard/skills/ux-ui`.
>
> When this file and other documents disagree on UI matters, **this file wins**.

---

## 1. Colour

### 1.1 Brand & surface

| Token | Hex | Use | Contrast on white |
|---|---|---|---|
| `primary` | `#2563EB` | Primary CTA, links, selected state, focus ring | 5.2:1 ✓ |
| `primary-strong` | `#1D4ED8` | Primary hover; **text on `ice`** (secondary button, info badge) | 6.7:1 ✓ (5.5:1 on ice) |
| `sky` | `#60A5FA` | Illustrations and graphics only. **Never text, icon or border.** | 2.5:1 ✗ |
| `ice` | `#DBEAFE` | Selected-state background, secondary button, info tint | — |
| `background` | `#F8FBFF` | Page background | — |
| `paper` | `#FFFFFF` | Card, sheet, dialog, input | — |
| `foreground` | `#15304B` | Main text and headings | 13.5:1 ✓ |
| `muted-foreground` | `#5A6D80` | Secondary text, captions, not-started steps | 5.3:1 ✓ (5.1:1 on bg) |
| `highlight` | `#FBBF24` | Small decorative accents. Allowed as a background behind `foreground` text (8.1:1). **Never as text.** | 1.7:1 ✗ |
| `border` | `#DCE5EF` | Card borders and dividers (decorative) | — |
| `input` | `#7F91A3` | Borders of inputs, checkboxes and select triggers (UI parts need ≥ 3:1) | 3.2:1 ✓ |

### 1.2 Status

Always show status with **colour + icon + text** together. Never use blue to stand for every status.

| Token | Text/icon | Soft background | Meaning |
|---|---|---|---|
| `success` | `#16724B` | `#E6F2EC` (5.2:1) | Succeeded, completed, paid, ready for pickup |
| `warning` | `#8A5A08` | `#FAF0DC` (5.2:1) | Needs attention, unpaid, queue full |
| `error` | `#B83735` | `#F9E8E7` (4.9:1) | Error, payment failed, cancelled |
| `info` | `#1D4ED8` | `#DBEAFE` (5.5:1) | In progress, general information |
| `neutral` | `#5A6D80` | `#EDF1F5` (4.7:1) | Not started, closed |

White text works on `primary`, `primary-strong`, `success` and `error`, all at ≥ 5.2:1.

### 1.3 Changes from the owner's proposal

| Item | Proposed | Used | Reason |
|---|---|---|---|
| Not-started step / secondary text | `#64788B` | `#5A6D80` | The proposed value gives 4.4:1 on `#F8FBFF`, below 4.5:1. |
| Text on Ice Blue | `#2563EB` | `#1D4ED8` (new token) | The proposed value gives 4.2:1 on `#DBEAFE`, below 4.5:1. |
| Input border | Divider `#DCE5EF` | `#7F91A3` (new token) | The divider gives 1.3:1, too faint to see where to type. It is kept for card borders and dividers. |
| Soft status backgrounds | — | Added in 1.2 | Needed for badges and alerts. Contrast was checked for every pair. |

### 1.4 shadcn CSS variables

shadcn uses the name `accent` for the hover background of menus and lists. It is **not** the brand yellow, so the yellow is called `highlight` here.

| shadcn variable | Value |
|---|---|
| `--background` / `--foreground` | `#F8FBFF` / `#15304B` |
| `--card`, `--popover` / `-foreground` | `#FFFFFF` / `#15304B` |
| `--primary` / `--primary-foreground` | `#2563EB` / `#FFFFFF` |
| `--secondary` / `--secondary-foreground` | `#DBEAFE` / `#1D4ED8` |
| `--muted` / `--muted-foreground` | `#EDF1F5` / `#5A6D80` |
| `--accent` / `--accent-foreground` | `#DBEAFE` / `#15304B` |
| `--destructive` / `--destructive-foreground` | `#B83735` / `#FFFFFF` |
| `--border` / `--input` / `--ring` | `#DCE5EF` / `#7F91A3` / `#2563EB` |
| `--radius` | `0.75rem` |
| Extra variables | `--primary-strong`, `--sky`, `--highlight`, `--success(-soft)`, `--warning(-soft)`, `--error-soft`, `--neutral-soft` |

Components must use tokens only (`bg-primary`, `text-muted-foreground`, and so on). **Raw hex values and Tailwind palette colours such as `slate-*` and `blue-*` are not allowed in components.**

---

## 2. Typography

Use **Noto Sans Thai** (the variable version, already loaded via `@fontsource-variable/noto-sans-thai`) for both Thai and English.

| Role | Size / line-height (px) | Weight | Use |
|---|---|---|---|
| `hero` | 28 / 43 | 650 | One per page: the headline status or the page name |
| `title` | 24 / 37 | 650 | Page title (`h1`) when there is no hero |
| `section` | 18 / 28 | 650 | Section and card headings (`h2`/`h3`) |
| `body` | 16 / 25 | 400 | Body text, **text in inputs**, list items |
| `supporting` | 14 / 22 | 400 or 600 | Descriptions, helper text, price rows |
| `caption` | 12 / 19 | 400 or 600 | Badges, meta information. **Never smaller than 12px.** |

- Use three weights only: **400 / 600 / 650**. Don't use `font-black` or `font-extrabold`; current code that does should move to these weights.
- Don't use negative letter-spacing (`tracking-tight`) or `uppercase` on Thai text.
- Numbers that change or are compared (prices, minutes, counts) use `tabular-nums`.
- Text inside inputs must be ≥ 16px, otherwise iOS zooms the page when the input is focused.
- From 640px up, `hero` may grow to 32/48 and `title` to 28/42. *(Proposed, not yet locked.)*

---

## 3. Spacing, size and shape

| Item | Value |
|---|---|
| Spacing scale | 4px base: 4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 |
| Page gutter | 16px on mobile, 24px from 640px up |
| Card padding | 16px on mobile, 24px from 640px up |
| Gap between cards and sections | 16px (inside a card: 12px) |
| Content width | Customer `max-w-2xl` (672px) · Staff `max-w-3xl` · Owner `max-w-5xl` |
| Radius | `rounded-md` 8px for buttons, inputs, options and alerts · `rounded-lg` 12px for cards and dialogs · `rounded-full` for badges (`--radius` = 12px) |
| Control height | **48px** default · 52px for the main CTA on mobile · **44px minimum**, nothing smaller |
| Icon buttons | 44×44px |
| Shadow | None by default; cards use `border` only. Floating elements (sticky bar, dialog, dropdown) use `0 8px 24px rgb(21 48 75 / 0.12)`. |
| Focus ring | 2px `ring`, offset 2px, on every interactive element (`focus-visible`) |
| Icons | lucide-react, outline style, stroke 2. 20px inside buttons and text, 24px standalone. Decorative icons get `aria-hidden`. |
| Motion | 150ms for colour and opacity, 200ms for expanding, `ease-out`. Under `prefers-reduced-motion`, turn off transforms. A spinner may keep running. |
| z-index | Sticky bar 20 · overlay/dialog 40 · toast 50 |
| Theme | Light only for the MVP (`color-scheme: light`) |

---

## 4. Components (shadcn/ui)

Install with `npx shadcn add <name>`, then adjust the **defaults** as below. shadcn's defaults are smaller than this standard: Button is `h-9` and Checkbox is 16px.

| Component | Spec |
|---|---|
| **Button** | Variants: `default` (primary) · `secondary` (ice + primary-strong text) · `outline` (paper + border) · `ghost` · `destructive`. Sizes: `default` h-12 · `lg` h-[52px] · `sm` h-11 · `icon` size-11. Text is 16px, weight 600. **While loading, keep the text**: spinner + "กำลังบันทึก…", plus `aria-busy`. **Primary submit stays enabled** (owner decision 2026-11-03, revised). If something is missing, tapping it scrolls to that field and shows an inline error under it (for example under the terms checkbox); nothing is shown before the first tap. |
| **Input / Textarea** | h-12, `border-input`, 16px text. The **label is always visible** above the field (don't rely on the placeholder). Errors go below the field in `error` colour with an icon, linked via `aria-invalid` and `aria-describedby` (use shadcn `Field`). |
| **Select** | shadcn `Select` + `Label htmlFor`. The trigger is h-12. |
| **ToggleGroup** (option cards) | For choices such as washer size, water temperature and heat level. min-h 64px, radius 8px. Selected = 2px `primary` border + `ice` background + check icon. Unavailable options show the reason as text, for example "เต็มวันนี้". |
| **Checkbox** | 20px. The whole row is a `Label` with min-h 44px so the label is part of the tap target. |
| **Card** | `paper` + `border` + radius 12px + padding from §3. No shadow. |
| **Badge** (status) | Soft background + strong text + icon, 12px weight 600, radius full. The label comes from §5 only. |
| **Alert** | Soft background + icon + title (600) + description. Only `error` uses `role="alert"`. |
| **AlertDialog** | Required before any **financial or irreversible** action: approve or confirm a refund, cancel an order, close an order on the customer's behalf. Title it with what will happen, and name the button with that action. |
| **Sonner** (toast) | Feedback after an action succeeds. Uses the same verb as the button ("บันทึกแล้ว"). On mobile it appears above the sticky bar. |
| **Empty** | Icon + title + one line of explanation + the next action. |
| **Skeleton / Spinner** | Lists and cards use a Skeleton shaped like the real content. Buttons and inline spots use a Spinner with `role="status"`. |
| **Sticky action bar** | Fixed to the bottom on mobile. Background `foreground` or `paper` with the floating shadow. Contains the total and the main CTA, **plus a slot for error messages**, because the user's attention is on this bar. |
| **Quantity stepper** | Buttons 44×44px, value in `tabular-nums` with `aria-live="polite"`, and `touch-action: manipulation`. |
| **Order timeline** | `<ol>`. Done = `primary` + check. Current = `primary` + 600 weight + `aria-current="step"`. Not started = `neutral`. |

---

## 5. Status — labels and colours

**Never show a raw enum value to users.** Keep all mappings in one place (for example `lib/status.ts`). An unknown value shows "ไม่ทราบสถานะ" in `neutral` and is logged.

**Order (`orderStatus`)**

| Value | Label | Tone | Icon |
|---|---|---|---|
| CREATED | สร้างรายการแล้ว | neutral | `ClipboardList` |
| READY_TO_WASH | พร้อมซัก | info | `Inbox` |
| WASHING | กำลังซัก | info | `WashingMachine` |
| DRYING | กำลังอบ | info | `Wind` |
| FOLDING | กำลังพับ | info | `Shirt` |
| READY_FOR_PICKUP | **พร้อมรับคืน** | success | `PackageCheck` |
| COMPLETED | รับคืนแล้ว | neutral | `CircleCheck` |
| CANCELLED | ยกเลิกแล้ว | error | `CircleX` |

**Payment (`paymentStatus` / `paymentVerificationStatus`)**: VERIFYING and EXPIRED come from the payment verification status, not from `paymentStatus`.

| Value | Label | Tone |
|---|---|---|
| PENDING | ยังไม่ชำระ | warning |
| VERIFYING | กำลังตรวจสอบการชำระ | warning |
| PAID | ชำระแล้ว | success |
| FAILED | ชำระไม่สำเร็จ | error |
| EXPIRED | หมดเวลาชำระ | error |
| REFUNDED | คืนเงินแล้ว | neutral |

**Basket drop-off (`dropoffStatus`)**: NOT_DECLARED / DECLARED → รอตรวจตะกร้า (neutral) · FOUND → พบตะกร้าแล้ว (success) · NOT_FOUND → ไม่พบตะกร้า (error) · TAG_MISMATCH → QR ไม่ตรงกับตะกร้า (error).

**Refund (`refundStatus`)**: NONE → don't show anything · REQUESTED → รอตัดสินใจคืนเงิน (warning) · APPROVED → อนุมัติแล้ว รอคืนเงินจริง (warning) · REJECTED → ไม่อนุมัติคืนเงิน (neutral) · COMPLETED → คืนเงินแล้ว (success)

The values above are checked against the API: `apps/web/lib/statuses.ts` mirrors `apps/api/src/domain/statuses.ts`, and the label maps in `lib/status.ts` are typed so a missing or unknown value fails `typecheck`.

---

## 6. Words used in the UI

| Use | Don't use |
|---|---|
| MiraLabs Laundry | Mira Laundry |
| กก. | kg |
| ชำระแล้ว | ชำระเงินสำเร็จ / PAID |
| เลขรายการ | เลขคำสั่งซื้อ / Order No |
| ลิงก์ติดตามส่วนตัว | tracking link |
| วันบริการ | Service day |
| รูปหลักฐาน (เลขอ้างอิง) | Photo reference |

- **Money:** always use `formatBaht()` (output looks like `฿40`). Don't build prices by hand.
- **Date and time:** `Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', … })`, which uses the Buddhist year (พ.ศ.), for example "3 พ.ย. 2569 14:30". Never show raw ISO dates.
- **Buttons** start with a verb that says exactly what happens ("สร้างรายการและไปชำระเงิน", "บันทึกการตั้งค่า"). The toast that follows uses the same word.
- **Loading text** ends with "…" ("กำลังโหลดตัวเลือก…").
- **Errors** say what happened and what to do next ("โหลดราคาไม่สำเร็จ ลองใหม่อีกครั้ง" + a retry button).
- **Staff and Owner screens** use Thai too. Provider and product names stay as they are and get `translate="no"` (Beam, PromptPay).
- **PDPA:** mock and seed data use fake names and masked phone numbers (`08x-xxx-1234`). Never put real customer data in screenshots.

---

## 7. Every screen must have

- [ ] Loading (Skeleton or Spinner with text) · Empty (Empty + action) · Error (cause + retry button)
- [ ] Works at 360px wide with no horizontal scroll
- [ ] Focus is visible on everything clickable or tappable
- [ ] Status has colour + icon + text, with the label taken from §5
- [ ] Financial or irreversible actions have an AlertDialog
- [ ] Only tokens from §1–3 are used

## Changelog
- **1.0.3 (2026-11-04):** Status values in §5 corrected to match the API: drop-off NOT_DECLARED/DECLARED (not PENDING), refund COMPLETED (not REFUNDED).
- **1.0.2 (2026-11-03):** Reverted to an always-enabled primary submit; the missing item is shown only after a tap (owner preference).
- **1.0.1 (2026-11-03):** Disabled primary submit with a visible reason (§4 Button), owner decision; this overrides the team checklist rule that submit stays enabled.
- **1.0 (2026-11-03):** first version. Colours and type come from the owner's proposal, adjusted in 3 places (§1.3). Spacing, components, status mapping and the glossary were added.
