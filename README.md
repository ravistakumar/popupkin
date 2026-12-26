# popupkin

**Put your own words in a pop-up card and send it to a friend. Or ask any AI for a new one, and print it to cut and glue.**

**[Open popupkin](https://ravistakumar.github.io/popupkin/)** on your phone or computer. Nothing to install, no account.

[![Someone presses Make it yours on a pop-up birthday card, swaps the cake for a ghost and writes their own words. They press Send it, and a friend opens the link, sees a closed card and opens it: a dinosaur in a party hat rises behind the ghost. Then someone asks an AI for a sorry card, copies its answer and pastes it back, and a card with a sorry raccoon opens. They press Print it, and the printed sheets slide in.](docs/film.gif)](docs/film.mp4)

<sub>45 seconds, no sound. [Sharper video](docs/film.mp4). The page is real. The chats are mock-ups, and the AI's answer is [one of the examples](examples/lunch.json).</sub>

Your AI is good at jokes and bad at paper. Ask it for a pop-up card and you get a nice poem, or folds that can't work. So popupkin splits the job. The AI draws the figures and says where they stand. popupkin turns that into real pop-up mechanisms: the hidden strips, the fold lines and the glue tabs. Then it checks that nothing tears, nothing bumps on the way up, and nothing sticks out when the card is closed.

A raccoon who is sorry about your lunch. Two tired owls with a brand new owl. A frog in the throat of somebody who needs soup.

## Make one by hand, in a minute

Press **Make it yours**. Pick a card, write your own words on the front and inside, add a cake, a balloon or a ghost that pops up, and choose the colors. Every change is folded and checked while you make it. Press **Done**, then **Send it**: your friend gets a link to a closed card, and opening it is up to them. No AI needed, and you can print this one too.

## Ask an AI for a new one

1. [Open popupkin](https://ravistakumar.github.io/popupkin/).
2. Say who the card is for and tap **ChatGPT**, **Claude** or **Gemini**. Your request is copied and the chat opens: paste it there and send it. Any other chatbot works too. The answer looks like code. That is right: copy all of it.
3. Come back and press **Paste the answer**. The card opens. Drag it to close and open it slowly, or press **Close it**, then **Look inside**.
4. Press **Print it**, cut it out and glue it. The first page shows how.

The whole app is one file, so you can also keep it: open [`popupkin.html`](popupkin.html) here on GitHub, press the download button, and open the saved file on your computer. It works offline. popupkin itself sends nothing anywhere: the only thing that sees your idea is the chatbot you paste it into.

![A yellow card with a present on the cover opens, and a dinosaur in a party hat rises behind a birthday cake. The card closes, and nothing sticks out](docs/demo.gif)

## How it works

```mermaid
flowchart TD
    A[Your idea] --> B[Your AI writes<br/>a small recipe]
    B --> C[popupkin<br/>works out the folds and checks that it closes]
    C -->|good| D[Print, cut and glue it]
    C -->|a problem| E[A message to paste<br/>back to your AI]
    E --> B
```

## Making it for real

You need thick paper, scissors, a glue stick, a ruler and an empty pen.

- Print at **100%** on paper of 160 to 200 g/m². A4 and Letter both work. The first page has a line of 5 cm to check.
- Solid lines are for cutting. Dashes fold towards you, and dots with dashes fold away from you. Go over every fold with the ruler and the empty pen first.
- Every glue tab has a letter, and so does the spot where it goes. Put A on A, and B on B.
- Close the card while the glue is still soft. The paper then finds its own place.

Children need a grown-up for the scissors.

## Two kinds of card

- **A stage** opens like a laptop. Each figure stands on a hidden strip of paper that makes a small box with the wall and the floor. Up to eight figures, in rows.
- **A flat card** opens all the way. Each figure has one fold down the middle and stands up in the shape of a V. Good for one big surprise.

There are only two mechanisms because both always fold flat, and both can be made at a kitchen table.

## Let your AI agent do all of it

You need [Node.js](https://nodejs.org) 20 or newer and a copy of this repository. There is nothing else to install.

**Apps that support MCP** (Claude Desktop, Cursor and many others): add this to the app's MCP settings, with your own path.

```json
{
  "mcpServers": {
    "popupkin": { "command": "node", "args": ["/path/to/popupkin/bin/popupkin.mjs", "mcp"] }
  }
}
```

Then say "make a pop-up card for Grandpa, he just learned to use emoji". The AI gets a picture of the cover and of the open card, so it can look at its own design and improve it. The page lands in a `popupkin` folder in your home folder.

**Coding agents** (Claude Code, Codex and others that read skills): point the agent at [`skills/popupkin/SKILL.md`](skills/popupkin/SKILL.md).

**Scripts:**

```bash
node bin/popupkin.mjs make examples/lunch.json --picture
```

It writes the page and a picture, and exits with 0 when the card is ready to print and 1 when the recipe needs changes, and says which. `--json` prints the same as data.

## What a recipe looks like

<details>
<summary>See a complete example</summary>

The AI draws figures from simple shapes and says how tall they are and where they stand. It never has to think about folds. This is a complete card:

```json
{
  "name": "Good morning",
  "kind": "stage",
  "cover": { "color": "#23395b", "parts": [{ "shape": "text", "text": "Are you up?", "size": [12, 3], "at": [0, 0], "color": "#ffffff" }] },
  "wall": { "color": "#bfe6f5", "parts": [{ "shape": "text", "text": "He is", "size": [8, 2], "at": [0, 4], "color": "#23395b" }] },
  "floor": { "color": "#9ad17b" },
  "figures": [
    { "name": "sun", "height": 7, "x": 0, "depth": 3, "parts": [
      { "shape": "half", "size": [12, 6], "at": [0, 3], "color": "#ffbf3c" },
      { "shape": "oval", "size": [1, 1.4], "at": [-1.5, 3], "color": "#23395b" },
      { "shape": "oval", "size": [1, 1.4], "at": [1.5, 3], "color": "#23395b" }
    ] }
  ]
}
```

The full format is in the [guide the AI reads](skills/popupkin/SKILL.md), and there are six cards to start from in [`examples`](examples).

</details>

## Good to know

- **Is the opening real?** Yes. Where each piece is comes from the folds, for every angle. The tests measure it again on the examples and on random cards: every panel keeps its size, every fold stays joined, and nothing passes through anything else.
- **What if a card can't work?** The page shows it anyway, with the part that sticks out. It says by how much, and writes a fix request for your AI.
- **What does it leave out?** The thickness of the paper. That is why every figure stays at least 2 mm inside the edge.
- **How sure is it?** The folds are checked by calculation. Nobody has cut and glued a real card yet. If yours goes wrong, please [open an issue](https://github.com/ravistakumar/popupkin/issues) with a photo.

## Licence

[MIT](LICENSE). The cards you make are yours.
