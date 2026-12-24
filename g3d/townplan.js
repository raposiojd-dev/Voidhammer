/* Every settlement from its World Book page (Parts 2, 8 and 13): the lie of the land, its water or fire, its landmark. Plain data and
   plain arithmetic, so the walking sim (index.html, ovGrow) and the 3D view (towns3d.js) share one plan and always agree.
   relief r: [kind, metres, reach 0..1]  bowl (down to the middle) · mound (up to it) · fall (high north, low south) · rings (stepped bowl)
   water q: river {k:"river", y, amp, w, pool} across the town, or lake {k:"lake", x, y, rx, ry};  l: lava melt water black ice green silt glow
   landmarks z: [kind, name, wide, deep, x, y, solids]  sizes in tiles (1.35 m), x and y as a fraction of the town, solids inside it */
(function () {
  "use strict";
  var C = 1; // a solid in the middle, clear ground round it
  var S = {
    // ---- Flameborne ----
    emberfall: { cap: "ember", r: ["bowl", 21, 1], q: [{ k: "river", y: 0.6, amp: 5, w: 2.6, pool: [0.5, 10, 6.5] }], l: "lava", wall: "crag",
      z: [["hearthcourt", "The First Hearth", 34, 22, 0.55, 0.12, [[1, 1, 32, 10], [15, 15, 4, 4]]], ["overlook", "The Cinderway Overlook", 14, 7, 0.5, 0.49, [[1, 5, 12, 1]]], ["crag", "", 9, 8, 0.3, 0.42, C], ["crag", "", 9, 8, 0.82, 0.36, C], ["crag", "", 8, 7, 0.2, 0.85, C], ["crag", "", 8, 7, 0.76, 0.84, C], ["slapstones", "The slap-stones", 10, 4, 0.66, 0.68, [[1, 1, 8, 2]]]] },
    keep: { r: ["mound", 6, 1], z: [["contractgate", "The Contract Gate", 10, 5, 0.5, 0.62, [[1, 1, 8, 2]]]] },
    ashford: { q: [{ k: "river", y: 0.72, amp: 3, w: 1.8 }], l: "water", z: [["longstore", "The Long Store", 14, 6, 0.6, 0.5, [[1, 1, 12, 3]]]] },
    millbrook: { q: [{ k: "river", y: 0.7, amp: 4, w: 1.8 }], l: "water", z: [["millwheel", "Old Grumble", 9, 7, 0.6, 0.55, C]] },
    redbank: { r: ["fall", 6, 1], tint: 0x8a3a26, z: [["gateblock", "The Gate Block", 9, 7, 0.65, 0.6, C]] },
    cindermoot: { z: [["mootring", "The Moot Ring", 20, 17, 0.58, 0.56, []]] },
    cinderhill: { r: ["mound", 11, 1], q: [{ k: "lake", x: 0.6, y: 0.55, rx: 5, ry: 4 }], l: "steam", z: [["slab", "The Share Stone", 6, 5, 0.7, 0.5, C]] },
    smeltgate: { q: [{ k: "river", y: 0.66, amp: 4, w: 1.8 }], l: "lava", z: [["weighgate", "The Weigh Gate", 11, 6, 0.55, 0.5, [[1, 2, 2, 2], [8, 2, 2, 2]]]] },
    cindermoot_vf1: { r: ["mound", 4, 1], z: [["lavatube", "The Tube", 14, 7, 0.62, 0.6, [[1, 1, 12, 4]]]] },
    cindermoot_vf2: { r: ["bowl", 8, 1], z: [["manerocks", "The Mane Rocks", 14, 7, 0.62, 0.25, [[1, 1, 12, 4]]]] },
    smeltgate_vf1: { q: [{ k: "lake", x: 0.66, y: 0.6, rx: 7, ry: 5 }], l: "green", z: [["still", "The copper stills", 7, 6, 0.5, 0.6, C]] },
    smeltgate_vf2: { z: [["bigtree", "The Grandmother", 10, 9, 0.6, 0.6, [[4, 4, 2, 2]], { c: 0x55351f, lamp: 1 }]] },
    emberside: { q: [{ k: "river", y: 0.62, amp: 3, w: 2 }], l: "lava", z: [["rakingpost", "The Raking Post", 7, 5, 0.6, 0.48, [[3, 2, 1, 1]]]] },
    emberfall_vf2: { r: ["fall", 7, 1], z: [["threejars", "The Three Jars", 9, 6, 0.6, 0.55, [[1, 1, 7, 2]]]] },
    keep_vf1: { q: [{ k: "river", y: 0.68, amp: 3, w: 2.2 }], l: "silt", z: [["bootpost", "The Boot Post", 6, 5, 0.55, 0.55, [[2, 2, 1, 1]]]] },
    // ---- Stonehold ----
    granite: { cap: "stone", r: ["rings", 14, 0.9], wall: "cliff", z: [["anchorstone", "The Anchorstone", 26, 22, 0.55, 0.56, [[3, 3, 20, 16]]], ["deepdoor", "The hundred-foot doors", 18, 7, 0.58, 0.08, [[0, 0, 18, 4]]], ["stillchair", "The Hold-Senate", 16, 11, 0.85, 0.5, [[1, 1, 14, 7]]]] },
    highmarch: { cap: "stone", r: ["fall", 12, 1], wall: "high", z: [["haldstone", "Hald’s Stone", 7, 6, 0.5, 0.86, C], ["clifftiers", "The old town", 34, 9, 0.6, 0.08, [[0, 0, 34, 6]]]] },
    anvilreach: { r: ["mound", 5, 1], z: [["ebba", "Ebba’s Marker", 9, 7, 0.6, 0.55, [[4, 2, 1, 1]]], ["markerrow", "Markers waiting for the road", 14, 5, 0.75, 0.75, [[1, 2, 12, 1]]]] },
    greywater: { r: ["fall", 7, 1], q: [{ k: "river", y: 0.68, amp: 4, w: 1.7 }], l: "silt", z: [["tubs", "The Settling Tubs", 12, 4, 0.6, 0.57, [[1, 1, 10, 2]]]] },
    thornwick: { z: [["tollbar", "The Toll Bar", 10, 6, 0.6, 0.55, [[1, 2, 1, 1], [8, 2, 1, 1]]]] },
    flintmoor: { q: [{ k: "lake", x: 0.68, y: 0.62, rx: 8, ry: 5 }], l: "silt", z: [["boglamp", "The Bog Lamp", 6, 5, 0.56, 0.6, [[2, 2, 1, 1]]]] },
    stonebarrow: { r: ["mound", 5, 1], z: [["barrow", "The Bearers’ Bench", 14, 11, 0.6, 0.56, [[2, 1, 10, 6]]]] },
    highmarch_vf1: { q: [{ k: "lake", x: 0.66, y: 0.6, rx: 10, ry: 7 }], l: "water", z: [["drownedoak", "The Drowned Oak", 6, 5, 0.52, 0.6, C]] },
    highmarch_vf2: { r: ["fall", 9, 1], z: [["cleft", "The Cold Cleft", 14, 7, 0.6, 0.15, [[0, 0, 14, 4]]]] },
    anvilreach_vf1: { r: ["fall", 12, 1], z: [["stillman", "The Stillman of the Scar", 10, 8, 0.6, 0.18, C]] },
    anvilreach_vf2: { q: [{ k: "lake", x: 0.7, y: 0.66, rx: 6, ry: 4 }], l: "silt", z: [["weavefloor", "The Weaving Floor", 16, 7, 0.58, 0.5, [[1, 1, 14, 4]]]] },
    // ---- Stormreach ----
    windspire: { cap: "storm", r: ["mound", 15, 1], wall: "rail", z: [["spire", "The Spire", 16, 14, 0.55, 0.5, [[4, 3, 8, 8]]], ["shoutring", "The Shout-Ring", 20, 16, 0.78, 0.62, [[1, 1, 18, 1], [1, 14, 7, 1], [12, 14, 7, 1], [1, 1, 1, 14], [18, 1, 1, 14]]], ["slatetower", "", 9, 9, 0.84, 0.2, C], ["slatetower", "", 9, 9, 0.3, 0.78, C], ["slatetower", "", 9, 9, 0.62, 0.86, C], ["brokenspan", "Korr’s Span", 18, 8, 0.5, 0.16, [[0, 1, 7, 5]]]] },
    tempest: { r: ["mound", 6, 1], wall: "rail", z: [["cord", "The Brightwater Cord", 9, 7, 0.55, 0.55, C]] },
    galeford: { z: [["lanternpoles", "The Lantern Poles", 18, 5, 0.58, 0.55, [[1, 2, 16, 1]]]] },
    cloudmere: { q: [{ k: "lake", x: 0.7, y: 0.66, rx: 6, ry: 4 }], l: "water", z: [["cloudnets", "The Long Nets", 18, 6, 0.6, 0.45, [[1, 2, 16, 1]]]] },
    skybridge: { r: ["mound", 7, 1], wall: "rail", z: [["swage", "The Great Swage", 13, 11, 0.56, 0.55, [[4, 3, 5, 4]]]] },
    mistvale: { r: ["bowl", 11, 1], z: [["bells", "The Fog Bells", 18, 5, 0.6, 0.6, [[1, 2, 16, 1]]]] },
    windspire_vf2: { r: ["mound", 5, 1], z: [["ledge", "The Letting Ledge", 14, 9, 0.62, 0.62, [[1, 1, 12, 1]]]] },
    tempest_vf0: { r: ["mound", 7, 1], z: [["rodforest", "The Rod Forest", 16, 12, 0.6, 0.6, [[2, 2, 1, 1], [6, 3, 1, 1], [10, 2, 1, 1], [13, 5, 1, 1], [3, 7, 1, 1], [8, 7, 1, 1], [12, 9, 1, 1]]]] },
    tempest_vf1: { z: [["tilt", "The Tilt Course", 16, 11, 0.62, 0.62, [[4, 4, 8, 3]]]] },
    skybridge_vf1: { z: [["crossknot", "The Crossing Knot", 11, 9, 0.6, 0.58, [[4, 3, 3, 3]]]] },
    skybridge_vf2: { z: [["bigtree", "The Old Holly", 12, 11, 0.6, 0.6, [[4, 4, 4, 3]], { c: 0x24482c, big: 1, chain: 1 }]] },
    // ---- Lightforge ----
    luminant: { cap: "light", wall: "white", z: [["noonarch", "The Noon Arch", 20, 14, 0.55, 0.52, [[2, 5, 3, 4], [15, 5, 3, 4]]], ["citadel", "The Citadel and the Noon Hall", 34, 20, 0.6, 0.13, [[1, 1, 32, 14]]], ["pillars", "", 26, 4, 0.55, 0.74, "row"], ["pillars", "", 26, 4, 0.55, 0.88, "row"], ["ovens", "The sun-ovens", 12, 5, 0.85, 0.55, [[1, 1, 10, 2]]]] },
    dawnwatch: { r: ["mound", 7, 1], wall: "white", z: [["duskgallery", "The Dusk Gallery", 20, 6, 0.56, 0.7, [[1, 1, 18, 2]]]] },
    brightmere: { q: [{ k: "lake", x: 0.68, y: 0.6, rx: 9, ry: 6 }], l: "clear", z: [["leanpillar", "The Leaning Pillar", 7, 6, 0.53, 0.58, C]] },
    candlewick: { z: [["dipwheel", "The Dipping Wheel", 11, 8, 0.6, 0.55, C]] },
    prismport: { q: [{ k: "lake", x: 0.66, y: 0.72, rx: 20, ry: 9 }], l: "clear", wall: "white", z: [["greatlens", "The Great Lens", 9, 8, 0.45, 0.6, C]] },
    gleamford: { q: [{ k: "river", y: 0.68, amp: 4, w: 2.2 }], l: "clear", wall: "white", z: [["piercinghall", "The Piercing Hall", 18, 9, 0.58, 0.5, [[1, 1, 16, 5]]]] },
    sunmere: { q: [{ k: "lake", x: 0.64, y: 0.68, rx: 14, ry: 8 }], l: "clear", z: [["racks", "The Racks", 16, 6, 0.62, 0.45, [[1, 1, 14, 1], [1, 4, 14, 1]]]] },
    goldfield: { z: [["longmews", "The Long Mews", 24, 6, 0.6, 0.55, [[1, 1, 22, 3]]]] },
    luminant_vf1: { z: [["ovens", "The Oven Row", 22, 5, 0.6, 0.56, [[1, 1, 20, 2]]]] },
    luminant_vf2: { q: [{ k: "lake", x: 0.68, y: 0.64, rx: 8, ry: 5 }], l: "water", z: [["antlerhedge", "The Antler Hedge", 18, 9, 0.58, 0.42, [[1, 1, 16, 1], [1, 7, 6, 1], [11, 7, 6, 1]]]] },
    dawnwatch_vf1: { q: [{ k: "river", y: 0.7, amp: 3, w: 1.6 }], l: "silt", z: [["shadeshed", "The Shade Shed", 18, 7, 0.6, 0.52, [[1, 1, 16, 4]]]] },
    prismport_vf1: { z: [["numberstone", "The Number Stone", 6, 5, 0.6, 0.55, C, { t: "2" }]] },
    prismport_vf2: { r: ["fall", 6, 1], z: [["brinehouse", "The Brine House", 12, 7, 0.6, 0.45, [[1, 1, 10, 4]]]] },
    gleamford_vf1: { z: [["dryingmeadow", "The Drying Meadow", 20, 11, 0.6, 0.58, []]] },
    gleamford_vf2: { r: ["fall", 9, 1], z: [["clearstair", "The Clearing Stair", 8, 18, 0.62, 0.5, [[2, 1, 4, 15]]]] },
    // ---- Frostgrave ----
    stillcity: { cap: "frost", r: ["bowl", 9, 1], wall: "ice", z: [["knothall", "The Hall of Kept Words", 30, 16, 0.56, 0.14, [[1, 1, 28, 11]]], ["warmchair", "The Warm Chair", 10, 8, 0.56, 0.52, C], ["icespires", "", 10, 9, 0.82, 0.48, C], ["icespires", "", 10, 9, 0.3, 0.8, C], ["icespires", "", 9, 8, 0.74, 0.86, C]] },
    rimewatch: { r: ["mound", 8, 1], wall: "ice", z: [["cairns", "The Rimewatch Cairns", 24, 5, 0.56, 0.6, [[1, 2, 22, 1]]]] },
    hoarfen: { q: [{ k: "lake", x: 0.7, y: 0.64, rx: 9, ry: 6 }], l: "ice", z: [["chimebeds", "The Chime-beds", 14, 8, 0.52, 0.6, []]] },
    glassmere: { q: [{ k: "lake", x: 0.64, y: 0.64, rx: 15, ry: 10 }], l: "ice", z: [["ropeline", "The rope-line", 8, 4, 0.45, 0.52, [[1, 2, 1, 1], [6, 2, 1, 1]]]] },
    icewatch: { r: ["fall", 16, 1], wall: "ice", q: [{ k: "river", y: 0.72, amp: 4, w: 2.4 }], l: "ice", z: [["glassstair", "The Glass Stair", 14, 17, 0.56, 0.32, [[1, 1, 12, 13]]]] },
    snowmere: { z: [["mirrors", "The Sweepers’ Line", 20, 8, 0.6, 0.58, [[1, 1, 18, 1], [1, 6, 18, 1]]]] },
    stillcity_vf1: { z: [["longbarn", "The Long Barn", 24, 7, 0.6, 0.55, [[1, 1, 22, 4]], { snow: 1 }]] },
    stillcity_vf2: { r: ["fall", 8, 1], z: [["icehouses", "The Glittering Slope", 20, 11, 0.6, 0.55, [[1, 1, 18, 2], [1, 5, 18, 2], [1, 8, 18, 2]]]] },
    rimewatch_vf1: { z: [["sleeper", "The Sleeper", 18, 14, 0.62, 0.6, [[4, 3, 10, 8]]]] },
    icewatch_vf1: { q: [{ k: "river", y: 0.72, amp: 3, w: 2.4 }], l: "ice", z: [["jarpits", "The Jar-pits", 16, 5, 0.6, 0.6, [[1, 1, 14, 2]]]] },
    icewatch_vf2: { z: [["bells", "The Bell-posts", 20, 5, 0.6, 0.6, [[1, 2, 18, 1]], { tall: 1 }]] },
    // ---- Spiritveil ----
    lanterncity: { cap: "spirit", r: ["fall", 15, 1], wall: "low", q: [{ k: "lake", x: 0.6, y: 0.72, rx: 32, ry: 11 }], l: "drift", z: [["litmountain", "The Lit Mountain", 46, 15, 0.6, 0.08, [[0, 0, 46, 11]]], ["gallery", "The Gallery steps", 18, 7, 0.6, 0.5, [[1, 1, 16, 2]]], ["bigtree", "", 8, 8, 0.88, 0.5, [[3, 3, 2, 2]], { c: 0xc8ccd8, pale: 1, lamp: 1 }], ["bigtree", "", 8, 8, 0.3, 0.62, [[3, 3, 2, 2]], { c: 0xc8ccd8, pale: 1, lamp: 1 }]] },
    wickhaven: { r: ["mound", 7, 1], wall: "low", z: [["wicktower", "The Wick Tower", 10, 9, 0.56, 0.55, C]] },
    echomere: { q: [{ k: "lake", x: 0.66, y: 0.62, rx: 13, ry: 9 }], l: "black", z: [["callstone", "The Calling Stone", 7, 5, 0.5, 0.6, [[2, 1, 3, 2]]]] },
    graveglass: { r: ["bowl", 9, 1], z: [["sortshed", "The Sorting Shed", 14, 9, 0.6, 0.55, [[1, 1, 12, 5]]]] },
    mournhaven: { q: [{ k: "lake", x: 0.58, y: 0.72, rx: 30, ry: 11 }], l: "drift", wall: "low", z: [["jettygate", "The Long Jetty", 12, 6, 0.5, 0.56, [[1, 1, 1, 1], [10, 1, 1, 1]]]] },
    lanternreach: { r: ["fall", 10, 1], z: [["tollstones", "The Toll Stones", 16, 12, 0.6, 0.45, [[4, 1, 8, 5]]]] },
    lanterncity_vf2: { z: [["bigtree", "The Speaking Trunk", 13, 11, 0.6, 0.6, [[5, 4, 3, 3]], { c: 0xd8dce4, pale: 1, big: 1 }]] },
    wickhaven_vf0: { r: ["fall", 7, 1], z: [["hives", "The Named Hives", 20, 10, 0.6, 0.55, [[1, 1, 18, 1], [1, 4, 18, 1], [1, 7, 18, 1]]]] },
    wickhaven_vf1: { z: [["orchard", "The Grandmothers’ Row", 22, 7, 0.6, 0.56, [[1, 2, 1, 1], [5, 2, 1, 1], [9, 2, 1, 1], [13, 2, 1, 1], [17, 2, 1, 1], [20, 2, 1, 1]]]] },
    mournhaven_vf1: { r: ["mound", 6, 1], z: [["presses", "The Twelve Presses", 22, 8, 0.6, 0.56, [[1, 1, 20, 4]]]] },
    mournhaven_vf2: { r: ["mound", 7, 1], z: [["newshelf", "The New Shelf", 12, 6, 0.6, 0.55, [[1, 1, 10, 2]]]] },
    // ---- Shadowdeep ----
    unmadecity: { cap: "shadow", r: ["fall", 16, 1], wall: "glass", q: [{ k: "lake", x: 0.56, y: 0.74, rx: 42, ry: 12 }], l: "black", z: [["ledgerstair", "The Ledger Stair", 18, 15, 0.56, 0.42, [[4, 3, 10, 9]]], ["hollowmarket", "The Hollow Market", 20, 11, 0.8, 0.45, [[1, 1, 7, 2], [12, 1, 7, 2], [1, 7, 7, 2], [12, 7, 7, 2]]], ["emptychair", "The Umbral Council", 22, 13, 0.6, 0.1, [[1, 1, 20, 8]]], ["blackspires", "", 9, 8, 0.86, 0.2, C], ["blackspires", "", 9, 8, 0.3, 0.6, C]] },
    hollowgate: { r: ["mound", 5, 1], wall: "glass", z: [["hollowgate", "The Hollow Gate", 12, 10, 0.56, 0.55, [[3, 3, 6, 4]]]] },
    quietwater: { q: [{ k: "lake", x: 0.64, y: 0.62, rx: 13, ry: 8 }], l: "black", z: [["fungusbeds", "The Quiet Gardens", 18, 8, 0.58, 0.4, [[1, 1, 16, 2], [1, 5, 16, 2]]]] },
    nightfen: { q: [{ k: "lake", x: 0.7, y: 0.64, rx: 9, ry: 6 }], l: "black", z: [["sackposts", "The Sack Posts", 18, 4, 0.58, 0.52, [[1, 1, 16, 1]]]] },
    duskhollow: { r: ["bowl", 17, 1], wall: "glass", z: [["beam", "The Beam", 18, 15, 0.55, 0.56, [[7, 6, 4, 3]]]] },
    murkwater: { q: [{ k: "lake", x: 0.66, y: 0.62, rx: 10, ry: 6 }], l: "silt", z: [["doorwall", "The Door Wall", 18, 5, 0.58, 0.45, [[1, 1, 16, 1]]]] },
    unmadecity_vf1: { q: [{ k: "lake", x: 0.66, y: 0.7, rx: 13, ry: 6 }], l: "black", z: [["saltshelf", "The Cutting Shelf", 16, 7, 0.6, 0.45, [[1, 1, 14, 4]]]] },
    unmadecity_vf2: { r: ["fall", 11, 1], z: [["roost", "The Roost", 16, 8, 0.6, 0.18, [[0, 0, 16, 5]]]] },
    hollowgate_vf1: { z: [["ropewalk", "The Long Walk", 30, 6, 0.6, 0.56, [[1, 2, 28, 1]]]] },
    duskhollow_vf1: { r: ["fall", 7, 1], z: [["snailsteps", "The Snail Steps", 14, 10, 0.6, 0.55, [[1, 1, 12, 6]]]] },
    duskhollow_vf2: { r: ["fall", 6, 1], z: [["stonejar", "The Stone Jar", 8, 6, 0.6, 0.55, C]] },
    // ---- Metalcrown ----
    irontown: { cap: "metal", r: ["mound", 21, 1], wall: "iron", q: [{ k: "river", y: 0.83, amp: 3, w: 2.4 }], l: "melt", z: [["foundrypalace", "The Iron Throne", 32, 20, 0.55, 0.5, [[1, 1, 30, 14]]], ["refusalrow", "Refusal Row", 34, 8, 0.6, 0.1, [[1, 1, 32, 5]]], ["reactor", "The Reactor Halls", 20, 12, 0.85, 0.34, [[1, 1, 18, 8]]], ["namedengines", "The Hall of Named Engines", 18, 10, 0.26, 0.6, [[1, 1, 16, 6]]]] },
    ironwatch: { r: ["mound", 7, 1], wall: "iron", z: [["initials", "The Gate of Initials", 10, 5, 0.56, 0.6, [[1, 1, 2, 2], [7, 1, 2, 2]]]] },
    steelgate: { r: ["mound", 6, 1], wall: "iron", z: [["ringinggate", "The Ringing Gate", 14, 6, 0.56, 0.58, [[1, 1, 12, 2]]]] },
    slagmoor: { r: ["mound", 6, 1], z: [["headframe", "Old Grandmother", 11, 10, 0.6, 0.56, [[3, 2, 5, 5]]]] },
    pitmouth: { r: ["fall", 8, 1], z: [["sisters", "The Seven Sisters", 30, 6, 0.58, 0.25, [[1, 1, 28, 3]]]] },
    rivethollow: { r: ["bowl", 11, 1], z: [["rivetwall", "The Rivet Wall", 20, 6, 0.6, 0.55, [[1, 1, 18, 2]]]] },
    furnacerow: { z: [["commonsbench", "The Commons Bench", 20, 5, 0.6, 0.56, [[1, 2, 18, 1]]]] },
    irontown_vf2: { z: [["steamrows", "The Steaming Rows", 20, 11, 0.6, 0.58, [[1, 1, 18, 1], [1, 4, 18, 1], [1, 7, 18, 1]]]] },
    ironwatch_vf1: { r: ["fall", 6, 1], z: [["longglass", "The Long Glass", 26, 7, 0.6, 0.55, [[1, 1, 24, 4]]]] },
    steelgate_vf1: { r: ["fall", 5, 1], z: [["warmsheds", "The Warm Sheds", 20, 9, 0.6, 0.56, [[1, 1, 18, 2], [1, 5, 18, 2]]]] }
  };
  // the places you work (John, 25 Dec): you're taken there, gather or make what the foreman asked for, and hand it in for your pay.
  // Tiles from the yard's north-west corner. w,h size · at where in town · s solid ground · nodes where you stand (one per tree, row,
  // rock or bench) · m the foreman · f what you face, measured from where you stand · need how much he wants · gain what one node gives
  // steps: [button, what you face, how you move, what happens]
  var JOBS = {
    woodcutter: { n: "The woodcutters' field", v: "Chop", what: "timber", ask: "Fell the trees", w: 17, h: 12, at: [0.84, 0.78], s: [[1, 1, 15, 1], [3, 3, 1, 1], [8, 3, 1, 1], [13, 3, 1, 1], [5, 7, 1, 1], [10, 7, 1, 1], [14, 7, 1, 1], [1, 9, 2, 2]], nodes: [[3, 4], [8, 4], [13, 4], [5, 8], [10, 8], [14, 8]], m: [8, 10], f: { tree: [0.5, -0.5] }, need: 8, gain: 2,
      steps: [["Chop", "tree", "chopside", "chop"], ["Chop", "tree", "chopside", "chop"], ["Chop", "tree", "chopside", "chop"], ["Chop", "tree", "chopside", "fell"]] },
    farmer: { n: "The harvest field", v: "Harvest", what: "sheaves", ask: "Cut the barley", w: 16, h: 11, at: [0.2, 0.8], s: [], nodes: [[3, 4], [8, 4], [12, 4], [3, 8], [8, 8], [12, 8]], m: [14, 9], f: { row: [0.5, -0.4] }, need: 8, gain: 2,
      steps: [["Cut", "row", "sweep", "cut"], ["Cut", "row", "sweep", "cut"], ["Cut", "row", "sweep", "cut"], ["Tie it up", "row", "reach", "sheaf"]] },
    miner: { n: "The diggings", v: "Dig", what: "ore", ask: "Break the rocks", w: 14, h: 11, at: [0.84, 0.2], s: [[1, 1, 12, 3], [2, 5, 1, 1], [6, 5, 1, 1], [10, 5, 1, 1], [4, 8, 1, 1], [8, 8, 1, 1], [11, 8, 1, 1]], nodes: [[2, 6], [6, 6], [10, 6], [4, 9], [8, 9]], m: [12, 6], f: { rock: [0.5, -0.4] }, need: 8, gain: 2,
      steps: [["Dig", "rock", "over", "dig"], ["Dig", "rock", "over", "dig"], ["Dig", "rock", "over", "dig"], ["Dig", "rock", "over", "crack"]] },
    baker: { n: "The bakehouse", v: "Bake", what: "loaves", ask: "Bake the bread", w: 9, h: 8, at: [0.4, 0.4], s: [[1, 1, 7, 2], [1, 4, 2, 2], [5, 5, 2, 1]], nodes: [[4, 5]], m: [7, 4], f: { oven: [-1.4, 0.1], table: [2, 0.5] }, need: 12, gain: 4,
      steps: [["Knead", "table", "push", "dough"], ["Knead", "table", "push", "dough"], ["Shape it", "table", "push", "loaf"], ["Into the oven", "oven", "reach", "bake"], ["Take it out", "oven", "reach", "bread"]] },
    smith: { n: "The forge", v: "Smith", what: "blades", ask: "Forge the blades", w: 9, h: 8, at: [0.64, 0.42], s: [[1, 1, 7, 2], [1, 4, 2, 2], [5, 5, 1, 1], [5, 6, 1, 1]], nodes: [[4, 5]], m: [7, 4], f: { fire: [-1.4, 0.1], anvil: [1.5, 0.5], tub: [1.5, 1.5] }, need: 3, gain: 1,
      steps: [["Heat the iron", "fire", "reach", "heat"], ["Hammer", "anvil", "over", "forge"], ["Hammer", "anvil", "over", "forge"], ["Hammer", "anvil", "over", "forge"], ["Quench", "tub", "reach", "quench"]] },
    weaver: { n: "The loom shed", v: "Weave", what: "bolts of cloth", ask: "Weave the cloth", w: 9, h: 8, at: [0.62, 0.66], s: [[1, 1, 7, 2], [5, 5, 2, 1], [1, 4, 1, 2]], nodes: [[4, 5]], m: [7, 4], f: { loom: [2, 0.5] }, need: 3, gain: 1,
      steps: [["Throw", "loom", "push", "weave"], ["Throw", "loom", "push", "weave"], ["Throw", "loom", "push", "weave"], ["Throw", "loom", "push", "weave"], ["Cut the bolt", "loom", "reach", "bolt"]] },
    cart: { n: "The cart yard", v: "Take a load", w: 14, h: 8, at: [0.3, 0.62], s: [[1, 1, 4, 2], [1, 4, 2, 2]], nodes: [[4, 5]], m: [4, 3], f: { pile: [-1.4, 0.1], cart: [2.2, 0.6] }, bay: [8.5, 5.2],
      steps: [["Load", "pile", "reach", "crate"], ["Load", "pile", "reach", "crate"], ["Load", "pile", "reach", "crate"]] }
  };
  var sm = function (k) { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); };
  function wob(x, s) { return Math.sin(x * 0.083 + s) * 0.6 + Math.sin(x * 0.041 + s * 2.3) * 0.4; }

  // o: {NW,NH,cw,ch,vil,VX,HY,VT,occ,free,mark,rr,spawn,exits}. Reserves ground now (before squares, lots and houses), paints the tiles
  // later, and lays the height grid last, once every house has its plot.
  function plan(sid, o) {
    var d = S[sid] || (o.jobs && o.jobs.length ? {} : null); if (!d) return null;
    var NW = o.NW, NH = o.NH, wet = new Uint8Array(NW * NH), wets = [], jobs = [], solid = new Uint8Array(NW * NH), zones = [], quay = [], x, y, i, seed = o.rr() * 6;
    var walk = d.l === "ice";
    (o.npcs || []).forEach(function (n) { if (n.x > 3 && n.y > 3 && n.x < NW - 4 && n.y < NH - 4) for (var b = -2; b <= 2; b++) for (var a = -2; a <= 2; a++) { var c = (n.y + b) * NW + n.x + a; if (!o.occ[c]) o.occ[c] = 6; } });
    function inCore(x, y) { return x < o.cw + 1 && y < o.ch + 1; }
    (d.q || []).forEach(function (q) {
      var cells = [], cy0 = q.y * NH, cx0 = q.x ? q.x * NW : (q.pool ? q.pool[0] * NW : 0), HY = o.HY;
      if (q.k === "river") { // keep to the open ground between the cross avenues
        if (HY.length > 1) cy0 = (HY[0] + HY[1]) / 2 + 1; else if (HY.length && Math.abs(cy0 - HY[0]) < (q.w + (q.amp || 0) + 4)) cy0 = HY[0] + (cy0 >= HY[0] ? 1 : -1) * (q.w + (q.amp || 0) + 4);
        cy0 = Math.max(o.ch + q.w + (q.amp || 0) + 3, Math.min(NH - q.w - (q.amp || 0) - 8, cy0)); q._y = cy0;
      } else { cx0 = Math.max(q.rx + 7, Math.min(NW - q.rx - 7, cx0)); cy0 = Math.max(cx0 - q.rx < o.cw + 3 ? o.ch + q.ry + 3 : q.ry + 7, Math.min(NH - q.ry - 7, cy0)); }
      for (y = 6; y < NH - 6; y++) for (x = 5; x < NW - 5; x++) {
        if (inCore(x, y) || o.occ[y * NW + x] === 6) continue; var on;
        if (q.k === "river") { on = Math.abs(y + 0.5 - cy0 - wob(x, seed) * (q.amp || 0)) < q.w * (0.85 + 0.25 * Math.sin(x * 0.31)); if (q.pool) { var px = (x - cx0) / q.pool[1], py = (y - cy0) / q.pool[2]; if (px * px + py * py < 1 + 0.16 * Math.sin(x * 0.9 + y * 0.7)) on = true; } }
        else { var ax = (x + 0.5 - cx0) / q.rx, ay = (y + 0.5 - cy0) / q.ry, a = Math.atan2(ay, ax); on = ax * ax + ay * ay < 1 + 0.12 * Math.sin(a * 3 + seed) + 0.07 * Math.sin(a * 7 + seed * 2); }
        if (on) { wet[y * NW + x] = 1; cells.push(y * NW + x); }
      }
      wets.push({ q: q, cells: cells, y0: cy0 });
    });
    // the avenues that run north and south cross it on bridges
    var ave = {}; o.VX.concat(o.VT).forEach(function (v) { ave[v] = 1; ave[v + 1] = 1; });
    for (y = 5; y < NH - 5; y++) for (x = 4; x < NW - 4; x++) { if (wet[y * NW + x] || inCore(x, y)) continue; var near = 0; for (var b = -2; b <= 2 && !near; b++) for (var a2 = -2; a2 <= 2; a2++) if (Math.abs(a2) + Math.abs(b) < 4 && wet[(y + b) * NW + x + a2]) { near = 1; break; } if (near) quay.push(y * NW + x); }
    for (i = 0; i < wet.length; i++) if (wet[i]) o.occ[i] = 6; quay.forEach(function (c) { if (!o.occ[c]) o.occ[c] = 6; });
    // the landmarks: as near as they fit to where the World Book puts them
    (d.z || []).forEach(function (z) {
      var w = z[2], h = z[3], best = null, bd = 1e9, tx = z[4] * NW - w / 2, ty = z[5] * NH - h / 2;
      for (y = 6; y + h < NH - 6; y++) for (x = 6; x + w < NW - 6; x++) { var dd = Math.abs(x - tx) + Math.abs(y - ty) * 1.2; if (dd >= bd || !o.free(x - 1, y - 1, w + 2, h + 2)) continue; bd = dd; best = [x, y]; }
      if (!best) return; var sl = z[6] === "row" ? [] : z[6]; if (z[6] === "row") for (i = 1; i < w; i += 4) sl.push([i, 1, 1, 1]);
      if (sl === 1) sl = [[2, 2, w - 4, h - 4]];
      o.mark(best[0], best[1], w, h, 6); zones.push({ k: z[0], n: z[1], x: best[0], y: best[1], w: w, h: h, s: sl, o: z[7] || {} });
      sl.forEach(function (q) { for (y = best[1] + q[1]; y < best[1] + q[1] + q[3]; y++) for (x = best[0] + q[0]; x < best[0] + q[0] + q[2]; x++) solid[y * NW + x] = 1; });
    });
    // the working yards, each on its own ground
    (o.jobs || []).forEach(function (k) {
      var J = JOBS[k], w = J.w, h = J.h, best = null, bd = 1e9, tx = J.at[0] * NW - w / 2, ty = J.at[1] * NH - h / 2;
      for (y = 5; y + h < NH - 5; y++) for (x = 5; x + w < NW - 5; x++) { var dd = Math.abs(x - tx) + Math.abs(y - ty) * 1.2; if (dd >= bd || !o.free(x - 1, y - 1, w + 2, h + 2)) continue; bd = dd; best = [x, y]; }
      if (!best) return; o.mark(best[0], best[1], w, h, 6); var z = { k: "job", job: k, n: "", x: best[0], y: best[1], w: w, h: h, s: J.s, o: {} }; zones.push(z); jobs.push(z);
      J.s.forEach(function (q) { for (y = best[1] + q[1]; y < best[1] + q[1] + q[3]; y++) for (x = best[0] + q[0]; x < best[0] + q[0] + q[2]; x++) solid[y * NW + x] = 1; });
    });
    var brid = {}, look = { sid: sid, cap: d.cap || "", liq: d.l || "", wall: d.wall || "", tint: d.tint, zones: zones, wet: wet, solid: solid, w: NW, h: NH, hc: null, hw: null, brid: [], relief: d.r ? d.r[0] : "" };
    function paint(g) {
      var x, y, i;
      quay.forEach(function (c) { x = c % NW; y = (c / NW) | 0; if (g[y][x] !== 1 && g[y][x] !== 4 && g[y][x] !== 5 && g[y][x] !== 6) g[y][x] = 9; });
      zones.forEach(function (z) { for (y = z.y; y < z.y + z.h; y++) for (x = z.x; x < z.x + z.w; x++) g[y][x] = 9; z.s.forEach(function (q) { for (y = z.y + q[1]; y < z.y + q[1] + q[3]; y++) for (x = z.x + q[0]; x < z.x + q[0] + q[2]; x++) if (g[y] && x < NW) { g[y][x] = 5; solid[y * NW + x] = 1; } }); });
      for (y = 0; y < NH; y++) for (x = 0; x < NW; x++) { i = y * NW + x; if (!wet[i]) continue; if (ave[x]) { g[y][x] = 1; if (!brid[i]) { brid[i] = 1; look.brid.push(i); } } else g[y][x] = walk ? 9 : 3; }
    }
    // the height of the ground at every tile corner, 0 at the walls so the town always meets the land outside it
    function heights(houses, flats, streets) {
      var pt = new Uint8Array(NW * NH); (streets || []).forEach(function (p) { var a, k; if (p[1] === p[3]) for (a = Math.min(p[0], p[2]); a <= Math.max(p[0], p[2]); a++) for (k = 0; k < 2; k++) pt[(p[1] + k) * NW + a] = 1; else for (a = Math.min(p[1], p[3]); a <= Math.max(p[1], p[3]); a++) for (k = 0; k < 2; k++) pt[a * NW + p[0] + k] = 1; }); quay.forEach(function (c) { pt[c] = 1; });
      function onStreet(x, y) { return pt[y * NW + x] || pt[y * NW + x - 1] || pt[(y - 1) * NW + x] || pt[(y - 1) * NW + x - 1]; }
      var W1 = NW + 1, n = W1 * (NH + 1), hc = new Float32Array(n), lock = new Uint8Array(n), r = d.r, x, y, i, it;
      if (r) for (y = 0; y <= NH; y++) for (x = 0; x <= NW; x++) {
        var e = Math.min(x, y, NW - x, NH - y), R = Math.min(NW, NH) * 0.5 * (r[2] || 1), k = sm((e - 3) / (R - 3)), v;
        // not a stadium: the slopes lean and wander
        var u = x / NW, w = y / NH, lean = 1 + 0.16 * Math.sin(u * 5 + seed) * Math.sin(w * 4.2 + seed * 1.7) + 0.05 * Math.sin(u * 17 + w * 13);
        if (r[0] === "bowl") v = -r[1] * k * lean; else if (r[0] === "mound") v = r[1] * k * lean; else if (r[0] === "rings") v = -r[1] * k; else v = r[1] * sm((e - 3) / (Math.min(NW, NH) * 0.24)) * (0.5 - w) * 2 * lean;
        var st = r[0] === "rings" ? 3.5 : Math.abs(r[1]) > 12 ? 2.8 : 0; if (st) { var t = v / st, f = t - Math.floor(t); v = st * (Math.floor(t) + sm((f - 0.28) / 0.44) * 0.8 + f * 0.2); } // terraces
        hc[y * W1 + x] = v;
      }
      function level(x0, y0, w, h, v) { var c = 0, s = 0, X, Y; if (v === undefined) { for (Y = y0; Y <= y0 + h; Y++) for (X = x0; X <= x0 + w; X++) { s += hc[Y * W1 + X]; c++; } v = s / c; } for (Y = y0; Y <= y0 + h; Y++) for (X = x0; X <= x0 + w; X++) { hc[Y * W1 + X] = v; lock[Y * W1 + X] = 1; } return v; }
      zones.forEach(function (z) { level(z.x, z.y, z.w, z.h); }); flats.forEach(function (z) { level(z[0], z[1], z[2], z[3]); });
      wets.forEach(function (q) {
        if (q.q.k === "river") { var col = new Float32Array(NW + 1), has = []; q.cells.forEach(function (c) { has[c % NW] = 1; }); for (x = 0; x <= NW; x++) col[x] = hc[Math.round(q.y0 + wob(x, seed) * (q.q.amp || 0)) * W1 + x]; for (it = 0; it < 12; it++) for (x = 1; x < NW; x++) col[x] = (col[x - 1] + col[x] * 2 + col[x + 1]) / 4; q.cells.forEach(function (c) { var X = c % NW, Y = (c / NW) | 0; for (var b = 0; b < 2; b++) for (var a = 0; a < 2; a++) { hc[(Y + b) * W1 + X + a] = col[X + a]; lock[(Y + b) * W1 + X + a] = 1; } }); }
        else { var lo = 1e9; q.cells.forEach(function (c) { var X = c % NW, Y = (c / NW) | 0; lo = Math.min(lo, hc[Y * W1 + X]); }); q.cells.forEach(function (c) { var X = c % NW, Y = (c / NW) | 0; for (var b = 0; b < 2; b++) for (var a = 0; a < 2; a++) { hc[(Y + b) * W1 + X + a] = lo; lock[(Y + b) * W1 + X + a] = 1; } }); }
      });
      // no street steeper than you could climb with a sack on your shoulder
      var MX = 0.62; if (r || wets.length) for (it = 0; it < 90; it++) { var mv = 0, dir = it & 1; for (var q0 = 0; q0 < n; q0++) { i = dir ? n - 1 - q0 : q0; x = i % W1; y = (i / W1) | 0; for (var s2 = 0; s2 < 2; s2++) { var j = s2 ? i + W1 : i + 1; if (s2 ? y >= NH : x >= NW) continue; var df = hc[j] - hc[i], ov = Math.abs(df) - MX; if (ov <= 0.01) continue; var ei = lock[i] || x === 0 || y === 0 || x === NW || y === NH, xj = j % W1, yj = (j / W1) | 0, ej = lock[j] || xj === 0 || yj === 0 || xj === NW || yj === NH; if (ei && ej) continue; var sg = df > 0 ? 1 : -1; if (ei) hc[j] -= sg * ov; else if (ej) hc[i] += sg * ov; else { hc[i] += sg * ov / 2; hc[j] -= sg * ov / 2; } mv++; } } if (!mv) break; }
      look.hw = new Float32Array(hc);
      // each house stands level on its own terrace, at the height of the street by its door
      if (r) houses.forEach(function (h) { if (!h || h[2] <= 0) return; var fy = h[1] + h[3], fx = h[0] + (h[2] >> 1), v = (hc[fy * W1 + fx] + hc[fy * W1 + fx + 1]) / 2; for (y = h[1]; y <= fy; y++) for (x = h[0]; x <= h[0] + h[2]; x++) if (!lock[y * W1 + x] && !(x > 0 && y > 0 && onStreet(x, y))) hc[y * W1 + x] = v; });
      look.brid.forEach(function (c) { x = c % NW; y = (c / NW) | 0; for (var b = 0; b < 2; b++) for (var a = 0; a < 2; a++) hc[(y + b) * W1 + x + a] = Math.max(hc[(y + b) * W1 + x + a], look.hw[(y + b) * W1 + x + a] + 0.55); });
      look.hc = hc; return hc;
    }
    return { jobs: jobs, look: look, paint: paint, heights: heights, sign: zones.filter(function (z) { return z.n; })[0] || null };
  }
  window.VHTOWNS = { S: S, plan: plan, JOBS: JOBS };
})();
