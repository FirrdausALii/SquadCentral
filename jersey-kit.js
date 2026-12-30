/**
 * SquadCentral team kit helpers and layered SVG/canvas jersey renderer.
 * Kits live on the team record as compact colour, pattern, and asset-reference fields.
 * Uploaded PNG bytes stay in IndexedDB; team JSON stores only a short asset id or URL.
 */
(function (global) {
  const PATTERNS = ["solid", "stripes", "hoops", "halves", "sash", "tonal", "zigzag", "centre", "gradient"];
  const COLLAR_STYLES = ["round", "v", "polo"];
  const COLLAR_LABELS = {
    round: "Crew",
    v: "V-neck",
    polo: "Polo",
  };
  const PATTERN_LABELS = {
    solid: "Solid",
    stripes: "Stripes",
    hoops: "Hoops",
    halves: "Halves",
    sash: "Sash",
    tonal: "Tonal texture",
    zigzag: "Geometric / zigzag",
    geometric: "Geometric / zigzag",
    centre: "Centre stripe",
    gradient: "Gradient",
    vertical: "Stripes",
    horizontal: "Hoops",
    half: "Halves",
  };
  const STRIPE_PATTERNS = ["stripes", "hoops", "centre", "vertical", "horizontal"];
  const VIEWBOX = { w: 200, h: 220 };
  const UNIT = VIEWBOX.w / 80;
  const DEFAULT_STRIPE = 7;
  const ASSET_DB = "fc_kit_assets_v1";
  const ASSET_STORE = "images";
  const assetCache = new Map();
  let svgSeq = 0;
  let assetDbPromise = null;

  function clampByte(n) {
    return Math.max(0, Math.min(255, Math.round(n)));
  }

  function optionalHex(value) {
    const raw = String(value ?? "").trim().toLowerCase();
    if (!raw || raw === "none" || raw === "off") return "";
    const hex = raw.startsWith("#") ? raw : `#${raw}`;
    if (/^#[0-9a-f]{6}$/.test(hex)) return hex;
    if (/^#[0-9a-f]{3}$/.test(hex)) {
      return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
    }
    return "";
  }

  function normalizeCollarStyle(value) {
    const style = String(value ?? "").trim().toLowerCase();
    if (style === "v" || style === "v-neck" || style === "vneck") return "v";
    if (style === "polo") return "polo";
    if (style === "crew" || style === "round") return "round";
    return "round";
  }

  function normalizeHex(value, fallback = "#1e3a5f") {
    const raw = String(value ?? "").trim();
    const hex = raw.startsWith("#") ? raw : raw ? `#${raw}` : "";
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) return hex.toLowerCase();
    if (/^#[0-9a-fA-F]{3}$/.test(hex)) {
      return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`.toLowerCase();
    }
    if (fallback && fallback !== value && fallback !== raw) return normalizeHex(fallback, "#1e3a5f");
    return "#1e3a5f";
  }

  function hexToRgb(hex) {
    const h = normalizeHex(hex);
    return {
      r: parseInt(h.slice(1, 3), 16),
      g: parseInt(h.slice(3, 5), 16),
      b: parseInt(h.slice(5, 7), 16),
    };
  }

  function rgbToHex({ r, g, b }) {
    return `#${[r, g, b].map((n) => clampByte(n).toString(16).padStart(2, "0")).join("")}`;
  }

  function luminance(hex) {
    const { r, g, b } = hexToRgb(hex);
    const lin = [r, g, b].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }

  function contrastRatio(a, b) {
    const l1 = luminance(a);
    const l2 = luminance(b);
    const hi = Math.max(l1, l2);
    const lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function mixHex(a, b, t) {
    const A = hexToRgb(a);
    const B = hexToRgb(b);
    return rgbToHex({
      r: A.r + (B.r - A.r) * t,
      g: A.g + (B.g - A.g) * t,
      b: A.b + (B.b - A.b) * t,
    });
  }

  function readableOn(bg, preferred) {
    const want = preferred ? normalizeHex(preferred, "") : "";
    if (want && contrastRatio(want, bg) >= 3) return want;
    return contrastRatio("#ffffff", bg) >= contrastRatio("#111827", bg) ? "#ffffff" : "#111827";
  }

  function clampStripeWidth(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return DEFAULT_STRIPE;
    return Math.max(4, Math.min(16, Math.round(n)));
  }

  function clampCount(value, fallback = 3) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(1, Math.min(3, Math.round(n)));
  }

  function clampPatternScale(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 14;
    return Math.max(8, Math.min(28, Math.round(n)));
  }

  function clampPatternOpacity(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 0.85;
    return Math.max(0.15, Math.min(1, Math.round(n * 100) / 100));
  }

  function clampSponsorSize(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return 6.2;
    return Math.max(3.5, Math.min(11, Math.round(n * 10) / 10));
  }

  function clampPos(value, fallback) {
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(8, Math.min(92, Math.round(n)));
  }

  function patternUsesStripes(pattern) {
    return STRIPE_PATTERNS.includes(normalizePattern(pattern));
  }

  function patternUsesColour(pattern) {
    const p = normalizePattern(pattern);
    return Boolean(p) && p !== "solid";
  }

  function showFrontNumber(team, explicit) {
    if (typeof explicit === "boolean") return explicit;
    return isNationalTeam(team);
  }

  function kitBackgrounds(kit) {
    const backgrounds = [kit.primary];
    if (kit.pattern && kit.pattern !== "solid") backgrounds.push(kit.patternColor || kit.sleeve || kit.secondary);
    return backgrounds.filter(Boolean);
  }

  function readableOnKit(kit, preferred) {
    const backgrounds = kitBackgrounds(kit);
    const minContrast = (color) => Math.min(...backgrounds.map((bg) => contrastRatio(color, bg)));
    const want = preferred ? normalizeHex(preferred, "") : "";
    if (want && minContrast(want) >= 3) return want;
    return minContrast("#ffffff") >= minContrast("#111827") ? "#ffffff" : "#111827";
  }

  function numberOutline(color) {
    return luminance(color) > 0.55 ? "rgba(8,14,26,0.72)" : "rgba(255,255,255,0.82)";
  }

  function numberReadability(kit, preferred) {
    const resolved = kit?.primary ? kit : normalizeKit(kit);
    const backgrounds = kitBackgrounds(resolved);
    const want = preferred ? normalizeHex(preferred, "") : resolved.number;
    const ratio = want ? Math.min(...backgrounds.map((bg) => contrastRatio(want, bg))) : 0;
    const suggested = readableOnKit(resolved, want);
    return {
      ok: Boolean(want) && ratio >= 3,
      ratio,
      color: want,
      suggested,
      outline: numberOutline(suggested),
    };
  }

  function teamColors(team) {
    const colors = Array.isArray(team?.colors) ? team.colors.filter(Boolean) : [];
    const c1 = normalizeHex(colors[0], "#1e3a5f");
    const c2 = normalizeHex(colors[1], mixHex(c1, "#ffffff", 0.72));
    return [c1, c2];
  }

  function safeImageRef(value) {
    const raw = String(value ?? "").trim();
    if (!raw) return "";
    if (/^javascript:/i.test(raw) || /^data:/i.test(raw)) return "";
    if (/^https?:\/\//i.test(raw) || raw.startsWith("./") || raw.startsWith("images/") || raw.startsWith("/")) return raw;
    if (/^ka_[a-z0-9_]+$/i.test(raw)) return raw;
    return "";
  }

  function fallbackKit(team, side = "home") {
    const [c1, c2] = teamColors(team);
    const distinct = c1 !== c2;
    if (side === "away") {
      const primary = distinct && contrastRatio(c2, c1) >= 1.4 ? c2 : "#f4f7fb";
      const sleeve = c1;
      const collar = readableOn(primary, c1);
      return completeKit({
        pattern: "solid",
        primary,
        sleeve,
        collar,
        cuff: sleeve,
        hem: collar,
        patternColor: sleeve,
        stripeWidth: DEFAULT_STRIPE,
        number: readableOn(primary),
      });
    }
    const sleeve = distinct ? c2 : mixHex(c1, "#ffffff", 0.28);
    const collar = distinct ? c2 : readableOn(c1);
    return completeKit({
      pattern: "solid",
      primary: c1,
      sleeve,
      collar,
      cuff: sleeve,
      hem: collar,
      patternColor: sleeve,
      stripeWidth: DEFAULT_STRIPE,
      number: readableOn(c1),
    });
  }

  function normalizePattern(value) {
    const p = String(value ?? "").trim().toLowerCase();
    if (p === "stripes" || p === "vertical" || p === "vstripes") return "stripes";
    if (p === "hoops" || p === "horizontal" || p === "hstripes") return "hoops";
    if (p === "halves" || p === "half" || p === "half-and-half" || p === "halfhalf") return "halves";
    if (p === "diagonal" || p === "sash") return "sash";
    if (p === "tonal" || p === "texture" || p === "tonal-texture") return "tonal";
    if (p === "zigzag" || p === "geometric" || p === "geometric-zigzag" || p === "zig-zag") return "zigzag";
    if (p === "center" || p === "center-stripe" || p === "centre-stripe") return "centre";
    if (p === "gradient") return "gradient";
    return PATTERNS.includes(p) ? p : "solid";
  }

  function completeKit(kit) {
    const primary = normalizeHex(kit.primary, "#1e3a5f");
    const sleeve = normalizeHex(kit.sleeve ?? kit.secondary ?? kit.sleeveLeft, primary);
    const sleeveLeft = normalizeHex(kit.sleeveLeft ?? kit.leftSleeve, sleeve);
    const sleeveRight = normalizeHex(kit.sleeveRight ?? kit.rightSleeve, sleeve);
    const collar = normalizeHex(kit.collar ?? kit.trim, sleeve);
    const cuff = normalizeHex(kit.cuff, sleeve);
    const hem = normalizeHex(kit.hem ?? kit.hemColor, collar);
    const pattern = normalizePattern(kit.pattern);
    const patternColor = normalizeHex(kit.patternColor ?? kit.patternColour ?? kit.secondary, sleeve);
    const stripeWidth = clampStripeWidth(kit.stripeWidth);
    const number = readableOnKit({ pattern, primary, sleeve, secondary: sleeve, patternColor }, kit.number);
    const shoulderStripes = Boolean(kit.shoulderStripes ?? kit.shoulderStripe);
    return {
      pattern,
      primary,
      secondary: sleeve,
      sleeve,
      sleeveLeft,
      sleeveRight,
      trim: collar,
      collar,
      collarStyle: normalizeCollarStyle(kit.collarStyle ?? kit.collarType),
      cuff,
      hem,
      shoulder: optionalHex(kit.shoulder ?? kit.shoulderPanel ?? kit.shoulderColor),
      sidePanel: optionalHex(kit.sidePanel ?? kit.side ?? kit.sidePanelColor),
      shoulderStripes,
      shoulderStripeColor: normalizeHex(kit.shoulderStripeColor ?? kit.stripeColor, readableOn(sleeve, "#ffffff")),
      shoulderStripeCount: clampCount(kit.shoulderStripeCount ?? kit.stripeCount, 3),
      patternColor,
      patternScale: clampPatternScale(kit.patternScale),
      patternOpacity: clampPatternOpacity(kit.patternOpacity),
      stripeWidth,
      trimAccent: optionalHex(kit.trimAccent ?? kit.collarAccent ?? kit.secondTrim),
      crestLogo: safeImageRef(kit.crestLogo ?? kit.crestUrl ?? kit.crestId),
      number,
      sponsorText: String(kit.sponsorText ?? kit.sponsor ?? "").trim().slice(0, 22),
      sponsorLine2: String(kit.sponsorLine2 ?? kit.sponsorSub ?? "").trim().slice(0, 22),
      sponsorColor: normalizeHex(kit.sponsorColor, readableOn(primary)),
      sponsorSize: clampSponsorSize(kit.sponsorSize),
      sponsorX: clampPos(kit.sponsorX, 50),
      sponsorY: clampPos(kit.sponsorY, 48),
      sponsorLogo: safeImageRef(kit.sponsorLogo ?? kit.sponsorLogoUrl ?? kit.sponsorLogoId),
      makerLogo: safeImageRef(kit.makerLogo ?? kit.makerLogoUrl ?? kit.makerLogoId),
      imageUrl: safeImageRef(kit.imageUrl ?? kit.photoUrl),
      imageId: /^ka_[a-z0-9_]+$/i.test(String(kit.imageId ?? "").trim()) ? String(kit.imageId).trim() : "",
    };
  }

  function normalizeKit(raw, fallback) {
    const base = completeKit(fallback || fallbackKit(null, "home"));
    const src = raw && typeof raw === "object" ? raw : {};
    const sleeve = src.sleeve ?? src.secondary ?? src.secondaryColor ?? base.sleeve;
    return completeKit({
      pattern: src.pattern ?? base.pattern,
      primary: src.primary ?? src.body ?? src.primaryColor ?? base.primary,
      sleeve,
      sleeveLeft: src.sleeveLeft ?? src.leftSleeve ?? sleeve,
      sleeveRight: src.sleeveRight ?? src.rightSleeve ?? sleeve,
      collar: src.collar ?? src.trim ?? src.trimColor ?? base.collar,
      collarStyle: src.collarStyle ?? src.collarType ?? base.collarStyle ?? "round",
      cuff: src.cuff ?? src.cuffColor ?? sleeve,
      hem: src.hem ?? src.hemColor ?? base.hem,
      shoulder: src.shoulder ?? src.shoulderPanel ?? src.shoulderColor ?? "",
      sidePanel: src.sidePanel ?? src.sidePanelColor ?? "",
      shoulderStripes: src.shoulderStripes ?? src.shoulderStripe ?? base.shoulderStripes,
      shoulderStripeColor: src.shoulderStripeColor ?? src.stripeColor ?? base.shoulderStripeColor,
      shoulderStripeCount: src.shoulderStripeCount ?? src.stripeCount ?? base.shoulderStripeCount,
      patternColor: src.patternColor ?? src.patternColour ?? sleeve,
      patternScale: src.patternScale ?? base.patternScale,
      patternOpacity: src.patternOpacity ?? base.patternOpacity,
      stripeWidth: src.stripeWidth ?? base.stripeWidth,
      trimAccent: src.trimAccent ?? src.collarAccent ?? src.secondTrim ?? "",
      crestLogo: src.crestLogo ?? src.crestUrl ?? src.crestId ?? "",
      number: src.number ?? src.numberColor ?? base.number,
      sponsorText: src.sponsorText ?? src.sponsor ?? "",
      sponsorLine2: src.sponsorLine2 ?? src.sponsorSub ?? "",
      sponsorColor: src.sponsorColor ?? base.sponsorColor,
      sponsorSize: src.sponsorSize ?? base.sponsorSize,
      sponsorX: src.sponsorX ?? base.sponsorX,
      sponsorY: src.sponsorY ?? base.sponsorY,
      sponsorLogo: src.sponsorLogo ?? src.sponsorLogoUrl ?? src.sponsorLogoId ?? "",
      makerLogo: src.makerLogo ?? src.makerLogoUrl ?? src.makerLogoId ?? "",
      imageUrl: src.imageUrl ?? src.photoUrl ?? "",
      imageId: src.imageId ?? "",
    });
  }

  function resolveKit(team, side = "home") {
    const kitSide = side === "away" ? "away" : "home";
    const fallback = fallbackKit(team, kitSide);
    const stored = team?.kits?.[kitSide];
    return stored ? normalizeKit(stored, fallback) : fallback;
  }

  function kitsEqual(a, b) {
    const left = normalizeKit(a);
    const right = normalizeKit(b);
    return JSON.stringify(left) === JSON.stringify(right);
  }

  function serializeKits(kits, team) {
    if (!kits || typeof kits !== "object") return null;
    const home = normalizeKit(kits.home, fallbackKit(team, "home"));
    const away = normalizeKit(kits.away, fallbackKit(team, "away"));
    if (kitsEqual(home, fallbackKit(team, "home")) && kitsEqual(away, fallbackKit(team, "away"))) {
      return null;
    }
    return { home, away };
  }

  function normalizeTeamKits(team) {
    if (!team || typeof team !== "object") return team;
    const next = { ...team };
    const stored = serializeKits(next.kits, next);
    if (stored) next.kits = stored;
    else delete next.kits;
    return next;
  }

  function escapeXml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function isNationalTeam(team) {
    return String(team?.leagueId ?? "") === "worldcup";
  }

  function publicView(team) {
    return isNationalTeam(team) ? "front" : "back";
  }

  function playerKitName(name) {
    const clean = String(name ?? "")
      .replace(/\s*\(C\)\s*$/i, "")
      .trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length < 2) return clean;
    const particle = /^(le|la|de|da|do|dos|van|von|di|del|della|bin|al)$/i;
    if (parts.length >= 3 && particle.test(parts[parts.length - 2])) {
      return `${parts[parts.length - 2]} ${parts[parts.length - 1]}`;
    }
    return parts[parts.length - 1];
  }

  const PATHS = {
    body: "M74 14 Q100 24 126 14 L150 23 Q147 52 155 74 Q148 110 152 150 L155 204 Q100 214 45 204 L48 150 Q52 110 45 74 Q53 52 50 23 Z",
    sleeveL: "M74 14 L50 23 Q34 30 27 46 L8 90 L40 104 L48 78 Q50 40 74 14 Z",
    sleeveR: "M126 14 L150 23 Q166 30 173 46 L192 90 L160 104 L152 78 Q150 40 126 14 Z",
    cuffs: "M11 83 L43 97 L40 104 L8 90 Z M189 83 L157 97 L160 104 L192 90 Z",
    hem: "M45 198 Q100 208 155 198 L155 204 Q100 214 45 204 Z",
    neck: "M74 14 Q100 8 126 14 Q120 34 100 34 Q80 34 74 14 Z",
    collar: "M74 14 Q80 34 100 34 Q120 34 126 14",
    neckBack: "M74 14 Q100 10 126 14 Q118 26 100 26 Q82 26 74 14 Z",
    collarBack: "M74 14 Q82 26 100 26 Q118 26 126 14",
    neckV: "M74 14 Q100 8 126 14 L101 48 L99 48 Z",
    collarV: "M74 14 L100 50 L126 14",
    collarVLeft: "M74 14 L101 51",
    collarVRight: "M126 14 L91 56",
    cuffAccentL: "M9.5 86.5 L41.5 100.5",
    cuffAccentR: "M190.5 86.5 L158.5 100.5",
    neckPolo: "M74 14 Q100 8 126 14 Q120 32 100 32 Q80 32 74 14 Z",
    collarPolo: "M74 14 Q80 32 100 32 Q120 32 126 14",
    placket: "M96 32 L104 32 L104 68 L96 68 Z",
    stripeL1: "M71 17 L51 24.8 Q36 31.5 29.3 46.8 L12.5 84.5",
    stripeL2: "M71 21.5 L52.5 28.8 Q40 34.5 33.8 48.8 L17 86.3",
    stripeR1: "M129 17 L149 24.8 Q164 31.5 170.7 46.8 L187.5 84.5",
    stripeR2: "M129 21.5 L147.5 28.8 Q160 34.5 166.2 48.8 L183 86.3",
    foldL: "M50 23 Q62 48 48 78",
    foldR: "M150 23 Q138 48 152 78",
  };

  function collarPaths(style, view) {
    if (view === "back") return { neck: PATHS.neckBack, collar: PATHS.collarBack, placket: "", stroke: true };
    if (style === "v") {
      return {
        neck: PATHS.neckV,
        collar: PATHS.collarV,
        collarLeft: PATHS.collarVLeft,
        collarRight: PATHS.collarVRight,
        placket: "",
        stroke: true,
        crossover: true,
      };
    }
    if (style === "polo") return { neck: PATHS.neckPolo, collar: PATHS.collarPolo, placket: PATHS.placket, stroke: true };
    return { neck: PATHS.neck, collar: PATHS.collar, placket: "", stroke: true };
  }

  function shadeMarkup(id) {
    return `<linearGradient id="shade-${id}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".25" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".07"/><stop offset=".75" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>`;
  }

  function shoulderStripeMarkup(kit) {
    if (!kit.shoulderStripes) return "";
    const count = clampCount(kit.shoulderStripeCount, 3);
    const paths = [PATHS.stripeL1, PATHS.stripeR1];
    if (count >= 2) paths.push(PATHS.stripeL2, PATHS.stripeR2);
    return `<g class="kit-shoulder-stripes" fill="none" stroke="${kit.shoulderStripeColor}" stroke-width="2">${paths.map((d) => `<path d="${d}"/>`).join("")}</g>`;
  }

  function sleeveMarkup(kit) {
    return `<path d="${PATHS.sleeveL}" fill="${kit.sleeveLeft || kit.sleeve}"/>
        <path d="${PATHS.sleeveR}" fill="${kit.sleeveRight || kit.sleeve}"/>
        <path d="${PATHS.cuffs}" fill="${kit.cuff}"/>
        ${kit.trimAccent ? `<path class="kit-trim-accent" d="${PATHS.cuffAccentL}" fill="none" stroke="${kit.trimAccent}" stroke-width="1.8" stroke-linecap="round"/><path class="kit-trim-accent" d="${PATHS.cuffAccentR}" fill="none" stroke="${kit.trimAccent}" stroke-width="1.8" stroke-linecap="round"/>` : ""}`;
  }

  function trimAccentStroke(d, kit, { cap = "round", width = 1.8 } = {}) {
    if (!kit.trimAccent) return "";
    return `<path class="kit-trim-accent" d="${d}" fill="none" stroke="${kit.trimAccent}" stroke-width="${width}" stroke-linecap="${cap}" stroke-linejoin="round"/>`;
  }

  function collarMarkup(kit, view) {
    if (view !== "back" && kit.collarStyle === "v") {
      const left = PATHS.collarVLeft;
      const right = PATHS.collarVRight;
      return `<path d="${PATHS.neckV}" fill="#000" fill-opacity=".45"/>
        <path class="kit-collar-v kit-collar-v--under" d="${left}" fill="none" stroke="${kit.collar}" stroke-width="6" stroke-linecap="butt"/>
        ${trimAccentStroke(left, kit, { cap: "butt" })}
        <path d="${right}" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="7.2" stroke-linecap="butt"/>
        <path class="kit-collar-v kit-collar-v--over" d="${right}" fill="none" stroke="${kit.collar}" stroke-width="6" stroke-linecap="butt"/>
        ${trimAccentStroke(right, kit, { cap: "butt" })}
        <path d="${PATHS.hem}" fill="${kit.hem}"/>`;
    }
    const paths = collarPaths(kit.collarStyle, view);
    const placket = paths.placket ? `<path d="${paths.placket}" fill="${kit.collar}"/>` : "";
    const accent = trimAccentStroke(paths.collar, kit);
    return `<path d="${paths.neck}" fill="#000" fill-opacity=".45"/>
        <path d="${paths.collar}" fill="none" stroke="${kit.collar}" stroke-width="5" stroke-linejoin="round"/>
        ${accent}
        ${placket}
        <path d="${PATHS.hem}" fill="${kit.hem}"/>`;
  }

  function patternMarkup(kit, id) {
    const { pattern, primary, patternColor, stripeWidth } = kit;
    const pc = patternColor || kit.sleeve;
    const sw = clampStripeWidth(stripeWidth) * UNIT;
    const W = VIEWBOX.w;
    const H = VIEWBOX.h;
    if (pattern === "stripes") {
      const bars = [];
      for (let x = 0, i = 0; x < W; x += sw, i++) {
        bars.push(`<rect x="${x}" y="0" width="${sw}" height="${H}" fill="${i % 2 ? pc : primary}"/>`);
      }
      return { defs: "", fill: bars.join("") };
    }
    if (pattern === "hoops") {
      const bars = [];
      for (let y = 0, i = 0; y < H; y += sw, i++) {
        bars.push(`<rect x="0" y="${y}" width="${W}" height="${sw}" fill="${i % 2 ? pc : primary}"/>`);
      }
      return { defs: "", fill: bars.join("") };
    }
    if (pattern === "halves") {
      return {
        defs: "",
        fill: `<rect x="0" y="0" width="${W / 2}" height="${H}" fill="${primary}"/><rect x="${W / 2}" y="0" width="${W / 2}" height="${H}" fill="${pc}"/>`,
      };
    }
    if (pattern === "sash") {
      return {
        defs: "",
        fill: `<rect x="0" y="0" width="${W}" height="${H}" fill="${primary}"/><polygon points="60,0 100,0 145,220 105,220" fill="${pc}"/>`,
      };
    }
    if (pattern === "centre") {
      const x = W / 2 - sw / 2;
      return {
        defs: "",
        fill: `<rect x="0" y="0" width="${W}" height="${H}" fill="${primary}"/><rect x="${x}" y="0" width="${sw}" height="${H}" fill="${pc}"/>`,
      };
    }
    if (pattern === "gradient") {
      return {
        defs: `<linearGradient id="grad-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${primary}"/><stop offset="100%" stop-color="${pc}"/></linearGradient>`,
        fill: `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#grad-${id})"/>`,
      };
    }
    if (pattern === "tonal") {
      const tone = mixHex(primary, pc, 0.28);
      return {
        defs: `<pattern id="tonal-${id}" width="15" height="15" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><rect width="15" height="15" fill="${primary}"/><path d="M0 0H15" stroke="${tone}" stroke-width="2.4" opacity="0.55"/></pattern>`,
        fill: `<rect x="0" y="0" width="${W}" height="${H}" fill="${primary}"/><rect x="0" y="0" width="${W}" height="${H}" fill="url(#tonal-${id})"/>`,
      };
    }
    if (pattern === "zigzag") {
      const scale = clampPatternScale(kit.patternScale);
      const opacity = clampPatternOpacity(kit.patternOpacity);
      const mid = scale / 2;
      const q = scale / 4;
      return {
        defs: `<pattern id="zigzag-${id}" width="${scale}" height="${scale}" patternUnits="userSpaceOnUse"><rect width="${scale}" height="${scale}" fill="${primary}"/><path d="M0 ${q} L${q} 0 L${mid} ${q} L${scale - q} 0 L${scale} ${q}" fill="none" stroke="${pc}" stroke-width="${Math.max(1.2, scale * 0.12)}" opacity="${opacity}"/><path d="M0 ${scale - q} L${q} ${mid} L${mid} ${scale - q} L${scale - q} ${mid} L${scale} ${scale - q}" fill="none" stroke="${pc}" stroke-width="${Math.max(1.2, scale * 0.12)}" opacity="${opacity}"/><path d="M${mid} ${q} L${mid + q * 0.45} ${mid} L${mid} ${scale - q} L${mid - q * 0.45} ${mid} Z" fill="${pc}" opacity="${Math.min(1, opacity * 0.85)}"/></pattern>`,
        fill: `<rect x="0" y="0" width="${W}" height="${H}" fill="${primary}"/><rect x="0" y="0" width="${W}" height="${H}" fill="url(#zigzag-${id})"/>`,
      };
    }
    return { defs: "", fill: `<rect x="0" y="0" width="${W}" height="${H}" fill="${primary}"/>` };
  }

  function numberMarkup(kit, number, { view = "front", name = "", showNumber = true } = {}) {
    const num = String(number ?? "").trim();
    const showNum = showNumber && num && num !== "—";
    const outline = numberOutline(kit.number);
    if (view === "back") {
      const label = String(name ?? "").trim().slice(0, 12).toUpperCase();
      return `
        ${label ? `<text x="100" y="78" text-anchor="middle" dominant-baseline="central" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="800" letter-spacing="1.2" fill="${kit.number}" stroke="${outline}" stroke-width="1.6" paint-order="stroke">${escapeXml(label)}</text>` : ""}
        ${showNum ? `<text x="100" y="128" text-anchor="middle" dominant-baseline="central" font-family="Inter, Arial, sans-serif" font-size="${num.length > 1 ? 46 : 52}" font-weight="800" fill="${kit.number}" stroke="${outline}" stroke-width="2.6" paint-order="stroke">${escapeXml(num)}</text>` : ""}
      `;
    }
    if (!showNum) return "";
    return `<text x="100" y="132" text-anchor="middle" dominant-baseline="central" font-family="Inter, Arial, sans-serif" font-size="${num.length > 1 ? 38 : 44}" font-weight="800" fill="${kit.number}" stroke="${outline}" stroke-width="2.2" paint-order="stroke">${escapeXml(num)}</text>`;
  }

  function resolvedAssetSrc(ref) {
    const value = String(ref ?? "").trim();
    if (!value) return "";
    if (assetCache.has(value)) return assetCache.get(value);
    if (/^ka_/i.test(value)) return "";
    return safeImageRef(value);
  }

  function kitPhotoSrc(kit) {
    return resolvedAssetSrc(kit.imageUrl) || resolvedAssetSrc(kit.imageId);
  }

  function crestMarkup(crest) {
    const href = String(crest ?? "").trim();
    if (!href) return "";
    return `<image href="${escapeXml(href)}" x="128" y="62" width="22" height="22" preserveAspectRatio="xMidYMid meet"/>`;
  }

  function sponsorLines(kit) {
    const raw = String(kit.sponsorText ?? "").trim();
    const parts = raw.split(/\s*[|\n]\s*/);
    const line1 = (parts[0] || "").trim();
    const line2 = String(kit.sponsorLine2 || parts[1] || "").trim();
    return [line1, line2];
  }

  function fitSponsorFont(text, preferred, maxWidth = 80) {
    const chars = Math.max(1, [...String(text)].length);
    const fitted = maxWidth / (chars * 0.62);
    return Math.max(8, Math.min(preferred, fitted));
  }

  function sponsorTextNode(text, x, y, fontSize, fill, weight) {
    const estimated = [...String(text)].length * fontSize * 0.62;
    const fit = estimated > 80 ? ` textLength="80" lengthAdjust="spacingAndGlyphs"` : "";
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="Inter, Arial, sans-serif" font-size="${fontSize.toFixed(1)}" font-weight="${weight}" letter-spacing="0.3" fill="${fill}" stroke="${numberOutline(fill)}" stroke-width="0.7" paint-order="stroke"${fit}>${escapeXml(text)}</text>`;
  }

  function sponsorMarkup(kit, view) {
    if (view !== "front") return "";
    const x = kit.sponsorX === 50 ? 100 : (kit.sponsorX / 100) * VIEWBOX.w;
    const y = kit.sponsorY === 48 || kit.sponsorY === 46 ? 105 : (kit.sponsorY / 100) * VIEWBOX.h;
    const logo = resolvedAssetSrc(kit.sponsorLogo);
    if (logo) {
      const size = Math.min(80, Math.max(16, kit.sponsorSize * UNIT * 1.7));
      return `<image href="${escapeXml(logo)}" x="${(x - size / 2).toFixed(1)}" y="${(y - size / 2).toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" preserveAspectRatio="xMidYMid meet"/>`;
    }
    const [line1, line2] = sponsorLines(kit);
    if (!line1 && !line2) return "";
    const mainSize = fitSponsorFont(line1 || line2, Math.max(20, kit.sponsorSize * UNIT));
    const subSize = fitSponsorFont(line2, Math.max(11, mainSize * 0.52));
    if (line1 && line2) {
      return `${sponsorTextNode(line1, x, y - 6, mainSize, kit.sponsorColor, 800)}${sponsorTextNode(line2, x, y + 10, subSize, kit.sponsorColor, 700)}`;
    }
    return sponsorTextNode(line1 || line2, x, y, mainSize, kit.sponsorColor, 800);
  }

  function makerMarkup(kit, view) {
    if (view !== "front") return "";
    const href = resolvedAssetSrc(kit.makerLogo);
    if (!href) return "";
    return `<image href="${escapeXml(href)}" x="50" y="62" width="22" height="22" preserveAspectRatio="xMidYMid meet"/>`;
  }

  function renderPhoto(kit, { size = 40, className = "", title = "" } = {}) {
    const src = kitPhotoSrc(kit);
    if (!src) return "";
    const w = Number(size) || 40;
    const h = Math.round(w * (VIEWBOX.h / VIEWBOX.w));
    return `<img class="team-jersey team-jersey--photo${className ? ` ${className}` : ""}" src="${escapeXml(src)}" width="${w}" height="${h}" alt="${escapeXml(title || "Team kit")}" />`;
  }

  function renderSvg({
    team = null,
    kit = null,
    side = "home",
    number = "",
    name = "",
    size = 40,
    className = "",
    title = "",
    view = "front",
    crest = "",
    showCrest = true,
    showFrontNumber: frontNumberFlag,
    detail = "full",
  } = {}) {
    const resolved = kit ? normalizeKit(kit, fallbackKit(team, side)) : resolveKit(team, side);
    const facing = view === "back" ? "back" : "front";
    const simple = detail === "simple";
    const w = Number(size) || 40;
    const h = Math.round(w * (VIEWBOX.h / VIEWBOX.w));
    const num = String(number ?? "").trim();
    const frontNumber = facing === "front" && showFrontNumber(team, frontNumberFlag);
    const showNum = Boolean(num && num !== "—" && (facing === "back" || frontNumber));
    const label =
      title ||
      (facing === "back"
        ? `${name || "Player"} ${showNum ? num : ""}`.trim() || "Team kit back"
        : showNum
          ? `Shirt ${num}`
          : "Team kit");
    const photo = renderPhoto(resolved, { size: w, className, title: label });
    if (photo) return photo;
    const id = `jk${++svgSeq}`;
    const crestHref = facing === "front" && showCrest !== false ? resolvedAssetSrc(resolved.crestLogo) || crest || "" : "";
    const pattern = patternMarkup(resolved, id);
    const gradientDef = pattern.defs || "";
    const patterned = resolved.pattern && resolved.pattern !== "solid";
    const shadeDef = simple ? "" : shadeMarkup(id);
    const shadeFill = simple
      ? ""
      : `<path fill="url(#shade-${id})" d="${PATHS.body}"/>
      <g fill="none" stroke="#000" stroke-opacity=".18" stroke-width="1.5"><path d="${PATHS.foldL}"/><path d="${PATHS.foldR}"/></g>`;
    return `<svg class="team-jersey${simple ? " team-jersey--simple" : ""}${className ? ` ${className}` : ""}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEWBOX.w} ${VIEWBOX.h}" width="${w}" height="${h}" role="img" aria-label="${escapeXml(label)}" focusable="false">
      <defs><clipPath id="body-${id}"><path d="${PATHS.body}"/></clipPath>${gradientDef}${shadeDef}</defs>
      ${sleeveMarkup(resolved)}
      <path id="body-${id}-shape" d="${PATHS.body}" fill="${resolved.primary}"/>
      ${patterned ? `<g clip-path="url(#body-${id})">${pattern.fill}</g>` : ""}
      ${simple ? "" : shoulderStripeMarkup(resolved)}
      ${collarMarkup(resolved, facing)}
      ${shadeFill}
      ${sponsorMarkup(resolved, facing)}
      ${makerMarkup(resolved, facing)}
      ${crestMarkup(crestHref)}
      ${numberMarkup(resolved, number, { view: facing, name, showNumber: facing === "back" || frontNumber })}
    </svg>`;
  }

  function renderKitPair(team, { size = 80, crest = "" } = {}) {
    const logo = String(crest || team?.logo || "").trim();
    const homeKit = resolveKit(team, "home");
    const awayKit = resolveKit(team, "away");
    const home = renderSvg({
      team,
      side: "home",
      view: "front",
      size,
      crest: resolvedAssetSrc(homeKit.crestLogo) || logo,
      title: `${team?.name || "Team"} home kit`,
      detail: "full",
    });
    const away = renderSvg({
      team,
      side: "away",
      view: "front",
      size,
      crest: resolvedAssetSrc(awayKit.crestLogo) || logo,
      title: `${team?.name || "Team"} away kit`,
      detail: "full",
    });
    return `<section class="team-kits-card" aria-label="Kits">
      <h3 class="team-kits-card__title">Kits</h3>
      <div class="team-kit-pair">
        <figure class="team-kit-pair__item">${home}<figcaption>Home kit</figcaption></figure>
        <figure class="team-kit-pair__item">${away}<figcaption>Away kit</figcaption></figure>
      </div>
    </section>`;
  }

  function applySvgPath(ctx, d, box) {
    const tokens = String(d).match(/[MmLlCcSsHhVvZz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
    let i = 0;
    let cx = 0;
    let cy = 0;
    let sx = 0;
    let sy = 0;
    let cmd = "";
    const map = (x, y) => [box.x + x * box.sx, box.y + y * box.sy];
    const num = () => Number(tokens[i++]);
    ctx.beginPath();
    while (i < tokens.length) {
      if (/^[A-Za-z]$/.test(tokens[i])) cmd = tokens[i++];
      const rel = cmd === cmd.toLowerCase();
      const C = cmd.toUpperCase();
      if (C === "M") {
        const x = num() + (rel ? cx : 0);
        const y = num() + (rel ? cy : 0);
        const [px, py] = map(x, y);
        ctx.moveTo(px, py);
        cx = x;
        cy = y;
        sx = x;
        sy = y;
        cmd = rel ? "l" : "L";
      } else if (C === "L") {
        const x = num() + (rel ? cx : 0);
        const y = num() + (rel ? cy : 0);
        const [px, py] = map(x, y);
        ctx.lineTo(px, py);
        cx = x;
        cy = y;
      } else if (C === "C") {
        const x1 = num() + (rel ? cx : 0);
        const y1 = num() + (rel ? cy : 0);
        const x2 = num() + (rel ? cx : 0);
        const y2 = num() + (rel ? cy : 0);
        const x = num() + (rel ? cx : 0);
        const y = num() + (rel ? cy : 0);
        ctx.bezierCurveTo(...map(x1, y1), ...map(x2, y2), ...map(x, y));
        cx = x;
        cy = y;
      } else if (C === "Q") {
        const x1 = num() + (rel ? cx : 0);
        const y1 = num() + (rel ? cy : 0);
        const x = num() + (rel ? cx : 0);
        const y = num() + (rel ? cy : 0);
        ctx.quadraticCurveTo(...map(x1, y1), ...map(x, y));
        cx = x;
        cy = y;
      } else if (C === "Z") {
        ctx.closePath();
        cx = sx;
        cy = sy;
      } else {
        break;
      }
    }
  }

  function jerseyPath(ctx, x, y, w, h) {
    applySvgPath(ctx, PATHS.body, { x, y, sx: w / VIEWBOX.w, sy: h / VIEWBOX.h });
  }

  function fillPath(ctx, d, box) {
    applySvgPath(ctx, d, box);
    ctx.fill();
  }

  function strokePath(ctx, d, box) {
    applySvgPath(ctx, d, box);
    ctx.stroke();
  }

  function drawJersey(ctx, cx, cy, kit, number, size = 40, options = {}) {
    if (!ctx) return;
    const resolved = normalizeKit(kit);
    const w = Number(size) || 40;
    const h = w * (VIEWBOX.h / VIEWBOX.w);
    const x = cx - w / 2;
    const y = cy - h / 2;
    const box = { x, y, sx: w / VIEWBOX.w, sy: h / VIEWBOX.h };
    const view = options.view === "back" ? "back" : "front";
    const simple = options.simple === true || options.detail === "simple";
    const frontNumber = view === "front" && showFrontNumber(options.team, options.showFrontNumber);
    const photoSrc = kitPhotoSrc(resolved);
    if (photoSrc && typeof Image !== "undefined") {
      const img = options.photoImage;
      if (img && img.complete) {
        ctx.drawImage(img, x, y, w, h);
        return;
      }
    }
    const pc = resolved.patternColor || resolved.sleeve;
    const sw = clampStripeWidth(resolved.stripeWidth) * UNIT;
    const stripePxX = sw * box.sx;
    const stripePxY = sw * box.sy;

    ctx.save();
    ctx.fillStyle = resolved.sleeveLeft || resolved.sleeve;
    fillPath(ctx, PATHS.sleeveL, box);
    ctx.fillStyle = resolved.sleeveRight || resolved.sleeve;
    fillPath(ctx, PATHS.sleeveR, box);
    ctx.fillStyle = resolved.cuff;
    fillPath(ctx, PATHS.cuffs, box);
    if (resolved.trimAccent) {
      ctx.strokeStyle = resolved.trimAccent;
      ctx.lineWidth = Math.max(1, 1.8 * box.sx);
      ctx.lineCap = "round";
      strokePath(ctx, PATHS.cuffAccentL, box);
      strokePath(ctx, PATHS.cuffAccentR, box);
    }
    ctx.restore();

    ctx.save();
    jerseyPath(ctx, x, y, w, h);
    ctx.clip();
    if (resolved.pattern === "stripes") {
      for (let i = 0, px = x; px < x + w; px += stripePxX, i++) {
        ctx.fillStyle = i % 2 ? pc : resolved.primary;
        ctx.fillRect(px, y, stripePxX + 0.5, h);
      }
    } else if (resolved.pattern === "hoops") {
      for (let i = 0, py = y; py < y + h; py += stripePxY, i++) {
        ctx.fillStyle = i % 2 ? pc : resolved.primary;
        ctx.fillRect(x, py, w, stripePxY + 0.5);
      }
    } else if (resolved.pattern === "halves") {
      ctx.fillStyle = resolved.primary;
      ctx.fillRect(x, y, w / 2, h);
      ctx.fillStyle = pc;
      ctx.fillRect(x + w / 2, y, w / 2, h);
    } else if (resolved.pattern === "sash") {
      ctx.fillStyle = resolved.primary;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = pc;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.3, y);
      ctx.lineTo(x + w * 0.5, y);
      ctx.lineTo(x + w * 0.725, y + h);
      ctx.lineTo(x + w * 0.525, y + h);
      ctx.closePath();
      ctx.fill();
    } else if (resolved.pattern === "centre") {
      ctx.fillStyle = resolved.primary;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = pc;
      ctx.fillRect(cx - stripePxX / 2, y, stripePxX, h);
    } else if (resolved.pattern === "zigzag") {
      ctx.fillStyle = resolved.primary;
      ctx.fillRect(x, y, w, h);
      const scale = clampPatternScale(resolved.patternScale) * box.sx;
      ctx.strokeStyle = pc;
      ctx.fillStyle = pc;
      ctx.globalAlpha = clampPatternOpacity(resolved.patternOpacity);
      ctx.lineWidth = Math.max(1, scale * 0.12);
      for (let row = -1; row * scale < h + scale; row++) {
        for (let col = -1; col * scale < w + scale; col++) {
          const ox = x + col * scale;
          const oy = y + row * scale;
          ctx.beginPath();
          ctx.moveTo(ox, oy + scale * 0.25);
          ctx.lineTo(ox + scale * 0.25, oy);
          ctx.lineTo(ox + scale * 0.5, oy + scale * 0.25);
          ctx.lineTo(ox + scale * 0.75, oy);
          ctx.lineTo(ox + scale, oy + scale * 0.25);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(ox, oy + scale * 0.75);
          ctx.lineTo(ox + scale * 0.25, oy + scale * 0.5);
          ctx.lineTo(ox + scale * 0.5, oy + scale * 0.75);
          ctx.lineTo(ox + scale * 0.75, oy + scale * 0.5);
          ctx.lineTo(ox + scale, oy + scale * 0.75);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    } else if (resolved.pattern === "gradient" || resolved.pattern === "tonal") {
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, resolved.primary);
      grad.addColorStop(1, resolved.pattern === "tonal" ? mixHex(resolved.primary, pc, 0.28) : pc);
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);
    } else {
      ctx.fillStyle = resolved.primary;
      ctx.fillRect(x, y, w, h);
    }
    if (!simple) {
      const shade = ctx.createLinearGradient(x, y, x + w, y);
      shade.addColorStop(0, "rgba(0,0,0,0.22)");
      shade.addColorStop(0.25, "rgba(0,0,0,0)");
      shade.addColorStop(0.5, "rgba(255,255,255,0.07)");
      shade.addColorStop(0.75, "rgba(0,0,0,0)");
      shade.addColorStop(1, "rgba(0,0,0,0.22)");
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, w, h);
    }
    ctx.restore();

    ctx.save();
    if (!simple && resolved.shoulderStripes) {
      ctx.strokeStyle = resolved.shoulderStripeColor;
      ctx.lineWidth = Math.max(1, 2 * box.sx);
      ctx.lineCap = "round";
      const count = clampCount(resolved.shoulderStripeCount, 3);
      strokePath(ctx, PATHS.stripeL1, box);
      strokePath(ctx, PATHS.stripeR1, box);
      if (count >= 2) {
        strokePath(ctx, PATHS.stripeL2, box);
        strokePath(ctx, PATHS.stripeR2, box);
      }
    }
    const collar = collarPaths(resolved.collarStyle, view);
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    fillPath(ctx, collar.neck, box);
    if (collar.crossover) {
      ctx.lineCap = "butt";
      ctx.lineJoin = "miter";
      ctx.strokeStyle = resolved.collar;
      ctx.lineWidth = Math.max(1.5, 6 * box.sx);
      strokePath(ctx, collar.collarLeft, box);
      if (resolved.trimAccent) {
        ctx.strokeStyle = resolved.trimAccent;
        ctx.lineWidth = Math.max(1, 1.8 * box.sx);
        strokePath(ctx, collar.collarLeft, box);
      }
      ctx.strokeStyle = "rgba(0,0,0,0.28)";
      ctx.lineWidth = Math.max(1.5, 7.2 * box.sx);
      strokePath(ctx, collar.collarRight, box);
      ctx.strokeStyle = resolved.collar;
      ctx.lineWidth = Math.max(1.5, 6 * box.sx);
      strokePath(ctx, collar.collarRight, box);
      if (resolved.trimAccent) {
        ctx.strokeStyle = resolved.trimAccent;
        ctx.lineWidth = Math.max(1, 1.8 * box.sx);
        strokePath(ctx, collar.collarRight, box);
      }
    } else {
      ctx.strokeStyle = resolved.collar;
      ctx.lineWidth = Math.max(1.5, 5 * box.sx);
      ctx.lineJoin = "round";
      strokePath(ctx, collar.collar, box);
      if (resolved.trimAccent) {
        ctx.strokeStyle = resolved.trimAccent;
        ctx.lineWidth = Math.max(1, 1.8 * box.sx);
        strokePath(ctx, collar.collar, box);
      }
    }
    if (collar.placket) {
      ctx.fillStyle = resolved.collar;
      fillPath(ctx, collar.placket, box);
    }
    ctx.fillStyle = resolved.hem;
    fillPath(ctx, PATHS.hem, box);
    if (!simple) {
      ctx.strokeStyle = "rgba(0,0,0,0.18)";
      ctx.lineWidth = Math.max(1, 1.5 * box.sx);
      strokePath(ctx, PATHS.foldL, box);
      strokePath(ctx, PATHS.foldR, box);
    }
    ctx.restore();

    ctx.save();
    if (view === "front" && !resolved.sponsorLogo) {
      const [line1, line2] = sponsorLines(resolved);
      if (line1 || line2) {
        const sx = resolved.sponsorX === 50 ? 100 : (resolved.sponsorX / 100) * VIEWBOX.w;
        const sy = resolved.sponsorY === 48 || resolved.sponsorY === 46 ? 105 : (resolved.sponsorY / 100) * VIEWBOX.h;
        const mainSize = fitSponsorFont(line1 || line2, Math.max(20, resolved.sponsorSize * UNIT));
        const subSize = fitSponsorFont(line2, Math.max(11, mainSize * 0.52));
        ctx.fillStyle = resolved.sponsorColor;
        ctx.strokeStyle = numberOutline(resolved.sponsorColor);
        ctx.lineWidth = Math.max(0.6, w * 0.012);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const drawLine = (text, py, fontSize, weight) => {
          ctx.font = `${weight} ${Math.max(6, w * (fontSize / VIEWBOX.w))}px Inter, Arial, sans-serif`;
          ctx.strokeText(text, x + sx * box.sx, y + py * box.sy, 80 * box.sx);
          ctx.fillText(text, x + sx * box.sx, y + py * box.sy, 80 * box.sx);
        };
        if (line1 && line2) {
          drawLine(line1, sy - 6, mainSize, 800);
          drawLine(line2, sy + 10, subSize, 700);
        } else {
          drawLine(line1 || line2, sy, mainSize, 800);
        }
      }
    }
    const num = String(number ?? "").trim();
    const outline = numberOutline(resolved.number);
    if (view === "back" && options.name) {
      ctx.fillStyle = resolved.number;
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1, w * 0.03);
      ctx.font = `800 ${Math.round(w * 0.12)}px Inter, Arial, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.strokeText(String(options.name).slice(0, 12).toUpperCase(), cx, cy - h * 0.12);
      ctx.fillText(String(options.name).slice(0, 12).toUpperCase(), cx, cy - h * 0.12);
    }
    if (num && num !== "—" && (view === "back" || frontNumber)) {
      ctx.fillStyle = resolved.number;
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, w * 0.045);
      ctx.font = `800 ${Math.round(w * (view === "back" ? 0.34 : num.length > 1 ? 0.28 : 0.34))}px Inter, Arial, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const ny = view === "back" ? cy + h * 0.12 : cy + h * 0.08;
      ctx.strokeText(num, cx, ny);
      ctx.fillText(num, cx, ny);
    }
    ctx.restore();
  }

  function openAssetDb() {
    if (assetDbPromise) return assetDbPromise;
    assetDbPromise = new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = global.indexedDB.open(ASSET_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(ASSET_STORE)) db.createObjectStore(ASSET_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("kit asset db failed"));
    });
    return assetDbPromise;
  }

  function blobToObjectUrl(blob) {
    if (global.URL?.createObjectURL) return global.URL.createObjectURL(blob);
    return "";
  }

  async function hydrateKitAssets() {
    try {
      const db = await openAssetDb();
      const rows = await new Promise((resolve, reject) => {
        const tx = db.transaction(ASSET_STORE, "readonly");
        const req = tx.objectStore(ASSET_STORE).getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      const keys = await new Promise((resolve, reject) => {
        const tx = db.transaction(ASSET_STORE, "readonly");
        const req = tx.objectStore(ASSET_STORE).getAllKeys();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      keys.forEach((key, i) => {
        const blob = rows[i];
        if (!blob) return;
        const prev = assetCache.get(key);
        if (prev && global.URL?.revokeObjectURL && String(prev).startsWith("blob:")) global.URL.revokeObjectURL(prev);
        const url = blobToObjectUrl(blob);
        if (url) assetCache.set(String(key), url);
      });
      global.document?.dispatchEvent(new CustomEvent("fc-kit-assets-ready"));
      return { ok: true, count: keys.length };
    } catch (err) {
      return { ok: false, error: String(err?.message || err) };
    }
  }

  async function resizeKitImage(file, maxEdge = 512) {
    if (!file) throw new Error("Choose a PNG image.");
    const type = String(file.type || "");
    if (type && type !== "image/png") throw new Error("Kit images must be transparent PNG files.");
    const bitmap = global.createImageBitmap ? await global.createImageBitmap(file) : null;
    const img =
      bitmap ||
      (await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("Could not read that image."));
        el.src = URL.createObjectURL(file);
      }));
    const srcW = img.width || img.naturalWidth;
    const srcH = img.height || img.naturalHeight;
    const scale = Math.min(1, maxEdge / Math.max(srcW, srcH, 1));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));
    const canvas = global.document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (bitmap?.close) bitmap.close();
    if (!blob) throw new Error("Could not resize that image.");
    return blob;
  }

  async function saveKitAsset(blob) {
    const id = `ka_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const db = await openAssetDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(ASSET_STORE, "readwrite");
      tx.objectStore(ASSET_STORE).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error("Could not store kit image."));
    });
    const url = blobToObjectUrl(blob);
    if (url) assetCache.set(id, url);
    return id;
  }

  async function removeKitAsset(id) {
    const key = String(id || "").trim();
    if (!key) return;
    const prev = assetCache.get(key);
    if (prev && global.URL?.revokeObjectURL && String(prev).startsWith("blob:")) global.URL.revokeObjectURL(prev);
    assetCache.delete(key);
    try {
      const db = await openAssetDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(ASSET_STORE, "readwrite");
        tx.objectStore(ASSET_STORE).delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      /* ignore missing store */
    }
  }

  if (global.document) {
    const start = () => {
      hydrateKitAssets();
    };
    if (global.document.readyState === "loading") global.document.addEventListener("DOMContentLoaded", start);
    else start();
  }

  const api = {
    PATTERNS,
    PATTERN_LABELS,
    COLLAR_STYLES,
    COLLAR_LABELS,
    STRIPE_PATTERNS,
    VIEWBOX,
    normalizeHex,
    contrastRatio,
    readableOn,
    readableOnKit,
    numberReadability,
    numberOutline,
    fallbackKit,
    normalizeKit,
    resolveKit,
    serializeKits,
    normalizeTeamKits,
    kitsEqual,
    isNationalTeam,
    publicView,
    playerKitName,
    patternUsesStripes,
    patternUsesColour,
    clampPatternScale,
    clampPatternOpacity,
    showFrontNumber,
    renderSvg,
    renderKitPair,
    drawJersey,
    hydrateKitAssets,
    resizeKitImage,
    saveKitAsset,
    removeKitAsset,
    kitPhotoSrc,
  };

  global.TeamKits = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
