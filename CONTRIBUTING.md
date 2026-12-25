# Contributing

New example cards and shapes are the most welcome contributions. So are photos of real cards, with a note on how well they close.

- No dependencies. You need Node.js 20 or newer and nothing else.
- `src/core/shapes.js` holds the shapes and finds the cutting line around a figure. `src/core/fold.js` places the hidden strips and tabs, and says where every panel is at any opening angle.
- `src/core/report.js` checks that the card will work. `src/core/recipe.js` reads what an AI wrote and explains mistakes. `src/core/sheets.js` lays the pieces out on paper.
- `src/core/prompt.js` is what every AI reads. If you add a shape, explain it there.
- `src/web` is the page, and `src/web/scene.js` draws the card in 3D. `npm run build` joins everything into `popupkin.html` and refreshes `skills/popupkin/SKILL.md`. Commit both.
- `npm test` runs all the checks. `test/measure.mjs` measures a card from its 3D positions only, so a mistake in `fold.js` can't hide.

If a card you made doesn't close properly, please open an issue with the recipe and a photo.
