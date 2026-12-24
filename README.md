# Priyanshu Mishra: portfolio

My portfolio. I’m a master’s student in FinTech in Frankfurt, and I learn by building things: risk models, a pretend stock market, games, this website.

It is one long page with one set of dots. The dots start as a map of my projects, become a globe, then a scene for each project, and at the end they gather into my desk.

![The opening: my name beside a network of dots that links projects, places and interests](docs/readme/opening.webp)

| | |
| --- | --- |
| ![A dotted globe with a light over Bhubaneswar](docs/readme/globe.webp) | ![A list of projects beside towers made of dots](docs/readme/project.webp) |
| **Path.** Where I’ve studied, worked and travelled. The globe turns as you scroll. | **Work.** Eight projects, newest first, and what doesn’t work yet in each. |

![A wooden desk in evening light with a laptop, a wide monitor, a camera, a mouse and two phones](docs/readme/desk.webp)

**Kit.** The things I work with, on a desk drawn in the browser. Each device is modelled at its real size.

## Also in here

- **Side quests:** sixteen small programs, from a darkroom to a drum machine. Each has its own code and its own live page, listed on [my GitHub](https://github.com/priyanshu-mishra).
- **Blog:** [Loose threads](https://priyanshu-mishra.github.io/loose-threads/), in [its own repository](https://github.com/priyanshu-mishra/loose-threads). This site lists the posts.

## Run it

I use Node 22.

```bash
npm install
npm run dev
```

Then open http://localhost:3000. For the finished version, run `npm run build` and then `npm start`.

A few addresses worth trying:

- `/?engine=classic` uses the simpler way of drawing the dots, which is also the fallback for graphics chips that can’t run the main one.
- `/colophon` explains how the site is made.
- `/llms.txt` has the main facts on the site as plain text.

If your system asks for reduced motion, the scenes hold still.

## How it works

One canvas stays on the page for the whole visit. How far you have scrolled decides the camera, the colours and the shape of the dots. Depending on the graphics chip there are between 26,000 and 147,000 of them, and a small program on the chip moves them.

The project scenes draw real data where I can publish it. Where I can’t, the numbers are made up and the site says so.

| Folder | What is in it |
| --- | --- |
| `content/` | The words, the project write-ups and the facts |
| `components/stage/` | The dots, the camera and the project scenes |
| `components/kit/` | The desk |
| `components/rooms/` | The side quests |
| `app/` | The pages |
| `scripts/` | Checks, recordings and saved data |
| `docs/` | Notes and plans. [LOG.md](LOG.md) has the history |

Built with Next.js, React, three.js, GSAP and Motion.

## Checks

```bash
npm run build
npm run typecheck
npm run lint
npm run qa:stage -- --gpu --engine=sim
```

Build first, because the build creates some of the types. The last one needs the site running. It opens a real browser and tests the opening, the globe, scrolling, reduced motion and the fallback.

## Credits

- Coastlines: [Natural Earth](https://www.naturalearthdata.com/), public domain
- City models: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, ODbL
- Wood, wall, leather, lamp, plants and room light on the desk: [Poly Haven](https://polyhaven.com/), CC0
- Recorded instruments: VSCO 2 Community Edition and the Versilian Community Sample Library, CC0

There is no licence on this repository yet.
