// Rebuilds js/data/rr_dex.js (and the ability names used by the save reader) from the Radical Red dex.
//   curl -sL https://raw.githubusercontent.com/JwowSquared/Radical-Red-Pokedex/master/data.js -o /tmp/rr_data.js
//   curl -sL https://raw.githubusercontent.com/JwowSquared/Radical-Red-Pokedex/master/src/abilityRandomizer.js -o /tmp/rr_randomizer.js
//   node rr_helper/build_data.js /tmp/rr_data.js /tmp/rr_randomizer.js
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const constants = require(root + "/js/savereaders/save_constants/radical_red_constants.js");
// The dex file is one object literal, not JSON; evaluate it in an empty context.
const dex = JSON.parse(vm.runInNewContext("JSON.stringify((" + fs.readFileSync(process.argv[2], "utf8") + "))"));

const randomizerSource = fs.readFileSync(process.argv[3], "utf8");
// Reads one "const NAME = [0x0001, ...]" table out of the dex's randomizer code.
function readPool(name) {
  const table = randomizerSource.match(new RegExp("const " + name + " = \\[([^\\]]*)\\]"));
  if (!table) throw new Error("Missing table " + name);
  return table[1].split(",").map(value => value.trim()).filter(Boolean).map(Number);
}

const list = value => value || [];

const typeNames = {};
for (const [id, type] of Object.entries(dex.types)) typeNames[id] = type.name;

const MOVE_NAMES = { "Soupercell Slam": "Supercell Slam" };
// name, description, type, power, accuracy, PP, priority, effect chance, category (0 physical, 1 special, 2 status)
const moves = {};
for (const [id, move] of Object.entries(dex.moves)) {
  const calcName = constants.moves[id];
  // The dex shortens some names to fit the game's text box ("Drain Kiss"); the calculator has the full ones.
  const name = calcName && calcName !== "(No Move)" ? calcName : move.name;
  moves[id] = [MOVE_NAMES[name] || name, move.description || "", typeNames[move.type] || "", move.power, move.accuracy,
    move.pp, move.priority || 0, move.secondaryEffectChance || 0, move.split];
}

// Names the dex spells differently from the calculator.
const ABILITY_NAMES = {
  "Neutralize Gas": "Neutralizing Gas",
  "Electromrphosis": "Electromorphosis",
  "Wandering Soul": "Wandering Spirit",
  "Valiant Shield": "Dauntless Shield",
  "Alchemic Power": "Power of Alchemy",
  "SupremeOverlord": "Supreme Overlord",
  "OrichalcumPulse": "Orichalcum Pulse",
  "ThermalExchange": "Thermal Exchange",
  "WaterCompaction": "Water Compaction",
  "ORAORAORAORA!": "ORAORAORAORA",
  "Bone Zone ": "Bone Zone",
  "Zero To Hero": "Zero to Hero",
  "Sword Of Ruin": "Sword of Ruin",
  "Vessel Of Ruin": "Vessel of Ruin",
  "Tablets Of Ruin": "Tablets of Ruin",
  "Beads Of Ruin": "Beads of Ruin"
};
const ABILITY_NAMES_BY_ID = { 73: ["As One (Spectrier)"], 77: ["As One (Glastrier)"] };
const abilities = {};
for (const [id, ability] of Object.entries(dex.abilities)) {
  abilities[id] = [ABILITY_NAMES_BY_ID[id] || ability.names.map(name => ABILITY_NAMES[name] || name.trim()), ability.description || ""];
}

const species = {};
for (const [id, mon] of Object.entries(dex.species)) {
  const calcName = constants.mons[id];
  species[id] = {
    n: calcName && calcName !== "None" && calcName !== "-----" ? calcName : mon.key,
    a: mon.abilities,
    l: list(mon.levelupMoves),
    m: list(mon.tmMoves),
    t: list(mon.tutorMoves),
    e: list(mon.eggMoves)
  };
}
for (const [id, mon] of Object.entries(dex.species)) {
  for (const evolution of list(mon.evolutions)) {
    const target = species[evolution[2]];
    if (target && Number(id) !== evolution[2] && target.p === undefined) target.p = Number(id);
  }
}

// Where each TM/HM and tutor is: [area, story stage, kind]. A stage is the number of major bosses beaten first.
const places = { tm: {}, tutor: {} };
const tmIndexByItem = {};
for (const item of Object.values(dex.items)) {
  const number = /^(TM|HM)(\d+)$/.exec(item.name);
  if (number) tmIndexByItem[item.ID] = Number(number[2]) - 1 + (number[1] === "HM" ? 120 : 0);
}
const KINDS = { "item-shop": "shop", "fixed-gift": "gift", "item-hidden": "hidden", "tutors": "tutor" };
for (const area of Object.values(dex.areas)) {
  for (const [source, stages] of Object.entries(area)) {
    if (!/^(item-(standard|shop|hidden)|fixed-gift|tutors)$/.test(source)) continue;
    for (const [stage, ids] of Object.entries(stages)) {
      for (const id of ids) {
        const index = source === "tutors" ? id : tmIndexByItem[id];
        // Gifts are Pokemon (species IDs), not items.
        if (index === undefined || source === "fixed-gift") continue;
        const table = source === "tutors" ? places.tutor : places.tm;
        (table[index] = table[index] || []).push([area.name, Number(stage), KINDS[source] || ""]);
      }
    }
  }
}

const items = {};
for (const item of Object.values(dex.items)) {
  items[item.name] = item.description.replace(/^An item to be held by a Pokemon\.\s*/, "");
}

const out = { species, places, items, moves, abilities, tmMoves: dex.tmMoves, tutorMoves: dex.tutorMoves,
  movePool: readPool("MOVES_NORMAL"), restrictedMovePool: readPool("MOVES_RESTRICTED") };
fs.writeFileSync(root + "/js/data/rr_dex.js",
  "// Generated by rr_helper/build_data.js from https://dex.radicalred.net/ - do not edit by hand.\n" +
  "window.RR_DEX = " + JSON.stringify(out) + ";\n");

const abilityNames = [];
for (const [id, ability] of Object.entries(abilities)) abilityNames[id] = ability[0];
const nameIndexes = {};
for (const [id, mon] of Object.entries(dex.species)) {
  const indexes = mon.abilities.map(ability => ability[1]);
  if (indexes.some(Boolean)) nameIndexes[id] = indexes;
}
fs.writeFileSync(root + "/js/savereaders/save_constants/radical_red_ability_names.js",
  "// Generated by rr_helper/build_data.js from https://dex.radicalred.net/ - do not edit by hand.\n" +
  "globalThis.radicalRedAbilityNames = " + JSON.stringify({ namesById: abilityNames, nameIndexesBySpeciesId: nameIndexes }) + ";\n" +
  "if (typeof module === \"object\" && module.exports) module.exports = globalThis.radicalRedAbilityNames;\n");
console.log(Object.keys(species).length + " species, " + Object.keys(moves).length + " moves, " + Object.keys(abilities).length + " abilities");
