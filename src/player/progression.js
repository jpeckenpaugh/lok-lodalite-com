// Experience and level progression. Pure module.
import { getDerivedStats } from "./character.js";

export function getProgression(registry) {
  return registry.sections.progression || {};
}

export function xpNeededForNext(registry, character) {
  const prog = getProgression(registry);
  if (character.level >= prog.maxLevel) return null;
  return prog.xpToNext[character.level - 1];
}

export function grantXp(registry, character, amount) {
  const events = [];
  const gain = Math.max(0, Math.floor(amount || 0));
  if (gain <= 0) return events;
  const prog = getProgression(registry);
  const maxLevel = prog.maxLevel || 1;
  character.xp += gain;
  const levelsGained = [];
  while (character.level < maxLevel) {
    const needed = prog.xpToNext[character.level - 1];
    if (character.xp < needed) break;
    character.xp -= needed;
    character.level += 1;
    levelsGained.push(character.level);
  }
  if (character.level >= maxLevel) {
    character.xp = 0;
  }
  const stats = getDerivedStats(registry, character);
  if (levelsGained.length > 0) {
    if (prog.levelUpFullRestore) {
      character.hp = stats.maxHp;
      character.mp = stats.maxMp;
    } else {
      character.hp = Math.min(character.hp, stats.maxHp);
      character.mp = Math.min(character.mp, stats.maxMp);
    }
  }
  events.push({
    type: "xp_gained",
    amount: gain,
    level: character.level,
    xp: character.xp,
    xpNeeded: xpNeededForNext(registry, character),
    levelsGained: levelsGained.length,
  });
  for (const level of levelsGained) {
    events.push({
      type: "level_up",
      level,
      maxHp: stats.maxHp,
      maxMp: stats.maxMp,
      hp: character.hp,
      mp: character.mp,
    });
  }
  return events;
}
