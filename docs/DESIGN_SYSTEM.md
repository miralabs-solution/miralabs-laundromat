# MiraLabs Laundry — UI Design System v1.0

> **Status:** Accepted, 2026-11-03. The brand colours and type scale were chosen by the product owner; the remaining values were designed to fit them.
> **Scope:** `apps/web`, covering all three surfaces: Customer, Staff and Owner. All three use **one shared system**.
> **Stack:** Next.js App Router, Tailwind CSS and shadcn/ui (Radix). Do not add MUI or any other component library.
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

### 1.3 shadcn CSS variables

- `--background`: `#F8FBFF` / `--foreground`: `#15304B`
- `--card`, `--popover`: `#FFFFFF` / `-foreground`: `#15304B`
- `--primary`: `#2563EB` / `--primary-foreground`: `#FFFFFF`
- `--secondary`: `#DBEAFE` / `--secondary-foreground`: `#1D4ED8`
- `--muted`: `#EDF1F5` / `--muted-foreground`: `#5A6D80`
- `--accent`: `#DBEAFE` / `--accent-foreground`: `#15304B`
- `--destructive`: `#B83735` / `--destructive-foreground`: `#FFFFFF`
- `--border`: `#DCE5EF` / `--input`: `#7F91A3` / `--ring`: `#2563EB`
- `--radius`: `0.75rem`
- Extra variables: `--primary-strong`, `--sky`, `--highlight`, `--success(-soft)`, `--warning(-soft)`, `--error-soft`, `--neutral-soft`

Components must use tokens only (`bg-primary`, `text-muted-foreground`, etc.). **Raw hex values and Tailwind palette colours such as `slate-*` and `blue-*` are not allowed in components.**

---

## 2. Typography

Use **Noto Sans Thai** (`@fontsource-variable/noto-sans-thai`) for both Thai and English.

- Weights: **400 / 600 / 650** only (no `font-black` or `font-extrabold`).
- No negative letter-spacing (`tracking-tight`) or `uppercase` on Thai text.
- `tabular-nums` for numbers that change or are compared.
- Text inside inputs ≥ 16px (prevents iOS zoom).
- Caption never smaller than 12px.

---

## 3. Spacing, Size, Shape & Components

- Page gutter: 16px mobile, 24px from 640px up.
- Card padding: 16px mobile, 24px from 640px up; border only (no default shadow).
- Content width: Customer `max-w-2xl` · Staff `max-w-3xl` · Owner `max-w-5xl`.
- Radius: `rounded-md` 8px (buttons, inputs, alerts) · `rounded-lg` 12px (cards, dialogs) · `rounded-full` (badges).
- Control height: 48px default · 52px primary mobile CTA · 44px minimum.
- Icons: `lucide-react`, outline style, stroke 2 (20px inside buttons/text, 24px standalone).
- `AlertDialog` required before any financial or irreversible action.
- `Sonner` toast for action feedback.
- Light theme only (`color-scheme: light`).
