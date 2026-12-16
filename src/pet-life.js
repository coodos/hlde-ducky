// The pet's life, with no DOM: one state object, changed only by eating code-health verdicts.

export const STAGES = [
  { stageName: "egg", stageTitle: "Egg", minimumExperience: 0 },
  { stageName: "duckling", stageTitle: "Duckling", minimumExperience: 30 },
  { stageName: "teen", stageTitle: "Teen", minimumExperience: 300 },
  // Then a consulting career, all the way up.
  { stageName: "intern", stageTitle: "Intern", minimumExperience: 1000 },
  { stageName: "consultant", stageTitle: "Consultant", minimumExperience: 2500 },
  { stageName: "senior-consultant", stageTitle: "Senior Consultant", minimumExperience: 5000 },
  { stageName: "partner", stageTitle: "Partner", minimumExperience: 9000 },
  { stageName: "consultant-of-consultants", stageTitle: "Consultant of Consultants", minimumExperience: 15000 },
];
export const MAXIMUM_HEALTH = 100;
export const MAXIMUM_HAPPINESS = 100;
// Below this the pet is sick; at 0 it dies for good, and only starting over brings a new egg.
export const SICK_HEALTH = 35;
// A verdict from this score up is a good meal; below the slop score it is slop (HLDE calls it not ready).
export const GOOD_MEAL_SCORE = 20;
export const SLOP_MEAL_SCORE = -20;
// Building a parallel copy of an existing feature is the worst slop there is.
export const REINVENTION_HEALTH_LOSS_MULTIPLIER = 1.5;
export const MAXIMUM_REMEMBERED_MEALS = 30;
const PET_NAMES = ["Quackers", "Puddles", "Waddles", "Nugget", "Bubbles", "Sunny", "Pickles", "Dumpling", "Mango", "Noodle", "Pip", "Biscuit"];
// What the pet suffers from, by the judge that disliked the meal most.
const SLOP_CAUSES_BY_JUDGE_NAME = {
  duplication: "ate the same thing twice",
  reinvention: "grew a second head",
  "pr-slop": "bloated",
  size: "bloated",
  validator: "food poisoning",
};
const UNKNOWN_SLOP_CAUSE = "indigestion";
// What it says on reaching each rank of its career.
const PROMOTION_SPEECHES_BY_STAGE_NAME = {
  teen: (petName) => `${petName} is a teen now. The mohawk is not a phase.`,
  intern: (petName) => `${petName} got an internship! Coffee run, anyone?`,
  consultant: (petName) => `${petName} made Consultant. Next slide, please.`,
  "senior-consultant": (petName) => `${petName} made Senior Consultant. Pulling all-nighters at the whiteboard.`,
  partner: (petName) => `${petName} made Partner. Corner office, whisky, city lights.`,
  "consultant-of-consultants": (petName) => `${petName} is the Consultant of Consultants. Solid gold now. The consultants orbit it.`,
};

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

// Only a clean meal grows the pet: score ÷ 5 XP.
export function experienceOfMeal(mealKind, score) {
  return mealKind === "good" ? Math.round(score / 5) : 0;
}

export function hatchNewEgg(nowMilliseconds, takenNames = []) {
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
    meals: [],
  };
}

export function stageOf(petState) {
  if (!petState.hasHatched) return STAGES[0];
  return [...STAGES].reverse().find((stage) => petState.experience >= stage.minimumExperience && stage.stageName !== "egg") ?? STAGES[1];
}

export function nextStageOf(petState) {
  const stageIndex = STAGES.indexOf(stageOf(petState));
  return STAGES[stageIndex + 1] ?? null;
}

export function ageInDaysOf(petState, nowMilliseconds) {
  return Math.floor((nowMilliseconds - petState.bornAtMilliseconds) / 86_400_000);
}

export function moodOf(petState) {
  if (petState.isGhost) return "ghost";
  if (petState.health < SICK_HEALTH) return "sick";
  if (petState.happiness >= 70) return "happy";
  return "calm";
}

// The judge that disliked the verdict most, and its first reason.
function worstJudgeOf(verdict) {
  const judgeEntries = Object.entries(verdict.judgeResultsByJudgeName ?? {}).sort(([, firstJudge], [, secondJudge]) => firstJudge.score - secondJudge.score);
  const [judgeName, judgeResult] = judgeEntries[0] ?? [null, null];
  return { judgeName, firstReason: judgeResult?.reasons?.[0] ?? null };
}

// Eats one verdict. Returns the new state and what the pet says about it. A dead pet eats nothing.
export function eatVerdict(petState, verdict, nowMilliseconds) {
  if (petState.isGhost) return { petState, speech: `${petState.petName} is dead. Start over to hatch a new egg.` };
  const score = verdict.score;
  const pet = { ...petState, meals: [...petState.meals], lastFedAtMilliseconds: nowMilliseconds };
  const mealKind = score >= GOOD_MEAL_SCORE ? "good" : score >= SLOP_MEAL_SCORE ? "meh" : "slop";
  const { judgeName, firstReason } = worstJudgeOf(verdict);
  const slopCause = SLOP_CAUSES_BY_JUDGE_NAME[judgeName] ?? UNKNOWN_SLOP_CAUSE;
  const meal = { runId: verdict.runId, score, mealKind, experienceGained: experienceOfMeal(mealKind, score), cause: mealKind === "slop" ? slopCause : null, atMilliseconds: nowMilliseconds };
  // An egg cannot be hurt; only a clean enough meal hatches it.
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
    // "In a row" means clean meals only; a meh one breaks the streak too.
    pet.goodMealStreak = 0;
    speech ??= firstReason ? `Meh. ${firstReason}` : "Meh.";
  } else {
    const healthLoss = (Math.abs(score) / 4) * (judgeName === "reinvention" ? REINVENTION_HEALTH_LOSS_MULTIPLIER : 1);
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

// Burying a dead pet: its tombstone for the graveyard and a new egg. Only the dead can be buried.
export function startOver(petState, nowMilliseconds) {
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
    diedAtMilliseconds: nowMilliseconds,
  };
}

// What an agent sees through the pet's tool.
export function statusSummaryOf(petState, nowMilliseconds) {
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
    last_meals: petState.meals.slice(0, 5).map((meal) => ({ score: meal.score, kind: meal.mealKind, cause: meal.cause })),
  };
}
