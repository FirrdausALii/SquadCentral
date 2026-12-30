import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const root = new URL("..", import.meta.url);

function loadTeamKits() {
  const code = readFileSync(new URL("jersey-kit.js", root), "utf8");
  const sandbox = { window: {}, globalThis: {}, module: { exports: {} } };
  sandbox.globalThis = sandbox;
  sandbox.window = sandbox;
  vm.runInNewContext(code, sandbox);
  return sandbox.TeamKits || sandbox.module.exports;
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const TeamKits = loadTeamKits();
const PATH_POLO = "M74 14 Q80 32 100 32 Q120 32 126 14";
const arsenal = { colors: ["#ef0107", "#063672"] };

const home = TeamKits.fallbackKit(arsenal, "home");
assert(home.primary === "#ef0107", "home fallback uses colour 1");
assert(home.pattern === "solid", "fallback pattern is solid");
assert(TeamKits.contrastRatio(home.number, home.primary) >= 3, "home number stays readable");

const away = TeamKits.fallbackKit(arsenal, "away");
assert(away.primary === "#063672", "away fallback uses colour 2 when distinct");
assert(TeamKits.contrastRatio(away.number, away.primary) >= 3, "away number stays readable");

const custom = TeamKits.normalizeKit({
  pattern: "sash",
  primary: "#ffffff",
  secondary: "#ef0107",
  trim: "#063672",
  number: "#ffffff",
});
assert(custom.pattern === "sash", "sash pattern kept");
assert(TeamKits.normalizeKit({ pattern: "vertical" }).pattern === "stripes", "legacy vertical maps to stripes");
assert(TeamKits.normalizeKit({ pattern: "horizontal" }).pattern === "hoops", "legacy horizontal maps to hoops");
assert(TeamKits.normalizeKit({ pattern: "half" }).pattern === "halves", "legacy half maps to halves");
assert(custom.sleeve === "#ef0107", "legacy secondary maps to sleeve");
assert(custom.collar === "#063672", "legacy trim maps to collar");
assert(custom.cuff === "#ef0107", "missing cuff falls back to sleeve");
assert(custom.patternColor === "#ef0107", "legacy kits reuse sleeve as pattern colour");
assert(custom.stripeWidth === 7, "missing stripe width uses the default");
assert(custom.number === "#111827", "unreadable number colour is corrected");
assert(
  Math.min(TeamKits.contrastRatio(custom.number, custom.primary), TeamKits.contrastRatio(custom.number, custom.patternColor)) >= 3,
  "patterned kit number stays readable on both colours",
);
assert(TeamKits.numberReadability(custom, "#ffffff").ok === false, "low-contrast number colour is flagged");

const independent = TeamKits.normalizeKit({
  pattern: "solid",
  primary: "#ef0107",
  sleeve: "#ffffff",
  collar: "#063672",
  cuff: "#111827",
  number: "#ffffff",
});
assert(independent.sleeve === "#ffffff" && independent.cuff === "#111827", "body, sleeve, collar and cuff stay independent");

const patterned = TeamKits.normalizeKit({
  pattern: "centre",
  primary: "#ef0107",
  sleeve: "#063672",
  patternColor: "#ffffff",
  stripeWidth: 11,
  number: "#ffffff",
});
assert(patterned.pattern === "centre" && patterned.patternColor === "#ffffff", "pattern colour stays independent of sleeve");
assert(patterned.stripeWidth === 11, "stripe width is kept");
assert(TeamKits.normalizeKit({ pattern: "center" }).pattern === "centre", "center alias maps to centre stripe");
assert(TeamKits.PATTERNS.includes("gradient") && TeamKits.patternUsesStripes("vertical"), "new patterns and stripe helper are available");
assert(TeamKits.publicView({ leagueId: "epl" }) === "back", "club public jerseys use the back");
assert(TeamKits.publicView({ leagueId: "worldcup" }) === "front", "national teams keep a front shirt number");
assert(TeamKits.playerKitName("Bukayo Saka") === "Saka", "kit names use the player surname");

const stored = TeamKits.serializeKits({ home: custom, away }, arsenal);
assert(stored?.home.pattern === "sash", "custom kits serialize");
assert(TeamKits.serializeKits({ home, away }, arsenal) == null, "pure fallbacks stay omitted");

const svg = TeamKits.renderSvg({ team: arsenal, number: 7, size: 40 });
assert(svg.includes("<svg") && !svg.includes(">7<"), "club front jerseys hide the shirt number by default");
assert(!/<image\b/i.test(svg) && !/xlink:href/i.test(svg), "default svg has no image dependency");

const nationalFront = TeamKits.renderSvg({ team: { ...arsenal, leagueId: "worldcup" }, number: 7, size: 40 });
assert(nationalFront.includes(">7<") && nationalFront.includes("stroke="), "national team front jerseys keep a readable shirt number");

const back = TeamKits.renderSvg({ team: arsenal, number: 10, name: "Saka", view: "back", size: 120 });
assert(back.includes("SAKA") && back.includes(">10<"), "back preview shows player name and number");
assert(back.includes("M74 14 Q100 10 126 14 Q118 26 100 26 Q82 26 74 14 Z"), "back view uses a higher neckline");

const stripes = TeamKits.renderSvg({
  kit: { pattern: "stripes", primary: "#ef0107", sleeve: "#063672", patternColor: "#ffffff", stripeWidth: 9, number: "#111827" },
  number: 7,
  size: 80,
});
assert(stripes.includes("#ffffff") && stripes.includes('width="22.5"'), "vertical stripes use pattern colour and stripe width");
assert(stripes.includes('clip-path="url(#body-'), "patterns clip to the body");
assert(stripes.includes("M74 14 Q100 24 126 14 L150 23"), "jersey body uses the kit template path");

const gradient = TeamKits.renderSvg({
  kit: { pattern: "gradient", primary: "#ef0107", patternColor: "#063672", number: "#ffffff" },
  number: 9,
  size: 80,
});
assert(gradient.includes("linearGradient") && gradient.includes("#063672"), "gradient uses the independent pattern colour");

const frontCrest = TeamKits.renderSvg({
  team: arsenal,
  number: 7,
  view: "front",
  crest: "./images/premierleague/arsenal.png",
  size: 120,
});
assert(frontCrest.includes("./images/premierleague/arsenal.png"), "front preview can show a local club crest");
assert(frontCrest.includes('width="22"'), "club crest is rendered at the template size");
assert(frontCrest.includes('x="128"') && frontCrest.includes('y="62"'), "club crest sits on the wearer's left chest");
assert(TeamKits.patternUsesColour("solid") === false && TeamKits.patternUsesColour("gradient") === true, "pattern colour is unused for solid kits");

const resolved = TeamKits.resolveKit({ ...arsenal, kits: stored }, "home");
assert(resolved.pattern === "sash", "configured home kit wins over fallback");

const kept = TeamKits.normalizeTeamKits({ id: "arsenal", name: "Arsenal", colors: arsenal.colors, kits: stored });
assert(kept.kits?.home.pattern === "sash" && kept.name === "Arsenal", "normalize keeps configured kits and team fields");
const stripped = TeamKits.normalizeTeamKits({ id: "arsenal", name: "Arsenal", colors: arsenal.colors, kits: { home, away } });
assert(!stripped.kits, "fallback-identical kits are omitted to limit storage growth");
assert(TeamKits.normalizeHex("f00") === "#ff0000", "3-digit hex is accepted");

const legacy = TeamKits.normalizeKit({
  pattern: "solid",
  primary: "#ef0107",
  sleeve: "#063672",
  collar: "#063672",
  cuff: "#063672",
  number: "#ffffff",
});
assert(legacy.collarStyle === "round", "legacy kits keep a round neck");
assert(legacy.sleeveLeft === "#063672" && legacy.sleeveRight === "#063672", "legacy sleeve colour fills both sleeves");
assert(legacy.shoulder === "" && legacy.sidePanel === "", "legacy kits leave optional panels off");
assert(legacy.hem && legacy.shoulderStripes === false, "legacy kits get hem and shoulder-stripe defaults");

const advanced = TeamKits.normalizeKit({
  pattern: "solid",
  primary: "#9b1b30",
  sleeve: "#ffffff",
  sleeveLeft: "#ffffff",
  sleeveRight: "#f3d27a",
  collar: "#f3d27a",
  collarStyle: "polo",
  cuff: "#9b1b30",
  shoulder: "#12ab34",
  sidePanel: "#ab34cd",
  number: "#ffffff",
});
assert(advanced.collarStyle === "polo", "polo collar is kept");
assert(advanced.sleeveLeft === "#ffffff" && advanced.sleeveRight === "#f3d27a", "left and right sleeves stay independent");
assert(advanced.shoulder === "#12ab34" && advanced.sidePanel === "#ab34cd", "optional panels are kept");
assert(TeamKits.normalizeKit({ collarStyle: "v-neck" }).collarStyle === "v", "v-neck alias maps to v");

const advancedSvg = TeamKits.renderSvg({ kit: advanced, view: "front", size: 120 });
assert(advancedSvg.includes(advanced.sleeveRight) && advancedSvg.includes("M74 14 L100 50 L126 14") === false, "polo front keeps the template sleeves");
assert(advancedSvg.includes(PATH_POLO) && advancedSvg.includes(advanced.sleeveRight), "full jersey renders split sleeves and the polo collar");
assert(advancedSvg.includes("stop-opacity"), "full jersey includes subtle shading");
assert(!advancedSvg.includes("team-jersey--simple"), "full jersey is not marked simple");

const stripedShoulders = TeamKits.renderSvg({
  kit: { ...advanced, collarStyle: "round", shoulderStripes: true, shoulderStripeColor: "#ffffff", shoulderStripeCount: 2 },
  view: "front",
  size: 120,
});
assert(stripedShoulders.includes("kit-shoulder-stripes") && stripedShoulders.includes("M71 17 L51 24.8 Q36 31.5 29.3 46.8 L12.5 84.5"), "shoulder stripes use the outer shoulder paths");
assert(stripedShoulders.includes('stroke-width="2"') && stripedShoulders.includes("#ffffff"), "shoulder stripes keep the chosen colour and stroke width 2");
const stripedBack = TeamKits.renderSvg({
  kit: { ...advanced, collarStyle: "round", shoulderStripes: true, shoulderStripeColor: "#f5d76e", shoulderStripeCount: 2 },
  view: "back",
  size: 120,
});
assert(stripedBack.includes("M129 17 L149 24.8 Q164 31.5 170.7 46.8 L187.5 84.5") && stripedBack.includes("#f5d76e"), "back view uses the same shoulder stripe paths");
const stripedCards = TeamKits.renderKitPair({
  ...arsenal,
  name: "Arsenal",
  kits: {
    home: { ...advanced, shoulderStripes: true, shoulderStripeColor: "#f5d76e", shoulderStripeCount: 2 },
    away: { ...advanced, shoulderStripes: true, shoulderStripeColor: "#f5d76e", shoulderStripeCount: 2 },
  },
}, { size: 72 });
assert(stripedCards.includes("M71 21.5 L52.5 28.8 Q40 34.5 33.8 48.8 L17 86.3") && stripedCards.includes("M129 21.5 L147.5 28.8 Q160 34.5 166.2 48.8 L183 86.3"), "small kit cards use the new shoulder stripe paths");
const plainShoulders = TeamKits.renderSvg({ kit: { ...advanced, shoulderStripes: false }, view: "front", size: 80 });
assert(!plainShoulders.includes("kit-shoulder-stripes"), "shoulder stripe toggle hides the stripe group");

const homeSvg = TeamKits.renderSvg({ kit: advanced, view: "front", size: 80 });
const awaySvg = TeamKits.renderSvg({ kit: advanced, view: "front", size: 80 });
const homeClip = homeSvg.match(/clipPath id="(body-[^"]+)"/)?.[1];
const awayClip = awaySvg.match(/clipPath id="(body-[^"]+)"/)?.[1];
assert(homeClip && awayClip && homeClip !== awayClip, "home and away clip ids stay unique");
assert(homeSvg.includes(`url(#shade-`) && awaySvg.includes(`url(#shade-`), "shade gradients use a unique suffix");

const simpleSvg = TeamKits.renderSvg({ kit: advanced, view: "back", name: "Saka", number: 7, size: 28, detail: "simple" });
assert(simpleSvg.includes("team-jersey--simple"), "small depth jerseys use simplified rendering");
assert(!simpleSvg.includes("stop-opacity"), "simplified jerseys skip shading");
assert(!simpleSvg.includes("#12ab34") && !simpleSvg.includes("#ab34cd"), "simplified jerseys skip optional panel colours");

const storedAdvanced = TeamKits.serializeKits({ home: advanced, away }, arsenal);
assert(storedAdvanced?.home.collarStyle === "polo" && storedAdvanced.home.shoulder === "#12ab34", "advanced kits serialize");
const pair = TeamKits.renderKitPair({ ...arsenal, name: "Arsenal", kits: storedAdvanced }, { size: 64 });
assert(pair.includes("Home kit") && pair.includes("Away kit") && pair.includes("Kits"), "public kit pair labels both sides");
const photo = TeamKits.renderSvg({ kit: { ...advanced, imageUrl: "https://example.com/kit.png" }, size: 80 });
assert(photo.includes("<img") && photo.includes("https://example.com/kit.png"), "kit image override replaces the SVG");

const sponsored = TeamKits.renderSvg({
  kit: { ...advanced, sponsorText: "Emirates", sponsorLine2: "Fly Better", sponsorColor: "#ffffff" },
  view: "front",
  size: 80,
});
assert(sponsored.includes(">Emirates<") && sponsored.includes(">Fly Better<"), "front sponsor shows a large line and a smaller second line");
assert(sponsored.includes('x="100.0"') && sponsored.includes('text-anchor="middle"'), "sponsor text stays centred on the front");
const longSponsor = TeamKits.renderSvg({
  kit: { ...advanced, sponsorText: "Standard Chartered", sponsorColor: "#ffffff" },
  view: "front",
  size: 80,
});
assert(longSponsor.includes('textLength="80"'), "long sponsor text shrinks to fit 80px");
const smallCard = TeamKits.renderKitPair({
  ...arsenal,
  name: "Arsenal",
  kits: { home: { ...advanced, sponsorText: "Emirates", sponsorLine2: "Fly Better", sponsorColor: "#ffffff" }, away },
}, { size: 80 });
assert(smallCard.includes(">Emirates<") && smallCard.includes(">Fly Better<"), "small kit cards keep the sponsor visible");

assert(TeamKits.normalizeKit({ pattern: "geometric" }).pattern === "zigzag", "geometric alias maps to zigzag");
assert(TeamKits.normalizeKit({ pattern: "solid", primary: "#111634" }).patternScale === 14, "legacy kits get a default zigzag scale");
assert(TeamKits.normalizeKit({ pattern: "solid", primary: "#111634" }).trimAccent === "", "legacy kits leave the second trim line off");
assert(TeamKits.normalizeKit({ pattern: "solid", primary: "#111634" }).crestLogo === "", "legacy kits keep the club crest");
const zigzag = TeamKits.renderSvg({
  kit: { pattern: "zigzag", primary: "#111634", patternColor: "#ef0107", patternScale: 16, patternOpacity: 0.7, sleeve: "#111634", collar: "#d3212d", cuff: "#ef0107", trimAccent: "#f5d76e", number: "#ffffff" },
  view: "front",
  size: 120,
});
assert(zigzag.includes('id="zigzag-') && zigzag.includes('clip-path="url(#body-') && zigzag.includes("#ef0107"), "zigzag pattern uses the pattern colour and clips to the body");
assert(zigzag.includes('opacity="0.7"') && zigzag.includes('width="16"'), "zigzag scale and opacity are applied");
assert(zigzag.includes("#f5d76e") && zigzag.includes("kit-trim-accent") && zigzag.includes('stroke-width="1.8"'), "second trim colour draws a thin collar line");
assert(zigzag.includes("M9.5 86.5 L41.5 100.5") && zigzag.includes("M190.5 86.5 L158.5 100.5"), "second trim colour also draws a thin line on both cuffs");
assert(TeamKits.normalizeKit({ pattern: "solid", primary: "#111634", trimAccent: "" }).trimAccent === "", "an empty second trim colour keeps a single collar colour");
const singleTrim = TeamKits.renderSvg({
  kit: { pattern: "solid", primary: "#111634", collar: "#d3212d", cuff: "#ef0107", trimAccent: "", number: "#ffffff" },
  view: "front",
  size: 80,
});
assert(!singleTrim.includes("kit-trim-accent"), "blank second trim colour leaves the collar and cuffs as one colour");
const crossover = TeamKits.renderSvg({
  kit: { pattern: "solid", primary: "#111634", collar: "#d3212d", collarStyle: "v", cuff: "#ef0107", trimAccent: "#f5d76e", number: "#ffffff" },
  view: "front",
  size: 80,
});
assert(crossover.includes("kit-collar-v--under") && crossover.includes("M74 14 L101 51"), "v-neck draws the lower collar side");
assert(crossover.includes("kit-collar-v--over") && crossover.includes("M126 14 L91 56"), "v-neck overlaps the other collar side at the point");
assert(crossover.includes("#f5d76e") && crossover.includes("kit-trim-accent"), "small kit cards keep the second trim line on a crossover v-neck");
const largeCrossover = TeamKits.renderSvg({
  kit: { pattern: "solid", primary: "#111634", collar: "#d3212d", collarStyle: "v", cuff: "#ef0107", trimAccent: "#f5d76e", number: "#ffffff" },
  view: "front",
  size: 168,
});
assert(largeCrossover.includes("kit-collar-v--over") && largeCrossover.includes("#f5d76e"), "the large preview shows the crossover v-neck and second trim colour");
const pairTrim = TeamKits.renderKitPair({
  ...arsenal,
  name: "Arsenal",
  kits: {
    home: advanced,
    away: { pattern: "solid", primary: "#111634", collar: "#d3212d", collarStyle: "v", cuff: "#ef0107", trimAccent: "#f5d76e", number: "#ffffff" },
  },
}, { size: 72 });
assert(pairTrim.includes("kit-collar-v--over") && pairTrim.includes("#f5d76e"), "small home and away kit cards show the crossover collar and second trim");
const kitCrest = TeamKits.renderSvg({
  kit: { ...advanced, crestLogo: "./images/custom-away-crest.png", makerLogo: "./images/maker.png" },
  view: "front",
  crest: "./images/premierleague/arsenal.png",
  size: 120,
});
assert(kitCrest.includes("./images/custom-away-crest.png") && !kitCrest.includes("./images/premierleague/arsenal.png"), "a kit crest replaces the club crest");
assert(kitCrest.includes('x="50"') && kitCrest.includes("./images/maker.png"), "maker logo sits opposite the crest");
const pairCrests = TeamKits.renderKitPair({
  ...arsenal,
  name: "Arsenal",
  logo: "./images/premierleague/arsenal.png",
  kits: {
    home: { ...advanced, crestLogo: "./images/home-crest.png" },
    away: { ...advanced, crestLogo: "./images/away-crest.png" },
  },
});
assert(pairCrests.includes("./images/home-crest.png") && pairCrests.includes("./images/away-crest.png"), "home and away kits can use different crests");

console.log(JSON.stringify({ ok: true, passed: 94 }, null, 2));
