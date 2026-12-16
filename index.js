// src/pet-life.js
var STAGES = [
  { stageName: "egg", stageTitle: "Egg", minimumExperience: 0 },
  { stageName: "duckling", stageTitle: "Duckling", minimumExperience: 30 },
  { stageName: "teen", stageTitle: "Teen", minimumExperience: 300 },
  // Then a consulting career, all the way up.
  { stageName: "intern", stageTitle: "Intern", minimumExperience: 1e3 },
  { stageName: "consultant", stageTitle: "Consultant", minimumExperience: 2500 },
  { stageName: "senior-consultant", stageTitle: "Senior Consultant", minimumExperience: 5e3 },
  { stageName: "partner", stageTitle: "Partner", minimumExperience: 9e3 },
  { stageName: "consultant-of-consultants", stageTitle: "Consultant of Consultants", minimumExperience: 15e3 }
];
var MAXIMUM_HEALTH = 100;
var MAXIMUM_HAPPINESS = 100;
var SICK_HEALTH = 35;
var GOOD_MEAL_SCORE = 20;
var SLOP_MEAL_SCORE = -20;
var REINVENTION_HEALTH_LOSS_MULTIPLIER = 1.5;
var MAXIMUM_REMEMBERED_MEALS = 30;
var PET_NAMES = ["Quackers", "Puddles", "Waddles", "Nugget", "Bubbles", "Sunny", "Pickles", "Dumpling", "Mango", "Noodle", "Pip", "Biscuit"];
var SLOP_CAUSES_BY_JUDGE_NAME = {
  duplication: "ate the same thing twice",
  reinvention: "grew a second head",
  "pr-slop": "bloated",
  size: "bloated",
  validator: "food poisoning"
};
var UNKNOWN_SLOP_CAUSE = "indigestion";
var PROMOTION_SPEECHES_BY_STAGE_NAME = {
  teen: (petName) => `${petName} is a teen now. The mohawk is not a phase.`,
  intern: (petName) => `${petName} got an internship! Coffee run, anyone?`,
  consultant: (petName) => `${petName} made Consultant. Next slide, please.`,
  "senior-consultant": (petName) => `${petName} made Senior Consultant. Pulling all-nighters at the whiteboard.`,
  partner: (petName) => `${petName} made Partner. Corner office, whisky, city lights.`,
  "consultant-of-consultants": (petName) => `${petName} is the Consultant of Consultants. Solid gold now. The consultants orbit it.`
};
var clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
function experienceOfMeal(mealKind, score) {
  return mealKind === "good" ? Math.round(score / 5) : 0;
}
function hatchNewEgg(nowMilliseconds, takenNames = []) {
  const freeNames = PET_NAMES.filter((petName) => !takenNames.includes(petName));
  const namePool = freeNames.length ? freeNames : PET_NAMES;
  return {
    petName: namePool[Math.floor(Math.random() * namePool.length)],
    bornAtMilliseconds: nowMilliseconds,
    experience: 0,
    health: MAXIMUM_HEALTH,
    happiness: MAXIMUM_HAPPINESS / 2,
    goodMealStreak: 0,
    hasHatched: false,
    isGhost: false,
    lastCauseOfSlop: null,
    lastFedAtMilliseconds: null,
    meals: []
  };
}
function stageOf(petState) {
  if (!petState.hasHatched) return STAGES[0];
  return [...STAGES].reverse().find((stage) => petState.experience >= stage.minimumExperience && stage.stageName !== "egg") ?? STAGES[1];
}
function nextStageOf(petState) {
  const stageIndex = STAGES.indexOf(stageOf(petState));
  return STAGES[stageIndex + 1] ?? null;
}
function ageInDaysOf(petState, nowMilliseconds) {
  return Math.floor((nowMilliseconds - petState.bornAtMilliseconds) / 864e5);
}
function moodOf(petState) {
  if (petState.isGhost) return "ghost";
  if (petState.health < SICK_HEALTH) return "sick";
  if (petState.happiness >= 70) return "happy";
  return "calm";
}
function worstJudgeOf(verdict) {
  const judgeEntries = Object.entries(verdict.judgeResultsByJudgeName ?? {}).sort(([, firstJudge], [, secondJudge]) => firstJudge.score - secondJudge.score);
  const [judgeName, judgeResult] = judgeEntries[0] ?? [null, null];
  return { judgeName, firstReason: judgeResult?.reasons?.[0] ?? null };
}
function eatVerdict(petState, verdict, nowMilliseconds) {
  if (petState.isGhost) return { petState, speech: `${petState.petName} is dead. Start over to hatch a new egg.` };
  const score = verdict.score;
  const pet = { ...petState, meals: [...petState.meals], lastFedAtMilliseconds: nowMilliseconds };
  const mealKind = score >= GOOD_MEAL_SCORE ? "good" : score >= SLOP_MEAL_SCORE ? "meh" : "slop";
  const { judgeName, firstReason } = worstJudgeOf(verdict);
  const slopCause = SLOP_CAUSES_BY_JUDGE_NAME[judgeName] ?? UNKNOWN_SLOP_CAUSE;
  const meal = { runId: verdict.runId, score, mealKind, experienceGained: experienceOfMeal(mealKind, score), cause: mealKind === "slop" ? slopCause : null, atMilliseconds: nowMilliseconds };
  if (!pet.hasHatched && score < 0) return { petState: { ...pet, meals: [meal, ...pet.meals].slice(0, MAXIMUM_REMEMBERED_MEALS) }, speech: "The egg wobbles. Slop will not hatch it." };
  let speech;
  if (!pet.hasHatched) {
    pet.hasHatched = true;
    speech = `${pet.petName} hatched! Feed it clean code.`;
  }
  if (mealKind === "good") {
    pet.experience += meal.experienceGained;
    pet.health = clamp(pet.health + Math.round(score / 10), 0, MAXIMUM_HEALTH);
    pet.happiness = clamp(pet.happiness + 10, 0, MAXIMUM_HAPPINESS);
    pet.goodMealStreak += 1;
    const grownStage = stageOf(pet);
    if (petState.hasHatched && grownStage !== stageOf(petState)) speech ??= PROMOTION_SPEECHES_BY_STAGE_NAME[grownStage.stageName]?.(pet.petName) ?? `${pet.petName} grew into a ${grownStage.stageTitle.toLowerCase()}!`;
    speech ??= pet.goodMealStreak >= 3 ? `Quack! ${pet.goodMealStreak} clean meals in a row.` : "Quack! Clean code.";
  } else if (mealKind === "meh") {
    pet.happiness = clamp(pet.happiness - 3, 0, MAXIMUM_HAPPINESS);
    pet.goodMealStreak = 0;
    speech ??= firstReason ? `Meh. ${firstReason}` : "Meh.";
  } else {
    const healthLoss = Math.abs(score) / 4 * (judgeName === "reinvention" ? REINVENTION_HEALTH_LOSS_MULTIPLIER : 1);
    pet.health = clamp(Math.round(pet.health - healthLoss), 0, MAXIMUM_HEALTH);
    pet.happiness = clamp(pet.happiness - 15, 0, MAXIMUM_HAPPINESS);
    pet.goodMealStreak = 0;
    pet.lastCauseOfSlop = slopCause;
    speech ??= `Bleh, ${slopCause}. ${firstReason ?? ""}`.trim();
  }
  if (pet.health === 0) {
    pet.isGhost = true;
    pet.goodMealStreak = 0;
    speech = `${pet.petName} died: ${slopCause}. It cannot come back; start over for a new egg.`;
  }
  pet.meals = [meal, ...pet.meals].slice(0, MAXIMUM_REMEMBERED_MEALS);
  return { petState: pet, speech };
}
function startOver(petState, nowMilliseconds) {
  if (!petState.isGhost) return null;
  return { tombstone: tombstoneOf(petState, nowMilliseconds), newPetState: hatchNewEgg(nowMilliseconds, [petState.petName]) };
}
function tombstoneOf(petState, nowMilliseconds) {
  return {
    petName: petState.petName,
    stageName: stageOf(petState).stageTitle,
    ageInDays: ageInDaysOf(petState, nowMilliseconds),
    experience: petState.experience,
    causeOfDeath: petState.lastCauseOfSlop ?? UNKNOWN_SLOP_CAUSE,
    diedAtMilliseconds: nowMilliseconds
  };
}
function statusSummaryOf(petState, nowMilliseconds) {
  const nextStage = nextStageOf(petState);
  return {
    name: petState.petName,
    stage: stageOf(petState).stageTitle,
    mood: moodOf(petState),
    health: petState.health,
    happiness: petState.happiness,
    experience: petState.experience,
    experience_to_next_stage: nextStage ? nextStage.minimumExperience - petState.experience : null,
    clean_meal_streak: petState.goodMealStreak,
    age_in_days: ageInDaysOf(petState, nowMilliseconds),
    is_dead: petState.isGhost,
    last_meals: petState.meals.slice(0, 5).map((meal) => ({ score: meal.score, kind: meal.mealKind, cause: meal.cause }))
  };
}

// src/pet-renderer.js
var SPRITE_SIZE = 64;
var WATERLINE_ROW = 50;
var GROWN_DUCK_SHAPE = { bodyHalfWidth: 20, bodyHalfHeight: 13, headRadius: 10, beakLength: 9, eyeSize: 3, neckLength: 8 };
var DUCK_SHAPES_BY_STAGE_NAME = {
  duckling: { bodyHalfWidth: 11, bodyHalfHeight: 7, headRadius: 9.5, beakLength: 5, eyeSize: 3, hasFluffTuft: true, backdrop: "bath-bubbles" },
  // A teen with a pink mohawk, then a grown duck's consulting career.
  teen: { bodyHalfWidth: 17, bodyHalfHeight: 11, headRadius: 10, beakLength: 8, eyeSize: 3, neckLength: 5, hasMohawk: true, backdrop: "boombox" },
  // The intern wears nothing but its feathers, a beanie and everyone's coffee.
  intern: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: null, neckwear: null, hasPropellerBeanie: true, hasCoffeeTray: true }, backdrop: "paper-stack" },
  consultant: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#33364a", neckwear: "turtleneck", hasHeadsetMic: true }, backdrop: "slide" },
  "senior-consultant": { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#2c3a66", neckwear: "loosened-tie", hasMessyHair: true, hasMarkerBehindHead: true, hasCoffee: true }, backdrop: "whiteboard" },
  partner: { ...GROWN_DUCK_SHAPE, outfit: { suitColor: "#24262f", neckwear: "silk-tie", hasPocketSquare: true, hasSlickedHair: true, hasWhiskey: true }, backdrop: "skyline" },
  // The duck that made it: solid gold, aviators, its own consultants in orbit, floating on a pile of coins.
  "consultant-of-consultants": { ...GROWN_DUCK_SHAPE, bodyColor: "#f2b82a", outfit: { suitColor: null, neckwear: null, hasGoldChain: true, hasDiamondPendant: true, hasAviators: true, hasGoldShine: true }, backdrop: "golden-rays", hasOrbitingConsultants: true, floatsOnCoins: true }
};
var DUCK_YELLOW = "#ffd43b";
var DUCKLING_YELLOW = "#ffe680";
var BEAK_ORANGE = "#ff8f1f";
var EGG_CREAM = "#f6eedc";
var NEST_BROWN = "#9a6a3a";
var SICK_GREEN = "#8fbf3a";
var GHOST_WHITE = "#e6edff";
var GHOST_EYE_COLOR = "#2a2f5c";
var HALO_COLOR = "#ffd84d";
var HALO_SHINE_COLOR = "#fff3b0";
var TONGUE_COLOR = "#ff8fb0";
var EYE_COLOR = "#1b1424";
var SPARKLE_COLOR = "#ffffff";
var BLUSH_COLOR = "#ff8a8a";
var MOUTH_COLOR = "#7a2230";
var WATER_COLOR = "#5fb4ff";
var SWEAT_COLOR = "#8fd0ff";
var HEART_COLOR = "#ff5c7a";
var SHIRT_WHITE = "#f4f6fb";
var GOLD = "#e8b730";
var MOHAWK_COLOR = "#ff4fa3";
var MOHAWK_SHINE_COLOR = "#ff9fd0";
var MOHAWK_TIP_COLOR = "#c2257a";
var TURTLENECK_COLOR = "#15161c";
var TIE_RED = "#d63a4a";
var SILK_TIE_BURGUNDY = "#7a1a30";
var WHISKY_AMBER = "#d98a2b";
var PHONE_BLACK = "#1c1d24";
var COFFEE_BROWN = "#6b3e22";
var GHOST_MINIMUM_OPACITY = 0.5;
var GHOST_MAXIMUM_OPACITY = 0.8;
var SUBMERGED_TINT = 0.45;
var BLINK_EVERY_FRAMES = 16;
var HEART_PIXELS = [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."];
var channelsOf = (hexColor) => hexColor.slice(1).match(/../g).map((channel) => parseInt(channel, 16));
var hexOf = (channels) => `#${channels.map((channel) => Math.round(Math.max(0, Math.min(255, channel))).toString(16).padStart(2, "0")).join("")}`;
var mixOf = (firstHex, secondHex, amount) => hexOf(channelsOf(firstHex).map((channel, index) => channel + (channelsOf(secondHex)[index] - channel) * amount));
var lightOf = (hexColor, amount) => mixOf(hexColor, "#fffbea", amount);
var darkOf = (hexColor, amount) => mixOf(hexColor, "#2a1530", amount);
var paletteOf = (baseColor) => ({ base: baseColor, highlight: lightOf(baseColor, 0.55), shade: darkOf(baseColor, 0.22), deepShade: darkOf(baseColor, 0.42), outline: darkOf(baseColor, 0.85) });
function createCanvasGrid() {
  return { colors: Array.from({ length: SPRITE_SIZE }, () => Array(SPRITE_SIZE).fill(null)) };
}
function setPixel(grid, x, y, color) {
  const [roundedX, roundedY] = [Math.round(x), Math.round(y)];
  if (roundedX >= 0 && roundedY >= 0 && roundedX < SPRITE_SIZE && roundedY < SPRITE_SIZE) grid.colors[roundedY][roundedX] = color;
}
var pixelAt = (grid, x, y) => grid.colors[y]?.[x] ?? null;
function fillShadedEllipse(grid, centerX, centerY, halfWidth, halfHeight, palette, isEggShaped = false) {
  for (let y = Math.floor(centerY - halfHeight - 1); y <= Math.ceil(centerY + halfHeight + 1); y++) {
    for (let x = Math.floor(centerX - halfWidth - 1); x <= Math.ceil(centerX + halfWidth + 1); x++) {
      const normalizedY = (y + 0.5 - centerY) / halfHeight;
      const widthHere = isEggShaped ? halfWidth * (1 - 0.2 * Math.max(0, -normalizedY)) : halfWidth;
      const normalizedX = (x + 0.5 - centerX) / widthHere;
      if (normalizedX ** 2 + normalizedY ** 2 > 1) continue;
      const facingLight = -(normalizedX * 0.5 + normalizedY * 0.85);
      setPixel(grid, x, y, facingLight > 0.6 ? palette.highlight : facingLight < -0.72 ? palette.deepShade : facingLight < -0.3 ? palette.shade : palette.base);
    }
  }
}
function fillTriangle(grid, [firstX, firstY], [secondX, secondY], [thirdX, thirdY], color) {
  const sideOf = (pointX, pointY, [startX, startY], [endX, endY]) => (pointX - endX) * (startY - endY) - (startX - endX) * (pointY - endY);
  for (let y = Math.floor(Math.min(firstY, secondY, thirdY)); y <= Math.ceil(Math.max(firstY, secondY, thirdY)); y++)
    for (let x = Math.floor(Math.min(firstX, secondX, thirdX)); x <= Math.ceil(Math.max(firstX, secondX, thirdX)); x++) {
      const sides = [sideOf(x + 0.5, y + 0.5, [firstX, firstY], [secondX, secondY]), sideOf(x + 0.5, y + 0.5, [secondX, secondY], [thirdX, thirdY]), sideOf(x + 0.5, y + 0.5, [thirdX, thirdY], [firstX, firstY])];
      if (sides.every((side) => side >= 0) || sides.every((side) => side <= 0)) setPixel(grid, x, y, color);
    }
}
function outlineGrid(grid, outlineColor) {
  const outlinePixels = [];
  for (let y = 0; y < SPRITE_SIZE; y++)
    for (let x = 0; x < SPRITE_SIZE; x++)
      if (!pixelAt(grid, x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([stepX, stepY]) => pixelAt(grid, x + stepX, y + stepY))) outlinePixels.push([x, y]);
  for (const [x, y] of outlinePixels) grid.colors[y][x] = outlineColor;
}
function drawEgg(grid, frameNumber) {
  const eggRock = frameNumber % 12 < 2 ? frameNumber % 12 === 0 ? -1 : 1 : 0;
  const palette = paletteOf(EGG_CREAM);
  fillShadedEllipse(grid, 32 + eggRock, 36, 10, 13, palette, true);
  for (const [spotX, spotY] of [[-4, -4], [3, -7], [5, 2], [-2, 5], [-6, 1]]) {
    setPixel(grid, 32 + eggRock + spotX, 36 + spotY, palette.shade);
    setPixel(grid, 33 + eggRock + spotX, 36 + spotY, palette.shade);
    setPixel(grid, 32 + eggRock + spotX, 37 + spotY, palette.shade);
  }
  outlineGrid(grid, palette.outline);
  const nestPalette = paletteOf(NEST_BROWN);
  for (let x = 19; x <= 45; x++) {
    const curve = Math.round(((x - 32) / 13) ** 2 * 3);
    setPixel(grid, x, 47 - curve, (x + frameNumber) % 5 === 0 ? nestPalette.highlight : nestPalette.base);
    setPixel(grid, x, 48 - curve, nestPalette.shade);
    setPixel(grid, x, 49 - curve, x % 3 === 0 ? nestPalette.base : nestPalette.deepShade);
  }
}
function drawPet(canvas, petState, frameNumber, momentaryMoodOrNull = null) {
  const stageName = stageOf(petState).stageName;
  const mood = momentaryMoodOrNull ?? moodOf(petState);
  const grid = createCanvasGrid();
  const drawingContext = canvas.getContext("2d");
  const pixelSize = canvas.width / SPRITE_SIZE;
  drawingContext.clearRect(0, 0, canvas.width, canvas.height);
  if (stageName === "egg") {
    drawEgg(grid, frameNumber);
    paintGrid(drawingContext, grid, pixelSize, 1);
    if (mood === "sleeping") drawSleepingZ(drawingContext, frameNumber, pixelSize);
    return;
  }
  const isGhost = mood === "ghost";
  const duckShape = DUCK_SHAPES_BY_STAGE_NAME[stageName];
  let bodyColor = isGhost ? GHOST_WHITE : duckShape.bodyColor ?? (stageName === "duckling" ? DUCKLING_YELLOW : DUCK_YELLOW);
  let beakColor = isGhost ? "#b9c0d8" : BEAK_ORANGE;
  if (mood === "sick") {
    bodyColor = mixOf(bodyColor, SICK_GREEN, 0.5);
    beakColor = mixOf(beakColor, SICK_GREEN, 0.35);
  }
  const bodyPalette = isGhost ? { ...paletteOf(bodyColor), highlight: "#ffffff", shade: "#b7c4ee", deepShade: "#8f9dd4", outline: "#4f5a96" } : paletteOf(bodyColor);
  const beakPalette = paletteOf(beakColor);
  const { bodyHalfWidth, bodyHalfHeight, headRadius, beakLength, eyeSize } = duckShape;
  const bobOffset = isGhost ? Math.round(Math.sin(frameNumber / 3) * 2) - 6 : Math.round(Math.sin(frameNumber / (mood === "sleeping" ? 4 : 2)) * 0.8);
  const bodyCenterX = 30 - (duckShape.bodyHalfWidth - 14) * 0.25;
  const bodyCenterY = WATERLINE_ROW - bodyHalfHeight * 0.65 + bobOffset;
  const headDroop = mood === "sick" || mood === "sleeping" ? 2 : 0;
  const headCenterX = bodyCenterX + bodyHalfWidth * 0.38;
  const neckLength = duckShape.neckLength ?? 0;
  const headCenterY = bodyCenterY - bodyHalfHeight - headRadius * 0.42 - neckLength + headDroop;
  const outfit = isGhost ? null : duckShape.outfit ?? null;
  const suitColorOrNull = outfit?.suitColor ?? null;
  const suitPalette = suitColorOrNull ? { ...paletteOf(suitColorOrNull), highlight: mixOf(suitColorOrNull, "#ffffff", 0.18) } : bodyPalette;
  const tailBaseX = bodyCenterX - bodyHalfWidth * 0.78;
  fillTriangle(grid, [tailBaseX, bodyCenterY - bodyHalfHeight * 0.05], [bodyCenterX - bodyHalfWidth * 1.12, bodyCenterY - bodyHalfHeight * 1.05], [tailBaseX + bodyHalfWidth * 0.3, bodyCenterY - bodyHalfHeight * 0.55], suitPalette.shade);
  fillShadedEllipse(grid, bodyCenterX, bodyCenterY, bodyHalfWidth, bodyHalfHeight, suitPalette);
  if (neckLength) {
    const neckTopY = headCenterY + headRadius * 0.4;
    const neckBottomY = bodyCenterY - bodyHalfHeight + 3;
    fillShadedEllipse(grid, headCenterX - 1.5, (neckTopY + neckBottomY) / 2, headRadius * 0.6, (neckBottomY - neckTopY) / 2 + 2, bodyPalette);
  }
  fillShadedEllipse(grid, headCenterX, headCenterY, headRadius, headRadius, bodyPalette);
  const isBeakOpen = mood === "eating" ? frameNumber % 2 === 0 : mood === "happy" || isGhost;
  const beakStartX = headCenterX + headRadius * 0.62;
  const beakY = headCenterY + headRadius * 0.18;
  fillShadedEllipse(grid, beakStartX + beakLength * 0.55, beakY, beakLength * 0.75, 2.4, beakPalette);
  fillShadedEllipse(grid, beakStartX + beakLength * 0.45, beakY + (isBeakOpen ? 4 : 2.6), beakLength * 0.6, 1.7, { ...beakPalette, base: beakPalette.shade, highlight: beakPalette.base });
  if (isGhost) {
    const hemRow = Math.round(bodyCenterY + bodyHalfHeight * 0.55);
    for (let y = hemRow; y < SPRITE_SIZE; y++) for (let x = 0; x < SPRITE_SIZE; x++) grid.colors[y][x] = null;
    const tendrilCount = Math.max(3, Math.round(bodyHalfWidth / 4));
    const hemLeftX = bodyCenterX - bodyHalfWidth * 0.85;
    const tendrilSpacing = bodyHalfWidth * 1.7 / tendrilCount;
    for (let tendrilIndex = 0; tendrilIndex < tendrilCount; tendrilIndex++) {
      const tendrilLength = 4 + (tendrilIndex * 3 + Math.floor(frameNumber / 3)) % 4;
      for (let step = 0; step < tendrilLength; step++) {
        const sway = Math.round(Math.sin(frameNumber / 2 + tendrilIndex + step / 2) * (step / 3));
        const tendrilWidth = Math.max(1, Math.round(tendrilSpacing * 0.8 * (1 - step / tendrilLength)));
        for (let offsetX = 0; offsetX < tendrilWidth; offsetX++) setPixel(grid, hemLeftX + tendrilIndex * tendrilSpacing + offsetX + sway + (tendrilSpacing * 0.8 - tendrilWidth) / 2, hemRow + step, step < 2 ? bodyPalette.shade : bodyPalette.base);
      }
    }
  }
  if (duckShape.hasFluffTuft || duckShape.hasCurl) {
    const tuftColor = bodyPalette.base;
    const tuftTopY = headCenterY - headRadius;
    const tuftPixels = duckShape.hasCurl ? [[0, 0], [0, -1], [1, -2], [2, -2], [3, -1], [2, 0]] : [[-2, 0], [-2, -1], [0, 0], [0, -1], [0, -2], [2, 0], [2, -1]];
    for (const [offsetX, offsetY] of tuftPixels) setPixel(grid, headCenterX - 1 + offsetX, tuftTopY + offsetY, tuftColor);
  }
  if (duckShape.hasMohawk) {
    for (let spikeIndex = 0; spikeIndex < 5; spikeIndex++) {
      const spikeBaseX = headCenterX - 6 + spikeIndex * 3;
      const spikeHeight = [5, 7, 8, 7, 5][spikeIndex];
      const spikeBaseY = headCenterY - headRadius + 2 + Math.abs(spikeIndex - 2) * 0.5;
      const sway = frameNumber % 4 < 2 ? 0 : -1;
      for (let step = 0; step < spikeHeight; step++) {
        const spikeWidth = Math.max(1, Math.round(3 * (1 - step / spikeHeight)));
        for (let offsetX = 0; offsetX < spikeWidth; offsetX++) setPixel(grid, spikeBaseX + offsetX - Math.round(step / spikeHeight * 2) + (step > 3 ? sway : 0), spikeBaseY - step, step > spikeHeight - 3 ? MOHAWK_TIP_COLOR : offsetX === 0 ? MOHAWK_SHINE_COLOR : MOHAWK_COLOR);
      }
    }
  }
  outlineGrid(grid, bodyPalette.outline);
  if (isBeakOpen) for (let x = Math.round(beakStartX); x < beakStartX + beakLength * 0.9; x++) for (let y = Math.round(beakY + 2); y <= beakY + 2.6; y++) setPixel(grid, x, y, isGhost ? GHOST_EYE_COLOR : MOUTH_COLOR);
  if (isGhost) {
    const tongueX = Math.round(beakStartX + beakLength * 0.35);
    for (let y = Math.round(beakY + 3); y <= beakY + 7; y++) for (let x = tongueX; x <= tongueX + 1; x++) setPixel(grid, x, y, y === Math.round(beakY + 3) ? MOUTH_COLOR : TONGUE_COLOR);
    setPixel(grid, tongueX, beakY + 7.5, darkOf(TONGUE_COLOR, 0.2));
  }
  const isWingRaised = (mood === "happy" || mood === "eating") && frameNumber % 2 === 0;
  const wingCenterX = bodyCenterX - bodyHalfWidth * 0.12;
  const wingCenterY = bodyCenterY - bodyHalfHeight * 0.05 - (isWingRaised ? 2 : 0);
  const wingHalfWidth = bodyHalfWidth * 0.5;
  const wingHalfHeight = bodyHalfHeight * 0.42;
  for (let y = Math.floor(wingCenterY - wingHalfHeight); y <= Math.ceil(wingCenterY + wingHalfHeight); y++)
    for (let x = Math.floor(wingCenterX - wingHalfWidth); x <= Math.ceil(wingCenterX + wingHalfWidth); x++) {
      const normalizedX = (x + 0.5 - wingCenterX) / wingHalfWidth;
      const normalizedY = (y + 0.5 - wingCenterY) / (wingHalfHeight * (1 - 0.45 * Math.max(0, -normalizedX)));
      const distance = normalizedX ** 2 + normalizedY ** 2;
      if (distance > 1) continue;
      setPixel(grid, x, y, distance > 0.62 && normalizedY > -0.2 ? suitPalette.deepShade : normalizedY < -0.45 ? suitPalette.highlight : suitPalette.shade);
    }
  if (outfit) {
    const neckTopY = Math.round(bodyCenterY - bodyHalfHeight + 1);
    const neckCenterX = Math.round(headCenterX + headRadius * 0.15);
    drawNeckwear(grid, outfit, { neckCenterX, neckTopY, bodyCenterY, headCenterX, headCenterY, headRadius });
    drawCareerProps(grid, outfit, { headCenterX, headCenterY, headRadius, bodyCenterX, bodyCenterY, bodyHalfWidth, bodyHalfHeight, neckCenterX, neckTopY, beakStartX, beakY }, frameNumber);
  }
  if (outfit?.hasGoldShine) {
    const goldColors = new Set(Object.values(bodyPalette));
    const shinePosition = frameNumber * 3 % 90;
    for (let y = 0; y < WATERLINE_ROW; y++) for (let x = 0; x < SPRITE_SIZE; x++) {
      const bandOffset = x + y * 0.6 - shinePosition;
      if (goldColors.has(pixelAt(grid, x, y)) && bandOffset >= 0 && bandOffset < 3) setPixel(grid, x, y, bandOffset < 1.5 ? "#fffbe6" : "#ffe58a");
    }
  }
  if (duckShape.hasOrbitingConsultants && !isGhost) {
    for (const orbitingConsultant of orbitingConsultantsOf(frameNumber)) if (orbitingConsultant.isInFront) drawOrbitingConsultant(grid, orbitingConsultant);
  }
  const eyeX = Math.round(headCenterX + headRadius * 0.18);
  const eyeY = Math.round(headCenterY - headRadius * 0.3);
  const isBlinking = mood === "sleeping" || frameNumber % BLINK_EVERY_FRAMES === 0;
  if (mood === "happy") {
    for (const [offsetX, offsetY] of [[-1, 1], [0, 0], [1, -1], [2, -1], [3, 0], [4, 1]]) setPixel(grid, eyeX - 1 + offsetX, eyeY + 1 + offsetY, EYE_COLOR);
  } else if (isGhost) {
    for (let step = 0; step < 5; step++) {
      setPixel(grid, eyeX - 1 + step, eyeY - 1 + step, GHOST_EYE_COLOR);
      setPixel(grid, eyeX + 3 - step, eyeY - 1 + step, GHOST_EYE_COLOR);
    }
  } else if (mood === "sick") {
    for (const [offsetX, offsetY] of [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1], [1, 1]].slice(0, 8)) setPixel(grid, eyeX + offsetX, eyeY + offsetY, EYE_COLOR);
    setPixel(grid, eyeX + 1, eyeY + 1, mixOf(bodyColor, "#ffffff", 0.3));
    for (let offsetX = -1; offsetX <= eyeSize; offsetX++) setPixel(grid, eyeX + offsetX, eyeY + eyeSize + 1, darkOf(bodyColor, 0.3));
  } else if (isBlinking) {
    for (let offsetX = -1; offsetX < eyeSize; offsetX++) setPixel(grid, eyeX + offsetX, eyeY + eyeSize - 1 + (offsetX === -1 || offsetX === eyeSize - 1 ? -1 : 0), EYE_COLOR);
  } else {
    for (let offsetY = 0; offsetY < eyeSize + 1; offsetY++) for (let offsetX = 0; offsetX < eyeSize; offsetX++) setPixel(grid, eyeX + offsetX, eyeY + offsetY, EYE_COLOR);
    if (!isGhost) {
      setPixel(grid, eyeX, eyeY, SPARKLE_COLOR);
      if (eyeSize > 3) setPixel(grid, eyeX + 1, eyeY, SPARKLE_COLOR);
      setPixel(grid, eyeX + eyeSize - 1, eyeY + eyeSize - 1, mixOf(EYE_COLOR, SPARKLE_COLOR, 0.5));
    }
  }
  if (outfit?.hasAviators) {
    const lensLeftX = eyeX - 3;
    const lensTopY = eyeY - 2;
    for (let row = 0; row <= 6; row++) {
      const rowInset = row < 4 ? 0 : row - 3;
      for (let x = lensLeftX + rowInset; x <= lensLeftX + 8 - Math.floor(rowInset / 2); x++) {
        const isRim = row === 0 || row === 6 || x === lensLeftX + rowInset || x === lensLeftX + 8 - Math.floor(rowInset / 2);
        setPixel(grid, x, lensTopY + row, isRim ? GOLD : row < 3 ? "#1f4a3c" : "#143026");
      }
    }
    for (let step = 0; step <= 4; step++) setPixel(grid, lensLeftX + 2 + step, lensTopY + 4 - Math.round(step * 0.6) - (step === 2 ? 1 : 0), "#5cff8a");
    setPixel(grid, lensLeftX + 6, lensTopY + 1, "#5cff8a");
    for (let x = lensLeftX - 7; x < lensLeftX; x++) setPixel(grid, x, lensTopY + 1 + Math.round((lensLeftX - x) * 0.12), GOLD);
    if (frameNumber % 10 < 2) setPixel(grid, lensLeftX + 2, lensTopY + 1, "#ffffff");
  }
  if (!isGhost && mood !== "sick") for (let offsetX = 0; offsetX < 3; offsetX++) for (let offsetY = 0; offsetY < 2; offsetY++) setPixel(grid, eyeX + offsetX + 1, eyeY + eyeSize + 3 + offsetY, mixOf(bodyColor, BLUSH_COLOR, mood === "happy" ? 0.75 : 0.5));
  if (mood === "sick") for (const [offsetX, offsetY] of [[0, 0], [0, 1], [-1, 2], [0, 2], [1, 2]]) setPixel(grid, headCenterX - headRadius * 0.55 + offsetX, headCenterY - headRadius * 0.6 + offsetY, SWEAT_COLOR);
  if (!isGhost) {
    setPixel(grid, headCenterX - headRadius * 0.5, headCenterY - headRadius * 0.45, "#ffffff");
    setPixel(grid, headCenterX - headRadius * 0.5 + 1, headCenterY - headRadius * 0.6, "#ffffff");
    setPixel(grid, bodyCenterX - bodyHalfWidth * 0.55, bodyCenterY - bodyHalfHeight * 0.45, "#ffffff");
  }
  if (duckShape.floatsOnCoins && !isGhost) {
    for (let x = 2; x < SPRITE_SIZE - 2; x++) {
      const heapTopY = Math.round(WATERLINE_ROW - 3 + ((x - 32) / 30) ** 2 * 9);
      for (let y = heapTopY; y < SPRITE_SIZE - 3; y++) {
        const coinColumn = Math.floor((x + Math.floor(y / 2) % 2 * 2) / 4);
        const coinRow = Math.floor(y / 2);
        const isCoinEdge = (x + Math.floor(y / 2) % 2 * 2) % 4 === 0 || y % 2 === 1;
        const isGlinting = (coinColumn * 7 + coinRow * 5 + Math.floor(frameNumber / 2)) % 23 === 0;
        setPixel(grid, x, y, isGlinting ? "#fffbe6" : y === heapTopY ? "#ffe58a" : isCoinEdge ? "#b8861c" : (coinColumn + coinRow) % 3 === 0 ? "#f7d154" : GOLD);
      }
    }
  } else if (!isGhost) {
    for (let y = WATERLINE_ROW; y < SPRITE_SIZE; y++) for (let x = 0; x < SPRITE_SIZE; x++) if (pixelAt(grid, x, y)) grid.colors[y][x] = mixOf(grid.colors[y][x], WATER_COLOR, SUBMERGED_TINT + (y - WATERLINE_ROW) * 0.08);
    const waterStartX = Math.round(bodyCenterX - bodyHalfWidth - 6);
    const waterEndX = Math.round(beakStartX + beakLength + 3);
    for (let x = waterStartX; x <= waterEndX; x++) if ((x + frameNumber) % 7 < 5) setPixel(grid, x, WATERLINE_ROW, pixelAt(grid, x, WATERLINE_ROW) ? lightOf(WATER_COLOR, 0.5) : WATER_COLOR);
    for (let x = waterStartX + 4; x <= waterEndX - 4; x++) if ((x - frameNumber) % 9 < 4) setPixel(grid, x, WATERLINE_ROW + 3, mixOf(WATER_COLOR, "#ffffff", 0.2));
  }
  if (isGhost) {
    const haloCenterX = headCenterX - 1;
    const haloCenterY = Math.max(2, headCenterY - headRadius - (outfit?.hasPropellerBeanie ? 9 : 4) + Math.round(Math.sin(frameNumber / 2)));
    for (let angle = 0; angle < Math.PI * 2; angle += 0.12) setPixel(grid, haloCenterX + Math.cos(angle) * 7, haloCenterY + Math.sin(angle) * 1.6, Math.sin(angle) < -0.3 ? HALO_SHINE_COLOR : HALO_COLOR);
  }
  const ghostOpacity = GHOST_MINIMUM_OPACITY + (GHOST_MAXIMUM_OPACITY - GHOST_MINIMUM_OPACITY) * (0.5 + 0.5 * Math.sin(frameNumber / 2.5));
  const keepsBackdropAfterDeath = duckShape.backdrop === "golden-rays";
  if (duckShape.backdrop && (!isGhost || keepsBackdropAfterDeath)) {
    const backdropGrid = createCanvasGrid();
    drawBackdrop(backdropGrid, duckShape.backdrop, frameNumber);
    if (duckShape.hasOrbitingConsultants && !isGhost) {
      for (const orbitingConsultant of orbitingConsultantsOf(frameNumber)) if (!orbitingConsultant.isInFront) drawOrbitingConsultant(backdropGrid, orbitingConsultant);
    }
    paintGrid(drawingContext, backdropGrid, pixelSize, isGhost ? 0.8 : 1);
  }
  paintGrid(drawingContext, grid, pixelSize, isGhost ? ghostOpacity : 1);
  if (isGhost) {
    for (let wispIndex = 0; wispIndex < 3; wispIndex++) {
      const wispAge = (frameNumber + wispIndex * 5) % 15;
      drawingContext.globalAlpha = 0.6 * (1 - wispAge / 15);
      drawingContext.fillStyle = "#dfe6ff";
      drawingContext.fillRect((14 + wispIndex * 16 + Math.round(Math.sin(wispAge / 2 + wispIndex) * 2)) * pixelSize, (56 - wispAge * 2) * pixelSize, pixelSize * 2, pixelSize * 2);
    }
    drawingContext.globalAlpha = 1;
  }
  if (mood === "happy" && frameNumber % 8 < 5) {
    drawingContext.fillStyle = HEART_COLOR;
    const heartTopY = 8 - frameNumber % 8;
    HEART_PIXELS.forEach((heartRow, rowIndex) => [...heartRow].forEach((heartPixel, columnIndex) => heartPixel === "X" && drawingContext.fillRect((8 + columnIndex) * pixelSize, (heartTopY + rowIndex) * pixelSize, pixelSize, pixelSize)));
  }
  if (mood === "sick") {
    drawingContext.fillStyle = EYE_COLOR;
    for (const flyPhase of [0, Math.PI]) {
      const flyAngle = frameNumber / 2 + flyPhase;
      const flyX = Math.round(headCenterX + Math.cos(flyAngle) * (headRadius + 7));
      const flyY = Math.round(headCenterY - headRadius + Math.sin(flyAngle) * 4);
      drawingContext.fillRect(flyX * pixelSize, flyY * pixelSize, pixelSize * 2, pixelSize * 2);
      drawingContext.fillStyle = "#c8d0e0";
      drawingContext.fillRect((flyX - 1 + frameNumber % 2) * pixelSize, (flyY - 1) * pixelSize, pixelSize, pixelSize);
      drawingContext.fillStyle = EYE_COLOR;
    }
  }
  if (mood === "sleeping") drawSleepingZ(drawingContext, frameNumber, pixelSize);
}
function drawNeckwear(grid, { neckwear }, { neckCenterX, neckTopY, bodyCenterY, headCenterX, headCenterY, headRadius }) {
  const colorOf = (color) => color;
  if (neckwear === "turtleneck") {
    const collarTopY = Math.round(headCenterY + headRadius * 0.85);
    const collarHalfWidth = Math.round(headRadius * 0.62);
    const collarCenterX = Math.round(headCenterX - 1.5);
    for (let y = collarTopY; y <= neckTopY + 2; y++) for (let x = collarCenterX - collarHalfWidth; x <= collarCenterX + collarHalfWidth; x++) {
      const isFold = y <= collarTopY + 1;
      setPixel(grid, x, y, isFold ? x % 2 ? "#3a3c48" : "#2e303a" : x % 2 ? TURTLENECK_COLOR : "#2a2c36");
    }
    fillTriangle(grid, [neckCenterX - 5, neckTopY + 2], [neckCenterX + 4, neckTopY + 2], [neckCenterX - 1, bodyCenterY + 5], TURTLENECK_COLOR);
  } else if (neckwear === "tie") {
    fillTriangle(grid, [neckCenterX - 5, neckTopY], [neckCenterX + 4, neckTopY], [neckCenterX - 1, bodyCenterY + 5], colorOf(SHIRT_WHITE));
    for (let x = neckCenterX - 1; x <= neckCenterX + 1; x++) setPixel(grid, x, neckTopY + 1, colorOf(TIE_RED));
    for (let y = neckTopY + 2; y <= bodyCenterY + 2; y++) for (let x = neckCenterX - (y > neckTopY + 4 ? 1 : 0); x <= neckCenterX; x++) setPixel(grid, x, y, colorOf(TIE_RED));
  } else if (neckwear === "polo") {
    for (const [offsetX, offsetY] of [[-6, 0], [-5, 0], [-4, 0], [-3, 1], [-5, 1], [-4, 1], [-4, 2], [3, 0], [2, 0], [1, 0], [1, 1], [2, 1], [0, 1], [1, 2], [-1, 0], [-2, 0], [0, 0]])
      setPixel(grid, neckCenterX + offsetX, neckTopY + offsetY, colorOf(offsetY === 2 ? "#c9ccd6" : SHIRT_WHITE));
  } else if (neckwear === "loosened-tie") {
    fillTriangle(grid, [neckCenterX - 5, neckTopY], [neckCenterX + 4, neckTopY], [neckCenterX - 1, bodyCenterY + 5], SHIRT_WHITE);
    for (const [offsetX, offsetY] of [[-4, 0], [-3, 0], [-3, 1], [2, 0], [3, 0], [2, 1]]) setPixel(grid, neckCenterX + offsetX, neckTopY + offsetY, "#c9ccd6");
    for (const [offsetX, offsetY] of [[-1, 3], [0, 3], [-1, 4], [0, 4]]) setPixel(grid, neckCenterX + offsetX, neckTopY + offsetY, darkOf(TIE_RED, 0.2));
    for (let y = neckTopY + 5; y <= bodyCenterY + 3; y++) for (let x = 0; x <= (y > neckTopY + 7 ? 1 : 0); x++) setPixel(grid, neckCenterX - 1 - Math.round((y - neckTopY - 5) * 0.35) + x, y, TIE_RED);
  } else if (neckwear === "silk-tie") {
    fillTriangle(grid, [neckCenterX - 5, neckTopY], [neckCenterX + 4, neckTopY], [neckCenterX - 1, bodyCenterY + 5], SHIRT_WHITE);
    for (let x = neckCenterX - 1; x <= neckCenterX + 1; x++) setPixel(grid, x, neckTopY + 1, SILK_TIE_BURGUNDY);
    for (let y = neckTopY + 2; y <= bodyCenterY + 3; y++) for (let x = neckCenterX - (y > neckTopY + 4 ? 1 : 0); x <= neckCenterX; x++) setPixel(grid, x, y, (x + y) % 3 === 0 ? "#a8324a" : SILK_TIE_BURGUNDY);
    for (let x = neckCenterX - 2; x <= neckCenterX + 1; x++) setPixel(grid, x, neckTopY + 6, GOLD);
  }
}
function orbitingConsultantsOf(frameNumber) {
  return [0, 1, 2].map((consultantIndex) => {
    const angle = frameNumber * 0.18 + consultantIndex * Math.PI * 2 / 3;
    return { x: Math.round(32 + Math.cos(angle) * 27), y: Math.round(36 + Math.sin(angle) * 7), isInFront: Math.sin(angle) > 0 };
  });
}
function drawOrbitingConsultant(grid, { x, y }) {
  fillShadedEllipse(grid, x, y, 3.2, 2.4, paletteOf("#2c3a66"));
  fillShadedEllipse(grid, x + 1, y - 4, 2.3, 2.3, paletteOf(DUCK_YELLOW));
  setPixel(grid, x + 4, y - 4, BEAK_ORANGE);
  setPixel(grid, x + 3, y - 4, BEAK_ORANGE);
  setPixel(grid, x + 2, y - 5, EYE_COLOR);
  setPixel(grid, x + 1, y - 1, TIE_RED);
  setPixel(grid, x + 1, y, TIE_RED);
  for (let laptopX = x + 2; laptopX <= x + 5; laptopX++) setPixel(grid, laptopX, y + 1, "#9aa0b4");
  for (let laptopY = y - 2; laptopY <= y; laptopY++) setPixel(grid, x + 5, laptopY, "#c9ccd6");
}
function drawBackdrop(grid, backdrop, frameNumber) {
  if (backdrop === "golden-rays") {
    for (let y = 0; y < SPRITE_SIZE; y++) for (let x = 0; x < SPRITE_SIZE; x++) {
      const distance = Math.hypot(x - 32, (y - 30) * 1.1);
      if (distance < 6 || distance > 34) continue;
      const rayPhase = (Math.atan2(y - 30, x - 32) / (Math.PI * 2) * 14 + frameNumber * 0.04) % 1;
      if ((rayPhase + 1) % 1 < 0.42) setPixel(grid, x, y, `rgba(255, 206, 84, ${(0.34 * (1 - distance / 34)).toFixed(3)})`);
    }
    for (let twinkleIndex = 0; twinkleIndex < 5; twinkleIndex++) {
      const twinklePhase = (frameNumber + twinkleIndex * 5) % 14;
      if (twinklePhase > 3) continue;
      const [twinkleX, twinkleY] = [[6, 8], [56, 6], [12, 26], [58, 24], [30, 2]][twinkleIndex];
      setPixel(grid, twinkleX, twinkleY, "#fff3b0");
      if (twinklePhase === 1) for (const [offsetX, offsetY] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) setPixel(grid, twinkleX + offsetX, twinkleY + offsetY, "#ffd84d");
    }
    return;
  }
  if (backdrop === "bath-bubbles") {
    for (const [bubbleX, bubbleOffset, bubbleRadius] of [[9, 0, 2], [16, 13, 1.4], [50, 6, 2.4], [57, 20, 1.4]]) {
      const bubbleY = WATERLINE_ROW - 2 - (frameNumber + bubbleOffset) % 30 * 1.4;
      const swayX = bubbleX + Math.round(Math.sin((frameNumber + bubbleOffset) / 3));
      for (let angle = 0; angle < Math.PI * 2; angle += 0.3) setPixel(grid, swayX + Math.cos(angle) * bubbleRadius, bubbleY + Math.sin(angle) * bubbleRadius, "#a8d8ff");
      setPixel(grid, swayX - 1, bubbleY - 1, "#ffffff");
    }
  } else if (backdrop === "boombox") {
    const boxLeftX = 1;
    const boxTopY = 8;
    const thump = frameNumber % 2;
    for (let x = boxLeftX + 4; x <= boxLeftX + 13; x++) setPixel(grid, x, boxTopY - 2, "#6b7387");
    for (const x of [boxLeftX + 4, boxLeftX + 13]) setPixel(grid, x, boxTopY - 1, "#6b7387");
    for (let y = boxTopY; y <= boxTopY + 9; y++) for (let x = boxLeftX; x <= boxLeftX + 17; x++) setPixel(grid, x, y, y === boxTopY || x === boxLeftX || x === boxLeftX + 17 ? "#9aa0b4" : "#4a5064");
    for (const speakerCenterX of [boxLeftX + 4, boxLeftX + 13]) for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
      const distance = Math.hypot(x, y);
      if (distance <= 2.6 + thump * 0.4) setPixel(grid, speakerCenterX + x, boxTopY + 5 + y, distance < 1.2 ? "#9aa0b4" : "#1c1d24");
    }
    for (let x = boxLeftX + 7; x <= boxLeftX + 10; x++) setPixel(grid, x, boxTopY + 2, MOHAWK_COLOR);
    for (let noteIndex = 0; noteIndex < 2; noteIndex++) {
      const noteAge = (frameNumber + noteIndex * 4) % 8;
      const noteX = boxLeftX + 19 + noteAge + noteIndex * 3;
      const noteY = boxTopY + 4 - noteAge;
      const noteColor = noteIndex ? "#5fe0ff" : MOHAWK_COLOR;
      for (const [offsetX, offsetY] of [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [2, 0], [2, -1], [2, -2], [2, -3], [3, -3]]) setPixel(grid, noteX + offsetX, noteY + offsetY, noteColor);
    }
  } else if (backdrop === "paper-stack") {
    const sway = frameNumber % 8 < 4 ? 0 : 1;
    for (let sheetIndex = 0; sheetIndex < 14; sheetIndex++) {
      const sheetY = WATERLINE_ROW - 3 - sheetIndex * 2;
      const sheetLeftX = 1 + sheetIndex * 7 % 3 + (sheetIndex > 8 ? sway : 0);
      for (let x = sheetLeftX; x <= sheetLeftX + 11; x++) {
        setPixel(grid, x, sheetY, SHIRT_WHITE);
        setPixel(grid, x, sheetY + 1, x === sheetLeftX || x === sheetLeftX + 11 ? "#9aa0b4" : "#d4d8e2");
      }
    }
    const topY = WATERLINE_ROW - 3 - 13 * 2;
    for (let y = topY - 5; y < topY; y++) for (let x = 4 + sway; x <= 9 + sway; x++) setPixel(grid, x, y, y === topY - 5 ? "#f0c020" : "#ffe066");
    setPixel(grid, 6 + sway, topY - 4, "#c0392b");
    setPixel(grid, 6 + sway, topY - 3, "#c0392b");
    setPixel(grid, 6 + sway, topY - 1, "#c0392b");
  } else if (backdrop === "slide") {
    const slideLeftX = 1;
    const slideTopY = 3 + (frameNumber % 8 < 4 ? 0 : 1);
    for (let y = slideTopY; y <= slideTopY + 11; y++) for (let x = slideLeftX; x <= slideLeftX + 16; x++) setPixel(grid, x, y, y === slideTopY || y === slideTopY + 11 || x === slideLeftX || x === slideLeftX + 16 ? "#9aa0b4" : SHIRT_WHITE);
    for (let barIndex = 0; barIndex < 4; barIndex++) for (let y = slideTopY + 9 - barIndex * 2; y <= slideTopY + 9; y++) setPixel(grid, slideLeftX + 3 + barIndex * 3, y, "#9fb4e0");
    for (let step = 0; step <= 10; step++) setPixel(grid, slideLeftX + 3 + step, slideTopY + 8 - Math.round(step * 0.55), "#4caf50");
    for (const [offsetX, offsetY] of [[0, 0], [-1, 0], [0, 1]]) setPixel(grid, slideLeftX + 13 + offsetX, slideTopY + 2 + offsetY, "#4caf50");
  } else if (backdrop === "whiteboard") {
    const boardLeftX = 1;
    const boardTopY = 2;
    for (let y = boardTopY; y <= boardTopY + 17; y++) for (let x = boardLeftX; x <= boardLeftX + 23; x++) setPixel(grid, x, y, y === boardTopY || y === boardTopY + 17 || x === boardLeftX || x === boardLeftX + 23 ? "#9aa0b4" : SHIRT_WHITE);
    for (const legX of [boardLeftX + 4, boardLeftX + 19]) for (let y = boardTopY + 18; y < WATERLINE_ROW; y++) setPixel(grid, legX + Math.round((y - boardTopY - 18) * (legX < boardLeftX + 10 ? -0.12 : 0.12)), y, "#6b7387");
    for (let x = boardLeftX + 3; x <= boardLeftX + 15; x++) setPixel(grid, x, boardTopY + 9, "#2a2c36");
    for (let y = boardTopY + 3; y <= boardTopY + 15; y++) setPixel(grid, boardLeftX + 9, y, "#2a2c36");
    for (let angle = 0; angle < Math.PI * 2; angle += 0.4) setPixel(grid, boardLeftX + 13 + Math.cos(angle) * 2.6, boardTopY + 5 + Math.sin(angle) * 2, TIE_RED);
    setPixel(grid, boardLeftX + 5, boardTopY + 12, "#3d6fd6");
    setPixel(grid, boardLeftX + 6, boardTopY + 5, "#4caf50");
    for (const [noteX, noteY, noteColor] of [[boardLeftX + 18, boardTopY + 2, "#ffe066"], [boardLeftX + 18, boardTopY + 7, "#ff9fd0"], [boardLeftX + 18, boardTopY + 12, "#9be89b"]]) for (let y = noteY; y < noteY + 4; y++) for (let x = noteX; x < noteX + 4; x++) setPixel(grid, x, y, noteColor);
    if (frameNumber % 10 < 5) setPixel(grid, boardLeftX + 19, boardTopY + 8, "#2a2c36");
  } else if (backdrop === "skyline") {
    const moonCenterX = 9;
    const moonCenterY = 7;
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y) <= 3.2) setPixel(grid, moonCenterX + x, moonCenterY + y, x === 1 && y === -1 || x === -1 && y === 1 ? "#e8dca8" : "#fff3c4");
    for (const [starX, starY] of [[20, 4], [30, 9], [45, 3], [58, 8], [3, 15]]) if ((frameNumber + starX) % 7 < 5) setPixel(grid, starX, starY, "#dfe6ff");
    let buildingLeftX = 0;
    for (const [buildingWidth, buildingHeight, buildingColor] of [[8, 26, "#1e2538"], [7, 34, "#262f48"], [9, 22, "#1e2538"], [6, 30, "#2b3552"], [10, 38, "#222a40"], [7, 25, "#262f48"], [8, 32, "#1e2538"], [9, 27, "#2b3552"]]) {
      const buildingTopY = WATERLINE_ROW - buildingHeight;
      for (let y = buildingTopY; y < WATERLINE_ROW; y++) for (let x = buildingLeftX; x < buildingLeftX + buildingWidth; x++) {
        const isWindow = (x - buildingLeftX) % 3 === 1 && (y - buildingTopY) % 3 === 2 && x < buildingLeftX + buildingWidth - 1;
        const isLit = isWindow && (x * 7 + y * 13 + Math.floor(frameNumber / 8)) % 5 < 3;
        setPixel(grid, x, y, isLit ? "#ffd66b" : isWindow ? "#3a4566" : buildingColor);
      }
      if (buildingHeight >= 34) for (let y = buildingTopY - 4; y < buildingTopY; y++) setPixel(grid, buildingLeftX + Math.floor(buildingWidth / 2), y, "#3a4566");
      if (buildingHeight >= 34 && frameNumber % 4 < 2) setPixel(grid, buildingLeftX + Math.floor(buildingWidth / 2), buildingTopY - 5, "#ff4a4a");
      buildingLeftX += buildingWidth;
    }
  }
}
function drawCareerProps(grid, outfit, { headCenterX, headCenterY, headRadius, bodyCenterX, bodyCenterY, bodyHalfWidth, bodyHalfHeight, neckCenterX, neckTopY, beakStartX, beakY }, frameNumber) {
  const headTopY = headCenterY - headRadius;
  if (outfit.hasPropellerBeanie) {
    const beanieCenterX = Math.round(headCenterX - 1);
    for (let y = Math.round(headTopY - 2); y <= headTopY + 2; y++) {
      const halfWidth = Math.round(7 - Math.max(0, headTopY - y + 1) * 2);
      for (let x = beanieCenterX - halfWidth; x <= beanieCenterX + halfWidth; x++) setPixel(grid, x, y, x < beanieCenterX ? y < headTopY ? "#e84a4a" : "#3d6fd6" : y < headTopY ? "#ffd43b" : "#4caf50");
    }
    const propellerY = Math.round(headTopY - 4);
    setPixel(grid, beanieCenterX, propellerY + 1, "#2a2c36");
    const propellerHalfWidth = [4, 2, 0, 2][frameNumber % 4];
    for (let x = beanieCenterX - propellerHalfWidth; x <= beanieCenterX + propellerHalfWidth; x++) setPixel(grid, x, propellerY, x < beanieCenterX ? "#e84a4a" : "#3d6fd6");
    if (propellerHalfWidth === 0) setPixel(grid, beanieCenterX, propellerY - 1, "#e84a4a");
  }
  if (outfit.hasCoffeeTray) {
    const trayLeftX = Math.round(bodyCenterX + bodyHalfWidth - 9);
    const trayY = Math.round(bodyCenterY - 1);
    for (let x = trayLeftX; x <= trayLeftX + 14; x++) for (let y = trayY; y <= trayY + 1; y++) setPixel(grid, x, y, y === trayY ? "#c8a46e" : "#8a6a3e");
    for (let cupIndex = 0; cupIndex < 3; cupIndex++) {
      const cupLeftX = trayLeftX + 1 + cupIndex * 5;
      const cupTopY = trayY - 7 + (frameNumber % 2 && cupIndex === 1 ? -1 : 0);
      for (let y = cupTopY; y < trayY; y++) for (let x = cupLeftX - (y === cupTopY ? 1 : 0); x <= cupLeftX + 3 + (y === cupTopY ? 1 : 0); x++) setPixel(grid, x, y, y === cupTopY ? "#3a3f4c" : y >= cupTopY + 3 && y <= cupTopY + 4 ? "#c8a46e" : SHIRT_WHITE);
      if ((frameNumber + cupIndex) % 3 === 0) setPixel(grid, cupLeftX + 1 + frameNumber % 2, cupTopY - 2, "#c9d2e8");
    }
  }
  if (outfit.hasHeadsetMic) {
    const earX = Math.round(headCenterX - 3);
    const earY = Math.round(headCenterY + 1);
    for (let y = earY - 1; y <= earY + 1; y++) for (let x = earX - 1; x <= earX; x++) setPixel(grid, x, y, PHONE_BLACK);
    const micX = Math.round(beakStartX - 1);
    const micY = Math.round(beakY + 4);
    for (let step = 0; step <= 8; step++) setPixel(grid, earX + (micX - earX) * step / 8, earY + (micY - earY) * step / 8 + Math.sin(step / 8 * Math.PI) * 1.5, PHONE_BLACK);
    setPixel(grid, micX, micY, "#3a3f4c");
    setPixel(grid, micX + 1, micY, "#3a3f4c");
  }
  if (outfit.hasSlickedHair) {
    for (let step = 0; step < 6; step++) setPixel(grid, headCenterX - 2 - step, headCenterY - headRadius + 1 + Math.floor(step / 2), darkOf(DUCK_YELLOW, 0.3));
    setPixel(grid, headCenterX - 3, headCenterY - headRadius + 2, "#ffffff");
  }
  if (outfit.hasCoffee) {
    const cupLeftX = Math.round(bodyCenterX + bodyHalfWidth - 3);
    const cupTopY = Math.round(bodyCenterY - 3);
    for (let y = cupTopY; y <= cupTopY + 5; y++) for (let x = cupLeftX; x <= cupLeftX + 4; x++) setPixel(grid, x, y, x === cupLeftX || x === cupLeftX + 4 || y === cupTopY + 5 ? "#9aa0b4" : y === cupTopY ? COFFEE_BROWN : SHIRT_WHITE);
    setPixel(grid, cupLeftX + 5, cupTopY + 2, "#9aa0b4");
    setPixel(grid, cupLeftX + 5, cupTopY + 3, "#9aa0b4");
    for (let steamIndex = 0; steamIndex < 3; steamIndex++) setPixel(grid, cupLeftX + 1 + steamIndex + (frameNumber + steamIndex) % 2, cupTopY - 2 - (frameNumber + steamIndex) % 3, "#c9d2e8");
  }
  if (outfit.hasMarkerBehindHead) {
    const markerX = Math.round(headCenterX - headRadius + 1);
    const markerY = Math.round(headCenterY - headRadius + 3);
    for (let step = 0; step < 7; step++) setPixel(grid, markerX - step, markerY - Math.round(step * 0.6), step < 2 ? SHIRT_WHITE : step === 6 ? "#1d4fbf" : "#3d6fd6");
  }
  if (outfit.hasGoldChain) {
    for (let step = 0; step <= 16; step++) {
      const chainX = neckCenterX - 9 + step;
      const chainY = neckTopY + 1 + Math.round(Math.sin(step / 16 * Math.PI) * 6);
      setPixel(grid, chainX, chainY, step % 2 ? "#7a4a0a" : "#fff3b0");
    }
  }
  if (outfit.hasDiamondPendant) {
    const pendantX = neckCenterX - 1;
    const pendantY = neckTopY + 8;
    for (const [offsetX, offsetY, pendantColor] of [[0, 0, "#bff4ff"], [-1, 1, "#7fdcff"], [0, 1, "#ffffff"], [1, 1, "#7fdcff"], [0, 2, "#4fb8e8"]]) setPixel(grid, pendantX + offsetX, pendantY + offsetY, pendantColor);
    if (frameNumber % 8 < 2) for (const [offsetX, offsetY] of [[0, -2], [-2, 1], [2, 1]]) setPixel(grid, pendantX + offsetX, pendantY + offsetY, "#ffffff");
  }
  if (outfit.hasMessyHair) {
    for (const [offsetX, strand] of [[-4, [[0, 0], [-1, -1], [-1, -2]]], [-1, [[0, 0], [0, -1], [1, -2], [1, -3]]], [2, [[0, 0], [1, -1], [2, -1]]]]) for (const [strandX, strandY] of strand) setPixel(grid, headCenterX + offsetX + strandX, headTopY + strandY, darkOf(DUCK_YELLOW, 0.12));
  }
  if (outfit.hasPocketSquare) {
    const squareX = neckCenterX - 10;
    const squareY = neckTopY + 2;
    for (const [offsetX, offsetY] of [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [3, 1]]) setPixel(grid, squareX + offsetX, squareY + offsetY, SHIRT_WHITE);
  }
  if (outfit.hasWhiskey) {
    const glassLeftX = Math.round(bodyCenterX + bodyHalfWidth - 3);
    const glassTopY = Math.round(bodyCenterY - 4);
    for (let y = glassTopY; y <= glassTopY + 6; y++) for (let x = glassLeftX; x <= glassLeftX + 5; x++) {
      const isGlassEdge = x === glassLeftX || x === glassLeftX + 5 || y === glassTopY + 6;
      setPixel(grid, x, y, isGlassEdge ? "#c9d2e8" : y < glassTopY + 2 ? "#e9eef8" : y === glassTopY + 2 && x < glassLeftX + 3 ? "#f4f8ff" : WHISKY_AMBER);
    }
    if (frameNumber % 6 < 3) setPixel(grid, glassLeftX + 1, glassTopY + 1, "#ffffff");
  }
}
function paintGrid(drawingContext, grid, pixelSize, opacity) {
  drawingContext.globalAlpha = opacity;
  grid.colors.forEach((gridRow, y) => gridRow.forEach((pixelColor, x) => pixelColor && (drawingContext.fillStyle = pixelColor, drawingContext.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize))));
  drawingContext.globalAlpha = 1;
}
function drawSleepingZ(drawingContext, frameNumber, pixelSize) {
  drawingContext.fillStyle = "#9aa3c0";
  drawingContext.font = `bold ${pixelSize * 9}px ui-monospace, monospace`;
  drawingContext.fillText("z", (48 + frameNumber % 3) * pixelSize, (16 - frameNumber % 3 * 3) * pixelSize);
  drawingContext.font = `bold ${pixelSize * 6}px ui-monospace, monospace`;
  drawingContext.fillText("z", (55 - frameNumber % 2) * pixelSize, (8 - frameNumber % 3 * 2) * pixelSize);
}
var EVOLUTION_GLOW_UNTIL = 0.15;
var EVOLUTION_FLASH_FROM = 0.8;
var EVOLUTION_REVEAL_AT = 0.88;
var EVOLUTION_SWAP_COUNT = 16;
var EVOLUTION_LIGHT_COLOR = "255, 246, 214";
var EVOLUTION_SPARKLE_COUNT = 8;
var evolutionCanvases = [];
function evolutionCanvasOf(canvasIndex, canvasSize) {
  evolutionCanvases[canvasIndex] ??= document.createElement("canvas");
  const evolutionCanvas = evolutionCanvases[canvasIndex];
  if (evolutionCanvas.width !== canvasSize) evolutionCanvas.width = evolutionCanvas.height = canvasSize;
  return evolutionCanvas;
}
function drawEvolution(canvas, fromPetState, toPetState, progress, frameNumber) {
  const drawingContext = canvas.getContext("2d");
  const canvasSize = canvas.width;
  const pixelSize = canvasSize / SPRITE_SIZE;
  const centerX = canvasSize / 2;
  const centerY = canvasSize * 0.55;
  drawingContext.clearRect(0, 0, canvasSize, canvasSize);
  drawingContext.imageSmoothingEnabled = false;
  if (progress >= EVOLUTION_REVEAL_AT) {
    const revealProgress = (progress - EVOLUTION_REVEAL_AT) / (1 - EVOLUTION_REVEAL_AT);
    const newDuckCanvas = evolutionCanvasOf(0, canvasSize);
    drawPet(newDuckCanvas, toPetState, frameNumber, "happy");
    drawingContext.drawImage(newDuckCanvas, 0, 0);
    drawTintedSilhouette(drawingContext, newDuckCanvas, 1 - revealProgress, canvasSize);
    drawEvolutionSparkles(drawingContext, centerX, centerY, canvasSize * (0.2 + revealProgress * 0.35), frameNumber, 1 - revealProgress, pixelSize);
    return;
  }
  const rayStrength = Math.min(1, progress / EVOLUTION_FLASH_FROM);
  drawingContext.save();
  drawingContext.translate(centerX, centerY);
  drawingContext.rotate(frameNumber * 0.08);
  for (let rayIndex = 0; rayIndex < 10; rayIndex++) {
    drawingContext.rotate(Math.PI * 2 / 10);
    drawingContext.fillStyle = `rgba(${EVOLUTION_LIGHT_COLOR}, ${0.12 + 0.25 * rayStrength})`;
    drawingContext.beginPath();
    drawingContext.moveTo(0, 0);
    drawingContext.lineTo(canvasSize * 0.7, -canvasSize * 0.06);
    drawingContext.lineTo(canvasSize * 0.7, canvasSize * 0.06);
    drawingContext.fill();
  }
  drawingContext.restore();
  const swapProgress = Math.max(0, (progress - EVOLUTION_GLOW_UNTIL) / (EVOLUTION_REVEAL_AT - EVOLUTION_GLOW_UNTIL));
  const isShowingNewShape = Math.floor(swapProgress ** 2 * EVOLUTION_SWAP_COUNT) % 2 === 1;
  const shapeCanvas = evolutionCanvasOf(0, canvasSize);
  drawPet(shapeCanvas, isShowingNewShape ? toPetState : fromPetState, frameNumber, null);
  drawingContext.save();
  drawingContext.shadowColor = `rgba(${EVOLUTION_LIGHT_COLOR}, 1)`;
  drawingContext.shadowBlur = canvasSize * 0.08 * Math.min(1, progress / EVOLUTION_GLOW_UNTIL);
  drawingContext.drawImage(shapeCanvas, 0, 0);
  drawingContext.restore();
  drawTintedSilhouette(drawingContext, shapeCanvas, Math.min(1, progress / EVOLUTION_GLOW_UNTIL), canvasSize);
  drawEvolutionSparkles(drawingContext, centerX, centerY, canvasSize * (0.44 - swapProgress * 0.18), frameNumber, 0.5 + swapProgress * 0.5, pixelSize);
  if (progress >= EVOLUTION_FLASH_FROM) {
    const flashProgress = (progress - EVOLUTION_FLASH_FROM) / (EVOLUTION_REVEAL_AT - EVOLUTION_FLASH_FROM);
    const flashGradient = drawingContext.createRadialGradient(centerX, centerY, 0, centerX, centerY, canvasSize * (0.2 + flashProgress * 0.6));
    flashGradient.addColorStop(0, `rgba(255, 255, 255, ${flashProgress})`);
    flashGradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    drawingContext.fillStyle = flashGradient;
    drawingContext.fillRect(0, 0, canvasSize, canvasSize);
  }
}
function drawTintedSilhouette(drawingContext, shapeCanvas, lightStrength, canvasSize) {
  if (lightStrength <= 0) return;
  const silhouetteCanvas = evolutionCanvasOf(1, canvasSize);
  const silhouetteContext = silhouetteCanvas.getContext("2d");
  silhouetteContext.clearRect(0, 0, canvasSize, canvasSize);
  silhouetteContext.globalCompositeOperation = "source-over";
  silhouetteContext.drawImage(shapeCanvas, 0, 0);
  silhouetteContext.globalCompositeOperation = "source-atop";
  silhouetteContext.fillStyle = `rgba(${EVOLUTION_LIGHT_COLOR}, ${lightStrength})`;
  silhouetteContext.fillRect(0, 0, canvasSize, canvasSize);
  silhouetteContext.globalCompositeOperation = "source-over";
  drawingContext.drawImage(silhouetteCanvas, 0, 0);
}
function drawEvolutionSparkles(drawingContext, centerX, centerY, orbitRadius, frameNumber, opacity, pixelSize) {
  drawingContext.fillStyle = `rgba(255, 255, 255, ${opacity})`;
  for (let sparkleIndex = 0; sparkleIndex < EVOLUTION_SPARKLE_COUNT; sparkleIndex++) {
    const angle = frameNumber * 0.15 + sparkleIndex * Math.PI * 2 / EVOLUTION_SPARKLE_COUNT;
    const sparkleX = Math.round((centerX + Math.cos(angle) * orbitRadius) / pixelSize) * pixelSize;
    const sparkleY = Math.round((centerY + Math.sin(angle) * orbitRadius * 0.8) / pixelSize) * pixelSize;
    const armLength = (sparkleIndex + frameNumber) % 3 === 0 ? 2 : 1;
    drawingContext.fillRect(sparkleX, sparkleY, pixelSize, pixelSize);
    for (let step = 1; step <= armLength; step++) for (const [directionX, directionY] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) drawingContext.fillRect(sparkleX + directionX * step * pixelSize, sparkleY + directionY * step * pixelSize, pixelSize, pixelSize);
  }
}

// src/pet-stats.js
var STATS_CSS = `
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
var MOOD_TEXTS = { happy: "Happy", calm: "Calm", sick: "Sick", ghost: "Dead" };
var MEAL_TEXTS = { good: "Clean meal", meh: "Meh", slop: "Slop" };
var SPARKLINE_WIDTH = 480;
var SPARKLINE_HEIGHT = 48;
var SPARKLINE_PADDING = 4;
var MINIMUM_SPARKLINE_SCORE_RANGE = 20;
var SPARKLINE_THRESHOLDS = [
  { score: GOOD_MEAL_SCORE, label: "clean", colorToken: "--color-go-green,#5fbf7f" },
  { score: SLOP_MEAL_SCORE, label: "slop", colorToken: "--color-stop-red,#e06c6c" }
];
function element(tagName, className, textContent) {
  const createdElement = document.createElement(tagName);
  if (className) createdElement.className = className;
  if (textContent !== void 0) createdElement.textContent = textContent;
  return createdElement;
}
function meter(label, value, maximum, colorToken) {
  const meterRow = element("div", "ducky-meter");
  const meterTrack = element("div", "ducky-meter-track");
  const meterFill = element("div", "ducky-meter-fill");
  meterFill.style.width = `${Math.round(value / maximum * 100)}%`;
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
function scoreSparkline(meals) {
  const scores = [...meals].reverse().map((meal) => meal.score);
  const sparkline = svgElement("svg", { viewBox: `0 0 ${SPARKLINE_WIDTH} ${SPARKLINE_HEIGHT}`, width: "100%", role: "img", "aria-label": `Scores of the latest meals, from ${Math.min(...scores)} to ${Math.max(...scores)}` });
  const rangeMiddle = (Math.min(...scores) + Math.max(...scores)) / 2;
  const rangeHalf = Math.max(MINIMUM_SPARKLINE_SCORE_RANGE, Math.max(...scores) - Math.min(...scores)) / 2;
  const lowestScore = rangeMiddle - rangeHalf;
  const highestScore = rangeMiddle + rangeHalf;
  const yOf = (score) => SPARKLINE_PADDING + (highestScore - score) / (highestScore - lowestScore) * (SPARKLINE_HEIGHT - 2 * SPARKLINE_PADDING);
  const xOf = (index) => scores.length > 1 ? index / (scores.length - 1) * SPARKLINE_WIDTH : SPARKLINE_WIDTH / 2;
  for (const threshold of SPARKLINE_THRESHOLDS) {
    if (threshold.score < lowestScore || threshold.score > highestScore) continue;
    const thresholdColor = `var(${threshold.colorToken})`;
    sparkline.append(
      svgElement("line", { x1: 0, x2: SPARKLINE_WIDTH, y1: yOf(threshold.score), y2: yOf(threshold.score), stroke: thresholdColor, "stroke-opacity": "0.35", "stroke-dasharray": "2 4" }),
      Object.assign(svgElement("text", { x: SPARKLINE_WIDTH - 2, y: yOf(threshold.score) - 2, "text-anchor": "end", "font-size": "9", fill: thresholdColor, "fill-opacity": "0.6" }), { textContent: `${threshold.label} ${threshold.score}` })
    );
  }
  if (scores.length > 1) sparkline.append(svgElement("polyline", { points: scores.map((score, index) => `${xOf(index)},${yOf(score)}`).join(" "), fill: "none", stroke: "var(--color-focus-blue,#6a9cf0)", "stroke-width": "2" }));
  else sparkline.append(svgElement("circle", { cx: xOf(0), cy: yOf(scores[0]), r: 3, fill: "var(--color-focus-blue,#6a9cf0)" }));
  return sparkline;
}
function renderPetStats(containerElement, petState, nowMilliseconds, onRenameOrNull = null, onStartOverOrNull = null) {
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
    element("div", "ducky-stats-subtitle", `${stageTitle} \xB7 ${MOOD_TEXTS[moodOf(petState)]} \xB7 ${ageInDaysOf(petState, nowMilliseconds)} days old`),
    element("div", "ducky-stats-subtitle", nextStage ? `${nextStage.minimumExperience - petState.experience} XP to ${nextStage.stageTitle}` : "Fully grown")
  );
  header.append(canvas, titles);
  stats.append(
    header,
    meter("Health", petState.health, MAXIMUM_HEALTH, "--color-go-green"),
    meter("Happiness", petState.happiness, MAXIMUM_HAPPINESS, "--color-here-amber"),
    element("div", "ducky-stats-subtitle", petState.isGhost ? `Died at ${petState.experience} XP. It cannot come back.` : `${petState.experience} XP \xB7 ${petState.goodMealStreak} clean meals in a row`)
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
      const experienceGained = meal.experienceGained ?? experienceOfMeal(meal.mealKind, meal.score);
      mealRow.append(element("span", "ducky-meal-score", `${meal.score}`), element("span", "ducky-meal-experience", `\xB7 +${experienceGained} XP`), element("span", "", meal.cause ? `${MEAL_TEXTS[meal.mealKind]}: ${meal.cause}` : MEAL_TEXTS[meal.mealKind]));
      meals.append(mealRow);
    }
    stats.append(element("h3", "", "Meals"), scoreSparkline(petState.meals), meals);
  } else stats.append(element("div", "ducky-stats-subtitle", "No meals yet. Finish an agent run and HLDE's code health judges will feed it."));
  containerElement.append(style, stats);
}
function renderGraveyard(containerElement, tombstones) {
  containerElement.replaceChildren();
  const stats = element("div", "ducky-stats");
  stats.append(element("h2", "", "Graveyard"));
  if (!tombstones.length) stats.append(element("div", "ducky-stats-subtitle", "Nobody here yet. Keep it that way."));
  for (const tombstone of tombstones) {
    const tombstoneRow = element("div");
    tombstoneRow.append(
      element("div", "", `\u{1FAA6} ${tombstone.petName}, ${tombstone.stageName}`),
      element("div", "ducky-stats-subtitle", `${tombstone.ageInDays} days, ${tombstone.experience} XP. Died of ${tombstone.causeOfDeath} on ${new Date(tombstone.diedAtMilliseconds).toLocaleDateString()}.`)
    );
    stats.append(tombstoneRow);
  }
  containerElement.append(element("style", "", STATS_CSS), stats);
}

// src/pet-shared.js
var PET_STATE_SETTING_KEY = "petState";
var GRAVEYARD_SETTING_KEY = "graveyard";
var PET_CANVAS_PIXELS = 128;
var EVOLUTION_MILLISECONDS = 4200;
var ON_DEMAND_REVIEW_RUN_ID_PREFIX = "review-";
function isRealAgentRunVerdict(verdict) {
  return typeof verdict?.runId === "string" && !verdict.runId.startsWith(ON_DEMAND_REVIEW_RUN_ID_PREFIX) && typeof verdict.score === "number";
}

// src/index.js
var POSITION_SETTING_KEY = "position";
var HIDDEN_SETTING_KEY = "isHidden";
var EATEN_RUN_IDS_SETTING_KEY = "eatenRunIds";
var MAXIMUM_EATEN_RUN_IDS = 200;
var FRAME_MILLISECONDS = 250;
var SPEECH_MILLISECONDS = 6e3;
var EATING_MILLISECONDS = 1500;
var SLEEP_AFTER_MILLISECONDS = 30 * 60 * 1e3;
var PETTING_HAPPINESS = 2;
var PETTING_COOLDOWN_MILLISECONDS = 2e3;
var DRAG_THRESHOLD_PIXELS = 4;
var DEFAULT_MARGIN_PIXELS = 24;
var STATUS_BAR_CLEARANCE_PIXELS = 40;
var OVERLAY_CSS = `
.ducky{position:fixed;display:flex;flex-direction:column;align-items:center;user-select:none;-webkit-user-select:none;cursor:grab;touch-action:none}
.ducky[data-dragging]{cursor:grabbing}
.ducky canvas{width:${PET_CANVAS_PIXELS}px;height:${PET_CANVAS_PIXELS}px;image-rendering:pixelated}
.ducky-bubble{position:absolute;bottom:calc(100% - 8px);max-width:220px;width:max-content;padding:6px 10px;border-radius:10px;background:var(--color-raised,#121217);color:var(--color-ink,#ececf1);box-shadow:0 0 0 1px var(--color-line-strong,#3a3a42),0 8px 24px rgb(0 0 0 / .4);font:12px/1.4 -apple-system,BlinkMacSystemFont,sans-serif;pointer-events:none}
.ducky[data-bubble-side=left] .ducky-bubble{right:0}
.ducky[data-bubble-side=right] .ducky-bubble{left:0}
.ducky-bubble[hidden]{display:none}
`;
function activate(hlde) {
  let petState = null;
  let eatenRunIds = [];
  let graveyard = [];
  let isDisposed = false;
  let mealQueue = Promise.resolve();
  const queueMeal = (mealStep) => mealQueue = mealQueue.then(() => !isDisposed && mealStep()).catch((error) => hlde.log("Could not eat a verdict:", error));
  let speechTimer = 0;
  let momentaryMoodOrNull = null;
  let momentaryMoodTimer = 0;
  let lastPettedAtMilliseconds = 0;
  let frameNumber = 0;
  let evolutionOrNull = null;
  let settingsWriteQueue = Promise.resolve();
  const saveSetting = (settingKey, settingValue) => settingsWriteQueue = settingsWriteQueue.then(() => hlde.settings.set(settingKey, settingValue)).catch((error) => hlde.log("Could not save", settingKey, error));
  const repaintListeners = /* @__PURE__ */ new Set();
  const repaint = () => repaintListeners.forEach((listener) => listener());
  const petElement = document.createElement("div");
  petElement.className = "ducky";
  petElement.title = "Ducky. Drag it, click to pet it, double-click for stats.";
  const bubble = document.createElement("div");
  bubble.className = "ducky-bubble";
  bubble.hidden = true;
  bubble.setAttribute("role", "status");
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PET_CANVAS_PIXELS;
  petElement.append(bubble, canvas);
  const say = (speech) => {
    bubble.textContent = speech;
    bubble.hidden = false;
    clearTimeout(speechTimer);
    speechTimer = setTimeout(() => bubble.hidden = true, SPEECH_MILLISECONDS);
  };
  const showMomentaryMood = (mood) => {
    momentaryMoodOrNull = mood;
    clearTimeout(momentaryMoodTimer);
    momentaryMoodTimer = setTimeout(() => momentaryMoodOrNull = null, EATING_MILLISECONDS);
  };
  const currentMood = () => {
    if (momentaryMoodOrNull) return momentaryMoodOrNull;
    const isNapping = petState.lastFedAtMilliseconds && Date.now() - petState.lastFedAtMilliseconds > SLEEP_AFTER_MILLISECONDS && moodOf(petState) !== "ghost";
    return isNapping ? "sleeping" : null;
  };
  const savePet = () => {
    void saveSetting(PET_STATE_SETTING_KEY, petState);
    repaint();
  };
  const eat = (verdict, isCatchingUp) => {
    if (!isRealAgentRunVerdict(verdict) || eatenRunIds.includes(verdict.runId)) return;
    eatenRunIds = [verdict.runId, ...eatenRunIds].slice(0, MAXIMUM_EATEN_RUN_IDS);
    void saveSetting(EATEN_RUN_IDS_SETTING_KEY, eatenRunIds);
    const mealAtMilliseconds = isCatchingUp && Number.isFinite(verdict.judgedAtMilliseconds) ? verdict.judgedAtMilliseconds : Date.now();
    const petStateBeforeMeal = petState;
    const meal = eatVerdict(petState, verdict, mealAtMilliseconds);
    petState = meal.petState;
    const hasGrown = stageOf(petState).stageName !== stageOf(petStateBeforeMeal).stageName;
    savePet();
    if (isCatchingUp) return;
    if (hasGrown) evolve(petStateBeforeMeal, meal.speech);
    else {
      showMomentaryMood("eating");
      say(meal.speech);
    }
  };
  let dragStartOrNull = null;
  petElement.addEventListener("pointerdown", (pointerEvent) => {
    const petBounds = petElement.getBoundingClientRect();
    dragStartOrNull = { pointerX: pointerEvent.clientX, pointerY: pointerEvent.clientY, left: petBounds.left, top: petBounds.top, hasMoved: false };
    petElement.setPointerCapture(pointerEvent.pointerId);
  });
  petElement.addEventListener("pointermove", (pointerEvent) => {
    if (!dragStartOrNull) return;
    const movedX = pointerEvent.clientX - dragStartOrNull.pointerX;
    const movedY = pointerEvent.clientY - dragStartOrNull.pointerY;
    if (!dragStartOrNull.hasMoved && Math.hypot(movedX, movedY) < DRAG_THRESHOLD_PIXELS) return;
    dragStartOrNull.hasMoved = true;
    petElement.dataset.dragging = "";
    placePet({ left: dragStartOrNull.left + movedX, top: dragStartOrNull.top + movedY });
  });
  petElement.addEventListener("pointerup", () => {
    const dragStart = dragStartOrNull;
    dragStartOrNull = null;
    delete petElement.dataset.dragging;
    if (dragStart?.hasMoved) {
      savedPositionOrNull = { left: parseFloat(petElement.style.left), top: parseFloat(petElement.style.top) };
      return void saveSetting(POSITION_SETTING_KEY, savedPositionOrNull);
    }
    if (!petState || Date.now() - lastPettedAtMilliseconds < PETTING_COOLDOWN_MILLISECONDS) return;
    lastPettedAtMilliseconds = Date.now();
    if (petState.isGhost) return say("Petting a ghost does nothing. Clean code does.");
    petState = { ...petState, happiness: Math.min(MAXIMUM_HAPPINESS, petState.happiness + PETTING_HAPPINESS) };
    showMomentaryMood("happy");
    say(petState.hasHatched ? "\u2665" : "The egg feels warm.");
    savePet();
  });
  petElement.addEventListener("dblclick", () => void hlde.panes.open("pet"));
  function placePet({ left, top }) {
    const maximumLeft = innerWidth - PET_CANVAS_PIXELS;
    const maximumTop = innerHeight - PET_CANVAS_PIXELS - STATUS_BAR_CLEARANCE_PIXELS;
    petElement.style.left = `${Math.max(0, Math.min(maximumLeft, left))}px`;
    petElement.style.top = `${Math.max(0, Math.min(maximumTop, top))}px`;
    petElement.dataset.bubbleSide = left + PET_CANVAS_PIXELS / 2 > innerWidth / 2 ? "left" : "right";
  }
  const defaultPosition = () => ({ left: innerWidth - PET_CANVAS_PIXELS - DEFAULT_MARGIN_PIXELS, top: innerHeight - PET_CANVAS_PIXELS - STATUS_BAR_CLEARANCE_PIXELS - DEFAULT_MARGIN_PIXELS });
  let savedPositionOrNull = null;
  const keepPetInWindow = () => placePet(savedPositionOrNull ?? defaultPosition());
  const evolve = (fromPetState, speech) => {
    const evolution = { fromPetState, startedAtMilliseconds: performance.now() };
    evolutionOrNull = evolution;
    const drawEvolutionFrame = (nowMilliseconds) => {
      if (isDisposed || evolutionOrNull !== evolution) return;
      const progress = (nowMilliseconds - evolution.startedAtMilliseconds) / EVOLUTION_MILLISECONDS;
      if (progress >= 1) {
        evolutionOrNull = null;
        say(speech);
        showMomentaryMood("happy");
        return;
      }
      drawEvolution(canvas, evolution.fromPetState, petState, progress, Math.floor(nowMilliseconds / 60));
      requestAnimationFrame(drawEvolutionFrame);
    };
    requestAnimationFrame(drawEvolutionFrame);
  };
  const animationTimer = setInterval(() => {
    if (!petState || evolutionOrNull) return;
    frameNumber += 1;
    drawPet(canvas, petState, frameNumber, currentMood());
  }, FRAME_MILLISECONDS);
  let isHidden = false;
  let mountedOverlayOrNull = null;
  const overlayContribution = {
    id: "pet",
    render: (containerElement) => {
      const style = document.createElement("style");
      style.textContent = OVERLAY_CSS;
      containerElement.append(style, petElement);
      keepPetInWindow();
      addEventListener("resize", keepPetInWindow);
      return () => {
        removeEventListener("resize", keepPetInWindow);
        style.remove();
        petElement.remove();
      };
    }
  };
  const showOrHidePet = () => {
    if (isHidden) {
      mountedOverlayOrNull?.();
      mountedOverlayOrNull = null;
    } else if (!mountedOverlayOrNull) {
      try {
        mountedOverlayOrNull = hlde.slots.add("window.overlay", overlayContribution);
      } catch (error) {
        hlde.log(`Ducky cannot float here: this HLDE has no window.overlay slot yet (${error.message ?? error}). Update HLDE to see it.`);
      }
    }
  };
  hlde.slots.add("statusBar.right", {
    id: "pet-heart",
    render: (containerElement) => {
      const { React, createRoot } = hlde.react;
      const root = createRoot(containerElement);
      const StatusHeart = () => {
        const [, setRepaintCount] = React.useState(0);
        React.useEffect(() => {
          const listener = () => setRepaintCount((repaintCount) => repaintCount + 1);
          repaintListeners.add(listener);
          return () => repaintListeners.delete(listener);
        }, []);
        if (!petState) return null;
        const mood = moodOf(petState);
        const heart = mood === "ghost" ? "\u{1F47B}" : mood === "sick" ? "\u{1F922}" : "\u2665";
        return React.createElement(hlde.widgets.StatusBarItem, { title: `${petState.petName}: ${petState.health} health. Open its stats.`, onClick: () => hlde.panes.open("pet") }, `${heart} ${petState.health}`);
      };
      root.render(React.createElement(StatusHeart));
      return () => root.unmount();
    }
  });
  const registerLivePane = (id, title, renderInto) => hlde.panes.register({
    id,
    title,
    render: (containerElement) => {
      const renderPane = () => void renderInto(containerElement);
      renderPane();
      repaintListeners.add(renderPane);
      return () => repaintListeners.delete(renderPane);
    }
  });
  const startOverWithNewEgg = () => {
    const burial = petState && startOver(petState, Date.now());
    if (!burial) return say(`${petState?.petName ?? "Ducky"} is still alive.`);
    graveyard = [burial.tombstone, ...graveyard];
    void saveSetting(GRAVEYARD_SETTING_KEY, graveyard);
    petState = burial.newPetState;
    savePet();
    say(`${burial.tombstone.petName} rests in the graveyard. A new egg appeared.`);
  };
  const renamePet = (newPetName) => {
    petState = { ...petState, petName: newPetName };
    savePet();
    say(`I'm ${petState.petName} now.`);
  };
  registerLivePane("pet", "Pet", (containerElement) => petState && renderPetStats(containerElement, petState, Date.now(), renamePet, () => void queueMeal(startOverWithNewEgg)));
  registerLivePane("graveyard", "Graveyard", (containerElement) => renderGraveyard(containerElement, graveyard));
  hlde.commands.register({ id: "show-stats", title: "Ducky: Show Stats", run: () => hlde.panes.open("pet") });
  hlde.commands.register({ id: "show-graveyard", title: "Ducky: Show Graveyard", run: () => hlde.panes.open("graveyard") });
  hlde.commands.register({
    id: "toggle",
    title: "Ducky: Hide or Show",
    run: () => {
      isHidden = !isHidden;
      void saveSetting(HIDDEN_SETTING_KEY, isHidden);
      showOrHidePet();
    }
  });
  hlde.commands.register({ id: "start-over", title: "Ducky: Start Over", run: () => void queueMeal(startOverWithNewEgg) });
  hlde.commands.register({ id: "rename", title: "Ducky: Rename", run: () => hlde.panes.open("pet") });
  hlde.agentTools.register({
    name: "status",
    description: "How the developer's Ducky is doing. It eats HLDE's code-health verdict on each finished agent run: clean, small changes make it grow; duplication, scope creep, reinvented features and changes that fail the validator make it sick, then kill it for good (only the developer can start over with a new egg). Returns its stage, mood, health, happiness, XP and latest meals with what made it sick.",
    inputSchema: { type: "object", properties: {} },
    // Waits for the saved pet to load, so an early call never sees an empty state.
    run: async () => {
      await mealQueue;
      return petState ? JSON.stringify(statusSummaryOf(petState, Date.now()), null, 2) : "Ducky is not loaded.";
    }
  });
  try {
    hlde.events.on("codeHealthVerdict", (verdict) => void queueMeal(() => eat(verdict, false)));
  } catch (error) {
    hlde.log(`Ducky cannot eat here: this HLDE has no code-health verdicts yet (${error.message ?? error}). Update HLDE to feed it.`);
  }
  void queueMeal(async () => {
    const [savedPetState, savedEatenRunIds, savedPosition, savedIsHidden, savedGraveyard] = await Promise.all([PET_STATE_SETTING_KEY, EATEN_RUN_IDS_SETTING_KEY, POSITION_SETTING_KEY, HIDDEN_SETTING_KEY, GRAVEYARD_SETTING_KEY].map((settingKey) => hlde.settings.get(settingKey)));
    if (isDisposed) return;
    graveyard = savedGraveyard ?? [];
    const isFirstLaunch = !savedPetState;
    petState = savedPetState ?? hatchNewEgg(Date.now());
    eatenRunIds = savedEatenRunIds ?? [];
    savedPositionOrNull = savedPosition ?? null;
    isHidden = savedIsHidden === true;
    showOrHidePet();
    const recentVerdicts = typeof hlde.codeHealth?.recent === "function" ? (await hlde.codeHealth.recent()).filter(isRealAgentRunVerdict).reverse() : [];
    if (isDisposed) return;
    if (isFirstLaunch) {
      eatenRunIds = recentVerdicts.map((verdict) => verdict.runId).reverse().slice(0, MAXIMUM_EATEN_RUN_IDS);
      void saveSetting(EATEN_RUN_IDS_SETTING_KEY, eatenRunIds);
      savePet();
      say("An egg appeared. Finish an agent run with clean code to hatch it.");
    } else for (const verdict of recentVerdicts) eat(verdict, true);
    repaint();
    hlde.log(`Ducky is ready: ${petState.petName}, ${petState.health} health`);
  });
  return () => {
    isDisposed = true;
    clearInterval(animationTimer);
    clearTimeout(speechTimer);
    clearTimeout(momentaryMoodTimer);
    mountedOverlayOrNull?.();
  };
}
export {
  activate as default
};
