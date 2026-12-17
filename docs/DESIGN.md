# UI design and interaction notes

Yuupz keeps the clear information hierarchy of an academic workspace while using its own warm neutral and teal palette. This page records the design rules visible in the current implementation so new screens can follow the same system.

## Visual tokens

Shared colors, typography, borders, radii, and focus-ring values are defined in `src/app/globals.css` and consumed through the Tailwind theme and shared UI components. Prefer those tokens over one-off color values in feature screens.

| Purpose            | Current token or value                  |
| ------------------ | --------------------------------------- |
| Page background    | Warm neutral `#f8f7f1`                  |
| Main text          | Deep slate `#23323a`                    |
| Primary action     | Teal `#126b68`                          |
| Supporting surface | Soft green-gray `#e7f0ee`               |
| Muted surface      | Pale neutral `#eef1ec`                  |
| Muted text         | Gray-green `#626d68`                    |
| Accent             | Warm yellow `#f4ce65`                   |
| Destructive action | Brick red `#ae4436`                     |
| Border and input   | `#e3e7e0` and `#dce3de`                 |
| Default type       | Segoe UI, Aptos, then system sans-serif |
| Code type          | Cascadia Code, then monospace           |

The application currently sets a light color scheme. Dark selectors exist in the stylesheet, but there is no application-wide theme provider or user-facing theme switch, so dark mode is not a supported product mode yet.

## Layout and hierarchy

Authenticated pages use the shared workspace shell: role-aware navigation, a consistent content area, and a maximum content width of 1440px. Wide navigation is shown on larger screens; at smaller widths, navigation can scroll horizontally instead of forcing the content off-screen.

Keep one clear page title, put the most frequent task near the top, and keep secondary actions visually quieter. Use consistent card, table, form, and empty-state patterns from shared components before creating feature-specific variants.

## Interactive components

- Use shared buttons for primary, secondary, quiet, destructive, loading, and disabled actions.
- Use Radix-based Select and Dropdown Menu components for selection and action menus.
- Use the shared dialog primitive for modal decisions and destructive confirmations.
- Date fields use a Radix Popover with React DayPicker, Indonesian labels, and a Monday-first calendar.
- Use the shared toast system for short action outcomes; keep validation guidance beside the field that needs attention.

Match interaction feedback to the control. Buttons and menu items need clear hover, focus-visible, active/pressed, disabled, and selected states where applicable. A static label or decorative surface should not gain button-like feedback. Preserve keyboard focus visibility and honor reduced-motion preferences for animation.

## Responsive and accessible behavior

At mobile widths, keep primary actions reachable, allow data tables or navigation to scroll within their own region, and avoid making the page itself wider than the viewport. Forms should use visible labels, associate error text with its field, and expose loading and disabled states to assistive technology.

Use semantic headings and landmarks, descriptive action names, adequate contrast, and a keyboard path through menus, dialogs, date pickers, and forms. Review the actual responsive layouts whenever a shared primitive changes because one component can affect multiple role workspaces.
