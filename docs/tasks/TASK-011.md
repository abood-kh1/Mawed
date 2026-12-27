# TASK-011 — Mawed interface

The UI branch builds on the settings and notifications in PR #5. Review it against task-008/preferences-notifications. After that branch lands, check the base against main before merging.

## Reuse in Angular

- The root renders SiteHeader once. Its links follow the signed-in role. Visitors can switch languages in the header. Signed-in users choose a saved language and theme under Settings.
- Use the variables in frontend/src/styles.css for surfaces, text, borders and accents. Use .cards for a responsive grid, .body for padding, .btn for a link styled as a primary action, .secondary for an outline action and .badge with data-status for booking states.
- Import HallCard in a standalone component and pass a Hall to [hall]. For owner actions, set [mine] and place the buttons inside the component. The home page displays up to three public halls from the existing API. The rings stand in for missing photos.
- Use Preferences.t for labels and keep option values independent of the display language. Use logical CSS properties for RTL. Some existing validation messages and browser confirmations still use English.

## Reference

The palette, curved cover, pill navigation and card layout follow Wesal's Frontend/src/app/globals.css, home components, Navbar and CatalogHallCard. The cover photo comes from Wesal-Platform/Frontend/public/hero/hall-ballroom.jpg. Mawed uses local Angular components, system fonts and plain CSS. There are no new packages or API changes.
