// The pet's stats page, plain DOM so the desktop pane and the phone page share it.
import { GOOD_MEAL_SCORE, MAXIMUM_HAPPINESS, MAXIMUM_HEALTH, SLOP_MEAL_SCORE, ageInDaysOf, experienceOfMeal, moodOf, nextStageOf, stageOf } from "./pet-life.js";
import { drawPet } from "./pet-renderer.js";

const STATS_CSS = `
.ducky-stats{display:flex;flex-direction:column;gap:16px;padding:20px;max-width:520px;color:var(--color-ink,#ececf1);font:13px/1.5 -apple-system,BlinkMacSystemFont,sans-serif}
.ducky-stats-header{display:flex;align-items:center;gap:16px}
.ducky-stats-header canvas{image-rendering:pixelated;width:128px;height:128px}
.ducky-stats h2{margin:0;font-size:18px}
.ducky-name-field{font:inherit;color:inherit;background:transparent;border:0;border-bottom:1px dashed var(--color-line-strong,#3a3a42);padding:0;width:12em}
.ducky-name-field:focus{outline:none;border-bottom-color:var(--color-focus-blue,#6a9cf0)}
.ducky-start-over{font:inherit;color:inherit;background:var(--color-surface-raised,#1a1a20);border:1px solid var(--color-line-strong,#3a3a42);border-radius:6px;padding:6px 10px;margin-top:10px;cursor:pointer}
.ducky-stats-subtitle{color:var(--color-ink-muted,#8a8a96)}
.ducky-meter{display:grid;grid-template-columns:90px 1fr 48px;align-items:center;gap:8px}
.ducky-meter-track{height:8px;border-radius:4px;background:var(--color-field,#1a1a20);overflow:hidden}
.ducky-meter-fill{height:100%;border-radius:4px}
.ducky-meals{display:flex;flex-direction:column;gap:4px;margin:0;padding:0;list-style:none}
.ducky-meal{display:flex;gap:8px;color:var(--color-ink-soft,#c4c4cc)}
.ducky-meal-score{width:40px;text-align:right;font-variant-numeric:tabular-nums}
.ducky-meal-experience{width:64px;color:var(--color-ink-muted,#8a8a96);font-variant-numeric:tabular-nums}
.ducky-stats h3{margin:0;font-size:13px;color:var(--color-ink-muted,#8a8a96);font-weight:500}
`;
const MOOD_TEXTS = { happy: "Happy", calm: "Calm", sick: "Sick", ghost: "Dead" };
const MEAL_TEXTS = { good: "Clean meal", meh: "Meh", slop: "Slop" };
const SPARKLINE_WIDTH = 480;
const SPARKLINE_HEIGHT = 48;
// Room above and below the line, so the highest and lowest meals are not cut by the edge.
const SPARKLINE_PADDING = 4;
// The narrowest score range the sparkline shows, so near-equal meals do not draw as a jagged line.
const MINIMUM_SPARKLINE_SCORE_RANGE = 20;
const SPARKLINE_THRESHOLDS = [
  { score: GOOD_MEAL_SCORE, label: "clean", colorToken: "--color-go-green,#5fbf7f" },
  { score: SLOP_MEAL_SCORE, label: "slop", colorToken: "--color-stop-red,#e06c6c" },
];

function element(tagName, className, textContent) {
  const createdElement = document.createElement(tagName);
  if (className) createdElement.className = className;
  if (textContent !== undefined) createdElement.textContent = textContent;
  return createdElement;
}

function meter(label, value, maximum, colorToken) {
  const meterRow = element("div", "ducky-meter");
  const meterTrack = element("div", "ducky-meter-track");
  const meterFill = element("div", "ducky-meter-fill");
  meterFill.style.width = `${Math.round((value / maximum) * 100)}%`;
  meterFill.style.background = `var(${colorToken})`;
  meterTrack.append(meterFill);
  meterRow.append(element("span", "", label), meterTrack, element("span", "", `${value}`));
  return meterRow;
}

function svgElement(tagName, attributes) {
  const createdElement = document.createElementNS("http://www.w3.org/2000/svg", tagName);
  Object.entries(attributes).forEach(([name, value]) => createdElement.setAttribute(name, value));
  return createdElement;
}

// Meal scores oldest to newest, scaled to their own range, with the clean and slop thresholds marked where they fall in it.
function scoreSparkline(meals) {
  const scores = [...meals].reverse().map((meal) => meal.score);
  const sparkline = svgElement("svg", { viewBox: `0 0 ${SPARKLINE_WIDTH} ${SPARKLINE_HEIGHT}`, width: "100%", role: "img", "aria-label": `Scores of the latest meals, from ${Math.min(...scores)} to ${Math.max(...scores)}` });
  const rangeMiddle = (Math.min(...scores) + Math.max(...scores)) / 2;
  const rangeHalf = Math.max(MINIMUM_SPARKLINE_SCORE_RANGE, Math.max(...scores) - Math.min(...scores)) / 2;
  const lowestScore = rangeMiddle - rangeHalf;
  const highestScore = rangeMiddle + rangeHalf;
  const yOf = (score) => SPARKLINE_PADDING + ((highestScore - score) / (highestScore - lowestScore)) * (SPARKLINE_HEIGHT - 2 * SPARKLINE_PADDING);
  const xOf = (index) => (scores.length > 1 ? (index / (scores.length - 1)) * SPARKLINE_WIDTH : SPARKLINE_WIDTH / 2);
  for (const threshold of SPARKLINE_THRESHOLDS) {
    if (threshold.score < lowestScore || threshold.score > highestScore) continue;
    const thresholdColor = `var(${threshold.colorToken})`;
    sparkline.append(
      svgElement("line", { x1: 0, x2: SPARKLINE_WIDTH, y1: yOf(threshold.score), y2: yOf(threshold.score), stroke: thresholdColor, "stroke-opacity": "0.35", "stroke-dasharray": "2 4" }),
      Object.assign(svgElement("text", { x: SPARKLINE_WIDTH - 2, y: yOf(threshold.score) - 2, "text-anchor": "end", "font-size": "9", fill: thresholdColor, "fill-opacity": "0.6" }), { textContent: `${threshold.label} ${threshold.score}` }),
    );
  }
  if (scores.length > 1) sparkline.append(svgElement("polyline", { points: scores.map((score, index) => `${xOf(index)},${yOf(score)}`).join(" "), fill: "none", stroke: "var(--color-focus-blue,#6a9cf0)", "stroke-width": "2" }));
  else sparkline.append(svgElement("circle", { cx: xOf(0), cy: yOf(scores[0]), r: 3, fill: "var(--color-focus-blue,#6a9cf0)" }));
  return sparkline;
}

// onRenameOrNull adds a name field and onStartOverOrNull a Start over button for a dead pet (the desktop's; the phone only reads).
export function renderPetStats(containerElement, petState, nowMilliseconds, onRenameOrNull = null, onStartOverOrNull = null) {
  containerElement.replaceChildren();
  const style = element("style", "", STATS_CSS);
  const stats = element("div", "ducky-stats");
  const header = element("div", "ducky-stats-header");
  const canvas = element("canvas");
  canvas.width = canvas.height = 128;
  drawPet(canvas, petState, 1);
  const titles = element("div");
  const stageTitle = stageOf(petState).stageTitle;
  const nextStage = nextStageOf(petState);
  const nameElement = element("h2", "", petState.petName);
  if (onRenameOrNull) {
    const nameField = element("input", "ducky-name-field");
    nameField.value = petState.petName;
    nameField.maxLength = 24;
    nameField.setAttribute("aria-label", "Pet name");
    nameField.addEventListener("change", () => nameField.value.trim() && onRenameOrNull(nameField.value.trim()));
    nameElement.replaceChildren(nameField);
  }
  titles.append(
    nameElement,
    element("div", "ducky-stats-subtitle", `${stageTitle} · ${MOOD_TEXTS[moodOf(petState)]} · ${ageInDaysOf(petState, nowMilliseconds)} days old`),
    element("div", "ducky-stats-subtitle", nextStage ? `${nextStage.minimumExperience - petState.experience} XP to ${nextStage.stageTitle}` : "Fully grown"),
  );
  header.append(canvas, titles);
  stats.append(
    header,
    meter("Health", petState.health, MAXIMUM_HEALTH, "--color-go-green"),
    meter("Happiness", petState.happiness, MAXIMUM_HAPPINESS, "--color-here-amber"),
    element("div", "ducky-stats-subtitle", petState.isGhost ? `Died at ${petState.experience} XP. It cannot come back.` : `${petState.experience} XP · ${petState.goodMealStreak} clean meals in a row`),
  );
  if (petState.isGhost && onStartOverOrNull) {
    const startOverButton = element("button", "ducky-start-over", "Start over with a new egg");
    startOverButton.addEventListener("click", onStartOverOrNull);
    stats.append(startOverButton);
  }
  if (petState.meals.length) {
    const meals = element("ul", "ducky-meals");
    for (const meal of petState.meals.slice(0, 10)) {
      const mealRow = element("li", "ducky-meal");
      // Meals eaten before XP was recorded on them get it worked out from their score.
      const experienceGained = meal.experienceGained ?? experienceOfMeal(meal.mealKind, meal.score);
      mealRow.append(element("span", "ducky-meal-score", `${meal.score}`), element("span", "ducky-meal-experience", `· +${experienceGained} XP`), element("span", "", meal.cause ? `${MEAL_TEXTS[meal.mealKind]}: ${meal.cause}` : MEAL_TEXTS[meal.mealKind]));
      meals.append(mealRow);
    }
    stats.append(element("h3", "", "Meals"), scoreSparkline(petState.meals), meals);
  } else stats.append(element("div", "ducky-stats-subtitle", "No meals yet. Finish an agent run and HLDE's code health judges will feed it."));
  containerElement.append(style, stats);
}

export function renderGraveyard(containerElement, tombstones) {
  containerElement.replaceChildren();
  const stats = element("div", "ducky-stats");
  stats.append(element("h2", "", "Graveyard"));
  if (!tombstones.length) stats.append(element("div", "ducky-stats-subtitle", "Nobody here yet. Keep it that way."));
  for (const tombstone of tombstones) {
    const tombstoneRow = element("div");
    tombstoneRow.append(
      element("div", "", `🪦 ${tombstone.petName}, ${tombstone.stageName}`),
      element("div", "ducky-stats-subtitle", `${tombstone.ageInDays} days, ${tombstone.experience} XP. Died of ${tombstone.causeOfDeath} on ${new Date(tombstone.diedAtMilliseconds).toLocaleDateString()}.`),
    );
    stats.append(tombstoneRow);
  }
  containerElement.append(element("style", "", STATS_CSS), stats);
}
