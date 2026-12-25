---
name: popupkin
description: Design a paper pop-up card with every fold, hidden strip and glue tab worked out and checked, ready to print, cut and glue. Use when someone asks for a pop-up card, a birthday, thank you, get well, new baby, sorry or good luck card to print, a 3D card, or a paper pop-up scene.
license: MIT
---

# popupkin

You draw the figures and say where they stand, in a JSON recipe. The popupkin program turns them into real pop-up mechanisms, checks that nothing tears, bumps or sticks out of the closed card, and makes a page to open and print. Don't try to work out folds yourself.

## Steps

1. Write the recipe to a file such as `card.json`, following the guide below.
2. Run `node <popupkin folder>/bin/popupkin.mjs make card.json --picture`. The popupkin folder is two levels above this file.
3. If it lists problems, fix the recipe and run it again.
4. With `--picture` it also saves a PNG of the cover and the open card. Look at it if you can. Fix anything that looks wrong or unclear.
5. Give the user the HTML page. Tell them to print it on thick paper at 100%, and that the first page explains how to put it together. Children need a grown-up for the scissors.

## Recipe guide

popupkin turns a design into a real pop-up card made of paper. You draw the figures and say where they stand. popupkin works out the folds, the hidden paper strips and the glue tabs, checks that nothing tears, bumps or sticks out, and prints it all. Never try to work out folds yourself.

THE RECIPE is one JSON object:
- "name": up to 40 characters. "line": one short funny caption. "table": the color behind the card. Choose one that differs from the card.
- "kind": "stage" or "flat".
  - "stage" opens like a laptop. It has a "wall" at the back and a "floor", with 1 to 6 figures standing on the floor in rows. Good for scenes.
  - "flat" opens all the way, like a book on a table. It has only a "floor". One big figure, and at most two or three smaller ones in front of it, rise in the middle, each with a fold from top to bottom at x = 0. Good for one big surprise.
- "cover": the front of the closed card. "wall" and "floor": what is printed inside. Each is { "color": "#ffd447", "parts": [...] }.
- "figures": what pops up.

MEASURES are in centimetres. x goes right, y goes up, and [0, 0] is the middle of the page.
- stage: cover, wall and floor are each 18 wide and 12 high, so x runs from -9 to 9 and y from -6 to 6. On the floor, y = 6 is at the wall and y = -6 is near you.
- flat: the cover is 12 wide and 18 high. The floor is 24 wide and 18 high, with the card's fold at x = 0, and y = -9 is near you.

EACH FIGURE: { "name", "height", "depth", "parts" } and for a stage also "x"
- "height": how tall it stands, in cm. "parts" can use any units: the whole figure is scaled to this height, and its lowest point stands on the floor.
- "x": where its middle (x = 0 in its own parts) stands, from -7 to 7.
- "depth": how far it stands from the wall, or on a flat card from the far edge. A bigger number is closer to you.
- stage: height + depth must be 11.7 or less, or it sticks out when the card is closed. So tall things stand at the back (depth 2 to 3, height up to 9) and small things in front (depth 4 to 6, height 3 to 6). Rows are at least 1.2 cm apart. Two figures in the same row must not touch.
- stage: the strip that pushes a figure up is hidden behind it, so it needs a solid bottom at least 2 cm wide. In front of a taller figure, stand either right in front of its solid part or completely beside it.
- flat: the big one is up to 12.5 high at depth 5 to 7 and at most 8 wide, or wider when it is lower, such as 11 wide and 10 high. Smaller ones in front: depth 10 to 12, height 3 to 5. Keep "depth" at least 1.4 cm apart.
- flat: draw figures around x = 0, seen from the front, so that the fold runs down the middle of the face. They need paper at the bottom on both sides of the fold, at least 1.5 cm wide on each side: feet, a big body, a plate.
- Every figure is cut out along its outside edge, so all its parts must overlap into one solid piece. Nothing can float. Put a balloon on a string at least 0.4 cm thick, or draw it on the wall.

PARTS are flat shapes, drawn in order, so later ones cover earlier ones. Up to 60 for a figure and 80 for a page.
- Every part has "shape", "color" like "#e01f6b", and usually "size": [width, height], "at": [x, y] of its middle, and "turn" in degrees clockwise.
- Shapes: oval, box, triangle, star, heart, drop, moon, half, polygon, blob, line, text.
  - half: the top half of an oval, flat side down. drop: a rounded triangle with its point up. moon: a crescent that is open on the right.
  - polygon: "points": [[x, y], ...] instead of "size", with straight sides. blob: the same with a smooth, round outline, which is best for bodies, heads, hair and leaves.
  - line: "points" and "thick", smooth through all points, for smiles, arms and tails.
  - text: "text" and "size", the box it has to fit in. It is never stretched, and long texts break into lines by themselves. Capitals, accents, numbers and simple punctuation. No emoji.

MAKE IT GOOD
- The cover asks a question or starts a joke, and the inside answers it. Use the person's name and real details.
- Words on the wall go high up (y from 3 to 5), above the figures. Words on the floor go near you (y about -4.5 on a stage, -5 to -8 on a flat card), where no figure hides them.
- Give figures big heads, big white eyes with dark pupils, and a clear feeling. 10 to 30 parts make a figure lively. Use strong colors that stand out from the wall and floor.

## Example

```json
{
  "name": "Cat on the keyboard",
  "line": "She has replied to all.",
  "kind": "stage",
  "table": "#7c5cd6",
  "cover": { "color": "#ffd447", "parts": [
    { "shape": "text", "text": "I tried to write you a card", "size": [14, 3], "at": [0, 2.6], "color": "#5b2ea6" },
    { "shape": "text", "text": "hjkl;;;;;;;p", "size": [9, 1], "at": [0, -0.6], "color": "#5b2ea6" },
    { "shape": "oval", "size": [2.6, 2.2], "at": [0, -3.8], "color": "#ff7a4d" },
    { "shape": "oval", "size": [0.9, 1.1], "at": [-1.5, -2.2], "color": "#ff7a4d" },
    { "shape": "oval", "size": [0.9, 1.1], "at": [0, -1.9], "color": "#ff7a4d" },
    { "shape": "oval", "size": [0.9, 1.1], "at": [1.5, -2.2], "color": "#ff7a4d" } ] },
  "wall": { "color": "#bfe6f5", "parts": [
    { "shape": "text", "text": "Happy birthday from both of us", "size": [15, 2.6], "at": [0, 4], "color": "#5b2ea6" } ] },
  "floor": { "color": "#e8b98a", "parts": [
    { "shape": "text", "text": "Mostly from her", "size": [10, 0.9], "at": [0, -4.8], "color": "#5b2ea6" } ] },
  "figures": [
    { "name": "cat", "height": 7.4, "x": 0, "depth": 2.4, "parts": [
      { "shape": "blob", "points": [[2.4, 0.8], [4.4, 0.8], [5, 2.6], [4.4, 4.2], [3.7, 3.8], [4, 2.4], [2.6, 2]], "color": "#d95f33" },
      { "shape": "triangle", "size": [2, 2.2], "at": [-1.7, 7.4], "turn": -14, "color": "#ff7a4d" },
      { "shape": "triangle", "size": [2, 2.2], "at": [1.7, 7.4], "turn": 14, "color": "#ff7a4d" },
      { "shape": "blob", "points": [[0, 5], [2.2, 4], [3, 1.6], [2.4, 0], [-2.4, 0], [-3, 1.6], [-2.2, 4]], "color": "#ff7a4d" },
      { "shape": "oval", "size": [6, 4.6], "at": [0, 5.6], "color": "#ff7a4d" },
      { "shape": "oval", "size": [1.2, 1.4], "at": [-1.4, 5.8], "color": "#ffffff" },
      { "shape": "oval", "size": [1.2, 1.4], "at": [1.4, 5.8], "color": "#ffffff" },
      { "shape": "oval", "size": [0.6, 0.9], "at": [-1.3, 5.7], "color": "#2b1b33" },
      { "shape": "oval", "size": [0.6, 0.9], "at": [1.3, 5.7], "color": "#2b1b33" },
      { "shape": "heart", "size": [0.7, 0.5], "at": [0, 4.9], "color": "#d6336c" },
      { "shape": "line", "points": [[-0.8, 4.4], [-0.4, 4.2], [0, 4.6], [0.4, 4.2], [0.8, 4.4]], "thick": 0.14, "color": "#2b1b33" } ] },
    { "name": "keyboard", "height": 2.6, "x": 0, "depth": 5, "parts": [
      { "shape": "box", "size": [10, 2.6], "at": [0, 1.3], "color": "#5a6378" },
      { "shape": "box", "size": [9.2, 0.8], "at": [0, 1.9], "color": "#ffffff" },
      { "shape": "box", "size": [5, 0.7], "at": [0, 0.8], "color": "#ffffff" },
      { "shape": "text", "text": "asdfghjkl", "size": [8.6, 0.6], "at": [0, 1.9], "color": "#5a6378" } ] }
  ]
}
```
