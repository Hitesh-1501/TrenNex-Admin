# TrenNex Admin — Obsidian & Copper v1.0

The approved direction is a light workspace with a dark sidebar: premium editorial commerce, restrained and readable. The six supplied screenshots guide layout and interaction. Their AURUM, Invoice Pro, Solidus, and alternate orange/blue branding are not TrenNex branding. `system architecture.svg` guides separation of the web and Android applications.

## Color tokens

Semantic CSS variables are in `src/styles/tokens.css`. `index.css` loads typography, base, shell, component, page and responsive styles in that order. Components use these variables and utility classes instead of their own palette values.

| Token            | Hex       | Use                               |
| ---------------- | --------- | --------------------------------- |
| Obsidian         | `#202321` | sidebar, dark surfaces            |
| Deep Copper      | `#92502F` | primary actions, links, focus     |
| Burnished Copper | `#B66B42` | selection indicator, accents      |
| Warm Ivory       | `#F6F3EE` | application background            |
| Porcelain        | `#FFFFFF` | cards, tables, forms              |
| Warm Stone       | `#E5DED4` | borders, separators               |
| Charcoal         | `#292B28` | primary text                      |
| Muted Stone      | `#716C65` | secondary text                    |
| Success          | `#376B4D` | success status                    |
| Warning          | `#98651D` | warning status                    |
| Danger           | `#B33D3D` | destructive actions, error status |

Neutral is Muted Stone. Status labels include text and icons so color is not the only signal. Primary buttons use Deep Copper with white text. Focus outlines use Deep Copper. Decorative color is deliberately sparse. The design has no gradient, glass effect, large card radius, or heavy shadow.

## Typography

- **Manrope:** brand, headings, emphasis.
- **DM Sans:** body, controls, table labels.
- **IBM Plex Mono:** technical IDs, development phase markers, numeric values.

Fonts are installed from the open-source Fontsource packages and served from the web bundle. Fallback stacks are defined in the token file. Page headings are 28–34px, section headings 20px, component headings 16px, body 14px, table text 12–14px, and labels 12px.

## Spacing and components

The desktop sidebar is 248px expanded and 72px collapsed; the header is 64px. Content padding is 32px desktop and 16px mobile. Buttons are at least 40px high, inputs 42px, and table rows approximately 52px. Cards have 6px radius, buttons 4px, dialogs 8px. Layout uses the 4/8/12/16/24/32/48px spacing rhythm with small adjustments for typography.

Reusable components include four button variants, input, textarea, accessible select, accessible dialog, toast, statuses, empty/error/offline/loading states, and table/pagination presentation. The library at `/components` demonstrates them without business mutations. Radix handles dialog focus restoration, Escape, select keyboard behavior, and toast announcements. The sidebar uses active route indicators and a mobile drawer; reduced-motion preferences disable transitions and skeleton animation.

## Responsive behavior

Dashboard charts use the same Porcelain surfaces and Warm Stone borders as metric cards. Burnished Copper marks order and catalog bars; inventory uses Success, Warning, Danger and Muted Stone for its exclusive stock buckets. Every status has a text count, and order activity has a keyboard-accessible daily table. Charts have fixed-height responsive plots and no animation; only authorized sections occupy space.

The desktop layout targets wide and laptop viewports. Above 850px, only the desktop sidebar collapse control appears. At 850px and below, the sidebar becomes an overlay drawer opened from the header hamburger. At 650px, cards and showcase panels stack, controls reflow, and content uses 16px padding. The app avoids page-wide horizontal scrolling; the sample table may scroll inside its own region if needed.

## Reference use and brand

- `color-palette.png` and `color-palette_1.png`: authoritative approved palette, theme direction, and semantic status colors.
- `dashboard_layout.jpg`: compact navigation, top header, metric grid, activity layout.
- `login_page.jpg`: split-screen composition; the C1 version is clearly a disabled preview and uses TrenNex brand.
- `product_management.jpg`: future catalog table density, tabs, sorting/pagination ideas; C1 contains only an illustrative table component.
- `Ui Components.jpg`: component inventory and state coverage; its colors and fonts do not override Obsidian & Copper.
- `system architecture.svg`: independent web and Android applications, future shared staging backend.

The existing TN mark is preserved as a copied asset. A CSS color treatment adapts the original blue to copper in this web preview while keeping its geometry and lettering. The original file remains available for comparison.
