# @hataraku/ui — the design system

Primitives (shadcn/base-ui) and the one stylesheet that defines the design tokens. Applications
consume this package and never restyle it by editing it: a re-skin edits the token values in
`src/styles/globals.css`, and nothing else in the repository changes.

```
src/components/*   primitives: button, badge, card, checkbox, dropdown-menu, input, label, sonner
src/lib/recipes.ts shared behaviour fragments (focus, invalid, disabled, control heights, radii)
src/styles/globals.css  the only stylesheet: tokens + base layer + motion utilities
```

## The token contract

Every colour, radius and font flows through the tokens in `src/styles/globals.css`. A component
never names a raw colour, and a rule never hardcodes one.

**The layers** (declared in that file):

| Layer        | Holds                                                                   | Written by                      |
| ------------ | ----------------------------------------------------------------------- | ------------------------------- |
| `base`       | element defaults (`body`, `*`, `::selection`)                           | this package only               |
| `components` | reserved for class rules that must beat utilities — **empty today**     | this package, `ui-` prefix only |
| `utilities`  | Tailwind utilities, the only layer primitives and applications write in | everywhere                      |

While `components` is empty, an application's `className` always wins over a primitive's styling,
because there is no component-layer specificity to fight. If a rule ever needs to beat a utility,
it goes there and is named `ui-*` so it is greppable.

**The groups** inside `:root` and `.dark`:

- _Surfaces_ — `--background`, `--card`, `--popover` (+ their `-foreground` inks).
- _Text_ — `--foreground`, `--card-foreground`, `--popover-foreground`.
- _Actions_ — `--primary`, `--secondary`, `--accent`, `--muted` (+ inks).
- _Feedback_ — `--destructive`, `--success`.
- _Lines_ — `--border`, `--input`, `--ring`.
- _Shape_ — `--radius`; the reachable scale (`--radius-sm` … `--radius-4xl`) is derived from it in
  the theme bridge, so `rounded-lg` and friends follow a re-skin automatically. `--radius-control` is
  the corner of a small square control: it reuses `--radius-md` but is capped at `0.25rem`, because a
  large theme radius must not round a 16px checkbox into a circle.
- _Type scale_ — `--text-control`: the compact size a small button uses (`0.8rem`, `19.2px`
  leading). It is a theme entry rather than a hardcoded `text-[0.8rem]`; the explicit leading keeps
  the control on the same baseline the inherited value had. The button's size variants own their
  font size (the base no longer sets one), because two `text-*` utilities on one element are
  resolved by stylesheet order, not by the class list.
- _Motion_ — `--ease-spring`, the generic `motion-*` utilities, and `magnetic-link` for the hero
  CTA. They move only transform and turn off under `prefers-reduced-motion`; they are not part of
  the colour or shape contract.

**No reserved slots.** A token exists because something renders with it today. A chart palette or a
sidebar palette is introduced by the component that needs it, in the same change: the component
brings its own tokens, their `:root`/`.dark` values and their `@theme inline` bridges. A
ready-made "for later" palette is dead weight — it dilutes the contract, invites a component to use
a colour nobody designed against, and its absence costs one small change when the component lands.
The `--radius-*` entries are unused _by name_ but are not reserved slots: they are the Tailwind
radius scale that `rounded-sm`/`rounded-lg`/`rounded-xl` resolve through.

**Adding a token**: add the value under `:root` and `.dark`, then add its bridge in
`@theme inline` (`--color-*` for colours, `--radius-*` for shape, `--text-*` for the type scale). A token without a bridge is
invisible to Tailwind; a utility without a token hardcodes a colour.

## CSS isolation

- The package ships **one** stylesheet, `@hataraku/ui/globals.css`, and an application imports it
  **once**, in its root layout (`apps/web/src/app/layout.tsx`). There is no per-component CSS to
  import, and no application file may import a fragment from this package.
- The stylesheet contains token declarations, one `@theme inline` bridge, the `base` layer and
  generic `motion-*` utilities that move only transform. No selector in it describes the
  application's structure — no `main > div`, no `section + section`. A package that knows an
  application's DOM cannot be reused or restyled safely.
- `@source` lists the application roots so Tailwind sees the classes used there; it does not emit
  application CSS.
- Dark mode is the `.dark` class on `<html>`, declared once through `@custom-variant`. A primitive
  never checks the theme.

## Adding a component

1. `pnpm dlx shadcn@latest add <name>` from `packages/ui`, or copy the shadcn/base-ui primitive.
2. Keep `data-slot="<name>"` on the root (and on the parts that app code may target). It is the
   stable hook for tests and styling; class names are not.
3. Express appearance with `cva`: one base, a `variant` axis for meaning and a `size` axis for
   scale. Export the variants so callers can compose them (`buttonVariants`).
4. Compose behaviour from `src/lib/recipes.ts` instead of writing it again:
   `focusRing`, `invalidState`, `disabledState`, `iconSizing`, `controlHeights`, `iconSizes`,
   `cappedRadius`, `menuItemFocus`, `menuItemDisabled`, `labelDisabled`.
   Focus, invalid and disabled are behaviour: a primitive that invents its own ring or opacity is a
   bug, not a variant.
5. Use semantic utilities only (`bg-primary`, `text-muted-foreground`, `border-border`,
   `rounded-lg`). No `#hex`, no `rgb()`, no `oklch()` in a component; those exist only in the token
   file.
6. Don't add CSS. No `<style>`, no global selector, no `!important`. If a rule is unavoidable, use
   the `components` layer with a `ui-` name.
7. **Write class names as literals.** Tailwind scans source text, so a class assembled from a
   variable (`rounded-{[...]}`) reaches the DOM with no CSS behind it and the property silently
   collapses. That is why `cappedRadius` is an object of written-out classes, not a function.
8. Don't import the application's world: no `next/*` (no `next/link`, `next/image`,
   `next/navigation`), no middleware/proxy/route helpers, no `apps/web` module. Links and routing
   are the application's job; this package renders markup.
9. Keep it accessible: keyboard reachable, visible focus, `aria-` state passed through to
   Base UI/shadcn primitives rather than re-implemented.

## Icons

Icons are visual assets, so the system owns them: an application imports from
`@hataraku/ui/icons` and never from `lucide-react` directly. `src/icons.ts` re-exports a reviewed
set by name (no `export *`), and the primitives already take their glyphs from it.

The current set:

| Group                  | Icons                                                                                               |
| ---------------------- | --------------------------------------------------------------------------------------------------- |
| Feedback and status    | `Check`, `CircleCheck`, `Info`, `Lightbulb`, `Loader2`, `OctagonAlert`, `OctagonX`, `TriangleAlert` |
| Navigation             | `ArrowDown`, `ArrowLeft`, `ArrowRight`, `ArrowUp`, `ChevronDown`, `ChevronRight`, `Menu`            |
| Actions and appearance | `Copy`, `Moon`, `Share2`, `Sun`, `Trash2`, `X`                                                      |
| Entities               | `FolderGit2`, `Images`, `Smartphone`, `UserRound`                                                   |

Rules:

- **Add an icon here**, one line in `src/icons.ts` (the list stays alphabetical). Never import
  `lucide-react` in a component — not in this package, not in an application.
- **Size through tokens**: a control sizes its icons with the `iconSizing` recipe; a standalone
  icon uses `iconScale` (`sm`/`md`/`lg` → `size-3.5`/`size-4`/`size-5`). The classes resolve
  against the spacing scale, so a re-skin moves them. A numeric `size={16}` bypasses the scale and
  is a bug.
- **Colour through tokens**: icons inherit `currentColor`; set it with a text token utility on the
  parent (`text-muted-foreground`), never with a fill/stroke literal.
- The web application imports every icon through `@hataraku/ui/icons`. The mobile application uses
  `lucide-react-native` because React Native cannot render the web package's icon components.

## Decoupling from Next

`grep -r "next/" packages/ui` returns nothing: the package imports no Next module. The application
reads its own theme and passes `theme` to `<Toaster />`, so the package does not know how the
application stores it.

## Guardrail

`scripts/check-design.mjs`, run by `pnpm run ready`, enforces the package boundary and the token
contract:

- Raw colours are rejected outside the token stylesheet and the OG renderer, which cannot consume
  CSS variables.
- Arbitrary value utilities are rejected unless an exact file-and-literal allowlist entry names why
  the value is layout geometry rather than a theme value.
- `@hataraku/ui` and `@hataraku/components` cannot import Next, server packages, or application
  source.
- Only `packages/ui/src/icons.ts` may import `lucide-react`; application and component code import
  from `@hataraku/ui/icons`.
- A package has one stylesheet entry; application code imports it through the package export.

The allowlist matches one literal at a time, so approving a responsive width does not also approve
a second hardcoded value on the same line.
