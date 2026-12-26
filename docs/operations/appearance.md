# Website appearance

The root layout installs the theme before first paint and mounts the shared theme provider on every route. Storefront and admin headers contain the toggle. Pages without those headers, including admin login and password reset, show the same control at the lower left.

First visits follow `prefers-color-scheme`. A toggle stores `light` or `dark` in the `oilmart-theme` localStorage key. Explicit choices persist across routes and reloads and synchronize between tabs. Clearing the preference returns to system appearance. Storage restrictions do not prevent switching in the current tab.

The `dark` class supports Tailwind variants; `data-theme` exposes the active palette and `color-scheme` styles native controls. The initial script is static and the root hydration warning suppression is limited to the element it updates.

Dark palette tokens live in `src/app/themes.css`. Existing component colors use semantic variables with their original light values as fallbacks, such as `var(--theme-surface, #fff)`. Use these variables for new surfaces, borders, text and status colors. Keep brand logos and product photography in their original colors; do not invert images.

Regression tests: `tests/unit/theme.test.tsx`. Use the repository's Node 22 runtime. The browser verification artifacts under `outputs/themes/` use a disposable local database, not production inventory.
