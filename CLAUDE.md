# CLAUDE.md — Frontend Rules

Scope: the public site (`index.html`, `locatie/`, `workshops/`, and any page added later).
`src/admin/**` is out of scope for this file.

This file is a template. The workflow sections are fixed across projects; the brand
block is filled in per project.

## 1. Always do first

Every session, before writing any frontend code, in this order:

1. **`impeccable`** — sets register, reads `PRODUCT.md`, enforces craft. Public pages are
   the brand register, not the product register.
2. **`ui-ux-pro-max`** — design system search, accessibility and interaction checklists.
3. Build.
4. **`stop-slop`** — run over every user-visible string before it ships. Headings, body,
   button labels, error messages, empty states, alt text.

No exceptions, including for a one-line change.

**Paths that actually work on this machine.** Both skills print relative paths that do not
resolve from this repo:

```bash
node "C:/Users/jbfok/.claude/skills/impeccable/scripts/context.mjs"
python "C:/Users/jbfok/.claude/plugins/cache/ui-ux-pro-max-skill/ui-ux-pro-max/2.5.0/src/ui-ux-pro-max/scripts/search.py" "<query>" --design-system
```

`python`, not `python3`. There is no `.claude/skills/` in this repo.

**Who overrules whom.** `PRODUCT.md` and `brand_assets/` are the brand truth and beat any
skill output. `ui-ux-pro-max --design-system` returns a menu, not a verdict — asked about a
premium dark cocktail bar it proposed a FAQ landing pattern and a slate/red palette. Take its
checklists, drop its picks when they fight the brand.

## 2. Project shape

Vite MPA. React 19 + TypeScript. One folder per page, so pages stay independent.

```
<page>/index.html      shell: head, tokens, <div id="root">
src/<page>/main.tsx    entry
src/<page>/App.tsx     page composition
src/<page>/components/ page-only components
src/shared/            used by 2+ pages (Nav, Calendar, lib)
```

- Every new page is React. Interactivity is the norm here, not the exception.
- A new page is not wired up until it is in `vite.config.ts` `rollupOptions.input` **and**
  in `redirectAppRoots()` for the trailing-slash redirect. Miss either and it 404s in dev
  or vanishes from the build.
- A component used by a second page moves to `src/shared/` in the same change.
- `index.html` (homepage) is still a 44KB static file with inline markup. It is the exception,
  and it should be migrated to `src/home/` when it is next worked on.

## 3. Local server

```bash
node serve.mjs        # Vite dev server on http://localhost:3000
```

- Screenshots come from localhost. Never `file://` — the TSX entries are served raw, React
  never mounts, and you screenshot a black page.
- Already running? Do not start a second instance. Port 3000 is strict.
- URLs need the trailing slash: `/locatie/`, not `/locatie`.

## 4. Screenshot workflow

```bash
node screenshot.mjs http://localhost:3000/ hero all       # 1440, 768 and 390
node screenshot.mjs http://localhost:3000/locatie/ wizard mobile
```

Arguments: `<url> [label] [desktop|tablet|mobile|all|<px>] [fullPage]`. Files land in
`./temporary screenshots/screenshot-N[-label][-viewport].png`, auto-incremented, never
overwritten. Chrome resolves from the newest build in `~/.cache/puppeteer/chrome/`.

Required every build round:

- All three viewports: **1440 desktop, 768 tablet, 390 mobile**. Tablet is where headings
  overflow and mobile is where layouts break.
- **Read the REPORT block first.** The script prints page errors, console errors, failed
  requests, horizontal overflow, and reveal-gated sections. A screenshot can look fine on a
  page that crashed. Fix everything in the report before comparing a single pixel.
- **Then read the PNGs** with the Read tool and look at them.
- **At least two comparison rounds.** Shoot, name the differences, fix, shoot again. Stop when
  nothing visible is off, or when the user says stop. Never stop after one pass.
- Name differences in numbers, not adjectives: "heading is 32px, reference is ~24px",
  "card gap 16px, should be 24px", "gold reads #D4A03A, token is #C8922A". Check spacing,
  font size/weight/line-height, exact hex, alignment, radius, shadow, image sizing.

## 5. Reference images and placeholders

**With a reference image:** match layout, spacing, typography and color exactly. Swap in
placeholder content. Do not improve it, do not add to it. Reference screenshots live in
`docs/design-references/`.

**Without a reference image:** design it, and use numbered placeholders for imagery.

```html
<img src="https://placehold.co/800x600/1A1410/C8922A?text=3"
     alt="Placeholder 3" width="800" height="600">
```

Numbering runs 1, 2, 3… per page, so real photos can be assigned by number later. Brand colors,
not default gray. Always set `width` and `height` to hold the space.

## 6. Brand and assets

Check `brand_assets/` before designing — see its README. Real asset present means real asset
ships; a placeholder next to an available photo is a mistake. `PRODUCT.md` holds brand
personality, audience and anti-references.

The `<head>` token block is copy-pasted into every page's `index.html`. Change one, change all.
These values are the source of truth:

| Token              | Value     | Role                        |
|--------------------|-----------|-----------------------------|
| `primary` / `gold` | `#C8922A` | brand, CTA                  |
| `primary-dark`     | `#A57520` | pressed, deeper gold        |
| `gold-light`       | `#E8B86D` | focus rings, underlines     |
| `surface`          | `#0D0D0D` | page background             |
| `surface-elevated` | `#1A1410` | cards, raised panels        |
| `prose`            | `#C4B7A6` | body copy on dark           |
| `muted`            | `#8A7A6A` | secondary copy, borders     |
| `danger`           | `#E8877A` | form errors                 |

Type: **Bodoni Moda** headings, **Cormorant Garamond** body, `html { font-size: 120% }`.
Shared classes `.btn-primary` and `.btn-ghost` are defined in each page's `<style>` block and
must stay identical across pages.

`.btn-primary` carries near-black ink (`surface`), not white: white on the gold gradient
measures 2.8:1. Its disabled state drops the gold entirely rather than dimming it.
Section kickers all run through `.eyebrow`, defined in the same block.

## 7. Output defaults

- Tailwind via CDN plus an inline `tailwind.config` in each page's `<head>`. Config blocks stay
  identical across pages.
- Page-level CSS goes in the shell's `<style>`; component CSS goes with the component.
- Site copy is Dutch. Comments and code are English.
- Mobile-first.

## 8. Craft rules

`impeccable` covers the general craft bans. These are the ones this project keeps getting wrong:

- **Never gate content visibility on a class-triggered transition.** `opacity: 0` until JS adds
  `.visible` means no JS, no content — for crawlers, for headless renders, for anyone whose
  observer never fires. Content is visible by default; the reveal is the enhancement. Use
  `@starting-style` or an animation that runs from a visible base.
- Focus-visible states must survive on `#0D0D0D`. Gold on near-black needs `gold-light`, not
  `primary`.
- Body copy on dark uses `prose`, not `muted`. `muted` is for secondary text only.
- Nav markup exists twice: `index.html` and `src/shared/components/Nav.tsx`. Change one,
  change both, and screenshot both.

## 9. Hard rules

- Do not add sections, features or content that are not in the reference.
- Do not "improve" a reference design. Match it.
- Do not stop after one screenshot pass.
- Do not ship with anything in the screenshot REPORT block.
- Do not use `transition-all`.
- Do not use default Tailwind palette colors as brand colors.
- Do not hardcode a hex that is not in the token table.
- Do not add a page without updating `vite.config.ts`.

## 10. Done means

- [ ] Screenshot at 1440, 768 and 390, and all three read.
- [ ] Two or more comparison rounds done.
- [ ] REPORT clean: 0 page errors, 0 console errors, 0 failed requests.
- [ ] No horizontal scroll at 390.
- [ ] Body text ≥ 4.5:1, large text ≥ 3:1 against its actual background.
- [ ] Tab through the page: every interactive element shows a visible focus state.
- [ ] `prefers-reduced-motion: reduce` on: nothing breaks, nothing stays hidden.
- [ ] Content renders with JS disabled or observers unfired.
- [ ] Every user-visible string passed through `stop-slop`.
- [ ] Tokens only, no stray hex values.
