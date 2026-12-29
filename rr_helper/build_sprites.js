// Copies the pictures the calculator lacks from the Radical Red dex into img/rr/, named by key() as in rr_helper.js.
// Usage, from the calculator's folder: node rr_helper/build_sprites.js <folder of the Radical-Red-Pokedex repo>
const fs = require("fs");
const path = require("path");

const dexDir = process.argv[2];
const dex = (0, eval)("(" + fs.readFileSync(path.join(dexDir, "data.js"), "utf8") + ")");
const key = (name) => String(name).normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

const SPECIES = ["Noibat-Sevii", "Noivern-Sevii", "Pikachu-Flying", "Pikachu-Surfing",
  "Tauros-Paldea-Aqua", "Tauros-Paldea-Blaze", "Tauros-Paldea-Combat"];

const crcTable = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc = (bytes) => {
  let c = 0xffffffff;
  for (const b of bytes) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

// The dex's pictures are palette PNGs whose first colour is the background; this marks it as transparent.
function copy(from, to) {
  let png = fs.readFileSync(from);
  const at = png.indexOf("IDAT") - 4;
  if (png[25] === 3 && png.indexOf("tRNS") === -1) {
    const body = Buffer.from([0x74, 0x52, 0x4e, 0x53, 0]); // "tRNS", colour 0 fully transparent
    const chunk = Buffer.alloc(13);
    chunk.writeUInt32BE(1, 0);
    body.copy(chunk, 4);
    chunk.writeUInt32BE(crc(body), 9);
    png = Buffer.concat([png.subarray(0, at), chunk, png.subarray(at)]);
  }
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, png);
}

let count = 0;
for (const name of SPECIES) {
  const mon = Object.values(dex.species).find((s) => key(s.key) === key(name));
  for (const side of ["front", "back"]) {
    copy(path.join(dexDir, "graphics/species", side, mon.ID + ".png"), `img/rr/${side}/${key(name)}.png`);
    count++;
  }
}
const have = new Set(fs.readdirSync("img/items"));
for (const item of Object.values(dex.items)) {
  if (have.has(item.name.toLowerCase().replace(" ", "_").replace("'", "") + ".png")) continue;
  const from = path.join(dexDir, "graphics/items", item.ID + ".png");
  if (!key(item.name) || !fs.existsSync(from)) continue;
  copy(from, `img/rr/items/${key(item.name)}.png`);
  count++;
}
console.log(count + " pictures");
