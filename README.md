# Ducky

A pixel rubber duck that floats over [HLDE](https://hlde.dev) and lives or dies by the code your agents write.
HLDE's code-health review recipes judge every finished agent run. Good, small changes that extend
existing code feed it and make it grow. Slop (duplicated code, bloated PRs, reinvented features)
makes it sick, then kills it.

Install it from HLDE's Settings › Plugins with this repository's URL. It needs an HLDE with code
health (the `codeHealthVerdict` event and the `window.overlay` slot).

## How it lives

- **Growing up, then a career:** Egg → Duckling (30 XP) → Teen, with a pink mohawk (300) → then consulting:
  Intern, in nothing but its feathers and a propeller beanie, carrying everyone's coffee (1000) → Consultant, black turtleneck up to the jaw, keynote headset and
  an up-and-to-the-right slide (2500) → Senior Consultant, navy suit, loosened tie, messy hair
  and a coffee, at a whiteboard covered in sticky notes (5000) → Partner, black suit, silk tie and a whisky, in a
  corner office over the city at night (9000) → Consultant of Consultants, the duck that made it:
  solid gold with a shine sweeping across it, gold-rimmed aviators reflecting a chart going up, a chain with a
  diamond, three tiny suited consultants orbiting it with their laptops, golden rays behind it, floating on a heap of
  coins (15000). Its glow outlives it. Duckling has bath bubbles, Teen a boombox, Intern a
  teetering stack of photocopies, Consultant its slide. Every stage-up plays an evolution: the duck glows, its old and
  new shapes swap faster and faster in a ring of light, then a flash. A dead duck leaves its outfit and everything around it behind. The egg hatches on the first run scored 0 or more.
- **Meals:** each judged run is one meal, scored from -100 to 100.
  - The stats pane lists each meal's score beside the XP it earned, and draws the latest scores scaled to their own range, with the clean (20) and slop (-20) lines marked.
  - **Clean meal (20 and up):** gives score ÷ 5 XP and score ÷ 10 health.
  - **Meh (-20 to 20):** a little less happy.
  - **Slop (below -20):** costs |score| ÷ 4 health. What it suffers from depends on the judge that disliked the run most:
    - duplication: "ate the same thing twice"
    - PR slop: "bloated"
    - validator: "food poisoning"
    - reinvention: "grew a second head", which costs 1.5 × the health.
- **Sick, then dead for good:**
  - Below 35 health it is sick.
  - At 0 health it dies, as a ghost, and nothing brings it back: it eats no more meals.
  - **Ducky: Start Over** (or the button in its Pet pane) buries it in the Graveyard and a new egg appears.
  - Nothing decays while you are away.
- **On review runs:** "Review branch" and `review_changes` are not meals, so the pet cannot be fed by re-reviewing.

## Where it lives

- It floats over HLDE. Drag it anywhere, click to pet it, and double-click to see its stats.
- A heart in the status bar shows its health.
- ⌘P has these commands:
  - Ducky: Show Stats
  - Ducky: Show Graveyard
  - Ducky: Rename (edit the name in the stats pane)
  - Ducky: Hide or Show
- Agents can call the `ducky__status` tool to see how they are treating it.

## Developing

`npm install && npm run build` bundles `src/` into `index.js`, which is committed, so installing from
git needs no build. Install the folder locally from Settings › Plugins and use Reload after each build.

`npm run preview` builds `preview/`, which runs the real plugin against a stand-in HLDE: open
`preview/index.html` in a browser to drag it, feed it judged runs and see every stage and mood.

## On the phone

Ducky also floats in the HLDE phone app (it needs an HLDE whose phone app shows plugin widgets). The phone
only reads what the computer saved: it checks every 15 seconds, gives a light tap for a clean meal and a
heavy buzz for slop, and a tap on the duck opens its stats and graveyard.
