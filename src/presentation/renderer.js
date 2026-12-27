// Canvas 2D procedural renderer: original pixel-art tiles, sprites, lighting, particles,
// telegraphs, smooth interpolation and title scene. No external assets. Browser only.
import { getAreaDef, getAreaGrid, manhattan } from "../world/areas.js";

const TILE = 32;
const WIDTH = 576;
const HEIGHT = 496;

const PALETTES = {
  town: {
    ground: "#3e5a35", grassA: "#365230", grassB: "#4c6b3e", flower: "#d8c56a",
    path: "#b39a73", pathAlt: "#9a805b", pathEdge: "#7b6548",
    stone: "#918c82", stoneAlt: "#7b776d", stoneEdge: "#5c5850",
    wall: "#6e685f", wallAlt: "#514c45", wallHi: "#8a8378",
    roof: "#8f4a39", roofAlt: "#703629", roofHi: "#b0624c", roofDark: "#4f251d",
    facade: "#a6957c", facadeDark: "#6e5f4d", window: "#f2c76b", door: "#3a2517",
    tree: "#25522c", treeHi: "#3d7a42", treeDark: "#173a20", trunk: "#5a3b24",
    water: "#356f9d", waterAlt: "#4e8fbe", foam: "#a6d2e8",
    rock: "#77736c", rockAlt: "#55514b", snow: "rgba(235,240,245,0.0)",
    fence: "#7c5a37", field: "#8b9345", fieldAlt: "#6f7836",
    caveFloor: "#3f3b44", caveFloorAlt: "#35313a", caveWall: "#25222b", caveWallAlt: "#19171e",
    caveMouth: "#111017", sand: "#b8a274", bridge: "#8f6c45",
    lampGlow: "#ffd27a", crystal: "#8fe3ff", monolith: "#8a98a8", fountain: "#4a8fbf",
  },
  farm: {
    ground: "#5c743d", grassA: "#526d36", grassB: "#6a8345", flower: "#e6d27a",
    path: "#b99b6b", pathAlt: "#a08355", pathEdge: "#7f663f",
    stone: "#8d887b", stoneAlt: "#777265", stoneEdge: "#585448",
    wall: "#766e61", wallAlt: "#585145", wallHi: "#938a7b",
    roof: "#9c5a3b", roofAlt: "#7a432b", roofHi: "#bd7653", roofDark: "#552c1c",
    facade: "#ad9a7a", facadeDark: "#75654c", window: "#f4cc72", door: "#3d2817",
    tree: "#355c2e", treeHi: "#4e7c3c", treeDark: "#224020", trunk: "#61432a",
    water: "#3f78a6", waterAlt: "#5b9ac8", foam: "#b5dbec",
    rock: "#827b6f", rockAlt: "#625c52", snow: "rgba(0,0,0,0)",
    fence: "#8a6840", field: "#c7a94a", fieldAlt: "#a88d39",
    caveFloor: "#3f3b44", caveFloorAlt: "#35313a", caveWall: "#25222b", caveWallAlt: "#19171e",
    caveMouth: "#111017", sand: "#c0aa76", bridge: "#927047",
    lampGlow: "#ffd27a", crystal: "#8fe3ff", monolith: "#8a98a8", fountain: "#4a8fbf",
  },
  meadow: {
    ground: "#5c8746", grassA: "#517a3e", grassB: "#6e9a54", flower: "#f0e3a0",
    path: "#c2a777", pathAlt: "#aa9061", pathEdge: "#877147",
    stone: "#98948a", stoneAlt: "#817d73", stoneEdge: "#615e56",
    wall: "#7b756c", wallAlt: "#5d5851", wallHi: "#989185",
    roof: "#985845", roofAlt: "#764232", roofHi: "#bb765c", roofDark: "#512b20",
    facade: "#ae9e81", facadeDark: "#766a53", window: "#f5cf78", door: "#3c2918",
    tree: "#346531", treeHi: "#4f8847", treeDark: "#214521", trunk: "#64462c",
    water: "#3f7fae", waterAlt: "#61a2cc", foam: "#c0e2f0",
    rock: "#858077", rockAlt: "#655f57", snow: "rgba(0,0,0,0)",
    fence: "#8a6840", field: "#b9a44e", fieldAlt: "#9c883c",
    caveFloor: "#3f3b44", caveFloorAlt: "#35313a", caveWall: "#25222b", caveWallAlt: "#19171e",
    caveMouth: "#111017", sand: "#c6b07c", bridge: "#927047",
    lampGlow: "#ffd27a", crystal: "#8fe3ff", monolith: "#8a98a8", fountain: "#4a8fbf",
  },
  woods: {
    ground: "#385738", grassA: "#304e32", grassB: "#456a43", flower: "#b7cf7a",
    path: "#a68d66", pathAlt: "#907852", pathEdge: "#6d5a3d",
    stone: "#8b887f", stoneAlt: "#737067", stoneEdge: "#55524b",
    wall: "#6d685f", wallAlt: "#504c45", wallHi: "#857f75",
    roof: "#7a4d3b", roofAlt: "#5f382b", roofHi: "#98654f", roofDark: "#43261e",
    facade: "#9c8d74", facadeDark: "#695c49", window: "#f2c66b", door: "#33210f",
    tree: "#1f482b", treeHi: "#347040", treeDark: "#13301d", trunk: "#503520",
    water: "#31648a", waterAlt: "#4a86ae", foam: "#9dc7dc",
    rock: "#706d67", rockAlt: "#524f4a", snow: "rgba(0,0,0,0)",
    fence: "#755534", field: "#6f7c3d", fieldAlt: "#5d6832",
    caveFloor: "#3b3840", caveFloorAlt: "#312f37", caveWall: "#201e26", caveWallAlt: "#141319",
    caveMouth: "#0b0a10", sand: "#ae9b6e", bridge: "#876642",
    lampGlow: "#ffd27a", crystal: "#8fe3ff", monolith: "#8a98a8", fountain: "#4a8fbf",
  },
  cave: {
    ground: "#2f2d36", grassA: "#2a2831", grassB: "#34323c", flower: "#6fd6d0",
    path: "#47434d", pathAlt: "#3b3741", pathEdge: "#2a2730",
    stone: "#524e58", stoneAlt: "#443f49", stoneEdge: "#302c35",
    wall: "#2a2730", wallAlt: "#1e1c24", wallHi: "#3b3743",
    roof: "#38333f", roofAlt: "#282430", roofHi: "#4a4554", roofDark: "#1a1722",
    facade: "#4a4550", facadeDark: "#332f3a", window: "#e8b45a", door: "#17131b",
    tree: "#33443b", treeHi: "#486050", treeDark: "#1f2d27", trunk: "#38291f",
    water: "#2f6b84", waterAlt: "#5fa3bc", foam: "#9fd6e6",
    rock: "#4a4550", rockAlt: "#34303a", snow: "rgba(0,0,0,0)",
    fence: "#5c5044", field: "#4b4d41", fieldAlt: "#3f4236",
    caveFloor: "#413d47", caveFloorAlt: "#37343d", caveWall: "#27242d", caveWallAlt: "#19171f",
    caveMouth: "#0a090f", sand: "#5e5852", bridge: "#5f4c40",
    lampGlow: "#ffc66a", crystal: "#7ff2e0", monolith: "#66727f", fountain: "#3f7f9f",
  },
  ridge: {
    ground: "#697679", grassA: "#5f6c6f", grassB: "#788587", flower: "#d8e6f0",
    path: "#9ba2a5", pathAlt: "#868d90", pathEdge: "#646b70",
    stone: "#a2a6a6", stoneAlt: "#8a8e8f", stoneEdge: "#686d71",
    wall: "#767d83", wallAlt: "#596066", wallHi: "#929a9f",
    roof: "#746c75", roofAlt: "#58515a", roofHi: "#918890", roofDark: "#3f3941",
    facade: "#979795", facadeDark: "#6a6b6b", window: "#ffd27a", door: "#2e2a2c",
    tree: "#435e56", treeHi: "#5d7c71", treeDark: "#2c413c", trunk: "#4a443f",
    water: "#4a7f9f", waterAlt: "#6aa0bf", foam: "#c5e0ee",
    rock: "#6e787f", rockAlt: "#505a62", snow: "#c8d7e1",
    fence: "#77736b", field: "#898d70", fieldAlt: "#727658",
    caveFloor: "#48454f", caveFloorAlt: "#3b3941", caveWall: "#2b2932", caveWallAlt: "#1e1d24",
    caveMouth: "#101017", sand: "#b3aea0", bridge: "#898074",
    lampGlow: "#ffd894", crystal: "#9fe8ff", monolith: "#a7b6c6", fountain: "#5c97b5",
  },
};

PALETTES.coast = {
  ...PALETTES.meadow,
  ground: "#5d8a5a", grassA: "#527e52", grassB: "#6e9c68", flower: "#f2e4a2",
  path: "#c9b183", pathAlt: "#b39a6c", pathEdge: "#8c7650",
  stone: "#a9a79c", stoneAlt: "#908e84", stoneEdge: "#6c6a62",
  wall: "#7f7a6e", wallAlt: "#5f5a50", wallHi: "#9c978a",
  roof: "#3f7f86", roofAlt: "#2f646d", roofHi: "#5fa3a8", roofDark: "#21464d",
  facade: "#b5ab92", facadeDark: "#7c725e", window: "#ffd98a", door: "#3d2a1c",
  tree: "#2e6039", treeHi: "#4a844d", treeDark: "#1c4028", trunk: "#61462f",
  water: "#2f86a8", waterAlt: "#5cb4cf", foam: "#d2f1f5",
  rock: "#8a877f", rockAlt: "#69665e", snow: "rgba(0,0,0,0)",
  fence: "#8d6b45", field: "#a8a85a", fieldAlt: "#8c8d49",
  caveFloor: "#3f3b44", caveFloorAlt: "#35313a", caveWall: "#25222b", caveWallAlt: "#19171e",
  caveMouth: "#111017", sand: "#dfd0a0", bridge: "#a07c50",
  lampGlow: "#ffe0a0", crystal: "#8ff2ee", monolith: "#9aa8b4", fountain: "#4fa4c2",
};
PALETTES.marsh = {
  ...PALETTES.woods,
  ground: "#45634a", grassA: "#3c5842", grassB: "#527257", flower: "#d8e6a2",
  path: "#8f7c58", pathAlt: "#7a6848", pathEdge: "#5c4d36",
  stone: "#7e8378", stoneAlt: "#676c63", stoneEdge: "#4a4f48",
  tree: "#224c38", treeHi: "#37735a", treeDark: "#143124", trunk: "#4d3a28",
  water: "#2e5d63", waterAlt: "#4b8387", foam: "#b7d8d2",
  rock: "#6c746c", rockAlt: "#505750", snow: "rgba(0,0,0,0)",
  fence: "#705b3e", field: "#63764a", fieldAlt: "#52633d",
  caveFloor: "#3a3d3a", caveFloorAlt: "#303330", caveWall: "#202421", caveWallAlt: "#131614",
  caveMouth: "#0a0c0c", sand: "#a99a76", bridge: "#836b47",
  lampGlow: "#ffd88a", crystal: "#8febe2", monolith: "#83988e", fountain: "#3d8890",
};
PALETTES.harbor = {
  ...PALETTES.town,
  ground: "#4d7a64", grassA: "#446e59", grassB: "#5c8a72", flower: "#f2df9c",
  path: "#c2b08a", pathAlt: "#aa9873", pathEdge: "#827255",
  stone: "#a9a696", stoneAlt: "#918e7f", stoneEdge: "#6c695d",
  wall: "#7d7a6e", wallAlt: "#5e5b52", wallHi: "#999689",
  roof: "#3f7f86", roofAlt: "#2f636a", roofHi: "#5da6aa", roofDark: "#20464b",
  facade: "#b8ad93", facadeDark: "#7e735f", window: "#ffe08a", door: "#3d2a1c",
  tree: "#2f6546", treeHi: "#4a8961", treeDark: "#1c4230", trunk: "#5e452f",
  water: "#2f86a8", waterAlt: "#5cb4cf", foam: "#d2f1f5",
  rock: "#8a887f", rockAlt: "#68665e", snow: "rgba(0,0,0,0)",
  fence: "#8d6b45", field: "#9aa05c", fieldAlt: "#818748",
  caveFloor: "#3f3b44", caveFloorAlt: "#35313a", caveWall: "#25222b", caveWallAlt: "#19171e",
  caveMouth: "#111017", sand: "#e2d3a4", bridge: "#a07c50",
  lampGlow: "#ffe0a0", crystal: "#8ff2ee", monolith: "#9aa8b4", fountain: "#4fa4c2",
};
PALETTES.causeway = {
  ...PALETTES.ridge,
  ground: "#3d7388", grassA: "#35667a", grassB: "#4c859b", flower: "#b8ecf0",
  path: "#9aa7a8", pathAlt: "#849294", pathEdge: "#626f73",
  stone: "#a7acab", stoneAlt: "#8d9392", stoneEdge: "#657075",
  wall: "#7b8489", wallAlt: "#5d666b", wallHi: "#99a2a6",
  roof: "#55727c", roofAlt: "#3f5a63", roofHi: "#77929b", roofDark: "#293f47",
  facade: "#9ca3a2", facadeDark: "#6f7675", window: "#ffe0a0", door: "#2c3338",
  tree: "#3d5f62", treeHi: "#587d7f", treeDark: "#264246", trunk: "#4d4b45",
  water: "#1f5f7c", waterAlt: "#3e8ca8", foam: "#b9e3ee",
  rock: "#7a8a92", rockAlt: "#596972", snow: "rgba(0,0,0,0)",
  fence: "#787c72", field: "#5d807f", fieldAlt: "#4b6d6c",
  caveFloor: "#3d4a52", caveFloorAlt: "#333f47", caveWall: "#25323a", caveWallAlt: "#18232a",
  caveMouth: "#0d1418", sand: "#b8b6a2", bridge: "#8d8f86",
  lampGlow: "#ffe3aa", crystal: "#9ff2ee", monolith: "#a7bcc2", fountain: "#4f9db5",
};
PALETTES.abyss = {
  ...PALETTES.cave,
  ground: "#1d3c4f", grassA: "#193548", grassB: "#284c61", flower: "#7ff2e0",
  path: "#3d5b6c", pathAlt: "#334e5d", pathEdge: "#223a47",
  stone: "#4c6674", stoneAlt: "#3e5663", stoneEdge: "#2a3f4b",
  wall: "#2d4a5a", wallAlt: "#203745", wallHi: "#446173",
  roof: "#2a4b60", roofAlt: "#1c3648", roofHi: "#426a82", roofDark: "#132633",
  facade: "#4d6678", facadeDark: "#34495a", window: "#8ff2ee", door: "#11202a",
  tree: "#1f4f56", treeHi: "#32777a", treeDark: "#133538", trunk: "#274146",
  water: "#143c58", waterAlt: "#2f7890", foam: "#a6e6ec",
  rock: "#456b7a", rockAlt: "#30515f", snow: "rgba(0,0,0,0)",
  fence: "#4c6570", field: "#35606a", fieldAlt: "#2b525b",
  caveFloor: "#2a4a5c", caveFloorAlt: "#223e4e", caveWall: "#1a3240", caveWallAlt: "#102430",
  caveMouth: "#08151d", sand: "#7e9da2", bridge: "#587682",
  lampGlow: "#8ff2ee", crystal: "#8ff2ee", monolith: "#86b8c5", fountain: "#3f93ad",
};
PALETTES.foundry = {
  ...PALETTES.town,
  ground: "#5b5147", grassA: "#52493f", grassB: "#665b4f", flower: "#e0b45c",
  path: "#b8a17c", pathAlt: "#9c8260", pathEdge: "#756046",
  stone: "#a39a88", stoneAlt: "#887f70", stoneEdge: "#635c52",
  wall: "#7b7266", wallAlt: "#595247", wallHi: "#978d7e",
  roof: "#8a5a3a", roofAlt: "#6a432b", roofHi: "#a9744e", roofDark: "#47301f",
  facade: "#b8aa8f", facadeDark: "#7d705b", window: "#ffd58a", door: "#3b2a1c",
  tree: "#3a5c3e", treeHi: "#527d54", treeDark: "#243e28", trunk: "#5f4632",
  water: "#3f6a74", waterAlt: "#5f949c", foam: "#c6e2e2",
  rock: "#8a8176", rockAlt: "#686055", snow: "rgba(0,0,0,0)",
  fence: "#7d6244", field: "#9c8a52", fieldAlt: "#817244",
  caveFloor: "#3f3b44", caveFloorAlt: "#35313a", caveWall: "#25222b", caveWallAlt: "#19171e",
  caveMouth: "#111017", sand: "#c9b68a", bridge: "#96744c",
  lampGlow: "#ffd27a", crystal: "#8fe3ff", monolith: "#8a98a8", fountain: "#4f93a8",
  metal: "#7a766c", metalAlt: "#56534d", metalHi: "#aba598", rust: "#a5673f", ember: "#ff9d4a", steam: "#d8e2e4",
};
PALETTES.quarry = {
  ...PALETTES.farm,
  ground: "#7a5a44", grassA: "#6f503e", grassB: "#8a6a50", flower: "#f0cf8a",
  path: "#b0885c", pathAlt: "#976f49", pathEdge: "#6f4f34",
  stone: "#a1866a", stoneAlt: "#876c54", stoneEdge: "#624a3c",
  wall: "#8a7460", wallAlt: "#665344", wallHi: "#a59078",
  roof: "#7f5238", roofAlt: "#603c29", roofHi: "#9d6d4d", roofDark: "#3f281b",
  facade: "#b59b7c", facadeDark: "#7f6a51", window: "#ffd58a", door: "#3a2819",
  tree: "#4f5a38", treeHi: "#6b7a49", treeDark: "#353e25", trunk: "#5d4430",
  water: "#4a6560", waterAlt: "#6a8a84", foam: "#d4e4dc",
  rock: "#8c715a", rockAlt: "#6b5442", snow: "rgba(0,0,0,0)",
  fence: "#816143", field: "#9c8452", fieldAlt: "#826c43",
  caveFloor: "#463d3b", caveFloorAlt: "#39312f", caveWall: "#282220", caveWallAlt: "#191514",
  caveMouth: "#100d0d", sand: "#c6ad82", bridge: "#8f6c46",
  lampGlow: "#ffd48a", crystal: "#ffb36a", monolith: "#9c8a7a", fountain: "#61827a",
  metal: "#8a7a68", metalAlt: "#5f5348", metalHi: "#b9a88f", rust: "#b8643d", ember: "#ff9a45", steam: "#f0e4d2",
};
PALETTES.factory = {
  ...PALETTES.ridge,
  ground: "#433d3c", grassA: "#3c3636", grassB: "#4c4542", flower: "#f0b060",
  path: "#6b5e55", pathAlt: "#5b4f47", pathEdge: "#413832",
  stone: "#7a7067", stoneAlt: "#635a53", stoneEdge: "#463f3b",
  wall: "#6f665e", wallAlt: "#514a44", wallHi: "#8d8277",
  roof: "#6a4d40", roofAlt: "#4e382e", roofHi: "#8a6655", roofDark: "#34241d",
  facade: "#948576", facadeDark: "#66594e", window: "#ffb05a", door: "#2b2019",
  tree: "#3d4f45", treeHi: "#566f60", treeDark: "#27352e", trunk: "#4d3d30",
  water: "#3a5b68", waterAlt: "#5a7f8b", foam: "#c4dce0",
  rock: "#665f5a", rockAlt: "#4a4541", snow: "rgba(0,0,0,0)",
  fence: "#6d5b49", field: "#6b5a4a", fieldAlt: "#594b3e",
  caveFloor: "#403c3c", caveFloorAlt: "#353232", caveWall: "#272424", caveWallAlt: "#181616",
  caveMouth: "#0f0d0d", sand: "#b09b80", bridge: "#7d644b",
  lampGlow: "#ffb86a", crystal: "#ffb36a", monolith: "#8a8a8e", fountain: "#4f7f8a",
  metal: "#77726b", metalAlt: "#4f4c48", metalHi: "#a19b90", rust: "#a05f3f", ember: "#ff8a3a", steam: "#c7d2d4",
};
PALETTES.boiler = {
  ...PALETTES.abyss,
  ground: "#33454c", grassA: "#2d3d44", grassB: "#3a4f56", flower: "#ffa45a",
  path: "#566a6d", pathAlt: "#47595c", pathEdge: "#314146",
  stone: "#668086", stoneAlt: "#52686d", stoneEdge: "#35484e",
  wall: "#4f666b", wallAlt: "#374b50", wallHi: "#6d878b",
  roof: "#4a5e62", roofAlt: "#34464a", roofHi: "#667d82", roofDark: "#223236",
  facade: "#66797c", facadeDark: "#46585c", window: "#ffb05a", door: "#1d2c30",
  tree: "#36515a", treeHi: "#4c6f77", treeDark: "#233941", trunk: "#3f4a4a",
  water: "#1f4f5a", waterAlt: "#3b7781", foam: "#bde0e2",
  rock: "#4f666b", rockAlt: "#3a4d52", snow: "rgba(0,0,0,0)",
  fence: "#556467", field: "#3d5c60", fieldAlt: "#314b4f",
  caveFloor: "#2c4a53", caveFloorAlt: "#233d45", caveWall: "#1b3037", caveWallAlt: "#102026",
  caveMouth: "#081418", sand: "#7f9798", bridge: "#5f7a7c",
  lampGlow: "#ffb46a", crystal: "#8ff2ee", monolith: "#84a6ae", fountain: "#3d8a94",
  metal: "#6d8588", metalAlt: "#43565c", metalHi: "#9db5b5", rust: "#b06846", ember: "#ff9b52", steam: "#d9ecec",
};
PALETTES.engine = {
  ...PALETTES.abyss,
  ground: "#293142", grassA: "#242b3b", grassB: "#343d50", flower: "#ff8a52",
  path: "#454c60", pathAlt: "#383f51", pathEdge: "#252b3a",
  stone: "#5d6578", stoneAlt: "#485064", stoneEdge: "#2f3546",
  wall: "#4d556a", wallAlt: "#343b4f", wallHi: "#6c758b",
  roof: "#444d66", roofAlt: "#30384e", roofHi: "#616b87", roofDark: "#1e2436",
  facade: "#626b80", facadeDark: "#434b60", window: "#ffb05a", door: "#171c2b",
  tree: "#344152", treeHi: "#4a5b70", treeDark: "#222c3a", trunk: "#3e3d46",
  water: "#173a52", waterAlt: "#2e637b", foam: "#a6d4e2",
  rock: "#4a536a", rockAlt: "#363e52", snow: "rgba(0,0,0,0)",
  fence: "#515a70", field: "#394860", fieldAlt: "#2d3a4e",
  caveFloor: "#2a3146", caveFloorAlt: "#22283a", caveWall: "#1a1f30", caveWallAlt: "#101522",
  caveMouth: "#070b14", sand: "#7a869c", bridge: "#58627a",
  lampGlow: "#ff9b52", crystal: "#ff9b52", monolith: "#8f9ab5", fountain: "#3f7d9e",
  metal: "#6b7385", metalAlt: "#3f4658", metalHi: "#9fabc0", rust: "#b35d43", ember: "#ff7a3a", steam: "#cbd5e8",
};
PALETTES.feywood = {
  ...PALETTES.meadow,
  ground: "#3f5a52", grassA: "#365048", grassB: "#4f6e63", flower: "#e6d890",
  path: "#b8a98c", pathAlt: "#9c8d72", pathEdge: "#746953",
  stone: "#9fa8a8", stoneAlt: "#858f92", stoneEdge: "#5f6a70",
  wall: "#6f7f80", wallAlt: "#4f5f62", wallHi: "#94a4a2",
  roof: "#4f7f7a", roofAlt: "#365f5c", roofHi: "#75a8a0", roofDark: "#234442",
  facade: "#b8b09a", facadeDark: "#7d7564", window: "#ffe0a0", door: "#3a2c30",
  tree: "#2e5a4a", treeHi: "#4b846c", treeDark: "#19382f", trunk: "#5d4636",
  water: "#3d7f96", waterAlt: "#6ab2c4", foam: "#d2f0f2",
  rock: "#878f8d", rockAlt: "#646c6b", snow: "rgba(0,0,0,0)",
  fence: "#816b50", field: "#75825a", fieldAlt: "#616e4a",
  caveFloor: "#3f3b44", caveFloorAlt: "#35313a", caveWall: "#25222b", caveWallAlt: "#19171e",
  caveMouth: "#111017", sand: "#c9bd9a", bridge: "#967a58",
  lampGlow: "#ffe6a0", crystal: "#b8f2ff", monolith: "#9ab2c0", fountain: "#5ac0d0",
};
PALETTES.gloam = {
  ...PALETTES.woods,
  ground: "#33354f", grassA: "#2c2e45", grassB: "#404261", flower: "#9fe0d0",
  path: "#6f6884", pathAlt: "#5d566f", pathEdge: "#423d54",
  stone: "#7a7b96", stoneAlt: "#62637d", stoneEdge: "#45465e",
  wall: "#5d5c72", wallAlt: "#414054", wallHi: "#7c7b93",
  roof: "#4f4266", roofAlt: "#39304c", roofHi: "#71609a", roofDark: "#241e33",
  facade: "#8a82a0", facadeDark: "#5d5670", window: "#ffe8a0", door: "#252033",
  tree: "#1e3a3d", treeHi: "#32606a", treeDark: "#12272b", trunk: "#473a48",
  water: "#2a4a62", waterAlt: "#4d7d9a", foam: "#b8dddd",
  rock: "#5d5d74", rockAlt: "#43435a", snow: "rgba(0,0,0,0)",
  fence: "#655a70", field: "#4a5565", fieldAlt: "#3d4758",
  caveFloor: "#37344a", caveFloorAlt: "#2d2b3e", caveWall: "#201e30", caveWallAlt: "#141322",
  caveMouth: "#0a0914", sand: "#9a93a8", bridge: "#7a6a7a",
  lampGlow: "#b8f2e0", crystal: "#9ff2ee", monolith: "#8e9ab5", fountain: "#4d8ea8",
};
PALETTES.moonmere = {
  ...PALETTES.feywood,
  ground: "#486a68", grassA: "#3f605e", grassB: "#5c807a", flower: "#f0e6a8",
  path: "#b8b4a8", pathAlt: "#9c998d", pathEdge: "#747369",
  stone: "#a5b2b8", stoneAlt: "#8a989f", stoneEdge: "#637178",
  wall: "#728a92", wallAlt: "#536a72", wallHi: "#94adb2",
  roof: "#5a6f9a", roofAlt: "#425378", roofHi: "#7f94c0", roofDark: "#2d3a57",
  facade: "#b0b6c2", facadeDark: "#767d8c", window: "#fff0b0", door: "#2f3448",
  tree: "#2a505a", treeHi: "#447c88", treeDark: "#18343e", trunk: "#4f4658",
  water: "#3a6f9a", waterAlt: "#72add4", foam: "#e6f6ff",
  rock: "#88939f", rockAlt: "#657080", snow: "rgba(0,0,0,0)",
  fence: "#7d7c8a", field: "#647c86", fieldAlt: "#526a74",
  caveFloor: "#33405a", caveFloorAlt: "#2a354c", caveWall: "#1e273a", caveWallAlt: "#131b2a",
  caveMouth: "#0a0f1a", sand: "#cfd0c8", bridge: "#8f93a0",
  lampGlow: "#e6f2ff", crystal: "#b8f2ff", monolith: "#a2b8cc", fountain: "#66c0de",
};
PALETTES.dream = {
  ...PALETTES.abyss,
  ground: "#2d2a4a", grassA: "#272443", grassB: "#39355c", flower: "#f2e0a0",
  path: "#67638f", pathAlt: "#56527c", pathEdge: "#3a375c",
  stone: "#8a87b2", stoneAlt: "#736f9c", stoneEdge: "#4d4a70",
  wall: "#5f5b88", wallAlt: "#413d62", wallHi: "#817daf",
  roof: "#4f4a7a", roofAlt: "#39345c", roofHi: "#7069a8", roofDark: "#24203f",
  facade: "#8a84b0", facadeDark: "#5d5880", window: "#ffe6a0", door: "#211d38",
  tree: "#2f4a6a", treeHi: "#4a7090", treeDark: "#1d3048", trunk: "#3a3558",
  water: "#1f2f62", waterAlt: "#3f5ca8", foam: "#d8e4ff",
  rock: "#5a5888", rockAlt: "#403e68", snow: "rgba(0,0,0,0)",
  fence: "#5d5a88", field: "#454c7a", fieldAlt: "#383f66",
  caveFloor: "#302c52", caveFloorAlt: "#272346", caveWall: "#1d1a3a", caveWallAlt: "#11102a",
  caveMouth: "#080716", sand: "#9a96be", bridge: "#8a84b2",
  lampGlow: "#ffe6a0", crystal: "#d8e8ff", monolith: "#a8a8d8", fountain: "#6a8ce0",
  carpetBase: "#3f3670", carpetEdge: "#e0c070", carpetHi: "#6458a0",
};
PALETTES.interior_wood = {
  ...PALETTES.town,
  ground: "#5b3e29", woodFloor: "#5d3f2a", woodFloorDark: "#46301f", woodFloorHi: "#7b5738",
  wallBase: "#4c3628", wallDark: "#2d2019", wallPanel: "#6b4631", wallTrim: "#91643c",
  carpetBase: "#8c2f38", carpetEdge: "#d9b25c", carpetHi: "#b24a53", floorBase: "#5b3e29",
  window: "#ffd27a", lampGlow: "#ffd27a",
};
PALETTES.interior_temple = {
  ...PALETTES.town,
  ground: "#9a9384", woodFloor: "#6a5138", woodFloorDark: "#4e3a27", woodFloorHi: "#876848",
  wallBase: "#d8cfb8", wallDark: "#9d927a", wallPanel: "#c6baa0", wallTrim: "#c9a23c",
  carpetBase: "#8f2f38", carpetEdge: "#e0b45c", carpetHi: "#b24a53", floorBase: "#979182",
  stone: "#a39c8c", stoneAlt: "#8f8879", stoneEdge: "#6a6458", window: "#ffe08a", lampGlow: "#ffd27a",
};
PALETTES.interior_forge = {
  ...PALETTES.town,
  ground: "#4e4a54", woodFloor: "#5d4530", woodFloorDark: "#463222", woodFloorHi: "#785a3e",
  wallBase: "#4b443f", wallDark: "#2b2724", wallPanel: "#5e5349", wallTrim: "#7a5c3c",
  carpetBase: "#6b3a2f", carpetEdge: "#c99a54", carpetHi: "#8f4d3c", floorBase: "#4e4a54",
  stone: "#5a5561", stoneAlt: "#48444f", stoneEdge: "#322f37", window: "#ffb15a", lampGlow: "#ffb15a",
};
PALETTES.interior_fey = {
  ...PALETTES.interior_temple,
  ground: "#3f4866", woodFloor: "#4f5a7a", woodFloorDark: "#383f5c", woodFloorHi: "#6f7a9c",
  wallBase: "#5d6688", wallDark: "#3a4160", wallPanel: "#4f5878", wallTrim: "#b8a878",
  carpetBase: "#3f4f8a", carpetEdge: "#e6d490", carpetHi: "#5d70b0", floorBase: "#4a5676",
  stone: "#7f8eb0", stoneAlt: "#6a7898", stoneEdge: "#4c5876",
  water: "#4a8fb0", waterAlt: "#7cc4de", foam: "#e6f8ff",
  window: "#d8f0ff", lampGlow: "#c8e8ff", crystal: "#b8f2ff",
};

function hash2(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 2147483647) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function shade(hex, amount) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

function rgba(hex, alpha) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

function drawShadow(ctx, cx, cy, w, h) {
  ctx.fillStyle = "rgba(0, 0, 0, 0.30)";
  ctx.beginPath();
  ctx.ellipse(cx, cy, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawLabel(ctx, text, cx, y, color = "#f0e6cf") {
  ctx.save();
  ctx.font = "600 10px ui-monospace, Menlo, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  const tw = ctx.measureText(text).width;
  const cw = ctx.canvas.width;
  const ch = ctx.canvas.height;
  let tx = cx;
  if (tw + 12 >= cw) tx = cw / 2;
  else tx = Math.max(6 + tw / 2, Math.min(cw - 6 - tw / 2, tx));
  const ty = Math.max(14, Math.min(ch - 2, y));
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(5, 8, 12, 0.94)";
  ctx.strokeText(text, tx, ty);
  ctx.fillStyle = color;
  ctx.fillText(text, tx, ty);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Humanoid sprites (player vocations + NPC role details)
// ---------------------------------------------------------------------------
const HUMAN_LOOKS = {
  fighter: { hair: "short", head: "hair", weapon: "sword", cape: false },
  archer: { hair: "hood", head: "hood", weapon: "bow", cape: true },
  magician: { hair: "hat", head: "hat", weapon: "staff", cape: true },
  paladin: { hair: "helm", head: "helm", weapon: "mace", shield: true },
  captain_orla: { hair: "helm", head: "helm", weapon: "spear", shield: true, plume: "#b9483c" },
  guard_borin: { hair: "helm", head: "helm", weapon: "spear" },
  guard_sena: { hair: "helm", head: "helm", weapon: "spear" },
  guard_pell: { hair: "helm", head: "helm", weapon: "spear" },
  merchant_tobin: { hair: "cap", head: "cap", pack: true },
  smith_hagar: { hair: "bald", head: "bald", apron: true, weapon: "hammer" },
  sister_elowen: { hair: "veil", head: "veil", staff: true },
  innkeeper_merta: { hair: "bun", head: "hair", apron: true },
  shepherd_ilse: { hair: "braid", head: "hair", crook: true },
  ranger_tamsin: { hair: "hood", head: "hood", weapon: "bow", cape: true },
  miner_bram: { hair: "helmet", head: "helmet", lamp: true, weapon: "pick" },
  warden_corwin: { hair: "helm", head: "helm", weapon: "spear", cape: true, plume: "#cfd9e6" },
  elder_marlow: { hair: "short", head: "hair", crook: true },
  baker_bess: { hair: "bun", head: "hair", apron: true },
  child_nell: { hair: "short", head: "hair" },
  stablehand_toby: { hair: "cap", head: "cap", pack: true },
  herbalist_mae: { hair: "braid", head: "hair", apron: true },
  acolyte_fenn: { hair: "veil", head: "veil" },
  clerk_sylvie: { hair: "bun", head: "hair", apron: true },
  apprentice_pip: { hair: "short", head: "hair", apron: true, weapon: "hammer" },
  bard_wren: { hair: "hat", head: "hat", weapon: "staff" },
  traveler_garrick: { hair: "hood", head: "hood", cape: true },
  guildmaster_edric: { hair: "short", head: "hair", shield: true },
  guild_scout_lyra: { hair: "hood", head: "hood", weapon: "bow", cape: true },
  banker_quill: { hair: "bald", head: "bald", apron: true },
  teller_odile: { hair: "bun", head: "hair" },
  farmer_holt: { hair: "cap", head: "cap", apron: true },
  peddler_lorcan: { hair: "hat", head: "hat", pack: true, cape: true },
  woodcutter_bren: { hair: "hood", head: "hood", crook: false, weapon: "pick" },
  ridge_scout_maddox: { hair: "hood", head: "hood", weapon: "bow", cape: true, plume: "#9fc6e2" },
  harborwarden_lysa: { hair: "cap", head: "cap", weapon: "spear", cape: true },
  merchant_maris: { hair: "bun", head: "hair", apron: true, pack: true },
  tide_speaker_nerissa: { hair: "veil", head: "veil", staff: true, cape: true },
  tide_sister_mira: { hair: "veil", head: "veil", staff: true },
  reef_smith_calder: { hair: "bald", head: "bald", apron: true, weapon: "hammer" },
  ferryman_odell: { hair: "hat", head: "hat", pack: true, cape: true },
  shell_singer_lyric: { hair: "braid", head: "hair", staff: true, cape: true },
  foreman_hester: { hair: "cap", head: "cap", apron: true },
  quartermaster_della: { hair: "bun", head: "hair", apron: true, pack: true },
  artificer_brann: { hair: "bald", head: "bald", apron: true, weapon: "hammer" },
  mender_ysolde: { hair: "veil", head: "veil", staff: true },
  rigger_otis: { hair: "helmet", head: "helmet", lamp: true, weapon: "pick" },
  forge_mistress_kael: { hair: "braid", head: "hair", apron: true, weapon: "hammer", cape: true },
  sentry_halden: { hair: "helm", head: "helm", weapon: "spear", shield: true, plume: "#e0a04a" },
  clerk_fenwick: { hair: "short", head: "hair", apron: true },
  stoker_gus: { hair: "cap", head: "cap", apron: true },
  warden_sylvara: { hair: "braid", head: "hair", cape: true, weapon: "staff" },
  merchant_aelith: { hair: "bun", head: "hair", pack: true, cape: true },
  feywright_nim: { hair: "short", head: "hair", apron: true, weapon: "hammer" },
  springkeeper_niamh: { hair: "veil", head: "veil", staff: true },
  wayfinder_rowan: { hair: "hood", head: "hood", cape: true, crook: true },
  forager_briony: { hair: "braid", head: "hair", apron: true, pack: true },
  grovekeeper_maelis: { hair: "braid", head: "hair", staff: true, cape: true },
  lorekeeper_thistle: { hair: "hat", head: "hat", staff: true },
  herald_lark: { hair: "hood", head: "hood", cape: true, weapon: "spear" },
};

function drawHumanoid(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const scale = opts.scale || 1;
  const f = opts.facing || "south";
  const look = HUMAN_LOOKS[opts.lookId] || null;
  const weapon = look?.weapon || opts.weapon || null;
  const w = 16 * scale;
  const h = 26 * scale;
  const top = baseY - h;
  const moving = Boolean(opts.moving);
  const step = moving ? Math.sin((opts.walkPhase || 0) * Math.PI * 2) : 0;
  const bob = (opts.bob || 0) + (moving ? Math.abs(step) * -1.2 * scale : 0);
  const stride = moving ? step * 2.2 * scale : 0;
  ctx.save();
  ctx.translate(0, bob);

  // Cape behind body
  if (look?.cape || opts.cape) {
    ctx.fillStyle = shade(c.secondary, -14);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.34, top + 8 * scale);
    ctx.lineTo(cx + w * 0.34, top + 8 * scale);
    ctx.lineTo(cx + w * 0.44, top + 21 * scale);
    ctx.lineTo(cx - w * 0.44, top + 21 * scale);
    ctx.closePath();
    ctx.fill();
  }
  // Legs / boots (animated stride)
  ctx.fillStyle = shade(c.secondary, -6);
  ctx.fillRect(cx - w * 0.3, baseY - 8 * scale, w * 0.24, 7 * scale + stride * 0.4);
  ctx.fillRect(cx + w * 0.06, baseY - 8 * scale, w * 0.24, 7 * scale - stride * 0.4);
  ctx.fillStyle = shade(c.secondary, -30);
  ctx.fillRect(cx - w * 0.34, baseY - 2.6 * scale, w * 0.3, 2.6 * scale);
  ctx.fillRect(cx + w * 0.04, baseY - 2.6 * scale, w * 0.3, 2.6 * scale);

  // Torso
  ctx.fillStyle = c.primary;
  ctx.fillRect(cx - w * 0.38, top + 8.5 * scale, w * 0.76, 9.5 * scale);
  // Highlight / shading on torso
  ctx.fillStyle = shade(c.primary, 16);
  ctx.fillRect(cx - w * 0.38, top + 8.5 * scale, w * 0.22, 9.5 * scale);
  // Belt / sash
  ctx.fillStyle = c.accent;
  ctx.fillRect(cx - w * 0.38, top + 14.6 * scale, w * 0.76, 2 * scale);
  ctx.fillStyle = "#2a2017";
  ctx.fillRect(cx - w * 0.08, top + 14.4 * scale, w * 0.16, 2.4 * scale);
  // Apron for smith/innkeeper
  if (look?.apron) {
    ctx.fillStyle = look.head === "bald" ? "#c9b08c" : "#d8c9b0";
    ctx.fillRect(cx - w * 0.22, top + 12.5 * scale, w * 0.44, 8.5 * scale);
    ctx.fillStyle = "rgba(0,0,0,0.15)";
    ctx.fillRect(cx - w * 0.22, top + 18 * scale, w * 0.44, 1.4 * scale);
  }
  // Shoulders / pauldrons
  ctx.fillStyle = shade(c.primary, -20);
  ctx.fillRect(cx - w * 0.5, top + 8.5 * scale, w * 0.16, 6.5 * scale);
  ctx.fillRect(cx + w * 0.34, top + 8.5 * scale, w * 0.16, 6.5 * scale);
  if (look?.head === "helm" || opts.pauldron) {
    ctx.fillStyle = c.accent;
    ctx.fillRect(cx - w * 0.54, top + 8 * scale, w * 0.22, 3.2 * scale);
    ctx.fillRect(cx + w * 0.32, top + 8 * scale, w * 0.22, 3.2 * scale);
  }
  // Arms
  ctx.fillStyle = c.detail;
  ctx.fillRect(cx - w * 0.52, top + 14 * scale, w * 0.14, 4 * scale);
  ctx.fillRect(cx + w * 0.38, top + 14 * scale, w * 0.14, 4 * scale);

  // Head
  ctx.fillStyle = c.detail;
  ctx.fillRect(cx - w * 0.27, top + 2.2 * scale, w * 0.54, 7 * scale);
  ctx.fillStyle = shade(c.detail, -24);
  ctx.fillRect(cx - w * 0.27, top + 8.2 * scale, w * 0.54, 1.2 * scale);
  // Hair / headgear
  const headType = look?.head || "hair";
  if (headType === "hat") {
    ctx.fillStyle = shade(c.secondary, -8);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.62, top + 3 * scale);
    ctx.lineTo(cx + w * 0.62, top + 3 * scale);
    ctx.lineTo(cx + w * 0.3, top - 3.5 * scale);
    ctx.lineTo(cx - w * 0.3, top - 3.5 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.fillRect(cx - w * 0.34, top + 0.3 * scale, w * 0.68, 1.6 * scale);
  } else if (headType === "hood") {
    ctx.fillStyle = c.primary;
    ctx.fillRect(cx - w * 0.33, top + 0.3 * scale, w * 0.66, 4.4 * scale);
    ctx.fillRect(cx - w * 0.36, top + 3 * scale, w * 0.12, 6 * scale);
    ctx.fillRect(cx + w * 0.24, top + 3 * scale, w * 0.12, 6 * scale);
  } else if (headType === "helm" || headType === "helmet") {
    ctx.fillStyle = shade(c.accent, 10);
    ctx.fillRect(cx - w * 0.33, top + 0.8 * scale, w * 0.66, 3.6 * scale);
    ctx.fillRect(cx - w * 0.36, top + 3.6 * scale, w * 0.12, 4.4 * scale);
    ctx.fillRect(cx + w * 0.24, top + 3.6 * scale, w * 0.12, 4.4 * scale);
    if (look?.plume) {
      ctx.fillStyle = look.plume;
      ctx.fillRect(cx - w * 0.08, top - 1.6 * scale, w * 0.16, 2.8 * scale);
    }
    if (look?.lamp) {
      ctx.fillStyle = c.accent;
      ctx.fillRect(cx - w * 0.14, top + 2.2 * scale, w * 0.28, 2 * scale);
    }
  } else if (headType === "veil") {
    ctx.fillStyle = shade(c.primary, 14);
    ctx.fillRect(cx - w * 0.34, top + 0.2 * scale, w * 0.68, 5 * scale);
    ctx.fillRect(cx - w * 0.36, top + 4 * scale, w * 0.12, 6 * scale);
    ctx.fillRect(cx + w * 0.24, top + 4 * scale, w * 0.12, 6 * scale);
  } else if (headType === "cap") {
    ctx.fillStyle = shade(c.secondary, 16);
    ctx.fillRect(cx - w * 0.34, top + 0.6 * scale, w * 0.68, 3 * scale);
    ctx.fillRect(cx - w * 0.1, top + 3 * scale, w * 0.42, 1.6 * scale);
  } else if (headType === "bald") {
    ctx.fillStyle = shade(c.detail, -22);
    ctx.fillRect(cx - w * 0.3, top + 1.8 * scale, w * 0.6, 1.4 * scale);
    ctx.fillRect(cx - w * 0.28, top + 6.2 * scale, w * 0.56, 2.2 * scale);
  } else {
    ctx.fillStyle = shade(c.secondary, 8);
    ctx.fillRect(cx - w * 0.32, top + 1 * scale, w * 0.64, 3 * scale);
    if (look?.hair === "braid") {
      ctx.fillRect(cx + w * 0.26, top + 3.5 * scale, w * 0.12, 7 * scale);
    } else if (look?.hair === "bun") {
      ctx.fillRect(cx - w * 0.12, top - 1.2 * scale, w * 0.24, 2.6 * scale);
    }
  }
  // Eyes / face
  if (f !== "north") {
    ctx.fillStyle = "#1a1410";
    const eyeY = top + 5 * scale;
    if (f === "east") ctx.fillRect(cx + w * 0.05, eyeY, 2, 2.2);
    else if (f === "west") ctx.fillRect(cx - w * 0.2, eyeY, 2, 2.2);
    else {
      ctx.fillRect(cx - w * 0.17, eyeY, 2.2, 2.2);
      ctx.fillRect(cx + w * 0.07, eyeY, 2.2, 2.2);
    }
  }
  // Beard for smith
  if (look?.head === "bald") {
    ctx.fillStyle = shade(c.secondary, 30);
    ctx.fillRect(cx - w * 0.22, top + 7 * scale, w * 0.44, 2.4 * scale);
  }

  // Weapons / tools / shield
  const swing = opts.attack ? Math.sin((opts.attack || 0) * Math.PI) : 0;
  if (weapon === "sword") {
    ctx.save();
    ctx.translate(cx + w * 0.62, top + 8 * scale);
    ctx.rotate((f === "west" ? -0.7 : 0.45) + swing * 0.9);
    ctx.fillStyle = "#dfe6ee";
    ctx.fillRect(-1.4 * scale, -12 * scale, 2.8 * scale, 13 * scale);
    ctx.fillStyle = "#c9a64e";
    ctx.fillRect(-3.6 * scale, 0, 7 * scale, 2 * scale);
    ctx.fillStyle = "#5a3d26";
    ctx.fillRect(-1 * scale, 2 * scale, 2 * scale, 4 * scale);
    ctx.restore();
  } else if (weapon === "mace" || weapon === "hammer") {
    ctx.save();
    ctx.translate(cx + w * 0.62, top + 8 * scale);
    ctx.rotate((f === "west" ? -0.7 : 0.45) + swing * 0.9);
    ctx.fillStyle = "#5a3d26";
    ctx.fillRect(-1 * scale, -8 * scale, 2.2 * scale, 13 * scale);
    ctx.fillStyle = "#b9c0cc";
    ctx.fillRect(-4 * scale, -12 * scale, 8 * scale, 5.5 * scale);
    ctx.fillStyle = "#8a93a3";
    ctx.fillRect(-4 * scale, -8 * scale, 8 * scale, 1.6 * scale);
    ctx.restore();
  } else if (weapon === "staff") {
    ctx.fillStyle = "#7a5b38";
    ctx.fillRect(cx + w * 0.56, top + 0.5 * scale, 2.6 * scale, 18 * scale);
    ctx.fillStyle = opts.orb || c.accent;
    ctx.beginPath();
    ctx.arc(cx + w * 0.7, top - 1.2 * scale, 3.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillRect(cx + w * 0.58, top - 3 * scale, 1.6 * scale, 1.6 * scale);
  } else if (weapon === "bow") {
    ctx.save();
    ctx.strokeStyle = "#d9b777";
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.arc(cx + (f === "west" ? -w * 0.74 : w * 0.74), top + 11 * scale, 6 * scale, Math.PI * 0.42, Math.PI * 1.58);
    ctx.stroke();
    ctx.strokeStyle = "rgba(240,230,205,0.7)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + (f === "west" ? -w * 0.74 : w * 0.74), top + 5.5 * scale);
    ctx.lineTo(cx + (f === "west" ? -w * 0.74 : w * 0.74), top + 16.5 * scale);
    ctx.stroke();
    ctx.restore();
  } else if (weapon === "spear") {
    ctx.fillStyle = "#6b4a2e";
    ctx.fillRect(cx + w * 0.58, top - 2 * scale, 2 * scale, 24 * scale);
    ctx.fillStyle = "#cfd7e2";
    ctx.beginPath();
    ctx.moveTo(cx + w * 0.62, top - 7 * scale);
    ctx.lineTo(cx + w * 0.74, top - 1 * scale);
    ctx.lineTo(cx + w * 0.5, top - 1 * scale);
    ctx.closePath();
    ctx.fill();
  } else if (look?.crook) {
    ctx.fillStyle = "#7b5a38";
    ctx.fillRect(cx + w * 0.58, top - 4 * scale, 2.2 * scale, 26 * scale);
    ctx.strokeStyle = "#7b5a38";
    ctx.lineWidth = 2.2 * scale;
    ctx.beginPath();
    ctx.arc(cx + w * 0.44, top - 4 * scale, 4.2 * scale, Math.PI * 0.1, Math.PI * 1.1);
    ctx.stroke();
  } else if (weapon === "pick") {
    ctx.fillStyle = "#6b4a2e";
    ctx.fillRect(cx + w * 0.58, top + 2 * scale, 2 * scale, 18 * scale);
    ctx.fillStyle = "#aeb6c2";
    ctx.fillRect(cx + w * 0.3, top + 1 * scale, 12 * scale, 2.4 * scale);
  }
  if (look?.shield || opts.shield) {
    ctx.fillStyle = "#8b6a3c";
    ctx.beginPath();
    ctx.ellipse(cx - w * 0.54, top + 13 * scale, 4.2 * scale, 5.4 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.arc(cx - w * 0.54, top + 13 * scale, 1.8 * scale, 0, Math.PI * 2);
    ctx.fill();
  }
  if (look?.pack || opts.pack) {
    ctx.fillStyle = "#6f5235";
    ctx.fillRect(cx - w * 0.5, top + 9 * scale, w * 0.18, 8 * scale);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Creature sprites
// ---------------------------------------------------------------------------
function drawWolf(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 0.95;
  const dir = opts.dir || 1;
  ctx.save();
  ctx.translate(0, opts.bob || 0);
  const w = 28 * s;
  // legs
  ctx.fillStyle = c.secondary;
  ctx.fillRect(cx - w * 0.36, baseY - 6 * s, 4 * s, 6 * s);
  ctx.fillRect(cx - w * 0.16, baseY - 5 * s, 4 * s, 5 * s);
  ctx.fillRect(cx + w * 0.12, baseY - 5 * s, 4 * s, 5 * s);
  ctx.fillRect(cx + w * 0.32, baseY - 6 * s, 4 * s, 6 * s);
  // body
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 11 * s, w * 0.48, 6.4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // fur ruff / back highlight
  ctx.fillStyle = shade(c.primary, 22);
  ctx.beginPath();
  ctx.ellipse(cx - dir * w * 0.06, baseY - 14.5 * s, w * 0.34, 2.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.ellipse(cx + dir * w * 0.12, baseY - 8.5 * s, w * 0.26, 2.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // tail
  ctx.fillStyle = c.secondary;
  ctx.beginPath();
  ctx.moveTo(cx - dir * w * 0.42, baseY - 13 * s);
  ctx.quadraticCurveTo(cx - dir * w * 0.78, baseY - 16 * s, cx - dir * w * 0.66, baseY - 22 * s);
  ctx.quadraticCurveTo(cx - dir * w * 0.54, baseY - 16 * s, cx - dir * w * 0.34, baseY - 14 * s);
  ctx.closePath();
  ctx.fill();
  // head
  const hx = cx + dir * w * 0.44;
  const hy = baseY - 15 * s;
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.ellipse(hx, hy, 7.2 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // snout
  ctx.fillStyle = c.accent;
  ctx.fillRect(hx + (dir > 0 ? 2 : -8) * s, hy + 0.5 * s, 7 * s, 4 * s);
  ctx.fillStyle = c.detail;
  ctx.fillRect(hx + (dir > 0 ? 8 : -9.5) * s, hy + 1 * s, 2 * s, 2 * s);
  // ears
  ctx.fillStyle = c.secondary;
  ctx.beginPath();
  ctx.moveTo(hx - 6 * s, hy - 4 * s);
  ctx.lineTo(hx - 4 * s, hy - 11 * s);
  ctx.lineTo(hx - 0.5 * s, hy - 5.5 * s);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + 1 * s, hy - 5.5 * s);
  ctx.lineTo(hx + 4.5 * s, hy - 11 * s);
  ctx.lineTo(hx + 6.5 * s, hy - 4 * s);
  ctx.closePath();
  ctx.fill();
  // eye glow
  ctx.fillStyle = c.detail;
  ctx.fillRect(hx + (dir > 0 ? 1.2 : -3.4) * s, hy - 2.2 * s, 2.2 * s, 1.8 * s);
  // teeth
  ctx.fillStyle = "#f4f0e4";
  if (dir > 0) {
    ctx.fillRect(hx + 3 * s, hy + 4 * s, 1.4 * s, 2 * s);
    ctx.fillRect(hx + 6 * s, hy + 4 * s, 1.4 * s, 2 * s);
  }
  ctx.restore();
}

function drawRat(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 0.95;
  ctx.save();
  ctx.translate(0, opts.bob || 0);
  // tail
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 1.8 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 7 * s, baseY - 5 * s);
  ctx.quadraticCurveTo(cx - 15 * s, baseY - 7 * s, cx - 13 * s, baseY - 13 * s);
  ctx.stroke();
  // body
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 5.5 * s, 8.5 * s, 5.4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shade(c.primary, 16);
  ctx.beginPath();
  ctx.ellipse(cx - 1 * s, baseY - 8 * s, 5.5 * s, 2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // feet
  ctx.fillStyle = c.accent;
  ctx.fillRect(cx - 4 * s, baseY - 1.6 * s, 3 * s, 1.6 * s);
  ctx.fillRect(cx + 2 * s, baseY - 1.6 * s, 3 * s, 1.6 * s);
  // head
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.ellipse(cx + 6.5 * s, baseY - 7 * s, 4.8 * s, 4.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // big round ears
  ctx.fillStyle = c.secondary;
  ctx.beginPath();
  ctx.arc(cx + 4 * s, baseY - 12 * s, 2.8 * s, 0, Math.PI * 2);
  ctx.arc(cx + 9 * s, baseY - 12 * s, 2.8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.arc(cx + 4 * s, baseY - 12 * s, 1.3 * s, 0, Math.PI * 2);
  ctx.arc(cx + 9 * s, baseY - 12 * s, 1.3 * s, 0, Math.PI * 2);
  ctx.fill();
  // snout + whiskers
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.ellipse(cx + 10.5 * s, baseY - 6 * s, 2.2 * s, 1.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(240,230,205,0.65)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(cx + 11 * s, baseY - 6 * s);
  ctx.lineTo(cx + 15 * s, baseY - 7.5 * s);
  ctx.moveTo(cx + 11 * s, baseY - 5.5 * s);
  ctx.lineTo(cx + 15 * s, baseY - 4 * s);
  ctx.stroke();
  ctx.fillStyle = "#1a1410";
  ctx.fillRect(cx + 7 * s, baseY - 8 * s, 1.8 * s, 1.8 * s);
  ctx.restore();
}

function drawRabbit(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 0.9;
  ctx.save();
  ctx.translate(0, opts.bob || 0);
  // fluffy tail
  ctx.fillStyle = c.detail;
  ctx.beginPath();
  ctx.arc(cx - 9 * s, baseY - 5 * s, 2.6 * s, 0, Math.PI * 2);
  ctx.fill();
  // body
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.ellipse(cx - 1 * s, baseY - 5.5 * s, 7.5 * s, 5.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // haunch
  ctx.fillStyle = shade(c.primary, -16);
  ctx.beginPath();
  ctx.ellipse(cx - 4 * s, baseY - 4.5 * s, 4 * s, 3.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // head
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.arc(cx + 6 * s, baseY - 8 * s, 4.4 * s, 0, Math.PI * 2);
  ctx.fill();
  // tall ears
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.ellipse(cx + 4 * s, baseY - 15.5 * s, 1.8 * s, 5.4 * s, -0.18, 0, Math.PI * 2);
  ctx.ellipse(cx + 8.4 * s, baseY - 15 * s, 1.8 * s, 5.2 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.ellipse(cx + 4 * s, baseY - 15.5 * s, 0.8 * s, 3.6 * s, -0.18, 0, Math.PI * 2);
  ctx.ellipse(cx + 8.4 * s, baseY - 15 * s, 0.8 * s, 3.4 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();
  // eye, nose
  ctx.fillStyle = "#231a14";
  ctx.fillRect(cx + 7.6 * s, baseY - 9 * s, 1.7 * s, 1.7 * s);
  ctx.fillStyle = "#d6858a";
  ctx.fillRect(cx + 9.8 * s, baseY - 7.4 * s, 1.6 * s, 1.4 * s);
  // feet
  ctx.fillStyle = c.accent;
  ctx.fillRect(cx - 5 * s, baseY - 1.4 * s, 4 * s, 1.4 * s);
  ctx.fillRect(cx + 1 * s, baseY - 1.4 * s, 4 * s, 1.4 * s);
  ctx.restore();
}

function drawDeer(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 0.95;
  const dir = opts.dir || 1;
  ctx.save();
  ctx.translate(0, opts.bob || 0);
  const w = 27 * s;
  // slender legs
  ctx.fillStyle = c.secondary;
  for (const lx of [-0.34, -0.16, 0.16, 0.34]) {
    ctx.fillRect(cx + lx * w, baseY - 8 * s, 2.4 * s, 8 * s);
  }
  // body
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 12 * s, w * 0.45, 5.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 9.6 * s, w * 0.28, 2.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // white spots
  ctx.fillStyle = c.accent;
  ctx.fillRect(cx - 4 * s, baseY - 15 * s, 1.6 * s, 1.6 * s);
  ctx.fillRect(cx + 2 * s, baseY - 16 * s, 1.6 * s, 1.6 * s);
  // tail
  ctx.fillStyle = c.accent;
  ctx.fillRect(cx - dir * w * 0.47, baseY - 15 * s, 2.4 * s, 3.4 * s);
  // neck
  ctx.fillStyle = c.primary;
  const hx = cx + dir * w * 0.36;
  const hy = baseY - 23 * s;
  ctx.fillRect(Math.min(hx, cx + dir * w * 0.16), baseY - 19 * s, 4 * s, 9 * s);
  // head
  ctx.beginPath();
  ctx.ellipse(hx, hy, 5 * s, 4 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.secondary;
  ctx.fillRect(hx + (dir > 0 ? 2.5 : -6) * s, hy, 4 * s, 3 * s);
  // ears
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.ellipse(hx - 4.4 * s, hy - 2 * s, 2.4 * s, 1.2 * s, -0.5, 0, Math.PI * 2);
  ctx.ellipse(hx + 4.4 * s, hy - 2 * s, 2.4 * s, 1.2 * s, 0.5, 0, Math.PI * 2);
  ctx.fill();
  // antlers
  ctx.strokeStyle = "#d8c9a3";
  ctx.lineWidth = 1.7 * s;
  ctx.beginPath();
  ctx.moveTo(hx - 1.4 * s, hy - 3.4 * s);
  ctx.lineTo(hx - 3.4 * s, hy - 9.5 * s);
  ctx.moveTo(hx - 2.6 * s, hy - 7 * s);
  ctx.lineTo(hx - 5.4 * s, hy - 8 * s);
  ctx.moveTo(hx + 1.4 * s, hy - 3.4 * s);
  ctx.lineTo(hx + 3.4 * s, hy - 9.5 * s);
  ctx.moveTo(hx + 2.6 * s, hy - 7 * s);
  ctx.lineTo(hx + 5.4 * s, hy - 8 * s);
  ctx.stroke();
  // eye
  ctx.fillStyle = "#1b140f";
  ctx.fillRect(hx + (dir > 0 ? 0.8 : -2.4) * s, hy - 1.4 * s, 1.8 * s, 1.8 * s);
  ctx.restore();
}

function drawBoar(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 1.02;
  const dir = opts.dir || 1;
  ctx.save();
  ctx.translate(0, opts.bob || 0);
  const w = 28 * s;
  // stubby legs
  ctx.fillStyle = c.secondary;
  for (const lx of [-0.34, -0.12, 0.14, 0.34]) {
    ctx.fillRect(cx + lx * w, baseY - 5.4 * s, 4.4 * s, 5.4 * s);
  }
  // bulky body
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 10 * s, w * 0.49, 7.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // bristly back ridge
  ctx.strokeStyle = c.secondary;
  ctx.lineWidth = 1.5 * s;
  ctx.beginPath();
  for (let i = -3; i <= 3; i++) {
    const bx = cx + i * 3.2 * s;
    ctx.moveTo(bx, baseY - 17 * s);
    ctx.lineTo(bx + 1 * s, baseY - 20.5 * s);
  }
  ctx.stroke();
  // shoulder hump
  ctx.fillStyle = shade(c.primary, 16);
  ctx.beginPath();
  ctx.ellipse(cx + dir * w * 0.12, baseY - 15 * s, w * 0.24, 3.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // head
  const hx = cx + dir * w * 0.44;
  const hy = baseY - 10.5 * s;
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.ellipse(hx, hy, 7.6 * s, 6.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // snout
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.ellipse(hx + dir * 7 * s, hy + 1.2 * s, 3.2 * s, 3.6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#2a1c14";
  ctx.fillRect(hx + dir * 8 * s - 1 * s, hy + 1 * s, 1.6 * s, 1.8 * s);
  // ears
  ctx.fillStyle = c.secondary;
  ctx.beginPath();
  ctx.moveTo(hx - 5 * s, hy - 4 * s);
  ctx.lineTo(hx - 7.4 * s, hy - 9 * s);
  ctx.lineTo(hx - 2 * s, hy - 5.6 * s);
  ctx.closePath();
  ctx.fill();
  // tusks
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.moveTo(hx + dir * 5 * s, hy + 3.6 * s);
  ctx.quadraticCurveTo(hx + dir * 8.4 * s, hy + 3 * s, hx + dir * 9 * s, hy - 1 * s);
  ctx.quadraticCurveTo(hx + dir * 7 * s, hy + 2 * s, hx + dir * 4.4 * s, hy + 2.4 * s);
  ctx.closePath();
  ctx.fill();
  // eye
  ctx.fillStyle = c.detail;
  ctx.fillRect(hx + dir * 2.2 * s - 1 * s, hy - 2.4 * s, 2 * s, 1.8 * s);
  ctx.restore();
}

function drawTortoise(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 0.95;
  const dir = opts.dir || 1;
  ctx.save();
  ctx.translate(0, opts.bob || 0);
  // legs
  ctx.fillStyle = c.secondary;
  ctx.fillRect(cx - 9 * s, baseY - 4 * s, 4.5 * s, 4 * s);
  ctx.fillRect(cx + 5 * s, baseY - 4 * s, 4.5 * s, 4 * s);
  // head & neck
  const hx = cx + dir * 13 * s;
  const hy = baseY - 9 * s;
  ctx.fillStyle = c.primary;
  ctx.fillRect(cx + dir * 7 * s - 2.4 * s, baseY - 10 * s, 6 * s, 3.6 * s);
  ctx.beginPath();
  ctx.ellipse(hx, hy, 4.2 * s, 3.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1b140f";
  ctx.fillRect(hx + dir * 1.4 * s - 1 * s, hy - 1.6 * s, 1.8 * s, 1.8 * s);
  // domed shell
  ctx.fillStyle = shade(c.primary, -18);
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 8 * s, 11 * s, 8 * s, 0, Math.PI, 0);
  ctx.lineTo(cx + 11 * s, baseY - 7 * s);
  ctx.lineTo(cx - 11 * s, baseY - 7 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 11 * s, 8.5 * s, 5.4 * s, 0, Math.PI, 0);
  ctx.fill();
  // shell plates
  ctx.strokeStyle = shade(c.accent, -40);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - 5 * s, baseY - 15 * s);
  ctx.lineTo(cx - 6 * s, baseY - 8 * s);
  ctx.moveTo(cx + 5 * s, baseY - 15 * s);
  ctx.lineTo(cx + 6 * s, baseY - 8 * s);
  ctx.moveTo(cx - 9 * s, baseY - 11 * s);
  ctx.lineTo(cx + 9 * s, baseY - 11 * s);
  ctx.stroke();
  ctx.restore();
}

function drawCrawler(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 0.98;
  const dir = opts.dir || 1;
  const wiggle = opts.time ? Math.sin(opts.time / 150 + cx) * 0.8 : 0;
  ctx.save();
  ctx.translate(0, opts.bob || 0);
  // segmented body
  for (let i = 0; i < 5; i++) {
    const bx = cx - dir * (12 - i * 5.6) * s + (i % 2 ? wiggle : -wiggle);
    const by = baseY - 6 * s - ((i === 2 || i === 3) ? 1.4 * s : 0);
    ctx.fillStyle = i % 2 === 0 ? c.primary : shade(c.primary, -14);
    ctx.beginPath();
    ctx.ellipse(bx, by, 4.4 * s, 3.8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // legs
    ctx.strokeStyle = c.secondary;
    ctx.lineWidth = 1.3 * s;
    ctx.beginPath();
    ctx.moveTo(bx - 2 * s, by + 2.4 * s);
    ctx.lineTo(bx - 4 * s, baseY);
    ctx.moveTo(bx + 2 * s, by + 2.4 * s);
    ctx.lineTo(bx + 4 * s, baseY);
    ctx.stroke();
    // glowing nodules
    if (i === 1 || i === 3) {
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.arc(bx, by - 1.6 * s, 1.3 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // head
  const hx = cx + dir * 13 * s;
  const hy = baseY - 6.5 * s;
  ctx.fillStyle = c.secondary;
  ctx.beginPath();
  ctx.ellipse(hx, hy, 4.2 * s, 3.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // mandibles
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 1.8 * s;
  ctx.beginPath();
  ctx.moveTo(hx + dir * 2 * s, hy + 1.6 * s);
  ctx.quadraticCurveTo(hx + dir * 7 * s, hy + 1 * s, hx + dir * 6 * s, hy + 4.4 * s);
  ctx.moveTo(hx + dir * 1 * s, hy - 1.4 * s);
  ctx.quadraticCurveTo(hx + dir * 6.4 * s, hy - 3 * s, hx + dir * 7 * s, hy - 0.4 * s);
  ctx.stroke();
  // glow eyes
  ctx.fillStyle = c.detail;
  ctx.fillRect(hx + dir * 1.6 * s - 1 * s, hy - 1.8 * s, 1.8 * s, 1.6 * s);
  ctx.restore();
}

function drawImp(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 0.92;
  ctx.save();
  ctx.translate(0, opts.bob || 0);
  // legs
  ctx.fillStyle = c.secondary;
  ctx.fillRect(cx - 6 * s, baseY - 6 * s, 4.6 * s, 6 * s);
  ctx.fillRect(cx + 1.4 * s, baseY - 6 * s, 4.6 * s, 6 * s);
  // rocky torso
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.moveTo(cx - 9 * s, baseY - 7 * s);
  ctx.lineTo(cx - 11 * s, baseY - 19 * s);
  ctx.lineTo(cx - 3 * s, baseY - 23 * s);
  ctx.lineTo(cx + 5 * s, baseY - 22 * s);
  ctx.lineTo(cx + 11 * s, baseY - 16 * s);
  ctx.lineTo(cx + 8 * s, baseY - 7 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade(c.primary, 18);
  ctx.beginPath();
  ctx.moveTo(cx - 9 * s, baseY - 19 * s);
  ctx.lineTo(cx - 3 * s, baseY - 23 * s);
  ctx.lineTo(cx + 2 * s, baseY - 20 * s);
  ctx.lineTo(cx - 5 * s, baseY - 17 * s);
  ctx.closePath();
  ctx.fill();
  // rocky arms/fists
  ctx.fillStyle = c.secondary;
  ctx.fillRect(cx - 15 * s, baseY - 16 * s, 5 * s, 8 * s);
  ctx.fillRect(cx + 10 * s, baseY - 17 * s, 5 * s, 9 * s);
  // head
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.ellipse(cx + 1 * s, baseY - 26 * s, 6 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // horns
  ctx.fillStyle = c.secondary;
  ctx.beginPath();
  ctx.moveTo(cx - 4 * s, baseY - 29 * s);
  ctx.lineTo(cx - 7 * s, baseY - 34 * s);
  ctx.lineTo(cx - 1.6 * s, baseY - 30.4 * s);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 5 * s, baseY - 30 * s);
  ctx.lineTo(cx + 8 * s, baseY - 34 * s);
  ctx.lineTo(cx + 2.4 * s, baseY - 30.6 * s);
  ctx.closePath();
  ctx.fill();
  // glowing eyes / cracks
  ctx.fillStyle = c.accent;
  ctx.fillRect(cx - 2.4 * s, baseY - 27 * s, 2.4 * s, 2 * s);
  ctx.fillRect(cx + 2.4 * s, baseY - 27 * s, 2.4 * s, 2 * s);
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 1 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 2 * s, baseY - 16 * s);
  ctx.lineTo(cx + 1 * s, baseY - 12 * s);
  ctx.lineTo(cx - 1.4 * s, baseY - 9 * s);
  ctx.stroke();
  ctx.restore();
}

function drawBat(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = opts.scale || 1;
  const flap = Math.sin((opts.time || 0) / 130 + cx) * 3.4;
  ctx.save();
  ctx.translate(cx, baseY - 17 * s + (opts.bob || 0));
  // wings
  ctx.fillStyle = c.secondary;
  ctx.beginPath();
  ctx.moveTo(-2 * s, 0);
  ctx.quadraticCurveTo(-11 * s, -7 * s + flap, -17 * s, -2 * s + flap);
  ctx.lineTo(-10 * s, 5 * s);
  ctx.lineTo(-4 * s, 3 * s);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(2 * s, 0);
  ctx.quadraticCurveTo(11 * s, -7 * s + flap, 17 * s, -2 * s + flap);
  ctx.lineTo(10 * s, 5 * s);
  ctx.lineTo(4 * s, 3 * s);
  ctx.closePath();
  ctx.fill();
  // body
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.ellipse(0, 2 * s, 4.4 * s, 5.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // ears
  ctx.beginPath();
  ctx.moveTo(-3.8 * s, -2.4 * s);
  ctx.lineTo(-2.2 * s, -9 * s);
  ctx.lineTo(0, -4 * s);
  ctx.lineTo(2.2 * s, -9 * s);
  ctx.lineTo(3.8 * s, -2.4 * s);
  ctx.closePath();
  ctx.fill();
  // eyes
  ctx.fillStyle = c.detail;
  ctx.fillRect(-2.6 * s, 0, 1.8 * s, 1.8 * s);
  ctx.fillRect(1 * s, 0, 1.8 * s, 1.8 * s);
  ctx.restore();
}

function drawConstruct(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 0.92;
  ctx.save();
  ctx.translate(0, opts.bob || 0);
  ctx.fillStyle = c.secondary;
  ctx.fillRect(cx - 8 * s, baseY - 6 * s, 6 * s, 6 * s);
  ctx.fillRect(cx + 2 * s, baseY - 6 * s, 6 * s, 6 * s);
  ctx.fillStyle = c.primary;
  ctx.fillRect(cx - 10 * s, baseY - 20 * s, 20 * s, 15 * s);
  ctx.fillStyle = shade(c.primary, 18);
  ctx.fillRect(cx - 10 * s, baseY - 20 * s, 20 * s, 3 * s);
  ctx.fillStyle = c.secondary;
  ctx.fillRect(cx - 15 * s, baseY - 18 * s, 5 * s, 11 * s);
  ctx.fillRect(cx + 10 * s, baseY - 18 * s, 5 * s, 11 * s);
  ctx.fillStyle = c.primary;
  ctx.fillRect(cx - 7 * s, baseY - 28 * s, 14 * s, 9 * s);
  ctx.fillStyle = c.accent;
  ctx.fillRect(cx - 4 * s, baseY - 25 * s, 3 * s, 2.5 * s);
  ctx.fillRect(cx + 1 * s, baseY - 25 * s, 3 * s, 2.5 * s);
  ctx.strokeStyle = shade(c.secondary, -15);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 4 * s, baseY - 17 * s);
  ctx.lineTo(cx - 1 * s, baseY - 12 * s);
  ctx.lineTo(cx - 4 * s, baseY - 9 * s);
  ctx.stroke();
  ctx.restore();
}

function drawSheep(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 1.0;
  const dir = opts.dir || 1;
  ctx.save();
  ctx.translate(0, opts.bob || 0);
  // legs
  ctx.fillStyle = c.detail;
  for (const lx of [-7, -3, 3, 7]) ctx.fillRect(cx + lx * s, baseY - 5 * s, 2.4 * s, 5 * s);
  // fluffy wool body
  const puffs = [[0, -11, 8], [-6, -10, 6], [6, -10, 6], [-2, -15, 6], [4, -15, 5], [-8, -8, 4.5], [8, -8, 4.5]];
  ctx.fillStyle = c.secondary;
  for (const [dx, dy, r] of puffs) {
    ctx.beginPath();
    ctx.arc(cx + dx * s - dir * 1, baseY + dy * s + 1, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = c.primary;
  for (const [dx, dy, r] of puffs) {
    ctx.beginPath();
    ctx.arc(cx + dx * s, baseY + dy * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#f4efe2";
  ctx.beginPath();
  ctx.arc(cx - 2 * s, baseY - 14 * s, 3 * s, 0, Math.PI * 2);
  ctx.arc(cx + 4 * s, baseY - 13 * s, 2.4 * s, 0, Math.PI * 2);
  ctx.fill();
  // head
  const hx = cx + dir * 10 * s;
  const hy = baseY - 11 * s;
  ctx.fillStyle = c.detail;
  ctx.beginPath();
  ctx.ellipse(hx, hy, 4.4 * s, 4.8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // ears
  ctx.beginPath();
  ctx.ellipse(hx - 4 * s, hy - 1 * s, 2.4 * s, 1.2 * s, -0.5, 0, Math.PI * 2);
  ctx.ellipse(hx - 4 * s, hy + 2 * s, 2.4 * s, 1.2 * s, 0.4, 0, Math.PI * 2);
  ctx.fill();
  // wool cap
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.arc(hx, hy - 3 * s, 3.8 * s, Math.PI, 0);
  ctx.fill();
  // eyes
  ctx.fillStyle = "#1c1614";
  ctx.fillRect(hx + 1.2 * s, hy - 1.4 * s, 1.6 * s, 1.6 * s);
  ctx.restore();
}

function drawCrab(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 0.92;
  const dir = opts.dir || 1;
  const t = opts.time || 0;
  const scuttle = Math.sin(t / 150 + cx) * 1.2 * s;
  ctx.save();
  ctx.translate(0, opts.bob || 0);
  // legs
  ctx.strokeStyle = c.secondary;
  ctx.lineWidth = 2 * s;
  ctx.lineCap = "round";
  for (let i = -1; i <= 1; i++) {
    const lx = cx + i * 5.5 * s;
    ctx.beginPath();
    ctx.moveTo(lx, baseY - 7 * s);
    ctx.lineTo(lx - 8 * s, baseY - 1 * s + i * 1.4 * s + scuttle);
    ctx.moveTo(lx, baseY - 7 * s);
    ctx.lineTo(lx + 8 * s, baseY - 1 * s - i * 1.4 * s - scuttle);
    ctx.stroke();
  }
  // claws raised to either side
  const wave = Math.sin(t / 230 + cx) * 2 * s;
  for (const side of [-1, 1]) {
    const bx = cx + side * 12 * s;
    const by = baseY - 12 * s + wave * 0.4;
    ctx.fillStyle = c.secondary;
    ctx.beginPath();
    ctx.ellipse(bx, by, 4.4 * s, 3.4 * s, side * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.primary;
    ctx.beginPath();
    ctx.moveTo(bx + side * 2 * s, by - 2 * s);
    ctx.lineTo(bx + side * 8 * s, by - 6 * s + wave * 0.3);
    ctx.lineTo(bx + side * 6 * s, by + 1 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.moveTo(bx + side * 4 * s, by - 3.6 * s);
    ctx.lineTo(bx + side * 7 * s, by - 5.4 * s + wave * 0.3);
    ctx.lineTo(bx + side * 5.6 * s, by - 1.4 * s);
    ctx.closePath();
    ctx.fill();
  }
  // domed shell
  drawShadow(ctx, cx, baseY, 14 * s, 3.4 * s);
  ctx.fillStyle = c.secondary;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 8 * s, 12 * s, 8 * s, 0, Math.PI, 0);
  ctx.lineTo(cx + 12 * s, baseY - 5 * s);
  ctx.quadraticCurveTo(cx, baseY - 1 * s, cx - 12 * s, baseY - 5 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 8.4 * s, 10.4 * s, 6.6 * s, 0, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.accent;
  for (const [dx, dy] of [[-4, -11], [1, -13], [5, -10], [-1, -8]]) {
    ctx.beginPath();
    ctx.arc(cx + dx * s, baseY + dy * s, 1.6 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // eye stalks
  ctx.strokeStyle = c.detail;
  ctx.lineWidth = 1.6 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 4 * s, baseY - 14 * s);
  ctx.lineTo(cx - 5 * s, baseY - 19 * s);
  ctx.moveTo(cx + 4 * s, baseY - 14 * s);
  ctx.lineTo(cx + 5 * s, baseY - 19 * s);
  ctx.stroke();
  ctx.fillStyle = c.detail;
  ctx.beginPath();
  ctx.arc(cx - 5 * s, baseY - 20 * s, 2.3 * s, 0, Math.PI * 2);
  ctx.arc(cx + 5 * s, baseY - 20 * s, 2.3 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#15161a";
  ctx.beginPath();
  ctx.arc(cx - 5 * s + dir * 0.5 * s, baseY - 20 * s, 1 * s, 0, Math.PI * 2);
  ctx.arc(cx + 5 * s + dir * 0.5 * s, baseY - 20 * s, 1 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSerpent(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 1.0;
  const dir = opts.dir || 1;
  const t = opts.time || 0;
  const sway = Math.sin(t / 260 + cx * 0.4) * 2.2 * s;
  ctx.save();
  ctx.translate(0, opts.bob || 0);
  drawShadow(ctx, cx, baseY, 14 * s, 3 * s);
  // long sinuous body
  ctx.strokeStyle = c.secondary;
  ctx.lineWidth = 7 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - dir * 14 * s, baseY - 4 * s);
  ctx.bezierCurveTo(cx - dir * 7 * s, baseY - 1 * s, cx - dir * 2 * s, baseY - 12 * s + sway, cx + dir * 4 * s, baseY - 8 * s);
  ctx.bezierCurveTo(cx + dir * 8 * s, baseY - 5 * s, cx + dir * 10 * s, baseY - 11 * s + sway, cx + dir * 12 * s, baseY - 15 * s);
  ctx.stroke();
  ctx.strokeStyle = c.primary;
  ctx.lineWidth = 4.2 * s;
  ctx.beginPath();
  ctx.moveTo(cx - dir * 14 * s, baseY - 4 * s);
  ctx.bezierCurveTo(cx - dir * 7 * s, baseY - 1 * s, cx - dir * 2 * s, baseY - 12 * s + sway, cx + dir * 4 * s, baseY - 8 * s);
  ctx.bezierCurveTo(cx + dir * 8 * s, baseY - 5 * s, cx + dir * 10 * s, baseY - 11 * s + sway, cx + dir * 12 * s, baseY - 15 * s);
  ctx.stroke();
  // dorsal spines / fins
  ctx.fillStyle = c.accent;
  for (let i = 0; i < 4; i++) {
    const px = cx - dir * (7 - i * 4) * s;
    const py = baseY - (2.4 + Math.sin(i * 1.2 + t / 320) * 1.4) * s;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + dir * 2.2 * s, py - 5.4 * s);
    ctx.lineTo(px + dir * 4.2 * s, py - 0.8 * s);
    ctx.closePath();
    ctx.fill();
  }
  // head
  const hx = cx + dir * 11.5 * s;
  const hy = baseY - 17 * s;
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.ellipse(hx, hy, 7.2 * s, 4.8 * s, dir * -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.secondary;
  ctx.beginPath();
  ctx.ellipse(hx - dir * 1.4 * s, hy + 1.8 * s, 5.4 * s, 2.4 * s, dir * -0.12, 0, Math.PI * 2);
  ctx.fill();
  // crest
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.moveTo(hx - dir * 3 * s, hy - 4 * s);
  ctx.lineTo(hx - dir * 1 * s, hy - 10 * s);
  ctx.lineTo(hx + dir * 2.6 * s, hy - 5.6 * s);
  ctx.closePath();
  ctx.fill();
  // eye
  ctx.fillStyle = c.detail;
  ctx.beginPath();
  ctx.arc(hx + dir * 2.6 * s, hy - 1.2 * s, 1.8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#11141a";
  ctx.fillRect(hx + dir * 2.2 * s, hy - 1.8 * s, 1.2 * s, 1.4 * s);
  // forked tongue
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 1.1 * s;
  ctx.beginPath();
  ctx.moveTo(hx + dir * 7 * s, hy + 0.4 * s);
  ctx.lineTo(hx + dir * 12 * s, hy + 1.2 * s);
  ctx.moveTo(hx + dir * 12 * s, hy + 1.2 * s);
  ctx.lineTo(hx + dir * 13.6 * s, hy - 1 * s);
  ctx.moveTo(hx + dir * 12 * s, hy + 1.2 * s);
  ctx.lineTo(hx + dir * 13.8 * s, hy + 3.2 * s);
  ctx.stroke();
  ctx.restore();
}

function drawTitan(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 1.05;
  const t = opts.time || 0;
  const pulse = 0.65 + 0.35 * Math.sin(t / 360 + cx * 0.2);
  ctx.save();
  ctx.translate(0, opts.bob || 0);
  drawShadow(ctx, cx, baseY, 17 * s, 5 * s);
  // heavy piston legs
  ctx.fillStyle = c.secondary;
  ctx.fillRect(cx - 12 * s, baseY - 11 * s, 8 * s, 11 * s);
  ctx.fillRect(cx + 4 * s, baseY - 11 * s, 8 * s, 11 * s);
  ctx.fillStyle = shade(c.primary, -14);
  ctx.fillRect(cx - 11 * s, baseY - 9 * s, 3 * s, 8 * s);
  ctx.fillRect(cx + 7 * s, baseY - 9 * s, 3 * s, 8 * s);
  ctx.fillStyle = c.accent;
  ctx.fillRect(cx - 13 * s, baseY - 3 * s, 9 * s, 3 * s);
  ctx.fillRect(cx + 4 * s, baseY - 3 * s, 9 * s, 3 * s);
  // waist and broad armored torso
  ctx.fillStyle = shade(c.secondary, -10);
  ctx.fillRect(cx - 13 * s, baseY - 16 * s, 26 * s, 6 * s);
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.moveTo(cx - 16 * s, baseY - 15 * s);
  ctx.lineTo(cx - 19 * s, baseY - 31 * s);
  ctx.lineTo(cx - 8 * s, baseY - 36 * s);
  ctx.lineTo(cx + 8 * s, baseY - 36 * s);
  ctx.lineTo(cx + 19 * s, baseY - 31 * s);
  ctx.lineTo(cx + 16 * s, baseY - 15 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade(c.primary, 20);
  ctx.beginPath();
  ctx.moveTo(cx - 15 * s, baseY - 30 * s);
  ctx.lineTo(cx - 8 * s, baseY - 35 * s);
  ctx.lineTo(cx - 4 * s, baseY - 33 * s);
  ctx.lineTo(cx - 11 * s, baseY - 27 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade(c.secondary, -18);
  ctx.fillRect(cx - 18 * s, baseY - 19 * s, 36 * s, 3 * s);
  // shoulder cannons / pipes
  for (const side of [-1, 1]) {
    const bx = cx + side * 21 * s;
    ctx.fillStyle = c.secondary;
    ctx.beginPath();
    ctx.roundRect(bx - 6 * s, baseY - 38 * s, 12 * s, 11 * s, 3 * s);
    ctx.fill();
    ctx.fillStyle = c.primary;
    ctx.fillRect(bx - 4 * s, baseY - 41 * s, 8 * s, 4 * s);
    ctx.fillStyle = shade(c.accent, -10);
    ctx.fillRect(bx - 2.5 * s, baseY - 45 * s, 5 * s, 5 * s);
    ctx.fillStyle = rgba("#ffd27a", 0.5 + 0.4 * pulse);
    ctx.fillRect(bx - 1.5 * s, baseY - 44 * s, 3 * s, 2 * s);
  }
  // arms and piston fists
  for (const side of [-1, 1]) {
    const ax = cx + side * 20 * s;
    ctx.fillStyle = c.secondary;
    ctx.fillRect(ax - 5 * s, baseY - 30 * s, 10 * s, 14 * s);
    ctx.fillStyle = c.primary;
    ctx.fillRect(ax - 4 * s, baseY - 27 * s, 8 * s, 6 * s);
    ctx.fillStyle = shade(c.secondary, -12);
    ctx.beginPath();
    ctx.roundRect(ax - 7 * s, baseY - 18 * s, 14 * s, 12 * s, 3 * s);
    ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.fillRect(ax - 5 * s, baseY - 17 * s, 10 * s, 2.4 * s);
  }
  // furnace core
  const cg = ctx.createRadialGradient(cx, baseY - 24 * s, 0, cx, baseY - 24 * s, 13 * s);
  cg.addColorStop(0, `rgba(255, 232, 160, ${0.85 * pulse})`);
  cg.addColorStop(0.4, `rgba(255, 145, 70, ${0.75 * pulse})`);
  cg.addColorStop(1, "rgba(255, 110, 40, 0)");
  ctx.fillStyle = cg;
  ctx.fillRect(cx - 15 * s, baseY - 39 * s, 30 * s, 30 * s);
  ctx.fillStyle = "#2a1d19";
  ctx.beginPath();
  ctx.arc(cx, baseY - 24 * s, 5.8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.arc(cx, baseY - 24 * s, 4.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = `rgba(255, 236, 180, ${0.55 + 0.35 * pulse})`;
  ctx.beginPath();
  ctx.arc(cx - 1.2 * s, baseY - 25 * s, 2.1 * s, 0, Math.PI * 2);
  ctx.fill();
  // head, crown and burning visor
  ctx.fillStyle = c.secondary;
  ctx.fillRect(cx - 8 * s, baseY - 45 * s, 16 * s, 10 * s);
  ctx.fillStyle = c.primary;
  ctx.fillRect(cx - 7 * s, baseY - 44 * s, 14 * s, 3 * s);
  ctx.fillStyle = shade(c.primary, 18);
  ctx.fillRect(cx - 11 * s, baseY - 48 * s, 4 * s, 6 * s);
  ctx.fillRect(cx + 7 * s, baseY - 48 * s, 4 * s, 6 * s);
  ctx.fillRect(cx - 5 * s, baseY - 51 * s, 3 * s, 8 * s);
  ctx.fillRect(cx + 2 * s, baseY - 51 * s, 3 * s, 8 * s);
  ctx.fillStyle = c.accent;
  ctx.fillRect(cx - 5 * s, baseY - 40 * s, 10 * s, 2.2 * s);
  ctx.fillStyle = rgba("#ffe6a8", 0.7 + 0.3 * pulse);
  ctx.fillRect(cx - 4 * s, baseY - 40 * s, 3 * s, 1.6 * s);
  ctx.fillRect(cx + 1 * s, baseY - 40 * s, 3 * s, 1.6 * s);
  ctx.restore();
}

function drawFae(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 0.98;
  const dir = opts.dir || 1;
  const t = opts.time || 0;
  const flutter = Math.sin(t / 190 + cx * 0.3) * 3 * s;
  const bob = Math.sin(t / 520 + cx) * 1.4 * s + (opts.bob || 0);
  ctx.save();
  ctx.translate(0, bob);
  drawShadow(ctx, cx, baseY, 12 * s, 3.2 * s);
  // four translucent wings behind the body
  for (const side of [-1, 1]) {
    ctx.fillStyle = rgba(c.accent, 0.28);
    ctx.strokeStyle = rgba(c.detail, 0.55);
    ctx.lineWidth = 1.2 * s;
    ctx.beginPath();
    ctx.moveTo(cx + side * 3 * s, baseY - 22 * s);
    ctx.bezierCurveTo(cx + side * 16 * s, baseY - 36 * s - flutter, cx + side * 24 * s, baseY - 29 * s, cx + side * 15 * s, baseY - 20 * s);
    ctx.bezierCurveTo(cx + side * 13 * s, baseY - 16 * s, cx + side * 7 * s, baseY - 16 * s, cx + side * 3 * s, baseY - 22 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + side * 3 * s, baseY - 19 * s);
    ctx.bezierCurveTo(cx + side * 12 * s, baseY - 15 * s, cx + side * 16 * s, baseY - 8 * s, cx + side * 10 * s, baseY - 6 * s);
    ctx.bezierCurveTo(cx + side * 7 * s, baseY - 5 * s, cx + side * 4 * s, baseY - 10 * s, cx + side * 3 * s, baseY - 19 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // flowing gown / lower body
  ctx.fillStyle = c.secondary;
  ctx.beginPath();
  ctx.moveTo(cx - 6 * s, baseY - 20 * s);
  ctx.lineTo(cx + 6 * s, baseY - 20 * s);
  ctx.lineTo(cx + 13 * s, baseY - 1 * s);
  ctx.lineTo(cx + 5 * s, baseY - 5 * s);
  ctx.lineTo(cx, baseY - 1 * s);
  ctx.lineTo(cx - 5 * s, baseY - 5 * s);
  ctx.lineTo(cx - 13 * s, baseY - 1 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade(c.secondary, -18);
  ctx.beginPath();
  ctx.moveTo(cx - 5 * s, baseY - 5 * s);
  ctx.lineTo(cx, baseY - 1 * s);
  ctx.lineTo(cx + 5 * s, baseY - 5 * s);
  ctx.lineTo(cx + 3 * s, baseY - 16 * s);
  ctx.lineTo(cx - 3 * s, baseY - 16 * s);
  ctx.closePath();
  ctx.fill();
  // torso
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.moveTo(cx - 6 * s, baseY - 23 * s);
  ctx.lineTo(cx + 6 * s, baseY - 23 * s);
  ctx.lineTo(cx + 7 * s, baseY - 13 * s);
  ctx.lineTo(cx - 7 * s, baseY - 13 * s);
  ctx.closePath();
  ctx.fill();
  // sash / belt
  ctx.fillStyle = c.accent;
  ctx.fillRect(cx - 6 * s, baseY - 17 * s, 12 * s, 2 * s);
  ctx.fillStyle = rgba(c.detail, 0.85);
  ctx.beginPath();
  ctx.arc(cx, baseY - 16 * s, 1.7 * s, 0, Math.PI * 2);
  ctx.fill();
  // arms
  ctx.strokeStyle = c.primary;
  ctx.lineWidth = 2.4 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 6 * s, baseY - 22 * s);
  ctx.lineTo(cx - 12 * s, baseY - 16 * s);
  ctx.moveTo(cx + 6 * s, baseY - 22 * s);
  ctx.lineTo(cx + 12 * s, baseY - 16 * s);
  ctx.stroke();
  // head
  ctx.fillStyle = c.detail;
  ctx.beginPath();
  ctx.ellipse(cx, baseY - 28 * s, 4.6 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // hair / silver mane
  ctx.fillStyle = shade(c.primary, 12);
  ctx.beginPath();
  ctx.arc(cx, baseY - 30 * s, 5.4 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(cx - 6 * s, baseY - 30 * s, 2 * s, 8 * s);
  ctx.fillRect(cx + 4 * s, baseY - 30 * s, 2 * s, 8 * s);
  // crown / antlers
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.moveTo(cx - 5 * s, baseY - 32 * s);
  ctx.lineTo(cx - 8 * s, baseY - 42 * s);
  ctx.lineTo(cx - 2 * s, baseY - 35 * s);
  ctx.lineTo(cx, baseY - 44 * s);
  ctx.lineTo(cx + 2 * s, baseY - 35 * s);
  ctx.lineTo(cx + 8 * s, baseY - 42 * s);
  ctx.lineTo(cx + 5 * s, baseY - 32 * s);
  ctx.closePath();
  ctx.fill();
  // glowing eyes
  ctx.fillStyle = rgba("#fff6c8", 0.95);
  ctx.fillRect(cx - 2.8 * s + dir * 0.6 * s, baseY - 29 * s, 1.8 * s, 1.5 * s);
  ctx.fillRect(cx + 1.2 * s + dir * 0.6 * s, baseY - 29 * s, 1.8 * s, 1.5 * s);
  // starlight orb in hand
  ctx.fillStyle = c.accent;
  ctx.beginPath();
  ctx.arc(cx + dir * 13 * s, baseY - 15 * s, 2.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTreant(ctx, cx, baseY, appearance, opts = {}) {
  const c = appearance.colors;
  const s = (opts.scale || 1) * 0.96;
  const t = opts.time || 0;
  const sway = Math.sin(t / 900 + cx * 0.4) * 1.3 * s;
  ctx.save();
  ctx.translate(0, opts.bob || 0);
  drawShadow(ctx, cx, baseY, 16 * s, 4.2 * s);
  // root legs
  ctx.fillStyle = c.secondary;
  for (const [dx, w, h] of [[-11, 6, 8], [-4, 5, 5], [4, 5, 5], [9, 6, 8]]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * s, baseY);
    ctx.lineTo(cx + (dx - w / 2) * s, baseY - h * s);
    ctx.lineTo(cx + (dx + w / 2) * s, baseY - h * s);
    ctx.closePath();
    ctx.fill();
  }
  // mossy trunk body
  ctx.fillStyle = c.primary;
  ctx.beginPath();
  ctx.moveTo(cx - 12 * s, baseY - 6 * s);
  ctx.lineTo(cx - 10 * s, baseY - 29 * s);
  ctx.quadraticCurveTo(cx - 18 * s, baseY - 33 * s, cx - 15 * s, baseY - 40 * s);
  ctx.quadraticCurveTo(cx, baseY - 43 * s, cx + 15 * s, baseY - 40 * s);
  ctx.quadraticCurveTo(cx + 18 * s, baseY - 33 * s, cx + 10 * s, baseY - 29 * s);
  ctx.lineTo(cx + 12 * s, baseY - 6 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = shade(c.primary, 16);
  ctx.beginPath();
  ctx.moveTo(cx - 9 * s, baseY - 27 * s);
  ctx.lineTo(cx - 10 * s, baseY - 10 * s);
  ctx.lineTo(cx - 4 * s, baseY - 8 * s);
  ctx.lineTo(cx - 3 * s, baseY - 27 * s);
  ctx.closePath();
  ctx.fill();
  // bark grooves
  ctx.strokeStyle = shade(c.secondary, -12);
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.moveTo(cx - 4 * s, baseY - 24 * s);
  ctx.lineTo(cx - 2 * s, baseY - 11 * s);
  ctx.moveTo(cx + 5 * s, baseY - 23 * s);
  ctx.lineTo(cx + 4 * s, baseY - 10 * s);
  ctx.stroke();
  // branch arms
  for (const side of [-1, 1]) {
    ctx.strokeStyle = c.secondary;
    ctx.lineWidth = 4.2 * s;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx + side * 10 * s, baseY - 25 * s);
    ctx.lineTo(cx + side * 20 * s + sway, baseY - 29 * s);
    ctx.lineTo(cx + side * 24 * s + sway, baseY - 21 * s);
    ctx.stroke();
    ctx.lineWidth = 2.2 * s;
    ctx.beginPath();
    ctx.moveTo(cx + side * 20 * s + sway, baseY - 29 * s);
    ctx.lineTo(cx + side * 22 * s + sway, baseY - 36 * s);
    ctx.moveTo(cx + side * 21 * s + sway, baseY - 28 * s);
    ctx.lineTo(cx + side * 27 * s + sway, baseY - 31 * s);
    ctx.stroke();
  }
  // canopy / leaves
  ctx.fillStyle = c.accent;
  for (const [dx, dy, r] of [[-12, -39, 8], [0, -43, 10], [12, -39, 8], [-7, -46, 6], [8, -46, 6]]) {
    ctx.beginPath();
    ctx.arc(cx + dx * s + sway * 0.4, baseY + dy * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = shade(c.accent, 20);
  for (const [dx, dy, r] of [[-14, -42, 4], [2, -47, 5], [13, -42, 4]]) {
    ctx.beginPath();
    ctx.arc(cx + dx * s + sway * 0.4, baseY + dy * s, r * s, 0, Math.PI * 2);
    ctx.fill();
  }
  // glowing eyes in trunk face
  ctx.fillStyle = c.detail;
  ctx.beginPath();
  ctx.arc(cx - 4.5 * s, baseY - 22 * s, 1.7 * s, 0, Math.PI * 2);
  ctx.arc(cx + 4.5 * s, baseY - 22 * s, 1.7 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#1a241a";
  ctx.fillRect(cx - 4.8 * s, baseY - 22.6 * s, 1.2 * s, 1.4 * s);
  ctx.fillRect(cx + 4.2 * s, baseY - 22.6 * s, 1.2 * s, 1.4 * s);
  // hanging glowmoss
  ctx.fillStyle = rgba(c.detail, 0.5);
  ctx.beginPath();
  ctx.arc(cx - 8 * s, baseY - 33 * s, 1.6 * s, 0, Math.PI * 2);
  ctx.arc(cx + 9 * s, baseY - 31 * s, 1.4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCreatureAt(ctx, cx, baseY, shape, appearance, opts) {
  switch (shape) {
    case "humanoid": drawHumanoid(ctx, cx, baseY, appearance, opts); break;
    case "wolf": drawWolf(ctx, cx, baseY, appearance, opts); break;
    case "sheep": drawSheep(ctx, cx, baseY, appearance, opts); break;
    case "rat": drawRat(ctx, cx, baseY, appearance, opts); break;
    case "rabbit": drawRabbit(ctx, cx, baseY, appearance, opts); break;
    case "deer": drawDeer(ctx, cx, baseY, appearance, opts); break;
    case "boar": drawBoar(ctx, cx, baseY, appearance, opts); break;
    case "tortoise": drawTortoise(ctx, cx, baseY, appearance, opts); break;
    case "crawler": drawCrawler(ctx, cx, baseY, appearance, opts); break;
    case "bird": drawBat(ctx, cx, baseY, appearance, opts); break;
    case "imp": drawImp(ctx, cx, baseY, appearance, opts); break;
    case "construct": case "spirit": drawConstruct(ctx, cx, baseY, appearance, opts); break;
    case "small": drawRat(ctx, cx, baseY, appearance, opts); break;
    case "quadruped": drawBoar(ctx, cx, baseY, appearance, opts); break;
    case "crab": drawCrab(ctx, cx, baseY, appearance, opts); break;
    case "serpent": drawSerpent(ctx, cx, baseY, appearance, opts); break;
    case "titan": drawTitan(ctx, cx, baseY, appearance, opts); break;
    case "treant": drawTreant(ctx, cx, baseY, appearance, opts); break;
    case "fae": drawFae(ctx, cx, baseY, appearance, opts); break;
    default: drawRat(ctx, cx, baseY, appearance, opts); break;
  }
}

// ---------------------------------------------------------------------------
// Tiles
// ---------------------------------------------------------------------------
function tileIdAt(grid, x, y) {
  if (!grid || x < 0 || y < 0 || x >= grid.width || y >= grid.height) return null;
  return grid.tileIds[y][x];
}

function isGroundLike(id) {
  return id === "grass" || id === "meadow" || id === "field";
}

function drawTile(ctx, tileId, p, sx, sy, x, y, time, grid) {
  const h = hash2(x, y, 3);
  const n = tileIdAt(grid, x, y - 1);
  const s = tileIdAt(grid, x, y + 1);
  const wst = tileIdAt(grid, x - 1, y);
  const e = tileIdAt(grid, x + 1, y);
  switch (tileId) {
    case "snow": {
      ctx.fillStyle = p.snow && p.snow !== "rgba(235,240,245,0.0)" && p.snow !== "rgba(0,0,0,0)" ? p.snow : "#c8d7e1";
      ctx.fillRect(sx, sy, TILE, TILE);
      // wind-scoured snow texture
      ctx.fillStyle = "rgba(126, 152, 173, 0.38)";
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(sx + ((hash2(x, y, 760 + i) * 27) | 0), sy + ((hash2(x, y, 770 + i) * 27) | 0), 2 + (i % 2) * 2, 1.3);
      }
      ctx.fillStyle = "rgba(255,255,255,0.72)";
      if (h > 0.4) ctx.fillRect(sx + 5 + ((h * 14) | 0), sy + 6, 4, 1.8);
      if (h > 0.7) ctx.fillRect(sx + 18, sy + 21, 5, 1.4);
      ctx.fillStyle = "rgba(107, 122, 137, 0.32)";
      if (hash2(x, y, 771) > 0.78) {
        ctx.fillRect(sx + 10, sy + 15, 2, 3);
        ctx.fillRect(sx + 13, sy + 17, 2, 3);
      }
      // ragged ground edges where snow meets other terrain
      const gr = p.ground || "#697679";
      const blendEdge = (neighbor, side) => {
        if (!neighbor || neighbor === "snow" || neighbor === "cliff" || neighbor === "monolith" || neighbor === "x") return;
        ctx.fillStyle = gr;
        const a = 3 + ((hash2(x + (side === "left" || side === "right" ? 9 : 0), y + (side === "top" || side === "bottom" ? 7 : 0), 780) * 5) | 0);
        if (side === "top") { ctx.fillRect(sx, sy, TILE, a); ctx.fillRect(sx + (h * 16) | 0, sy, 12, a - 1); }
        else if (side === "bottom") { ctx.fillRect(sx, sy + TILE - a, TILE, a); ctx.fillRect(sx + (h * 13) | 0, sy + TILE - a + 1, 9, a); }
        else if (side === "left") { ctx.fillRect(sx, sy, a, TILE); ctx.fillRect(sx, sy + (h * 14) | 0, a - 1, 10); }
        else { ctx.fillRect(sx + TILE - a, sy, a, TILE); ctx.fillRect(sx + TILE - a + 1, sy + (h * 12) | 0, a, 9); }
        ctx.fillStyle = p.grassB || gr;
        ctx.fillRect(sx + (side === "right" ? TILE - 6 : 2), sy + ((h * 20) | 0), 2, 2);
      };
      blendEdge(n, "top"); blendEdge(s, "bottom"); blendEdge(wst, "left"); blendEdge(e, "right");
      break;
    }
    case "cliff": {
      ctx.fillStyle = shade(p.rockAlt, -26);
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = p.rockAlt;
      ctx.beginPath();
      ctx.moveTo(sx, sy + TILE);
      ctx.lineTo(sx + 5, sy + 8);
      ctx.lineTo(sx + 14, sy + 12);
      ctx.lineTo(sx + 22, sy + 3);
      ctx.lineTo(sx + TILE, sy + 12);
      ctx.lineTo(sx + TILE, sy + TILE);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.rock;
      ctx.beginPath();
      ctx.moveTo(sx + 2, sy + TILE);
      ctx.lineTo(sx + 7, sy + 13);
      ctx.lineTo(sx + 15, sy + 17);
      ctx.lineTo(sx + 21, sy + 8);
      ctx.lineTo(sx + 29, sy + 15);
      ctx.lineTo(sx + 30, sy + TILE);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.24)";
      ctx.beginPath();
      ctx.moveTo(sx + 15, sy + 17);
      ctx.lineTo(sx + 18, sy + 28);
      ctx.lineTo(sx + 12, sy + 28);
      ctx.lineTo(sx + 10, sy + 20);
      ctx.closePath();
      ctx.fill();
      if (p.snow && p.snow !== "rgba(235,240,245,0.0)" && p.snow !== "rgba(0,0,0,0)") {
        ctx.fillStyle = p.snow;
        ctx.beginPath();
        ctx.moveTo(sx + 22, sy + 3);
        ctx.lineTo(sx + TILE, sy + 12);
        ctx.lineTo(sx + 26, sy + 13);
        ctx.lineTo(sx + 21, sy + 10);
        ctx.lineTo(sx + 14, sy + 12);
        ctx.lineTo(sx + 8, sy + 8);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case "cobble": {
      ctx.fillStyle = p.path;
      ctx.fillRect(sx, sy, TILE, TILE);
      for (let row = 0; row < 4; row++) {
        const off = row % 2 === 0 ? 0 : 8;
        for (let col = -1; col < 3; col++) {
          const cx2 = sx + off + col * 16 + 8;
          const cy2 = sy + 4 + row * 8;
          const hh = hash2(x * 4 + col, y * 4 + row, 701);
          ctx.fillStyle = hh > 0.5 ? p.pathAlt : shade(p.path, 10);
          ctx.beginPath();
          ctx.ellipse(cx2, cy2, 6.6, 3.1, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.08)";
          ctx.fillRect(cx2 - 4, cy2 - 2, 5, 1);
        }
      }
      ctx.fillStyle = rgba(p.pathEdge, 0.35);
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(sx + ((hash2(x, y, 710 + i) * 28) | 0), sy + ((hash2(x, y, 720 + i) * 28) | 0), 2, 1);
      }
      break;
    }
    case "hedge": {
      ctx.fillStyle = p.ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      const sway = Math.sin((time || 0) / 1800 + x * 0.7) * 0.5;
      ctx.fillStyle = shade(p.tree, 8);
      ctx.beginPath();
      ctx.roundRect(sx + 2 + sway, sy + 6, TILE - 4, TILE - 9, 7);
      ctx.fill();
      ctx.fillStyle = p.treeHi;
      ctx.beginPath();
      ctx.roundRect(sx + 4 + sway, sy + 4, TILE - 8, 9, 5);
      ctx.fill();
      ctx.fillStyle = p.tree;
      for (let i = 0; i < 4; i++) {
        const hx = sx + 5 + i * 6 + (hash2(x, y, 730 + i) * 3) | 0;
        ctx.beginPath();
        ctx.arc(hx + sway, sy + 13 + (i % 2) * 4, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(sx + 3, sy + TILE - 4, TILE - 6, 3);
      if (h > 0.82) {
        ctx.fillStyle = p.flower;
        ctx.fillRect(sx + 10, sy + 9, 2, 2);
        ctx.fillRect(sx + 21, sy + 15, 2, 2);
      }
      break;
    }
    case "wood_floor": {
      ctx.fillStyle = p.woodFloor || p.ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      for (let row = 0; row < 4; row++) {
        const py = sy + row * 8;
        ctx.fillStyle = (x + y * 3 + row) % 2 === 0 ? (p.woodFloor || p.ground) : shade(p.woodFloor || p.ground, 6);
        ctx.fillRect(sx, py, TILE, 8);
        ctx.fillStyle = p.woodFloorDark || "#3a281b";
        ctx.fillRect(sx, py + 7, TILE, 1.4);
        const seam = ((row % 2 === 0 ? 8 : 22) + ((hash2(x, y, 740 + row) * 8) | 0)) % TILE;
        ctx.fillRect(sx + seam, py, 1.4, 7);
        if (hash2(x, y, 750 + row) > 0.78) {
          ctx.fillStyle = p.woodFloorHi || "#7a5638";
          ctx.fillRect(sx + 4 + ((hash2(x, y, 760 + row) * 20) | 0), py + 2, 5, 1);
        }
      }
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.fillRect(sx, sy, 1, TILE);
      ctx.fillRect(sx, sy, TILE, 1);
      break;
    }
    case "carpet": {
      const base = p.carpetBase || "#8c2f38";
      const edge = p.carpetEdge || "#d9b25c";
      ctx.fillStyle = base;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = p.carpetHi || shade(base, 24);
      ctx.fillRect(sx + 6, sy + 6, TILE - 12, TILE - 12);
      ctx.strokeStyle = edge;
      ctx.lineWidth = 2;
      const edgeN = n !== "carpet";
      const edgeS = s !== "carpet";
      const edgeW = wst !== "carpet";
      const edgeE = e !== "carpet";
      ctx.beginPath();
      if (edgeN) { ctx.moveTo(sx + 2, sy + 3); ctx.lineTo(sx + TILE - 2, sy + 3); }
      if (edgeS) { ctx.moveTo(sx + 2, sy + TILE - 3); ctx.lineTo(sx + TILE - 2, sy + TILE - 3); }
      if (edgeW) { ctx.moveTo(sx + 3, sy + 2); ctx.lineTo(sx + 3, sy + TILE - 2); }
      if (edgeE) { ctx.moveTo(sx + TILE - 3, sy + 2); ctx.lineTo(sx + TILE - 3, sy + TILE - 2); }
      ctx.stroke();
      // small diamond motif
      ctx.fillStyle = "rgba(217,178,92,0.6)";
      ctx.beginPath();
      ctx.moveTo(sx + 16, sy + 11);
      ctx.lineTo(sx + 20, sy + 16);
      ctx.lineTo(sx + 16, sy + 21);
      ctx.lineTo(sx + 12, sy + 16);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "interior_wall": {
      ctx.fillStyle = p.wallBase || "#4c3628";
      ctx.fillRect(sx, sy, TILE, TILE);
      // upper wallpaper/dado
      ctx.fillStyle = p.wallPanel || p.wallBase;
      const panelTop = sy + 2;
      const panelBottom = sy + 20;
      ctx.fillRect(sx, panelTop, TILE, panelBottom - panelTop);
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fillRect(sx, panelTop, 2, panelBottom - panelTop);
      if (p === PALETTES.interior_temple) {
        // pale stone blocks
        ctx.strokeStyle = rgba(p.wallDark, 0.6);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx, sy + 12.5); ctx.lineTo(sx + TILE, sy + 12.5);
        ctx.moveTo(sx + 16.5, sy + 1); ctx.lineTo(sx + 16.5, sy + 12);
        ctx.moveTo(sx + 6.5, sy + 13); ctx.lineTo(sx + 6.5, sy + 20);
        ctx.moveTo(sx + 25.5, sy + 13); ctx.lineTo(sx + 25.5, sy + 20);
        ctx.stroke();
      } else if (p === PALETTES.interior_forge) {
        ctx.fillStyle = "rgba(0,0,0,0.2)";
        for (let row = 0; row < 3; row++) ctx.fillRect(sx, sy + row * 8 + 7, TILE, 1.5);
        for (let row = 0; row < 3; row++) {
          ctx.fillRect(sx + (row % 2 ? 8 : 0) + 12, sy + row * 8, 1.2, 7);
        }
      } else {
        // wainscoting on lower part
        ctx.fillStyle = p.wallBase;
        ctx.fillRect(sx, panelBottom, TILE, sy + TILE - panelBottom);
        ctx.fillStyle = p.wallTrim || "#91643c";
        ctx.fillRect(sx, panelBottom, TILE, 2.4);
        ctx.fillStyle = "rgba(0,0,0,0.2)";
        for (let i = 0; i < 4; i++) ctx.fillRect(sx + 5 + i * 8, panelBottom + 4, 1.4, 8);
        ctx.fillStyle = "rgba(255,255,255,0.05)";
        ctx.fillRect(sx, panelTop, 2, panelBottom - panelTop);
      }
      // bottom base trim and top shadow
      ctx.fillStyle = p.wallTrim || p.wallDark || "#2d2019";
      ctx.fillRect(sx, sy + 22, TILE, 2);
      ctx.fillRect(sx, sy + TILE - 3, TILE, 3);
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.fillRect(sx, sy, TILE, 3);
      // decorative wall sconce / frame on some tiles
      if (h > 0.72) {
        ctx.fillStyle = shade(p.wallDark || "#2d2019", -10);
        ctx.fillRect(sx + 10, sy + 8, 12, 11);
        ctx.fillStyle = p.window || "#ffd27a";
        ctx.fillRect(sx + 12, sy + 10, 8, 7);
        ctx.fillStyle = "rgba(0,0,0,0.45)";
        ctx.fillRect(sx + 15.5, sy + 10, 1.2, 7);
      }
      break;
    }
    case "prop_slot": {
      // Neutral floor beneath props; matches surrounding terrain where possible.
      if (p.woodFloor && p.floorBase) {
        ctx.fillStyle = p.floorBase;
        ctx.fillRect(sx, sy, TILE, TILE);
        if (p === PALETTES.interior_wood || p === PALETTES.interior_temple) {
          if (p === PALETTES.interior_wood) {
            ctx.fillStyle = p.woodFloorDark;
            ctx.fillRect(sx, sy + 15, TILE, 1.3);
            ctx.fillStyle = p.woodFloorHi;
            ctx.fillRect(sx + 2, sy + 3, 8, 1);
          } else {
            ctx.strokeStyle = rgba(p.stoneEdge || "#5c5850", 0.6);
            ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
          }
        }
      } else {
        let stoneVotes = 0;
        let fieldVotes = 0;
        let snowVotes = 0;
        let meadowVotes = 0;
        const around = [n, s, wst, e];
        for (const it of around) {
          if (it === "stone_floor" || it === "cobble" || it === "fountain" || it === "stall") stoneVotes++;
          if (it === "field") fieldVotes++;
          if (it === "snow") snowVotes++;
          if (it === "meadow") meadowVotes++;
        }
        if (fieldVotes >= 2) {
          ctx.fillStyle = p.field;
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = p.fieldAlt;
          for (let row = 0; row < 4; row++) ctx.fillRect(sx + 2, sy + 3 + row * 8, TILE - 4, 3);
          ctx.fillStyle = shade(p.field, -26);
          for (let row = 0; row < 4; row++) ctx.fillRect(sx, sy + 6 + row * 8, TILE, 1.4);
          ctx.fillStyle = shade(p.field, 36);
          for (let row = 0; row < 4; row++) for (let i = 0; i < 3; i++) ctx.fillRect(sx + 6 + i * 9, sy + 2 + row * 8, 2, 4);
        } else if (snowVotes >= 2) {
          ctx.fillStyle = p.snow && !p.snow.includes("0)") ? p.snow : "#dbe7f0";
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = "rgba(150, 178, 198, 0.3)";
          ctx.fillRect(sx + 5, sy + 9, 12, 2);
          ctx.fillRect(sx + 16, sy + 21, 8, 2);
        } else if (stoneVotes >= 2) {
          ctx.fillStyle = p.stone;
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = p.stoneAlt;
          ctx.fillRect(sx + 1, sy + 1, TILE - 2, 2);
          ctx.strokeStyle = rgba(p.stoneEdge, 0.7);
          ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
        } else if (n === "water" || s === "water" || wst === "water" || e === "water") {
          ctx.fillStyle = p.ground;
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = p.grassB;
          ctx.fillRect(sx + 4, sy + 20, 3, 2);
        } else if (meadowVotes >= 2) {
          ctx.fillStyle = p.ground;
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = p.grassB;
          ctx.fillRect(sx + 4, sy + 5, 2, 2);
          ctx.fillStyle = p.flower;
          ctx.fillRect(sx + 20, sy + 18, 2, 2);
        } else {
          ctx.fillStyle = p.ground;
          ctx.fillRect(sx, sy, TILE, TILE);
          ctx.fillStyle = p.grassA;
          ctx.fillRect(sx + 6, sy + 8, 2, 2);
          ctx.fillRect(sx + 21, sy + 21, 2, 2);
        }
      }
      break;
    }
    case "doorway": {
      const base = p.woodFloor && p.floorBase ? p.floorBase : p.stone;
      ctx.fillStyle = base;
      ctx.fillRect(sx, sy, TILE, TILE);
      if (p.woodFloor && p.floorBase) {
        ctx.fillStyle = p.woodFloorDark;
        ctx.fillRect(sx, sy + 15, TILE, 1.4);
        ctx.fillRect(sx, sy + 23, TILE, 1.4);
      } else {
        ctx.fillStyle = p.stoneAlt;
        ctx.fillRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
        ctx.strokeStyle = rgba(p.stoneEdge, 0.7);
        ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
      }
      // golden threshold mat
      ctx.fillStyle = "rgba(224,180,92,0.35)";
      ctx.fillRect(sx + 4, sy + 6, TILE - 8, TILE - 10);
      ctx.strokeStyle = "rgba(224,180,92,0.75)";
      ctx.lineWidth = 1.4;
      ctx.strokeRect(sx + 5.5, sy + 7.5, TILE - 11, TILE - 13);
      break;
    }
    case "grass":
    case "meadow": {
      ctx.fillStyle = p.ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      for (let i = 0; i < 4; i++) {
        const hh = hash2(x, y, 10 + i);
        ctx.fillStyle = i % 2 === 0 ? p.grassA : p.grassB;
        const gx = sx + ((hh * 29) | 0);
        const gy = sy + ((hash2(x, y, 20 + i) * 29) | 0);
        ctx.fillRect(gx, gy, 2, 2);
        if (i < 2) ctx.fillRect(gx, gy - 1, 1, 4);
      }
      if (tileId === "meadow") {
        if (h > 0.62) {
          ctx.fillStyle = p.flower;
          ctx.fillRect(sx + ((h * 23) | 0) + 4, sy + ((hash2(x, y, 44) * 23) | 0) + 4, 2.5, 2.5);
          if (h > 0.82) ctx.fillRect(sx + 12, sy + 20, 2, 2);
        }
      } else if (h > 0.9) {
        ctx.fillStyle = p.flower;
        ctx.fillRect(sx + 9, sy + 18, 2, 2);
      }
      // Blend edge toward paths/stone
      const neighborPath = [n, s, wst, e].includes("path") || [n, s, wst, e].includes("stone_floor");
      if (neighborPath) {
        ctx.fillStyle = rgblike(p.pathEdge, 0.55);
        if (n === "path") ctx.fillRect(sx, sy, TILE, 2);
        if (s === "path") ctx.fillRect(sx, sy + TILE - 2, TILE, 2);
        if (wst === "path") ctx.fillRect(sx, sy, 2, TILE);
        if (e === "path") ctx.fillRect(sx + TILE - 2, sy, 2, TILE);
      }
      break;
    }
    case "field": {
      ctx.fillStyle = p.field;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = p.fieldAlt;
      for (let row = 0; row < 4; row++) ctx.fillRect(sx + 2, sy + 3 + row * 8, TILE - 4, 3);
      ctx.fillStyle = shade(p.field, -26);
      for (let row = 0; row < 4; row++) ctx.fillRect(sx, sy + 6 + row * 8, TILE, 1.4);
      const sway = Math.sin((time || 0) / 900 + x * 0.5 + y * 0.3) * 0.8;
      for (let row = 0; row < 4; row++) {
        ctx.fillStyle = shade(p.field, 36);
        for (let i = 0; i < 3; i++) {
          const cx2 = sx + 6 + i * 9 + sway + (row % 2) * 2;
          ctx.fillRect(cx2, sy + 2 + row * 8, 2, 4);
        }
      }
      if (n === "path" || s === "path") ctx.fillStyle = rgba("#6d5a3d", 0.4);
      break;
    }
    case "path": {
      ctx.fillStyle = p.path;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = p.pathAlt;
      for (let i = 0; i < 6; i++) {
        const hh = hash2(x, y, 50 + i);
        const px = sx + ((hh * 27) | 0) + 2;
        const py = sy + ((hash2(x, y, 60 + i) * 27) | 0) + 2;
        ctx.fillRect(px, py, 2 + (i % 2), 1.6);
      }
      // Irregular grass/sand fringe where path meets ground
      const edge = (neighbor, side) => {
        if (!isGroundLike(neighbor)) return;
        ctx.fillStyle = p.ground;
        if (side === "top") {
          const w1 = 6 + (h * 6) | 0;
          ctx.fillRect(sx, sy, w1, 3);
          ctx.fillRect(sx + TILE - 9, sy, 5, 2);
        } else if (side === "bottom") {
          ctx.fillRect(sx + 4, sy + TILE - 3, 8, 3);
          ctx.fillRect(sx + TILE - 12, sy + TILE - 2, 9, 2);
        } else if (side === "left") {
          ctx.fillRect(sx, sy + 5, 3, 7);
          ctx.fillRect(sx, sy + TILE - 10, 2, 6);
        } else {
          ctx.fillRect(sx + TILE - 3, sy + 8, 3, 8);
          ctx.fillRect(sx + TILE - 2, sy + TILE - 9, 2, 5);
        }
      };
      edge(n, "top"); edge(s, "bottom"); edge(wst, "left"); edge(e, "right");
      ctx.strokeStyle = rgba(p.pathEdge, 0.55);
      ctx.lineWidth = 1;
      if (n !== "path") {
        ctx.beginPath();
        ctx.moveTo(sx + 2, sy + 1.5);
        ctx.lineTo(sx + TILE - 2, sy + 1.5);
        ctx.stroke();
      }
      break;
    }
    case "stone_floor": {
      ctx.fillStyle = (x + y) % 2 === 0 ? p.stone : p.stoneAlt;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      ctx.fillRect(sx + 1, sy + 1, TILE - 2, 2);
      ctx.strokeStyle = rgba(p.stoneEdge, 0.75);
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
      ctx.beginPath();
      ctx.moveTo(sx, sy + 16.5);
      ctx.lineTo(sx + TILE, sy + 16.5);
      ctx.moveTo(sx + 16.5, sy);
      ctx.lineTo(sx + 16.5, sy + TILE);
      ctx.stroke();
      if (h > 0.78) {
        ctx.fillStyle = rgba(p.ground, 0.5);
        ctx.fillRect(sx + 2, sy + 15, 3, 2);
        ctx.fillRect(sx + 17, sy + 2, 2, 3);
      }
      break;
    }
    case "wall": {
      ctx.fillStyle = p.wall;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = p.wallAlt;
      for (let row = 0; row < 4; row++) {
        ctx.fillRect(sx, sy + row * 8 + 7, TILE, 1.5);
      }
      for (let row = 0; row < 4; row++) {
        const off = row % 2 === 0 ? 0 : 8;
        for (let col = 0; col < 2; col++) ctx.fillRect(sx + off + col * 16, sy + row * 8, 1.4, 8);
      }
      ctx.fillStyle = p.wallHi;
      ctx.fillRect(sx, sy, TILE, 2);
      if (h > 0.6) {
        ctx.fillStyle = rgba(p.tree, 0.5);
        ctx.fillRect(sx + 4 + (h * 12) | 0, sy + 20, 4, 3);
      }
      // Crenellated top if the wall ends to the north
      if (n !== "wall") {
        ctx.fillStyle = p.wallHi;
        for (let i = 0; i < 4; i++) {
          ctx.fillRect(sx + 2 + i * 8, sy - 3, 5, 5);
        }
        ctx.fillStyle = p.wallAlt;
        ctx.fillRect(sx, sy + 2, TILE, 2);
      }
      break;
    }
    case "roof": {
      const roofBodyH = s === "roof" ? TILE : TILE - 8;
      ctx.fillStyle = p.roof;
      ctx.fillRect(sx, sy, TILE, roofBodyH);
      // shingle rows
      for (let row = 0; row < 4; row++) {
        const ry = sy + 3 + row * 7;
        if (ry > sy + roofBodyH - 2) break;
        ctx.fillStyle = p.roofAlt;
        ctx.fillRect(sx, ry + 5, TILE, 1.6);
        const off = row % 2 === 0 ? 4 : 12;
        for (let col = -1; col < 3; col++) ctx.fillRect(sx + off + col * 12, ry, 1.2, 5);
        ctx.fillStyle = p.roofHi;
        ctx.fillRect(sx + 2 + ((row * 7 + x * 3) % 10), ry + 1, 4, 1.2);
      }
      // ridge cap on north edge
      if (n !== "roof") {
        ctx.fillStyle = p.roofDark;
        ctx.fillRect(sx, sy, TILE, 3);
        ctx.fillStyle = p.roofHi;
        ctx.fillRect(sx, sy + 1, TILE, 1.4);
      }
      // shadowed side edges
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      if (wst !== "roof") ctx.fillRect(sx, sy, 2, roofBodyH);
      if (e !== "roof") ctx.fillRect(sx + TILE - 2, sy, 2, roofBodyH);
      if (n !== "roof") {
        // chimney hint
        if (h > 0.75) {
          ctx.fillStyle = p.facadeDark;
          ctx.fillRect(sx + 20, sy + 3, 6, 7);
          ctx.fillStyle = p.facade;
          ctx.fillRect(sx + 19, sy + 2, 8, 2);
        }
      }
      // Facade strip along south edge of building
      if (s !== "roof") {
        const fy = sy + TILE - 8;
        ctx.fillStyle = p.facade;
        ctx.fillRect(sx, fy, TILE, 8);
        ctx.fillStyle = p.facadeDark;
        ctx.fillRect(sx, fy, TILE, 2);
        ctx.fillRect(sx, fy + 6, TILE, 2);
        // door or windows pattern
        const isDoor = hash2(x, y, 777) > 0.68 || (grid && grid.height && y === grid.height - 1);
        const hasDoor = h > 0.58;
        if (hasDoor && isDoor) {
          ctx.fillStyle = p.door;
          ctx.fillRect(sx + 11, fy + 1, 10, 7);
          ctx.fillStyle = shade(p.door, 30);
          ctx.fillRect(sx + 12, fy + 2, 8, 1);
          ctx.fillStyle = "#d8b25a";
          ctx.fillRect(sx + 18, fy + 4, 1.6, 1.6);
        } else {
          ctx.fillStyle = p.window;
          ctx.fillRect(sx + 11, fy + 1, 4, 4);
          ctx.fillRect(sx + 17, fy + 1, 4, 4);
          ctx.fillStyle = p.door;
          ctx.fillRect(sx + 15, fy + 1, 2, 4);
          ctx.fillStyle = "rgba(255,210,120,0.25)";
          ctx.fillRect(sx + 8, fy + 2, 16, 4);
        }
      }
      break;
    }
    case "tree": {
      ctx.fillStyle = p.ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      const sway = Math.sin((time || 0) / 1500 + x * 0.8 + y * 0.4) * 0.9;
      // trunk
      ctx.fillStyle = p.trunk;
      ctx.fillRect(sx + 14 + sway * 0.3, sy + 18, 5, 12);
      ctx.fillStyle = shade(p.trunk, -18);
      ctx.fillRect(sx + 14 + sway * 0.3, sy + 18, 1.6, 12);
      ctx.fillStyle = shade(p.trunk, 18);
      ctx.fillRect(sx + 12, sy + 28, 8, 2);
      // canopy layered
      const cx = sx + 16 + sway;
      ctx.fillStyle = p.treeDark;
      ctx.beginPath();
      ctx.arc(cx, sy + 15, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.tree;
      ctx.beginPath();
      ctx.arc(cx - 1, sy + 13, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - 8, sy + 15, 6, 0, Math.PI * 2);
      ctx.arc(cx + 8, sy + 16, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.treeHi;
      ctx.beginPath();
      ctx.arc(cx - 5, sy + 9, 5.6, 0, Math.PI * 2);
      ctx.arc(cx + 4, sy + 10, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.beginPath();
      ctx.arc(cx - 7, sy + 7, 2.4, 0, Math.PI * 2);
      ctx.fill();
      // fruit / flowers variant
      if (h > 0.86) {
        ctx.fillStyle = "#d8a85a";
        ctx.fillRect(cx + 5, sy + 15, 2, 2);
        ctx.fillRect(cx - 3, sy + 18, 2, 2);
      }
      break;
    }
    case "rock": {
      ctx.fillStyle = p.ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = p.rockAlt;
      ctx.beginPath();
      ctx.moveTo(sx + 3, sy + 28);
      ctx.lineTo(sx + 6, sy + 11);
      ctx.lineTo(sx + 15, sy + 4);
      ctx.lineTo(sx + 27, sy + 11);
      ctx.lineTo(sx + 30, sy + 28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.rock;
      ctx.beginPath();
      ctx.moveTo(sx + 5, sy + 28);
      ctx.lineTo(sx + 8, sy + 12);
      ctx.lineTo(sx + 16, sy + 6);
      ctx.lineTo(sx + 24, sy + 12);
      ctx.lineTo(sx + 26, sy + 28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shade(p.rock, 26);
      ctx.beginPath();
      ctx.moveTo(sx + 9, sy + 12);
      ctx.lineTo(sx + 16, sy + 7);
      ctx.lineTo(sx + 20, sy + 11);
      ctx.lineTo(sx + 13, sy + 15);
      ctx.closePath();
      ctx.fill();
      if (p.snow !== "rgba(0,0,0,0)") {
        ctx.fillStyle = p.snow;
        ctx.beginPath();
        ctx.moveTo(sx + 10, sy + 11);
        ctx.lineTo(sx + 16, sy + 6);
        ctx.lineTo(sx + 22, sy + 10);
        ctx.lineTo(sx + 21, sy + 12);
        ctx.lineTo(sx + 14, sy + 10);
        ctx.lineTo(sx + 11, sy + 13);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case "water": {
      ctx.fillStyle = p.water;
      ctx.fillRect(sx, sy, TILE, TILE);
      // shore / foam on edges (coral is submerged, so treat it as water)
      const wet = (t) => t === "water" || t === "coral";
      if (!wet(n) || !wet(s) || !wet(wst) || !wet(e)) {
        ctx.fillStyle = p.foam;
        if (!wet(n)) ctx.fillRect(sx, sy, TILE, 3);
        if (!wet(s)) ctx.fillRect(sx, sy + TILE - 3, TILE, 3);
        if (!wet(wst)) ctx.fillRect(sx, sy, 3, TILE);
        if (!wet(e)) ctx.fillRect(sx + TILE - 3, sy, 3, TILE);
      }
      ctx.strokeStyle = p.waterAlt;
      ctx.lineWidth = 2;
      const phase = Math.sin((time || 0) / 650 + x * 0.7 + y * 0.5) * 3;
      ctx.beginPath();
      ctx.moveTo(sx + 4 + phase, sy + 10);
      ctx.quadraticCurveTo(sx + 12 + phase, sy + 6, sx + 20 + phase, sy + 10);
      ctx.moveTo(sx + 10 - phase, sy + 23);
      ctx.quadraticCurveTo(sx + 18 - phase, sy + 19, sx + 27 - phase, sy + 23);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      if (hash2(x, y, 111) > 0.5) ctx.fillRect(sx + 8 + phase, sy + 13, 2, 2);
      break;
    }
    case "bridge": {
      ctx.fillStyle = p.bridge;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = shade(p.bridge, -24);
      for (let i = 0; i < 4; i++) ctx.fillRect(sx + i * 8, sy, 1.5, TILE);
      ctx.fillStyle = shade(p.bridge, 18);
      ctx.fillRect(sx, sy + 2, TILE, 2);
      ctx.fillRect(sx, sy + TILE - 5, TILE, 2);
      ctx.fillStyle = "rgba(0,0,0,0.15)";
      ctx.fillRect(sx, sy + TILE - 2, TILE, 2);
      break;
    }
    case "sand": {
      ctx.fillStyle = p.sand;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = shade(p.sand, -16);
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(sx + ((hash2(x, y, 70 + i) * 28) | 0), sy + ((hash2(x, y, 80 + i) * 28) | 0), 2, 1);
      }
      break;
    }
    case "fence": {
      ctx.fillStyle = p.ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.fillRect(sx + 5, sy + 27, 24, 2);
      ctx.fillStyle = p.fence;
      ctx.fillRect(sx + 2, sy + 10, TILE - 4, 3);
      ctx.fillRect(sx + 2, sy + 19, TILE - 4, 3);
      ctx.fillStyle = shade(p.fence, -20);
      ctx.fillRect(sx + 2, sy + 12, TILE - 4, 1);
      ctx.fillRect(sx + 2, sy + 21, TILE - 4, 1);
      ctx.fillStyle = shade(p.fence, 12);
      ctx.fillRect(sx + 7, sy + 4, 4.4, 24);
      ctx.fillRect(sx + 21, sy + 4, 4.4, 24);
      ctx.fillStyle = shade(p.fence, -26);
      ctx.fillRect(sx + 10, sy + 4, 1.4, 24);
      ctx.fillRect(sx + 24, sy + 4, 1.4, 24);
      break;
    }
    case "gate": {
      ctx.fillStyle = p.stone;
      ctx.fillRect(sx, sy, TILE, TILE);
      // flanking stone towers
      ctx.fillStyle = p.wallAlt;
      ctx.fillRect(sx + 1, sy + 3, 7, TILE - 3);
      ctx.fillRect(sx + 24, sy + 3, 7, TILE - 3);
      ctx.fillStyle = p.wallHi;
      ctx.fillRect(sx + 1, sy + 3, 7, 2);
      ctx.fillRect(sx + 24, sy + 3, 7, 2);
      ctx.fillRect(sx + 2, sy, 3, 4);
      ctx.fillRect(sx + 27, sy, 3, 4);
      ctx.fillRect(sx + 8, sy, 16, 7);
      ctx.fillStyle = p.wallAlt;
      ctx.fillRect(sx + 8, sy + 4, 16, 2);
      // arch opening + portcullis
      ctx.fillStyle = "#080a10";
      ctx.beginPath();
      ctx.moveTo(sx + 9, sy + TILE);
      ctx.lineTo(sx + 9, sy + 13);
      ctx.quadraticCurveTo(sx + 16, sy + 5, sx + 23, sy + 13);
      ctx.lineTo(sx + 23, sy + TILE);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(160,130,80,0.62)";
      ctx.fillRect(sx + 11, sy + 12, 1.4, TILE - 12);
      ctx.fillRect(sx + 15, sy + 10, 1.4, TILE - 10);
      ctx.fillRect(sx + 19, sy + 12, 1.4, TILE - 12);
      ctx.fillStyle = shade(p.stone, 24);
      ctx.fillRect(sx + 9, sy + 12, 14, 1.4);
      break;
    }
    case "cave_floor": {
      ctx.fillStyle = (x + y) % 2 === 0 ? p.caveFloor : p.caveFloorAlt;
      ctx.fillRect(sx, sy, TILE, TILE);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = shade(p.caveFloor, i % 2 === 0 ? -12 : 8);
        ctx.fillRect(sx + ((hash2(x, y, 90 + i) * 28) | 0), sy + ((hash2(x, y, 100 + i) * 28) | 0), 3, 1);
      }
      if (h > 0.84) {
        ctx.strokeStyle = shade(p.caveFloor, 22);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx + 8, sy + 9);
        ctx.lineTo(sx + 14, sy + 13);
        ctx.lineTo(sx + 11, sy + 20);
        ctx.stroke();
      }
      if (h > 0.93) {
        ctx.fillStyle = rgba(p.crystal, 0.4);
        ctx.fillRect(sx + 20, sy + 8, 2, 2);
        ctx.fillRect(sx + 22, sy + 19, 2, 2);
      }
      // glowing edge near walls
      if (n === "cave_wall" || s === "cave_wall" || wst === "cave_wall" || e === "cave_wall") {
        ctx.fillStyle = "rgba(0,0,0,0.26)";
        if (n === "cave_wall") ctx.fillRect(sx, sy, TILE, 4);
        if (s === "cave_wall") ctx.fillRect(sx, sy + TILE - 3, TILE, 3);
        if (wst === "cave_wall") ctx.fillRect(sx, sy, 3, TILE);
        if (e === "cave_wall") ctx.fillRect(sx + TILE - 3, sy, 3, TILE);
      }
      break;
    }
    case "cave_wall": {
      ctx.fillStyle = p.caveWall;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = p.caveWallAlt;
      ctx.beginPath();
      ctx.moveTo(sx, sy + TILE);
      ctx.lineTo(sx + 4, sy + 12 + h * 8);
      ctx.lineTo(sx + 11, sy + 18);
      ctx.lineTo(sx + 18, sy + 6 + h * 6);
      ctx.lineTo(sx + 26, sy + 14);
      ctx.lineTo(sx + TILE, sy + 8);
      ctx.lineTo(sx + TILE, sy + TILE);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shade(p.caveWall, 22);
      ctx.fillRect(sx + 5, sy + 4, 8, 2);
      ctx.fillRect(sx + 19, sy + 5, 7, 2);
      if (h > 0.78) {
        ctx.fillStyle = rgba(p.crystal, 0.32);
        ctx.fillRect(sx + 10 + ((h * 9) | 0), sy + 15, 2, 3);
      }
      break;
    }
    case "cave_mouth": {
      ctx.fillStyle = p.rock;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = p.rockAlt;
      ctx.fillRect(sx + 2, sy + 26, 28, 6);
      ctx.fillStyle = p.caveMouth;
      ctx.beginPath();
      ctx.ellipse(sx + 16, sy + 22, 11, 15, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(sx + 5, sy + 22, 22, 10);
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.beginPath();
      ctx.ellipse(sx + 16, sy + 24, 7, 9, 0, Math.PI, 0);
      ctx.fill();
      // crystal glints at rim
      ctx.fillStyle = rgba(p.crystal, 0.65);
      ctx.fillRect(sx + 5, sy + 13, 2, 3);
      ctx.fillRect(sx + 25, sy + 10, 2, 3);
      break;
    }
    case "fountain": {
      // Continuous basin across adjacent fountain tiles.
      const field = p.fountain;
      const water = shade(field, -28);
      const wn = n === "fountain";
      const ws = s === "fountain";
      const ww = wst === "fountain";
      const we = e === "fountain";
      const insetN = wn ? 0 : 5;
      const insetS = ws ? 0 : 5;
      const insetW = ww ? 0 : 5;
      const insetE = we ? 0 : 5;
      ctx.fillStyle = p.stone;
      ctx.fillRect(sx, sy, TILE, TILE);
      // Rim stones on outer edges.
      ctx.fillStyle = p.stoneAlt;
      if (!wn) ctx.fillRect(sx, sy, TILE, insetN);
      if (!ws) ctx.fillRect(sx, sy + TILE - insetS, TILE, insetS);
      if (!ww) ctx.fillRect(sx, sy, insetW, TILE);
      if (!we) ctx.fillRect(sx + TILE - insetE, sy, insetE, TILE);
      // water body
      ctx.fillStyle = water;
      ctx.fillRect(sx + insetW, sy + insetN, TILE - insetW - insetE, TILE - insetN - insetS);
      ctx.fillStyle = field;
      ctx.fillRect(sx + insetW + 1.5, sy + insetN + 1.5, TILE - insetW - insetE - 3, TILE - insetN - insetS - 3);
      const phase = Math.sin((time || 0) / 480 + x * 0.9 + y * 0.6);
      ctx.strokeStyle = p.foam;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(sx + insetW + 5, sy + 14 + phase);
      ctx.quadraticCurveTo(sx + 16, sy + 10 + phase, sx + TILE - insetE - 5, sy + 14 + phase);
      ctx.moveTo(sx + insetW + 7, sy + 23 - phase);
      ctx.quadraticCurveTo(sx + 17, sy + 19 - phase, sx + TILE - insetE - 7, sy + 23 - phase);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.38)";
      if (hash2(x, y, 311) > 0.45) ctx.fillRect(sx + 10 + ((phase + 1) * 4) | 0, sy + 12, 2, 2);
      // Rim highlights
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      if (!wn) ctx.fillRect(sx, sy, TILE, 1.5);
      if (!ww) ctx.fillRect(sx, sy, 1.5, TILE);
      // Central spout on the corner tile where both north and west are not fountain? draw only on top-left tile's center seam? Keep a small jet in each fountain tile's top-left quadrant style.
      if (!wn && !ww) {
        ctx.fillStyle = p.stoneAlt;
        ctx.fillRect(sx + TILE - 7, sy + TILE - 7, 14, 14);
        ctx.fillStyle = p.foam;
        ctx.fillRect(sx + TILE - 3, sy + TILE - 12 - Math.abs(phase) * 2, 6, 12);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(sx + TILE - 1.5, sy + TILE - 15 - Math.abs(phase) * 2, 3, 6);
      }
      break;
    }
    case "lamp": {
      ctx.fillStyle = p.ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      drawShadow(ctx, sx + 16, sy + 27, 7, 2.5);
      ctx.fillStyle = "#4a3a2c";
      ctx.fillRect(sx + 14, sy + 12, 4, 15);
      ctx.fillRect(sx + 11, sy + 26, 10, 2.4);
      ctx.fillStyle = "#2f2620";
      ctx.fillRect(sx + 10, sy + 10, 12, 3);
      // lantern
      ctx.fillStyle = "#ffe2a0";
      ctx.fillRect(sx + 12, sy + 4, 8, 7);
      ctx.fillStyle = "#d09a45";
      ctx.fillRect(sx + 11, sy + 3, 10, 2);
      ctx.fillRect(sx + 11, sy + 10, 10, 2);
      ctx.fillStyle = "#fff6d0";
      ctx.fillRect(sx + 14, sy + 6, 4, 4);
      break;
    }
    case "stall": {
      ctx.fillStyle = p.ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      drawShadow(ctx, sx + 16, sy + 28, 12, 3);
      // posts
      ctx.fillStyle = "#5b4028";
      ctx.fillRect(sx + 3, sy + 8, 3, 20);
      ctx.fillRect(sx + 26, sy + 8, 3, 20);
      // awning stripes
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? "#c65a45" : "#ead9b0";
        ctx.beginPath();
        ctx.moveTo(sx + 1 + i * 5.2, sy + 7);
        ctx.lineTo(sx + 4.2 + i * 5.2, sy + 7);
        ctx.lineTo(sx + 4.8 + i * 5.2, sy + 16);
        ctx.lineTo(sx + 2 + i * 5.2, sy + 16);
        ctx.closePath();
        ctx.fill();
      }
      // counter
      ctx.fillStyle = "#7c5a37";
      ctx.fillRect(sx + 4, sy + 20, 24, 8);
      ctx.fillStyle = "#9c764b";
      ctx.fillRect(sx + 4, sy + 20, 24, 2);
      ctx.fillStyle = "#4a3320";
      ctx.fillRect(sx + 5, sy + 28, 3, 2);
      ctx.fillRect(sx + 24, sy + 28, 3, 2);
      // goods
      ctx.fillStyle = "#d6a84e";
      ctx.fillRect(sx + 8, sy + 16, 4, 4);
      ctx.fillRect(sx + 14, sy + 17, 4, 3);
      ctx.fillStyle = "#8fae4a";
      ctx.fillRect(sx + 20, sy + 16, 5, 4);
      break;
    }
    case "monolith": {
      ctx.fillStyle = p.ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      drawShadow(ctx, sx + 17, sy + 28, 9, 3);
      ctx.fillStyle = p.monolith;
      ctx.beginPath();
      ctx.moveTo(sx + 8, sy + 29);
      ctx.lineTo(sx + 10, sy + 7);
      ctx.lineTo(sx + 17, sy + 1);
      ctx.lineTo(sx + 24, sy + 8);
      ctx.lineTo(sx + 25, sy + 29);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shade(p.monolith, -28);
      ctx.beginPath();
      ctx.moveTo(sx + 17, sy + 2);
      ctx.lineTo(sx + 24, sy + 8);
      ctx.lineTo(sx + 25, sy + 29);
      ctx.lineTo(sx + 19, sy + 29);
      ctx.closePath();
      ctx.fill();
      // glowing rune
      const pulse = 0.55 + 0.35 * Math.sin((time || 0) / 600 + x);
      ctx.strokeStyle = `rgba(180, 220, 255, ${pulse})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx + 15, sy + 10);
      ctx.lineTo(sx + 18, sy + 15);
      ctx.lineTo(sx + 14, sy + 20);
      ctx.moveTo(sx + 17, sy + 12);
      ctx.lineTo(sx + 17, sy + 23);
      ctx.stroke();
      break;
    }
    case "crystal": {
      ctx.fillStyle = p.caveFloor;
      ctx.fillRect(sx, sy, TILE, TILE);
      drawShadow(ctx, sx + 16, sy + 27, 10, 3);
      const pulse = 0.7 + 0.25 * Math.sin((time || 0) / 500 + x * 1.3 + y);
      const drawCrystal = (cx, baseY, w, h, tilt) => {
        ctx.save();
        ctx.translate(cx, baseY);
        ctx.rotate(tilt);
        ctx.fillStyle = `rgba(60,120,140,0.85)`;
        ctx.beginPath();
        ctx.moveTo(-w, 0);
        ctx.lineTo(-w * 0.7, -h * 0.72);
        ctx.lineTo(0, -h);
        ctx.lineTo(w * 0.7, -h * 0.72);
        ctx.lineTo(w, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `rgba(150,240,235,${pulse})`;
        ctx.beginPath();
        ctx.moveTo(-w * 0.35, -2);
        ctx.lineTo(-w * 0.2, -h * 0.72);
        ctx.lineTo(0, -h);
        ctx.lineTo(0, -2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `rgba(235,255,255,${pulse * 0.8})`;
        ctx.fillRect(-w * 0.26, -h * 0.68, 1.6, h * 0.5);
        ctx.restore();
      };
      drawCrystal(sx + 11, sy + 27, 5, 15, -0.18);
      drawCrystal(sx + 21, sy + 27, 5.5, 19, 0.14);
      drawCrystal(sx + 16, sy + 27, 4.5, 12, 0.02);
      break;
    }
    case "dock": {
      // weathered wooden pier / boardwalk over the tide
      ctx.fillStyle = p.water;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.strokeStyle = p.waterAlt;
      ctx.lineWidth = 1.6;
      const ph = Math.sin((time || 0) / 700 + x * 0.8 + y * 0.4) * 2;
      ctx.beginPath();
      ctx.moveTo(sx + 2 + ph, sy + 6);
      ctx.lineTo(sx + 9 + ph, sy + 4);
      ctx.moveTo(sx + 23 - ph, sy + 27);
      ctx.lineTo(sx + 30 - ph, sy + 25);
      ctx.stroke();
      const plankDark = shade(p.bridge, -34);
      const plankMid = shade(p.bridge, -8);
      const plankHi = shade(p.bridge, 20);
      ctx.fillStyle = "rgba(0,0,0,0.26)";
      ctx.fillRect(sx + 4, sy + 2, TILE - 8, TILE - 2);
      for (let row = 0; row < 5; row++) {
        const py = sy + 2 + row * 6;
        ctx.fillStyle = row % 2 === 0 ? plankMid : shade(p.bridge, 2);
        ctx.fillRect(sx + 4, py, TILE - 8, 5.2);
        ctx.fillStyle = plankHi;
        ctx.fillRect(sx + 4, py, TILE - 8, 1.1);
        ctx.fillStyle = plankDark;
        ctx.fillRect(sx + 4, py + 5.1, TILE - 8, 1.3);
        if (hash2(x, y, 920 + row) > 0.55) {
          ctx.fillStyle = "rgba(60, 38, 20, 0.35)";
          ctx.fillRect(sx + 8 + ((hash2(x, y, 930 + row) * 15) | 0), py + 1.8, 1.2, 3);
        }
      }
      // side posts and rope
      ctx.fillStyle = plankDark;
      ctx.fillRect(sx + 3, sy + 3, 4, TILE - 6);
      ctx.fillRect(sx + TILE - 7, sy + 3, 4, TILE - 6);
      ctx.fillStyle = shade(p.bridge, 12);
      ctx.fillRect(sx + 3, sy + 4, 1.4, TILE - 8);
      ctx.fillRect(sx + TILE - 7, sy + 4, 1.4, TILE - 8);
      ctx.fillStyle = p.foam;
      if (n !== "dock" && (n === "water" || n === "coral")) ctx.fillRect(sx + 4, sy, TILE - 8, 2);
      if (s !== "dock" && (s === "water" || s === "coral")) ctx.fillRect(sx + 4, sy + TILE - 2, TILE - 8, 2);
      break;
    }
    case "coral": {
      // shallow-water reef: coral branches, kelp and bubbles
      ctx.fillStyle = p.water;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = shade(p.water, 12);
      ctx.beginPath();
      ctx.ellipse(sx + 16, sy + 20, 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      const sway = Math.sin((time || 0) / 1500 + x * 0.8 + y) * 1.5;
      const paintCoral = (bx, by, color, scale) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.4 * scale;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + sway * 0.4, by - 8 * scale);
        ctx.moveTo(bx + sway * 0.4, by - 5 * scale);
        ctx.lineTo(bx - 4 * scale, by - 10 * scale);
        ctx.moveTo(bx + sway * 0.4, by - 5 * scale);
        ctx.lineTo(bx + 4 * scale, by - 12 * scale);
        ctx.moveTo(bx - 2 * scale, by - 8 * scale);
        ctx.lineTo(bx - 5 * scale, by - 13 * scale);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.beginPath();
        ctx.arc(bx + 4 * scale, by - 12 * scale, 1.6 * scale, 0, Math.PI * 2);
        ctx.fill();
      };
      paintCoral(sx + 9, sy + 27, "#e07a6a", 0.95);
      paintCoral(sx + 22, sy + 28, "#e8b56a", 0.75);
      paintCoral(sx + 17, sy + 20, "#9a7fd0", 0.62);
      ctx.strokeStyle = "#4f9f7f";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx + 6, sy + 28);
      ctx.quadraticCurveTo(sx + 3 + sway, sy + 20, sx + 7, sy + 14);
      ctx.moveTo(sx + 26, sy + 27);
      ctx.quadraticCurveTo(sx + 29 - sway, sy + 21, sx + 25, sy + 16);
      ctx.stroke();
      const bubble = ((time || 0) / 900 + x * 0.37 + y * 0.21) % 1;
      ctx.fillStyle = `rgba(210, 245, 250, ${0.35 * (1 - bubble)})`;
      ctx.beginPath();
      ctx.arc(sx + 12 + ((x * 7) % 10), sy + 24 - bubble * 16, 1.8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "iron_plate": {
      const metal = p.metal || "#77726b";
      const metalAlt = p.metalAlt || "#4f4c48";
      const metalHi = p.metalHi || "#a19b90";
      ctx.fillStyle = metalAlt;
      ctx.fillRect(sx, sy, TILE, TILE);
      for (let qy = 0; qy < 2; qy++) {
        for (let qx = 0; qx < 2; qx++) {
          const px = sx + qx * 16;
          const py = sy + qy * 16;
          ctx.fillStyle = (qx + qy + x + y) % 4 === 0 ? shade(metal, -6) : metal;
          ctx.fillRect(px + 1, py + 1, 14, 14);
          ctx.fillStyle = metalHi;
          ctx.fillRect(px + 1, py + 1, 14, 1.2);
          ctx.fillRect(px + 1, py + 1, 1.2, 14);
          ctx.fillStyle = "rgba(0,0,0,0.28)";
          ctx.fillRect(px + 2, py + 14, 13, 1.2);
          ctx.fillRect(px + 14, py + 2, 1.2, 13);
          ctx.fillStyle = shade(metalHi, 20);
          ctx.fillRect(px + 3, py + 3, 1.7, 1.7);
          ctx.fillRect(px + 11.3, py + 3, 1.7, 1.7);
          ctx.fillRect(px + 3, py + 11.3, 1.7, 1.7);
          ctx.fillRect(px + 11.3, py + 11.3, 1.7, 1.7);
        }
      }
      if (hash2(x, y, 951) > 0.7) {
        ctx.fillStyle = rgba(p.rust || "#a05f3f", 0.35);
        ctx.fillRect(sx + 4 + ((hash2(x, y, 952) * 18) | 0), sy + 5 + ((hash2(x, y, 953) * 18) | 0), 5, 2);
      }
      break;
    }
    case "grate": {
      const metal = p.metal || "#77726b";
      const metalAlt = p.metalAlt || "#4f4c48";
      const metalHi = p.metalHi || "#a19b90";
      ctx.fillStyle = p.caveMouth || "#111017";
      ctx.fillRect(sx, sy, TILE, TILE);
      const glow = 0.45 + 0.25 * Math.sin((time || 0) / 700 + x * 0.9 + y * 0.6);
      ctx.fillStyle = rgba(p.ember || "#ff8a3a", glow * 0.55);
      ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
      ctx.fillStyle = metalAlt;
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(sx + 3 + i * 6.5, sy, 2.4, TILE);
        ctx.fillRect(sx, sy + 3 + i * 6.5, TILE, 2.4);
      }
      ctx.fillStyle = metalHi;
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(sx + 3 + i * 6.5, sy, 1, TILE);
        ctx.fillRect(sx, sy + 3 + i * 6.5, TILE, 1);
      }
      ctx.strokeStyle = metal;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = shade(metalHi, 24);
      for (const [rx, ry] of [[3, 3], [28, 3], [3, 28], [28, 28]]) ctx.fillRect(sx + rx, sy + ry, 2, 2);
      break;
    }
    case "rail": {
      ctx.fillStyle = p.pathAlt || p.ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      ctx.fillRect(sx, sy + 5, TILE, 22);
      // sleepers
      for (let i = 0; i < 3; i++) {
        const tx = sx + 3 + i * 11;
        ctx.fillStyle = "#5b412d";
        ctx.fillRect(tx, sy + 4, 5, 24);
        ctx.fillStyle = "#7f6244";
        ctx.fillRect(tx, sy + 4, 1.5, 24);
      }
      // twin steel rails
      const metal = p.metal || "#77726b";
      const metalHi = p.metalHi || "#a19b90";
      for (const ry of [10, 21]) {
        ctx.fillStyle = shade(metal, -32);
        ctx.fillRect(sx, sy + ry - 1.2, TILE, 4);
        ctx.fillStyle = metalHi;
        ctx.fillRect(sx, sy + ry, TILE, 1.8);
      }
      if (hash2(x, y, 961) > 0.72) {
        ctx.fillStyle = rgba(p.rust || "#a05f3f", 0.4);
        ctx.fillRect(sx + 6 + ((hash2(x, y, 962) * 16) | 0), sy + 13, 4, 2);
      }
      break;
    }
    case "slag": {
      const crust = p.rockAlt || "#3a3530";
      ctx.fillStyle = shade(crust, -26);
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = crust;
      for (let i = 0; i < 4; i++) {
        const px = sx + ((hash2(x, y, 971 + i) * 22) | 0);
        const py = sy + ((hash2(x, y, 981 + i) * 22) | 0);
        ctx.fillRect(px, py, 6 + (i % 3) * 2, 4 + (i % 2) * 2);
      }
      const pulse = 0.55 + 0.3 * Math.sin((time || 0) / 650 + x * 1.2 + y * 0.8);
      ctx.strokeStyle = rgba(p.ember || "#ff8a3a", pulse);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + 3, sy + 22);
      ctx.lineTo(sx + 11, sy + 18);
      ctx.lineTo(sx + 14, sy + 11);
      ctx.lineTo(sx + 24, sy + 7);
      ctx.moveTo(sx + 14, sy + 11);
      ctx.lineTo(sx + 19, sy + 22);
      ctx.lineTo(sx + 28, sy + 26);
      ctx.stroke();
      ctx.strokeStyle = rgba("#ffe0a0", pulse * 0.6);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx + 5, sy + 21);
      ctx.lineTo(sx + 12, sy + 17);
      ctx.moveTo(sx + 15, sy + 10);
      ctx.lineTo(sx + 22, sy + 8);
      ctx.stroke();
      const bub = ((time || 0) / 900 + x * 0.4 + y * 0.2) % 1;
      ctx.fillStyle = rgba(p.ember || "#ff8a3a", 0.55 * (1 - bub));
      ctx.beginPath();
      ctx.arc(sx + 10 + ((x * 5) % 12), sy + 26 - bub * 10, 2.2 * (1 - bub * 0.4), 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      ctx.fillStyle = p.ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      break;
    }
  }
}

function rgblike(hex, alpha) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

// ---------------------------------------------------------------------------
// Title scene
// ---------------------------------------------------------------------------
function drawTitleScene(ctx, time, width, height) {
  // layered pixel-art night sky
  const bands = ["#0a0f1e", "#0d1528", "#111d34", "#162541", "#1d2f4f"];
  const bandH = Math.ceil(height / bands.length);
  bands.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, i * bandH, width, bandH + 1);
  });
  // stars
  for (let i = 0; i < 70; i++) {
    const sx = (hash2(i, 3, 1) * width) | 0;
    const sy = (hash2(i, 7, 2) * height * 0.55) | 0;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin((time || 0) / 1400 + i * 1.7));
    ctx.fillStyle = `rgba(225, 235, 255, ${(0.25 + hash2(i, 5, 3) * 0.6) * tw})`;
    ctx.fillRect(sx, sy, hash2(i, 9, 4) > 0.85 ? 2 : 1, hash2(i, 9, 4) > 0.85 ? 2 : 1);
  }
  // moon
  ctx.fillStyle = "rgba(255, 244, 210, 0.14)";
  ctx.beginPath();
  ctx.arc(width - 118, 86, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f4e8c8";
  ctx.beginPath();
  ctx.arc(width - 118, 86, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e2d4b0";
  ctx.beginPath();
  ctx.arc(width - 128, 78, 7, 0, Math.PI * 2);
  ctx.arc(width - 106, 96, 5, 0, Math.PI * 2);
  ctx.arc(width - 114, 100, 3, 0, Math.PI * 2);
  ctx.fill();
  // far ridge silhouette
  ctx.fillStyle = "#111c2d";
  ctx.beginPath();
  ctx.moveTo(0, 312);
  ctx.lineTo(90, 258);
  ctx.lineTo(180, 286);
  ctx.lineTo(270, 236);
  ctx.lineTo(350, 268);
  ctx.lineTo(440, 222);
  ctx.lineTo(520, 262);
  ctx.lineTo(640, 240);
  ctx.lineTo(640, 448);
  ctx.lineTo(0, 448);
  ctx.closePath();
  ctx.fill();
  // standing stones on ridge
  ctx.fillStyle = "#1b2a40";
  for (const [mx, mh] of [[436, 28], [456, 20], [476, 30], [498, 22]]) {
    ctx.fillRect(mx, 222 - mh, 10, mh);
    ctx.beginPath();
    ctx.moveTo(mx, 222 - mh);
    ctx.lineTo(mx + 5, 212 - mh);
    ctx.lineTo(mx + 10, 222 - mh);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "rgba(180,220,255,0.25)";
  ctx.fillRect(440, 204, 2, 8);
  // town wall silhouette across midground
  ctx.fillStyle = "#182235";
  ctx.fillRect(110, 328, 420, 54);
  for (let i = 0; i < 28; i++) ctx.fillRect(110 + i * 15, 322, 8, 8);
  // towers
  for (const tx of [104, 300, 514]) {
    ctx.fillStyle = "#1c283d";
    ctx.fillRect(tx, 292, 28, 92);
    ctx.fillStyle = "#162032";
    ctx.fillRect(tx + 6, 300, 16, 20);
    ctx.fillStyle = "#f2c66b";
    ctx.fillRect(tx + 11, 307, 6, 8);
    ctx.fillStyle = "#243350";
    ctx.fillRect(tx - 3, 286, 34, 7);
  }
  // north gate arch
  ctx.fillStyle = "#0d131f";
  ctx.beginPath();
  ctx.moveTo(292, 382);
  ctx.lineTo(292, 352);
  ctx.quadraticCurveTo(314, 330, 336, 352);
  ctx.lineTo(336, 382);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255, 199, 102, 0.18)";
  ctx.beginPath();
  ctx.ellipse(314, 370, 36, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // lit windows along wall
  for (let i = 0; i < 18; i++) {
    if (i >= 11 && i <= 12) continue;
    ctx.fillStyle = hash2(i, 2, 9) > 0.35 ? "rgba(245, 200, 110, 0.85)" : "rgba(120, 90, 55, 0.5)";
    ctx.fillRect(122 + i * 22, 344, 5, 7);
  }
  // foreground roofs and trees
  ctx.fillStyle = "#0f1725";
  ctx.beginPath();
  ctx.moveTo(0, 448);
  ctx.lineTo(0, 394);
  ctx.lineTo(60, 356);
  ctx.lineTo(134, 400);
  ctx.lineTo(200, 372);
  ctx.lineTo(252, 412);
  ctx.lineTo(390, 412);
  ctx.lineTo(454, 378);
  ctx.lineTo(530, 408);
  ctx.lineTo(592, 370);
  ctx.lineTo(640, 394);
  ctx.lineTo(640, 448);
  ctx.closePath();
  ctx.fill();
  // foreground trees
  for (const [tx, ty, r] of [[40, 380, 34], [598, 386, 30], [250, 420, 22], [398, 424, 20]]) {
    ctx.fillStyle = "#0a121a";
    ctx.beginPath();
    ctx.arc(tx, ty, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(tx - 5, ty + r - 6, 10, 40);
  }
  // fireflies / dust
  for (let i = 0; i < 26; i++) {
    const fx = (hash2(i, 41, 5) * width + Math.sin((time || 0) / 1700 + i) * 30) % width;
    const fy = (300 + hash2(i, 43, 6) * 130 + Math.sin((time || 0) / 1300 + i * 2) * 16) % 448;
    const gl = 0.25 + 0.45 * Math.abs(Math.sin((time || 0) / 900 + i * 1.3));
    ctx.fillStyle = `rgba(240, 200, 110, ${gl})`;
    ctx.fillRect(fx, fy, 2, 2);
  }
  // bottom fade for UI readability
  const grad = ctx.createLinearGradient(0, 280, 0, 448);
  grad.addColorStop(0, "rgba(5, 8, 14, 0)");
  grad.addColorStop(1, "rgba(5, 8, 14, 0.72)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 280, width, 168);
}

// ---------------------------------------------------------------------------
// Buildings (bespoke multi-tile settlement art)
// ---------------------------------------------------------------------------
const BUILDING_THEMES = {
  temple: { roof: "#5f70a8", wall: "#e4d8ba", wallShade: "#c2b392", wallDark: "#847860", trim: "#8a6a2e", glow: "#ffe08a", timber: false, sign: "sun", door: "#4a3220", banner: "#c9a23c" },
  trade: { roof: "#4e8f6a", wall: "#ead8b2", wallShade: "#c9b48b", wallDark: "#8b7656", trim: "#74482a", glow: "#ffd27a", timber: true, sign: "coin", door: "#4a2f1c", banner: "#a85a48" },
  forge: { roof: "#4a5263", wall: "#8f8779", wallShade: "#6e675d", wallDark: "#4a443d", trim: "#372e26", glow: "#ff9b45", timber: false, sign: "anvil", door: "#39291a", banner: "#c96a32" },
  inn: { roof: "#a8543c", wall: "#efd9b2", wallShade: "#ccb289", wallDark: "#8b7352", trim: "#6b4128", glow: "#ffd27a", timber: true, sign: "bed", door: "#4c311c", banner: "#b8463a" },
  guild: { roof: "#3f5a78", wall: "#cdc3ac", wallShade: "#a79c84", wallDark: "#736a59", trim: "#5a4530", glow: "#ffd27a", timber: true, sign: "shield", door: "#3a2b1b", banner: "#3f6fa0" },
  bank: { roof: "#3f6470", wall: "#ddd5c0", wallShade: "#b5ac94", wallDark: "#7e7562", trim: "#8a6d34", glow: "#ffe08a", timber: false, sign: "coin", door: "#3c2c1b", banner: "#c9a23c" },
  house: { roof: "#b06a3f", wall: "#e8d6b3", wallShade: "#c2ad88", wallDark: "#837050", trim: "#6c4829", glow: "#ffd27a", timber: true, sign: "flower", door: "#492e1a", banner: "#c27a58" },
};

function drawSignEmblem(ctx, cx, cy, kind, color) {
  ctx.fillStyle = color;
  if (kind === "sun") {
    ctx.beginPath();
    ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8;
      ctx.fillRect(cx + Math.cos(a) * 6 - 1, cy + Math.sin(a) * 6 - 1, 2, 2);
    }
  } else if (kind === "coin") {
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4a3418";
    ctx.fillRect(cx - 1, cy - 3, 2, 6);
    ctx.fillStyle = color;
    ctx.fillRect(cx - 3, cy - 1, 6, 2);
  } else if (kind === "anvil") {
    ctx.fillRect(cx - 7, cy - 3, 14, 4);
    ctx.fillRect(cx - 3, cy + 1, 6, 4);
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - 1);
    ctx.lineTo(cx - 10, cy - 4);
    ctx.lineTo(cx - 6, cy - 4);
    ctx.closePath();
    ctx.fill();
  } else if (kind === "bed") {
    ctx.fillRect(cx - 7, cy, 14, 4);
    ctx.fillRect(cx - 7, cy - 4, 4, 6);
    ctx.fillStyle = "#f2e6c8";
    ctx.fillRect(cx - 2, cy - 2, 7, 3);
    ctx.fillStyle = color;
    ctx.fillRect(cx - 7, cy + 4, 2, 3);
    ctx.fillRect(cx + 5, cy + 4, 2, 3);
  } else if (kind === "shield") {
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 6);
    ctx.lineTo(cx + 5, cy - 6);
    ctx.lineTo(cx + 5, cy + 1);
    ctx.lineTo(cx, cy + 7);
    ctx.lineTo(cx - 5, cy + 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#2f4d72";
    ctx.fillRect(cx - 1, cy - 4, 2, 8);
    ctx.fillRect(cx - 3, cy - 2, 6, 2);
  } else if (kind === "flower") {
    ctx.beginPath();
    ctx.arc(cx, cy - 3, 2.4, 0, Math.PI * 2);
    ctx.arc(cx - 3, cy, 2.4, 0, Math.PI * 2);
    ctx.arc(cx + 3, cy, 2.4, 0, Math.PI * 2);
    ctx.arc(cx, cy + 2.4, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f2d27a";
    ctx.beginPath();
    ctx.arc(cx, cy, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBuilding(ctx, b, camX, camY, time, playerPos) {
  const cfg = BUILDING_THEMES[b.style] || BUILDING_THEMES.house;
  const roof = b.roof || cfg.roof;
  const roofDark = shade(roof, -42);
  const roofHi = shade(roof, 34);
  const bx = b.x * TILE - camX;
  const by = b.y * TILE - camY;
  const bw = b.w * TILE;
  const bh = b.h * TILE;
  if (bx + bw < -90 || by + bh < -90 || bx > WIDTH + 90 || by > HEIGHT + 90) return;
  const wallH = Math.max(44, Math.min(74, Math.round(bh * 0.34)));
  const eaveY = by + bh - wallH;
  const wallX = bx + 4;
  const wallW = bw - 8;
  const doorX = (b.door.x + 0.5) * TILE - camX;
  const doorBottom = by + bh - 2;
  const doorH = Math.max(24, Math.min(34, wallH - 12));
  const doorW = 24;

  // ground shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.30)";
  ctx.fillRect(bx + 8, by + bh - 2, bw - 16, 8);
  ctx.fillStyle = "rgba(0, 0, 0, 0.17)";
  ctx.fillRect(bx, by + bh, bw, 5);

  // wall body
  ctx.fillStyle = cfg.wall;
  ctx.fillRect(wallX, eaveY, wallW, wallH);
  ctx.fillStyle = cfg.wallShade;
  ctx.fillRect(wallX, eaveY + wallH - 9, wallW, 9);
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.fillRect(wallX, eaveY, wallW, 5);
  if (cfg.timber) {
    // plaster panel variation + timber framing
    for (let px = wallX + 8; px < wallX + wallW - 8; px += 46) {
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.fillRect(px, eaveY + 8, 34, wallH - 20);
    }
    ctx.fillStyle = cfg.trim;
    ctx.fillRect(wallX, eaveY + 5, wallW, 4);
    ctx.fillRect(wallX, eaveY + Math.round(wallH * 0.52), wallW, 3);
    ctx.fillRect(wallX, eaveY + wallH - 4, wallW, 4);
    for (let px = wallX + 2; px < wallX + wallW - 4; px += 46) {
      ctx.fillRect(px, eaveY + 5, 5, wallH - 8);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(px + 3, eaveY + 5, 2, wallH - 8);
      ctx.fillStyle = cfg.trim;
      ctx.strokeStyle = cfg.trim;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(px + 5, eaveY + 12);
      ctx.lineTo(px + 42, eaveY + Math.round(wallH * 0.52));
      ctx.moveTo(px + 42, eaveY + 12);
      ctx.lineTo(px + 5, eaveY + Math.round(wallH * 0.52));
      ctx.stroke();
    }
    ctx.fillStyle = cfg.trim;
    ctx.fillRect(wallX + wallW - 7, eaveY + 5, 5, wallH - 8);
  } else {
    // stone block courses
    ctx.strokeStyle = rgba(cfg.wallDark, 0.45);
    ctx.lineWidth = 1;
    for (let row = 0; row < Math.ceil(wallH / 11); row++) {
      const y = eaveY + 7 + row * 11;
      if (y > eaveY + wallH - 4) break;
      ctx.beginPath();
      ctx.moveTo(wallX, y + 0.5);
      ctx.lineTo(wallX + wallW, y + 0.5);
      ctx.stroke();
      for (let col = 0; col < Math.ceil(wallW / 26); col++) {
        const x = wallX + ((row % 2 ? 10 : 0) + col * 26) % wallW;
        ctx.beginPath();
        ctx.moveTo(x + 0.5, y - 10);
        ctx.lineTo(x + 0.5, y);
        ctx.stroke();
      }
    }
    // corner quoin blocks
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    for (let row = 0; row < Math.ceil(wallH / 14); row++) {
      const y = eaveY + 8 + row * 14;
      const w = row % 2 === 0 ? 12 : 8;
      ctx.fillRect(wallX, y, w, 6);
      ctx.fillRect(wallX + wallW - w, y, w, 6);
    }
    // temple/bank pilasters
    if (b.style === "temple" || b.style === "bank") {
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(wallX + 10, eaveY + 8, 8, wallH - 12);
      ctx.fillRect(wallX + wallW - 18, eaveY + 8, 8, wallH - 12);
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.fillRect(wallX + 18, eaveY + 8, 3, wallH - 12);
      ctx.fillRect(wallX + wallW - 10, eaveY + 8, 3, wallH - 12);
    }
  }
  // wall bottom outline
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.fillRect(wallX, by + bh - 3, wallW, 3);

  // Windows
  const winCount = Math.max(1, Math.floor((bw - 70) / 58));
  const span = bw - 76;
  for (let i = 0; i < winCount; i++) {
    const wx = bx + 38 + (winCount === 1 ? span / 2 : (span * i) / (winCount - 1));
    if (Math.abs(wx - doorX) < 32) continue;
    const wy = eaveY + Math.max(8, Math.round(wallH * 0.22));
    const ww = b.style === "trade" ? 22 : 15;
    const wh = Math.max(13, Math.min(20, wallH * 0.34));
    // warm halo
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const halo = ctx.createRadialGradient(wx, wy + wh / 2, 1, wx, wy + wh / 2, 34);
    halo.addColorStop(0, rgba(cfg.glow, 0.28));
    halo.addColorStop(1, rgba(cfg.glow, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(wx - 34, wy - 22, 68, wh + 44);
    ctx.restore();
    ctx.fillStyle = cfg.trim;
    ctx.fillRect(wx - ww / 2 - 3, wy - 3, ww + 6, wh + 6);
    ctx.fillStyle = cfg.glow;
    ctx.fillRect(wx - ww / 2, wy, ww, wh);
    ctx.fillStyle = "rgba(255,255,255,0.38)";
    ctx.fillRect(wx - ww / 2 + 1, wy + 1, ww - 2, 2);
    ctx.fillStyle = "rgba(0,0,0,0.4)";
    ctx.fillRect(wx - 1, wy, 2, wh);
    ctx.fillRect(wx - ww / 2, wy + wh / 2 - 1, ww, 2);
    ctx.fillStyle = shade(cfg.wallShade, 14);
    ctx.fillRect(wx - ww / 2 - 4, wy + wh + 3, ww + 8, 3);
    if (cfg.timber) {
      // flower box
      ctx.fillStyle = "#4f6b3a";
      ctx.fillRect(wx - ww / 2 - 2, wy + wh + 5, ww + 4, 4);
      ctx.fillStyle = i % 2 === 0 ? "#d86a6a" : "#e6c86e";
      ctx.fillRect(wx - ww / 2, wy + wh + 4, 3, 3);
      ctx.fillRect(wx + 2, wy + wh + 4, 3, 3);
    }
  }
  if (b.style === "temple") {
    // rose / sun window high on wall
    ctx.fillStyle = cfg.trim;
    ctx.beginPath();
    ctx.arc(doorX, eaveY + 12, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cfg.glow;
    ctx.beginPath();
    ctx.arc(doorX, eaveY + 12, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cfg.trim;
    ctx.fillRect(doorX - 1, eaveY + 6, 2, 12);
    ctx.fillRect(doorX - 6, eaveY + 11, 12, 2);
  } else {
    // hanging emblem plaque above the door
    const sy0 = eaveY + 4;
    ctx.fillStyle = "#2f2115";
    ctx.fillRect(doorX - 15, sy0, 30, 19);
    ctx.fillStyle = cfg.trim;
    ctx.fillRect(doorX - 13, sy0 + 2, 26, 15);
    ctx.fillStyle = "#e8d8b0";
    ctx.fillRect(doorX - 11, sy0 + 3, 22, 13);
    drawSignEmblem(ctx, doorX, sy0 + 10, cfg.sign, b.style === "trade" ? "#6b4a22" : "#8a5a24");
  }

  // Door with stone frame, planks and lanterns
  ctx.fillStyle = cfg.trim;
  ctx.beginPath();
  ctx.moveTo(doorX - doorW / 2 - 4, doorBottom);
  ctx.lineTo(doorX - doorW / 2 - 4, doorBottom - doorH + 4);
  ctx.quadraticCurveTo(doorX, doorBottom - doorH - 10, doorX + doorW / 2 + 4, doorBottom - doorH + 4);
  ctx.lineTo(doorX + doorW / 2 + 4, doorBottom);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = cfg.door;
  ctx.beginPath();
  ctx.moveTo(doorX - doorW / 2, doorBottom - 2);
  ctx.lineTo(doorX - doorW / 2, doorBottom - doorH + 5);
  ctx.quadraticCurveTo(doorX, doorBottom - doorH - 6, doorX + doorW / 2, doorBottom - doorH + 5);
  ctx.lineTo(doorX + doorW / 2, doorBottom - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  for (let i = 1; i < 4; i++) ctx.fillRect(doorX - doorW / 2 + i * 6, doorBottom - doorH + 2, 1.4, doorH - 4);
  ctx.fillStyle = "#b78c46";
  ctx.fillRect(doorX - doorW / 2 + 2, doorBottom - doorH + 9, doorW - 4, 2.2);
  ctx.fillRect(doorX - doorW / 2 + 2, doorBottom - 11, doorW - 4, 2.2);
  ctx.fillStyle = "#e0c070";
  ctx.beginPath();
  ctx.arc(doorX + doorW / 2 - 5, doorBottom - doorH * 0.45 - 2, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // warm light spill
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const spill = ctx.createRadialGradient(doorX, doorBottom, 2, doorX, doorBottom, 42);
  spill.addColorStop(0, rgba(cfg.glow, 0.24));
  spill.addColorStop(1, rgba(cfg.glow, 0));
  ctx.fillStyle = spill;
  ctx.fillRect(doorX - 42, doorBottom - 10, 84, 50);
  ctx.restore();
  // flanking lanterns
  for (const lx of [doorX - doorW / 2 - 11, doorX + doorW / 2 + 11]) {
    const flick = 0.82 + 0.18 * Math.sin((time || 0) / 170 + lx);
    ctx.fillStyle = "#2b2119";
    ctx.fillRect(lx - 1, doorBottom - doorH + 4, 2, 7);
    ctx.fillStyle = "#ffd88a";
    ctx.fillRect(lx - 3, doorBottom - doorH + 9, 6, 6);
    ctx.fillStyle = "#fff1c0";
    ctx.fillRect(lx - 1.4, doorBottom - doorH + 10.5, 2.8, 3);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const halo = ctx.createRadialGradient(lx, doorBottom - doorH + 12, 0, lx, doorBottom - doorH + 12, 28 * flick);
    halo.addColorStop(0, "rgba(255, 205, 120, 0.36)");
    halo.addColorStop(1, "rgba(255, 205, 120, 0)");
    ctx.fillStyle = halo;
    ctx.fillRect(lx - 30, doorBottom - doorH - 18, 60, 60);
    ctx.restore();
  }
  ctx.fillStyle = cfg.wallShade;
  ctx.fillRect(doorX - doorW / 2 - 6, doorBottom - 1, doorW + 12, 3);
  // banners either side of door for grand buildings
  if (b.style === "temple" || b.style === "guild" || b.style === "bank") {
    for (const side of [-1, 1]) {
      const banX = doorX + side * Math.max(42, doorW / 2 + 28);
      if (banX < wallX + 14 || banX > wallX + wallW - 14) continue;
      ctx.fillStyle = cfg.trim;
      ctx.fillRect(banX - 2, eaveY + 12, 16, 2);
      ctx.fillStyle = cfg.banner;
      ctx.fillRect(banX, eaveY + 14, 12, 24);
      ctx.beginPath();
      ctx.moveTo(banX, eaveY + 38);
      ctx.lineTo(banX + 6, eaveY + 33);
      ctx.lineTo(banX + 12, eaveY + 38);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(banX + 5, eaveY + 20, 2, 10);
    }
  }
  // awning strip for shops
  if (b.style === "trade") {
    for (let i = 0; i < Math.floor(wallW / 12); i++) {
      ctx.fillStyle = i % 2 === 0 ? "#c65a45" : "#ead9b0";
      ctx.fillRect(wallX + 4 + i * 12, eaveY + 26, 12, 7);
    }
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(wallX + 4, eaveY + 32, wallW - 8, 2);
  }

  // Roof
  const rx = bx - 5;
  const ry = by + 2;
  const rw = bw + 10;
  const reave = eaveY + 10;
  const rh = reave - ry;
  const ridgeY = ry + Math.round(rh * 0.36);
  ctx.fillStyle = roof;
  ctx.fillRect(rx, ry, rw, rh);
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  ctx.fillRect(rx + 2, ry + 2, rw - 4, ridgeY - ry - 2);
  ctx.fillStyle = "rgba(0,0,0,0.15)";
  ctx.fillRect(rx + 2, ridgeY + 3, rw - 4, reave - ridgeY - 5);
  // shingle rows with staggered ticks
  for (let rowY = ry + 8; rowY < reave - 4; rowY += 7) {
    ctx.fillStyle = rgba(roofDark, 0.55);
    ctx.fillRect(rx + 1, rowY, rw - 2, 1.3);
    const off = (((rowY - ry) / 7) | 0) % 2 === 0 ? 5 : 11;
    for (let tx = rx + off; tx < rx + rw - 3; tx += 12) {
      ctx.fillStyle = rgba(rowY < ridgeY ? roofHi : roofDark, 0.35);
      ctx.fillRect(tx, rowY + 1.4, 1.3, 5);
    }
  }
  // ridge cap + finials
  ctx.fillStyle = roofDark;
  ctx.fillRect(rx - 2, ridgeY - 3, rw + 4, 5.5);
  ctx.fillStyle = roofHi;
  ctx.fillRect(rx - 1, ridgeY - 3, rw + 2, 1.6);
  ctx.fillStyle = shade(cfg.trim, 22);
  ctx.fillRect(rx - 2, ridgeY - 10, 4, 8);
  ctx.fillRect(rx + rw - 2, ridgeY - 10, 4, 8);
  if (b.style === "temple" || b.style === "guild") {
    ctx.fillStyle = "#e0b45c";
    ctx.beginPath();
    ctx.arc(rx + rw / 2, ridgeY - 2, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#7a5a20";
    ctx.beginPath();
    ctx.arc(rx + rw / 2, ridgeY - 2, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // eaves
  ctx.fillStyle = roofDark;
  ctx.fillRect(rx, reave - 3.5, rw, 4.5);
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  ctx.fillRect(rx, reave - 3.5, rw, 1.4);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fillRect(rx, ry, 3, rh);
  ctx.fillRect(rx + rw - 3, ry, 3, rh);
  ctx.fillRect(bx + 4, reave, bw - 8, 3);

  // Chimney with animated smoke
  const chimX = b.style === "forge" ? bx + bw * 0.24 : bx + bw * 0.76;
  const chimTop = ry - 12;
  ctx.fillStyle = cfg.wallShade;
  ctx.fillRect(chimX - 7, chimTop + 8, 14, 26);
  ctx.fillStyle = cfg.wallDark;
  ctx.fillRect(chimX - 7, chimTop + 8, 3, 26);
  ctx.fillStyle = cfg.wallShade;
  ctx.fillRect(chimX - 9, chimTop + 6, 18, 4);
  ctx.fillStyle = "#2b2724";
  ctx.fillRect(chimX - 5, chimTop + 7, 10, 2);
  if (time) {
    for (let i = 0; i < 3; i++) {
      const phase = ((time / 1300 + i * 0.33) % 1);
      const sxm = chimX + Math.sin(phase * 5 + i) * 6 + phase * 12;
      const sym = chimTop - phase * 26;
      ctx.fillStyle = `rgba(220, 220, 225, ${(1 - phase) * 0.24})`;
      ctx.beginPath();
      ctx.arc(sxm, sym, 4 + phase * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (playerPos && manhattan(playerPos.x, playerPos.y, b.door.x, b.door.y) <= 4) {
    // Place the building name above the door, on a compact plaque for legibility.
    ctx.save();
    ctx.font = "600 10px ui-monospace, Menlo, Consolas, monospace";
    const textW = ctx.measureText(b.name).width;
    const labelY = Math.max(16, doorBottom - doorH - 18);
    const boxW = textW + 12;
    const boxX = Math.max(4, Math.min(WIDTH - 4 - boxW, doorX - boxW / 2));
    const boxY = Math.max(2, labelY - 12);
    ctx.fillStyle = "rgba(8, 11, 17, 0.86)";
    ctx.strokeStyle = "rgba(224, 180, 92, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, 15, 4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    drawLabel(ctx, b.name, boxX + boxW / 2, labelY, "#f2dd9d");
  }
}

// ---------------------------------------------------------------------------
// Interior / exterior props
// ---------------------------------------------------------------------------
function propGlow(ctx, x, y, radius, color, alpha) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function drawProp(ctx, prop, sx, sy, time) {
  const cx = sx + 16;
  const by = sy + 29;
  const t = time || 0;
  const flick = 0.78 + 0.22 * Math.sin(t / 140 + prop.x * 1.7);
  const type = prop.type;
  const P = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  switch (type) {
    case "altar": {
      drawShadow(ctx, cx, by, 13, 4);
      P(cx - 15, by - 12, 30, 11, "#cfc4aa");
      P(cx - 15, by - 12, 30, 3, "#ece2c8");
      P(cx - 12, by - 21, 24, 9, "#e2d8bc");
      P(cx - 12, by - 21, 24, 2, "#fff3d0");
      P(cx - 9, by - 19, 18, 5, "#8f2f38");
      P(cx - 1, by - 30, 2, 9, "#d9b25c");
      P(cx - 4, by - 27, 8, 2, "#d9b25c");
      P(cx - 10, by - 17, 4, 6, "#f5e6b0");
      P(cx + 6, by - 17, 4, 6, "#f5e6b0");
      propGlow(ctx, cx, by - 18, 40, "#ffd27a", 0.2 * flick);
      break;
    }
    case "pew": {
      drawShadow(ctx, cx, by, 14, 3);
      P(cx - 15, by - 16, 30, 7, "#6b452b");
      P(cx - 15, by - 16, 30, 2, "#99643c");
      P(cx - 13, by - 9, 26, 6, "#7a4f2f");
      P(cx - 13, by - 9, 26, 1.5, "#a26d43");
      P(cx - 15, by - 3, 3, 3, "#3f2817");
      P(cx + 12, by - 3, 3, 3, "#3f2817");
      break;
    }
    case "candle_stand": {
      drawShadow(ctx, cx, by, 6, 2);
      P(cx - 1.5, by - 22, 3, 20, "#5b4a3c");
      P(cx - 6, by - 3, 12, 2.4, "#4a3a2e");
      P(cx - 5, by - 24, 10, 2, "#7a5c3a");
      P(cx - 4, by - 30, 2.4, 7, "#f2e6c4");
      P(cx + 1.5, by - 28, 2.4, 5, "#f2e6c4");
      P(cx - 3.6, by - 33 - flick * 1.5, 1.8, 3, "#ffd75a");
      P(cx + 1.9, by - 30 - flick * 1.5, 1.8, 2.5, "#ffd75a");
      propGlow(ctx, cx, by - 28, 36, "#ffd27a", 0.22 * flick);
      break;
    }
    case "statue": {
      drawShadow(ctx, cx, by, 11, 3);
      P(cx - 9, by - 8, 18, 7, "#8f8a80");
      P(cx - 9, by - 8, 18, 2, "#b6b0a4");
      P(cx - 5, by - 23, 10, 15, "#9d988d");
      P(cx - 3, by - 29, 6, 6, "#b0aa9e");
      P(cx - 5, by - 23, 2, 12, "#b9b3a6");
      P(cx + 4, by - 27, 2, 15, "#d8d3c4");
      P(cx - 3, by - 32, 6, 2, "#c8c2b4");
      P(cx - 7, by - 12, 3, 5, "#7a756d");
      P(cx + 4, by - 12, 3, 5, "#7a756d");
      break;
    }
    case "counter": {
      drawShadow(ctx, cx, by, 15, 3);
      P(cx - 15, by - 17, 30, 15, "#6d4629");
      P(cx - 16, by - 19, 32, 4, "#9a6a40");
      P(cx - 15, by - 17, 2, 15, "#4b2f1b");
      P(cx + 13, by - 17, 2, 15, "#4b2f1b");
      P(cx - 11, by - 12, 9, 8, "#7c5230");
      P(cx + 2, by - 12, 9, 8, "#7c5230");
      P(cx - 9, by - 11, 5, 6, "#5d3c22");
      P(cx + 4, by - 11, 5, 6, "#5d3c22");
      break;
    }
    case "shelf": {
      drawShadow(ctx, cx, by, 12, 3);
      P(cx - 14, by - 30, 28, 28, "#5a3a22");
      P(cx - 12, by - 28, 24, 24, "#3d2818");
      for (let row = 0; row < 3; row++) {
        const ry = by - 27 + row * 8;
        P(cx - 12, ry + 6, 24, 2, "#8a5c38");
        for (let i = 0; i < 4; i++) {
          P(cx - 10 + i * 6, ry + 1, 4, 5, ["#7fb069", "#cf5b4e", "#4f8fd9", "#e0b45c"][(i + row) % 4]);
        }
      }
      break;
    }
    case "barrel": {
      drawShadow(ctx, cx, by, 8, 2.5);
      P(cx - 7, by - 16, 14, 15, "#7a4f2c");
      P(cx - 7, by - 16, 4, 15, "#95653b");
      P(cx - 8, by - 13, 16, 2, "#4a3a2e");
      P(cx - 8, by - 6, 16, 2, "#4a3a2e");
      P(cx - 7, by - 17, 14, 2, "#a67646");
      break;
    }
    case "crate": {
      drawShadow(ctx, cx, by, 11, 3);
      P(cx - 11, by - 17, 22, 16, "#8a5c34");
      P(cx - 11, by - 17, 22, 2, "#b27d48");
      ctx.strokeStyle = "#5c3b1f";
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 10, by - 16, 20, 14);
      ctx.beginPath();
      ctx.moveTo(cx - 9, by - 15);
      ctx.lineTo(cx + 9, by - 3);
      ctx.moveTo(cx + 9, by - 15);
      ctx.lineTo(cx - 9, by - 3);
      ctx.stroke();
      break;
    }
    case "table": {
      drawShadow(ctx, cx, by, 14, 4);
      P(cx - 14, by - 13, 28, 4, "#7c5230");
      P(cx - 14, by - 13, 28, 1.5, "#a97845");
      P(cx - 12, by - 9, 3, 9, "#4c301c");
      P(cx + 9, by - 9, 3, 9, "#4c301c");
      P(cx - 7, by - 17, 5, 4, "#d8c9a8");
      P(cx - 7, by - 17, 5, 1.5, "#f0e4c6");
      P(cx + 2, by - 18, 4, 5, "#8a6a40");
      P(cx + 3, by - 19, 2, 2, "#d8b25a");
      break;
    }
    case "bench": {
      drawShadow(ctx, cx, by, 14, 3);
      P(cx - 15, by - 12, 30, 4, "#8a5c36");
      P(cx - 15, by - 12, 30, 1.5, "#b08052");
      P(cx - 15, by - 21, 30, 4, "#7a4e2c");
      P(cx - 15, by - 16, 30, 2, "#93643c");
      P(cx - 13, by - 8, 3, 8, "#3b3a3d");
      P(cx + 10, by - 8, 3, 8, "#3b3a3d");
      break;
    }
    case "hearth": {
      drawShadow(ctx, cx, by, 14, 3);
      P(cx - 15, by - 30, 30, 28, "#7c7468");
      P(cx - 13, by - 28, 26, 26, "#5d564d");
      for (let row = 0; row < 3; row++) P(cx - 13, by - 22 + row * 7, 26, 1.2, "#3f3a34");
      P(cx - 11, by - 15, 22, 17, "#1c1411");
      P(cx - 8, by - 8, 16, 6, "#5a3220");
      P(cx - 7, by - 11, 4, 7, "#e86a2c");
      P(cx - 1, by - 14 - flick * 2, 5, 10, "#ff9d2e");
      P(cx + 5, by - 10, 3, 6, "#ff7a2a");
      P(cx - 1, by - 10, 2.5, 5, "#ffe07a");
      P(cx - 16, by - 32, 32, 4, "#8a6a4a");
      propGlow(ctx, cx, by - 12, 74, "#ff9d4a", 0.3 * flick);
      break;
    }
    case "anvil": {
      drawShadow(ctx, cx, by, 11, 3);
      P(cx - 9, by - 7, 18, 6, "#5a4a3c");
      P(cx - 7, by - 10, 14, 3, "#4a3c30");
      P(cx - 12, by - 19, 24, 6, "#4a5260");
      P(cx - 12, by - 19, 24, 2, "#7a8597");
      P(cx - 4, by - 13, 8, 4, "#3a424e");
      P(cx - 12, by - 17, 5, 2, "#5e6a7b");
      break;
    }
    case "forge": {
      P(cx - 16, sy + 4, 32, 26, "#6e5a4a");
      for (let row = 0; row < 4; row++) {
        P(cx - 16, sy + 4 + row * 6.5 + 5, 32, 1.2, "#3c2f26");
        for (let col = 0; col < 2; col++) P(cx - 16 + (row % 2 ? 8 : 0) + col * 16, sy + 4 + row * 6.5, 1.2, 6);
      }
      P(cx - 11, sy + 12, 22, 13, "#24130f");
      P(cx - 9, sy + 18, 18, 7, "#7a2d18");
      for (let i = 0; i < 4; i++) P(cx - 8 + i * 4.5, sy + 17 + Math.sin(t / 90 + i) * 1.5, 3.6, 5, i % 2 ? "#ff9d2e" : "#ffd75a");
      P(cx - 10, sy + 24, 20, 2, "#ffbe4a");
      propGlow(ctx, cx, sy + 20, 56, "#ff8a3c", 0.34 * flick);
      break;
    }
    case "weapon_rack": {
      drawShadow(ctx, cx, by, 13, 3);
      P(cx - 14, by - 4, 28, 4, "#5c3d24");
      P(cx - 14, by - 27, 28, 4, "#6d492b");
      P(cx - 12, by - 27, 3, 25, "#5c3d24");
      P(cx + 9, by - 27, 3, 25, "#5c3d24");
      for (let i = 0; i < 3; i++) {
        const sx0 = cx - 8 + i * 7;
        P(sx0, by - 25, 2.2, 20, "#c2c9d4");
        P(sx0 - 2, by - 9, 6, 2, "#6d492b");
        P(sx0, by - 27, 2.2, 3, "#7a5a34");
      }
      break;
    }
    case "trough": {
      drawShadow(ctx, cx, by, 15, 3);
      P(cx - 15, by - 10, 30, 9, "#5c4128");
      P(cx - 14, by - 13, 28, 5, "#4f8fb0");
      P(cx - 14, by - 13, 28, 1.5, "#9fd0e4");
      P(cx - 15, by - 5, 4, 5, "#3c2a19");
      P(cx + 11, by - 5, 4, 5, "#3c2a19");
      break;
    }
    case "strongbox": {
      drawShadow(ctx, cx, by, 11, 3);
      P(cx - 11, by - 15, 22, 14, "#4b4d55");
      P(cx - 11, by - 17, 22, 5, "#5c5f69");
      P(cx - 11, by - 15, 22, 2, "#a8a08a");
      P(cx - 11, by - 10, 22, 2, "#8d8a7e");
      P(cx - 3, by - 12, 6, 5, "#d8b25a");
      P(cx - 1, by - 11, 2, 2, "#3a2c18");
      break;
    }
    case "map_table": {
      drawShadow(ctx, cx, by, 15, 4);
      P(cx - 15, by - 13, 30, 5, "#6d492b");
      P(cx - 15, by - 13, 30, 1.5, "#9a6c40");
      P(cx - 12, by - 8, 3, 8, "#4a2f1c");
      P(cx + 9, by - 8, 3, 8, "#4a2f1c");
      P(cx - 12, by - 18, 24, 6, "#d8c9a4");
      P(cx - 10, by - 17, 9, 4, "#b8a37c");
      P(cx + 2, by - 16, 7, 3, "#c9a67d");
      P(cx - 2, by - 20, 2, 4, "#b8463a");
      P(cx + 7, by - 19, 2, 4, "#3f6fa0");
      break;
    }
    case "banner": {
      P(cx - 2, sy + 4, 4, 30, "#5c4028");
      P(cx - 10, sy + 6, 20, 3, "#6d4d30");
      P(cx - 8, sy + 10, 16, 22, prop.color || "#3f6fa0");
      P(cx - 8, sy + 10, 16, 3, "#e0b45c");
      ctx.fillStyle = prop.color || "#3f6fa0";
      ctx.beginPath();
      ctx.moveTo(cx - 8, sy + 31);
      ctx.lineTo(cx, sy + 26);
      ctx.lineTo(cx + 8, sy + 31);
      ctx.closePath();
      ctx.fill();
      drawSignEmblem(ctx, cx, sy + 20, "shield", "#e6d6a8");
      break;
    }
    case "plant": {
      drawShadow(ctx, cx, by, 8, 2.5);
      P(cx - 7, by - 9, 14, 8, "#8a5634");
      P(cx - 8, by - 10, 16, 3, "#a66a42");
      P(cx - 1, by - 19, 2, 10, "#4a6b38");
      for (const [dx, dy, r] of [[-5, -20, 5], [4, -23, 5.5], [0, -28, 5], [-7, -14, 4], [7, -16, 4]]) {
        ctx.fillStyle = dx < 0 ? "#4f7a42" : "#6a9c54";
        ctx.beginPath();
        ctx.arc(cx + dx, by + dy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "planter": {
      drawShadow(ctx, cx, by, 14, 3);
      P(cx - 14, by - 9, 28, 8, "#7a5133");
      P(cx - 14, by - 9, 28, 2, "#a27046");
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = "#4f7a42";
        ctx.beginPath();
        ctx.arc(cx - 11 + i * 4.4, by - 12 - (i % 2) * 2, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ["#e6c86e", "#d86a6a", "#e8e0c8", "#c08ad8"][i % 4];
        ctx.fillRect(cx - 12 + i * 4.4, by - 16 - (i % 2) * 2, 2.4, 2.4);
      }
      break;
    }
    case "well": {
      drawShadow(ctx, cx, by, 14, 4);
      for (let i = 0; i < 14; i++) {
        const a = (Math.PI * 2 * i) / 14;
        ctx.fillStyle = i % 2 === 0 ? "#9a9488" : "#817b70";
        ctx.beginPath();
        ctx.arc(cx, by - 8, 11.5, a, a + 0.5);
        ctx.lineTo(cx + Math.cos(a + 0.25) * 8.5, by - 8 + Math.sin(a + 0.25) * 5.5);
        ctx.closePath();
        ctx.fill();
      }
      P(cx - 8, by - 12, 16, 6, "#3b718c");
      P(cx - 6, by - 12, 12, 1.5, "#7fb0c8");
      P(cx - 12, by - 30, 3, 22, "#5c4028");
      P(cx + 9, by - 30, 3, 22, "#5c4028");
      P(cx - 14, by - 34, 28, 4, "#7a4f30");
      P(cx - 12, by - 32, 24, 2, "#a06c42");
      P(cx - 9, by - 6, 18, 5, "#8d877b");
      break;
    }
    case "cart": {
      drawShadow(ctx, cx, by, 15, 3.5);
      P(cx - 15, by - 16, 28, 9, "#7c5230");
      P(cx - 15, by - 16, 28, 2, "#a67849");
      P(cx - 15, by - 8, 28, 2, "#5a3a20");
      ctx.fillStyle = "#3a2b1e";
      ctx.beginPath();
      ctx.arc(cx - 10, by - 4, 5, 0, Math.PI * 2);
      ctx.arc(cx + 9, by - 4, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8a6a40";
      ctx.beginPath();
      ctx.arc(cx - 10, by - 4, 2, 0, Math.PI * 2);
      ctx.arc(cx + 9, by - 4, 2, 0, Math.PI * 2);
      ctx.fill();
      P(cx + 13, by - 14, 12, 2, "#7c5230");
      P(cx - 12, by - 21, 9, 6, "#c9b482");
      P(cx - 1, by - 20, 10, 5, "#d86a4a");
      P(cx + 3, by - 23, 5, 4, "#7fb069");
      break;
    }
    case "bookcase": {
      drawShadow(ctx, cx, by, 12, 3);
      P(cx - 14, by - 30, 28, 28, "#5a3a22");
      P(cx - 12, by - 28, 24, 24, "#39261a");
      for (let row = 0; row < 3; row++) {
        const ry = by - 27 + row * 8;
        P(cx - 12, ry + 6, 24, 2, "#8a5c38");
        for (let i = 0; i < 6; i++) {
          P(cx - 11 + i * 4, ry + 1, 3, 5, ["#8f4d3c", "#3f6fa0", "#7f9d5a", "#c9a23c", "#6e5a8f"][(i + row) % 5]);
        }
      }
      break;
    }
    case "bed": {
      drawShadow(ctx, cx, by, 14, 3);
      P(cx - 14, by - 15, 28, 13, "#6d492b");
      P(cx - 13, by - 17, 26, 6, "#d8cdb4");
      P(cx - 11, by - 19, 10, 5, "#f0e8d2");
      P(cx - 2, by - 14, 15, 8, "#8f3f4a");
      P(cx + 11, by - 20, 3, 18, "#5a3a20");
      P(cx - 14, by - 4, 3, 4, "#5a3a20");
      break;
    }
    case "stool": {
      drawShadow(ctx, cx, by, 7, 2);
      P(cx - 7, by - 11, 14, 4, "#8a5c36");
      P(cx - 7, by - 11, 14, 1.5, "#b08052");
      P(cx - 5, by - 7, 2.4, 7, "#5a3a20");
      P(cx + 3, by - 7, 2.4, 7, "#5a3a20");
      break;
    }
    case "hay_bale": {
      drawShadow(ctx, cx, by, 14, 3.5);
      P(cx - 14, by - 18, 28, 17, "#c9a64e");
      P(cx - 14, by - 18, 28, 3, "#e0c06a");
      P(cx - 14, by - 9, 28, 2, "#a88638");
      for (let i = 0; i < 9; i++) {
        const hx = cx - 12 + i * 3;
        P(hx, by - 16 + (i % 3), 1.4, 5 + (i % 2) * 2, "#8f6f2c");
      }
      P(cx - 10, by - 18, 2, 17, "#6b4a24");
      P(cx + 8, by - 18, 2, 17, "#6b4a24");
      P(cx - 14, by - 3, 28, 2, "#8f6f2c");
      break;
    }
    case "windmill": {
      drawShadow(ctx, cx, by, 15, 4);
      // stone tower
      ctx.fillStyle = "#8d8574";
      ctx.beginPath();
      ctx.moveTo(cx - 11, by);
      ctx.lineTo(cx - 7, by - 44);
      ctx.lineTo(cx + 7, by - 44);
      ctx.lineTo(cx + 11, by);
      ctx.closePath();
      ctx.fill();
      P(cx - 4, by - 44, 8, 44, "#a39a87");
      P(cx - 11, by - 6, 22, 6, "#6f6758");
      P(cx - 3, by - 16, 6, 9, "#5a4630");
      P(cx - 2, by - 32, 4, 6, "#ffd27a");
      // conical cap
      ctx.fillStyle = "#7a4b33";
      ctx.beginPath();
      ctx.moveTo(cx - 11, by - 44);
      ctx.lineTo(cx, by - 56);
      ctx.lineTo(cx + 11, by - 44);
      ctx.closePath();
      ctx.fill();
      P(cx - 8, by - 46, 16, 3, "#996347");
      // rotating sails
      const angle = t / 900;
      ctx.save();
      ctx.translate(cx, by - 46);
      ctx.rotate(angle);
      ctx.fillStyle = "#5a3e28";
      ctx.fillRect(-1.6, -19, 3.2, 38);
      ctx.fillRect(-19, -1.6, 38, 3.2);
      ctx.fillStyle = "#e2d6b8";
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((Math.PI / 2) * i);
        ctx.fillRect(2, -16, 6, 10);
        ctx.fillStyle = "#bfae88";
        ctx.fillRect(2, -13, 6, 1.2);
        ctx.fillStyle = "#e2d6b8";
        ctx.restore();
      }
      ctx.fillStyle = "#3a2c1e";
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case "scarecrow": {
      drawShadow(ctx, cx, by, 10, 3);
      P(cx - 1.6, by - 28, 3.2, 26, "#6b4a2c");
      P(cx - 14, by - 21, 28, 3, "#7a5532");
      P(cx - 11, by - 20, 22, 11, "#8d5a44");
      ctx.fillStyle = "#8d5a44";
      ctx.beginPath();
      ctx.moveTo(cx - 11, by - 9);
      ctx.lineTo(cx - 14, by - 6);
      ctx.lineTo(cx - 9, by - 10);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx + 11, by - 9);
      ctx.lineTo(cx + 14, by - 6);
      ctx.lineTo(cx + 9, by - 10);
      ctx.closePath();
      ctx.fill();
      // straw hands and neck
      P(cx - 17, by - 21, 4, 4, "#d9bf62");
      P(cx + 14, by - 21, 4, 4, "#d9bf62");
      P(cx - 5, by - 30, 10, 3, "#d9bf62");
      // burlap head
      P(cx - 5, by - 37, 10, 8, "#d8bd8a");
      P(cx - 2.5, by - 34, 2, 2, "#2a1e16");
      P(cx + 1, by - 34, 2, 2, "#2a1e16");
      P(cx - 2, by - 31, 4, 1.6, "#6b4a2c");
      // hat
      P(cx - 9, by - 39, 18, 2.4, "#6b4a2c");
      P(cx - 5, by - 44, 10, 5, "#7b5a34");
      break;
    }
    case "tent": {
      drawShadow(ctx, cx, by, 15, 4);
      ctx.fillStyle = "#b8a078";
      ctx.beginPath();
      ctx.moveTo(cx - 16, by);
      ctx.lineTo(cx, by - 30);
      ctx.lineTo(cx + 16, by);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#9a8460";
      ctx.beginPath();
      ctx.moveTo(cx, by - 30);
      ctx.lineTo(cx + 16, by);
      ctx.lineTo(cx + 5, by);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#4a3a28";
      ctx.beginPath();
      ctx.moveTo(cx - 5, by);
      ctx.lineTo(cx, by - 18);
      ctx.lineTo(cx + 5, by);
      ctx.closePath();
      ctx.fill();
      P(cx - 1, by - 34, 2.4, 7, "#5a4028");
      P(cx - 3, by - 36, 7, 2.4, "#7a5a34");
      // seam/patches
      P(cx - 9, by - 13, 2, 9, "#d6c6a4");
      P(cx + 8, by - 11, 3, 4, "#8f5a44");
      break;
    }
    case "campfire": {
      drawShadow(ctx, cx, by, 13, 4);
      for (let i = 0; i < 7; i++) {
        const a = (Math.PI * 2 * i) / 7;
        P(cx + Math.cos(a) * 10 - 3, by - 4 + Math.sin(a) * 4 - 2, 6, 4, i % 2 ? "#6e6a64" : "#56524d");
      }
      P(cx - 9, by - 5, 18, 3.6, "#5a3a22");
      P(cx - 7, by - 8, 14, 3, "#7a4f2c");
      const f1 = Math.sin(t / 110) * 1.5;
      const f2 = Math.sin(t / 170 + 1) * 1.5;
      P(cx - 5, by - 14 + f1, 5, 9, "#e86a2c");
      P(cx, by - 17 + f2, 5, 12, "#ff9d2e");
      P(cx + 4, by - 12 - f1, 3.4, 7, "#ff7a2a");
      P(cx - 1.5, by - 13 + f2 * 0.4, 3.4, 8, "#ffe07a");
      for (let i = 0; i < 3; i++) {
        const ph = ((t / 800 + i * 0.3) % 1);
        P(cx - 5 + i * 5 + Math.sin(ph * 6 + i) * 3, by - 16 - ph * 18, 1.8, 1.8, "rgba(255,200,90,0.8)");
      }
      propGlow(ctx, cx, by - 12, 60, "#ff9d4a", 0.32 * flick);
      break;
    }
    case "log": {
      drawShadow(ctx, cx, by, 15, 3);
      P(cx - 15, by - 12, 30, 10, "#5c3d24");
      P(cx - 15, by - 12, 30, 3, "#7a5432");
      P(cx - 15, by - 5, 30, 3, "#3e2817");
      ctx.fillStyle = "#a27a4c";
      ctx.beginPath();
      ctx.ellipse(cx + 14, by - 7, 3.4, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#6d4d2c";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx + 14, by - 7, 1.8, 2.7, 0, 0, Math.PI * 2);
      ctx.stroke();
      P(cx - 9, by - 13, 8, 2.4, "#5d7a45");
      P(cx + 2, by - 14, 4, 3, "#d9c9a4");
      P(cx - 2, by - 18, 4, 5, "#8f6a44");
      break;
    }
    case "stump": {
      drawShadow(ctx, cx, by, 10, 3);
      P(cx - 9, by - 12, 18, 11, "#5f4128");
      P(cx - 8, by - 13, 16, 3, "#8a623f");
      ctx.fillStyle = "#b08a5c";
      ctx.beginPath();
      ctx.ellipse(cx, by - 12, 8, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#7a5a38";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, by - 12, 4.5, 1.8, 0, 0, Math.PI * 2);
      ctx.ellipse(cx, by - 12, 2, 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      P(cx - 10, by - 4, 4, 4, "#4a3220");
      P(cx + 6, by - 4, 4, 4, "#4a3220");
      P(cx - 8, by - 9, 3, 2, "#5d7a45");
      break;
    }
    case "mushroom": {
      const g1 = 0.75 + 0.25 * Math.sin(t / 380 + prop.x);
      drawShadow(ctx, cx, by, 10, 2.5);
      const paintShroom = (mx, my, s, cap) => {
        P(mx - 1.6 * s, my - 7 * s, 3.2 * s, 7 * s, "#d8cfb8");
        ctx.fillStyle = cap;
        ctx.beginPath();
        ctx.ellipse(mx, my - 8 * s, 6 * s, 3.6 * s, 0, Math.PI, 0);
        ctx.fill();
        P(mx - 4 * s, my - 9.6 * s, 1.6 * s, 1.6 * s, "#f4efd8");
        P(mx + 2 * s, my - 10 * s, 1.4 * s, 1.4 * s, "#f4efd8");
        propGlow(ctx, mx, my - 8 * s, 22 * s, cap, 0.18 * g1);
      };
      paintShroom(cx - 7, by, 0.75, "#6fd6d0");
      paintShroom(cx + 6, by - 1, 0.9, "#8fe8a8");
      paintShroom(cx, by + 1, 1.15, "#7fe0d8");
      break;
    }
    case "bedroll": {
      drawShadow(ctx, cx, by, 14, 3);
      P(cx - 15, by - 7, 30, 5, "#6a5a7a");
      P(cx - 14, by - 9, 26, 4, "#8a7898");
      P(cx - 14, by - 9, 26, 1.4, "#b3a2c0");
      P(cx + 7, by - 13, 8, 9, "#d8cdb4");
      P(cx + 9, by - 12, 4, 6, "#f0e8d2");
      P(cx - 15, by - 6, 4, 6, "#4a3b58");
      break;
    }
    case "boat": {
      drawShadow(ctx, cx, by, 17, 4);
      const bob = Math.sin(t / 900 + prop.x) * 0.6;
      // hull
      ctx.fillStyle = "#5d4028";
      ctx.beginPath();
      ctx.moveTo(cx - 18, by - 12 + bob);
      ctx.quadraticCurveTo(cx - 12, by + 2 + bob, cx - 2, by + 2 + bob);
      ctx.lineTo(cx + 16, by + 1 + bob);
      ctx.quadraticCurveTo(cx + 12, by - 4 + bob, cx + 11, by - 12 + bob);
      ctx.closePath();
      ctx.fill();
      // inner rim and seats
      ctx.fillStyle = "#8a5f38";
      ctx.beginPath();
      ctx.moveTo(cx - 14, by - 11 + bob);
      ctx.lineTo(cx + 9, by - 11 + bob);
      ctx.lineTo(cx + 12, by - 8 + bob);
      ctx.lineTo(cx - 15, by - 8 + bob);
      ctx.closePath();
      ctx.fill();
      P(cx - 8, by - 8 + bob, 3, 7, "#5c3d24");
      P(cx + 2, by - 8 + bob, 3, 7, "#5c3d24");
      P(cx - 14, by - 13 + bob, 25, 2, "#b07a45");
      // oar leaning over the side
      ctx.strokeStyle = "#b08a57";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx - 4, by - 10 + bob);
      ctx.lineTo(cx + 18, by - 25 + bob);
      ctx.stroke();
      ctx.fillStyle = "#d8b37a";
      ctx.beginPath();
      ctx.ellipse(cx + 18, by - 25 + bob, 4.4, 2.4, -0.45, 0, Math.PI * 2);
      ctx.fill();
      // coiled rope / net
      ctx.strokeStyle = "#c9b58e";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx - 12, by - 10 + bob, 3, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case "boiler": {
      drawShadow(ctx, cx, by, 15, 4);
      // cast-iron base
      P(cx - 14, by - 6, 28, 5, "#3c3532");
      P(cx - 14, by - 6, 28, 1.6, "#6b5b4d");
      // copper tank
      ctx.fillStyle = "#8a6a44";
      ctx.beginPath();
      ctx.roundRect(cx - 12, by - 28, 24, 22, 5);
      ctx.fill();
      ctx.fillStyle = "#b28a55";
      ctx.fillRect(cx - 9, by - 26, 6, 18);
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(cx + 6, by - 26, 5, 18);
      P(cx - 12, by - 24, 24, 1.6, "#5d4630");
      P(cx - 12, by - 14, 24, 1.6, "#5d4630");
      // rivets
      for (let i = 0; i < 4; i++) P(cx - 10 + i * 6, by - 21, 1.5, 1.5, "#e0bd84");
      // top pipe and release valve
      P(cx - 3, by - 33, 6, 6, "#5b4c40");
      P(cx - 5, by - 35, 10, 3, "#9c7a4e");
      P(cx + 6, by - 31, 9, 2.5, "#6b5a4a");
      P(cx + 13, by - 34, 2.5, 6, "#c9a45c");
      // gauge
      ctx.fillStyle = "#e8dcc0";
      ctx.beginPath();
      ctx.arc(cx - 4, by - 19, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#3a2c20";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx - 4, by - 19, 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 4, by - 19);
      ctx.lineTo(cx - 1 + Math.sin(t / 700 + prop.x) * 1.5, by - 22);
      ctx.stroke();
      // firebox
      ctx.fillStyle = "#2a1f1a";
      ctx.beginPath();
      ctx.roundRect(cx + 1, by - 11, 8, 5.5, 2);
      ctx.fill();
      P(cx + 3, by - 9, 4, 2.4, "#ff9a45");
      propGlow(ctx, cx, by - 8, 34, "#ff9a45", 0.25 * flick);
      // rising steam
      for (let i = 0; i < 3; i++) {
        const ph = ((t / 1600 + i * 0.33 + prop.x * 0.1) % 1);
        ctx.fillStyle = `rgba(225, 238, 240, ${(1 - ph) * 0.35})`;
        ctx.beginPath();
        ctx.arc(cx - 2 + Math.sin(ph * 5 + i) * 4, by - 36 - ph * 16, 2 + ph * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "gear_pile": {
      drawShadow(ctx, cx, by, 14, 3.5);
      P(cx - 13, by - 7, 26, 5, "#4d423a");
      P(cx - 11, by - 8, 22, 2, "#7a6552");
      const gear = (gx, gy, r, teeth, color, rot) => {
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(rot);
        ctx.fillStyle = color;
        for (let i = 0; i < teeth; i++) {
          const a = (i / teeth) * Math.PI * 2;
          ctx.save();
          ctx.rotate(a);
          ctx.fillRect(-r * 0.28, -r - 2.2, r * 0.56, 4.4);
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = shade(color, -24);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = shade(color, 22);
        ctx.beginPath();
        ctx.arc(-r * 0.1, -r * 0.1, r * 0.68, Math.PI, Math.PI * 1.6);
        ctx.stroke();
        ctx.restore();
      };
      gear(cx - 6, by - 12, 6.5, 9, "#c49a52", 0.2);
      gear(cx + 6, by - 9, 5.2, 8, "#9a8a6c", -0.3);
      gear(cx + 1, by - 17, 4.2, 7, "#b07046", 0.6);
      P(cx - 11, by - 6, 8, 2, "#8a7a68");
      break;
    }
    case "steam_vent": {
      drawShadow(ctx, cx, by, 12, 3);
      P(cx - 12, by - 6, 24, 6, "#3f3a36");
      P(cx - 12, by - 6, 24, 1.6, "#75695d");
      for (let i = 0; i < 4; i++) P(cx - 9 + i * 5, by - 4.5, 3, 3.2, "#1c1a19");
      const heat = 0.55 + 0.3 * Math.sin(t / 520 + prop.x * 1.3);
      for (let i = 0; i < 4; i++) {
        const ph = ((t / 1500 + i * 0.25 + prop.x * 0.07) % 1);
        ctx.fillStyle = `rgba(220, 232, 234, ${(1 - ph) * 0.3})`;
        ctx.beginPath();
        ctx.arc(cx - 8 + i * 5.5 + Math.sin(ph * 4 + i) * 3, by - 8 - ph * 22, 2.5 + ph * 4, 0, Math.PI * 2);
        ctx.fill();
      }
      propGlow(ctx, cx, by - 4, 24, "#ff8a3a", 0.16 * heat);
      break;
    }
    case "crane": {
      drawShadow(ctx, cx, by, 14, 3.5);
      // base and mast
      P(cx - 11, by - 6, 22, 6, "#4a413a");
      P(cx - 11, by - 6, 22, 1.6, "#7d705f");
      P(cx - 4, by - 32, 5, 27, "#6b5a44");
      P(cx - 4, by - 32, 1.6, 27, "#a08252");
      // diagonal brace
      ctx.strokeStyle = "#5c4c3c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - 4, by - 28);
      ctx.lineTo(cx - 15, by - 6);
      ctx.stroke();
      // jib
      P(cx - 6, by - 35, 24, 4, "#7a6446");
      P(cx - 6, by - 35, 24, 1.4, "#b08c52");
      P(cx + 17, by - 35, 3, 6, "#4c3d2c");
      // pulley and chain
      ctx.fillStyle = "#c9a45c";
      ctx.beginPath();
      ctx.arc(cx + 15, by - 29, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#3a3028";
      ctx.beginPath();
      ctx.arc(cx + 15, by - 29, 1.2, 0, Math.PI * 2);
      ctx.fill();
      const sway = Math.sin(t / 1100 + prop.x) * 2;
      ctx.strokeStyle = "#8a7a68";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + 15, by - 26);
      ctx.lineTo(cx + 15 + sway, by - 15);
      ctx.stroke();
      // hanging crate
      P(cx + 10 + sway, by - 15, 10, 8, "#7a5a3c");
      P(cx + 10 + sway, by - 15, 10, 2, "#a57d50");
      P(cx + 11 + sway, by - 12, 8, 1.4, "#4f3a28");
      // warning lamp
      const blink = 0.55 + 0.35 * Math.sin(t / 430 + prop.x);
      P(cx - 4, by - 38, 3, 3, "#ffb45a");
      propGlow(ctx, cx - 2.5, by - 36.5, 16, "#ffb45a", 0.22 * blink);
      break;
    }
    default:
      break;
  }
}

// ---------------------------------------------------------------------------
// Renderer instance
// ---------------------------------------------------------------------------
export function createRenderer({ canvas, registry }) {
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const width = canvas.width;
  const height = canvas.height;
  let floats = [];
  let particles = [];
  let effects = [];
  const flashes = new Map();
  const ambient = {
    town: { alpha: 0.20, radius: 250, color: "6, 7, 14" },
    farm: { alpha: 0.15, radius: 270, color: "7, 7, 12" },
    meadow: { alpha: 0.10, radius: 280, color: "7, 9, 14" },
    woods: { alpha: 0.34, radius: 200, color: "4, 8, 12" },
    cave: { alpha: 0.80, radius: 180, color: "2, 3, 8" },
    ridge: { alpha: 0.42, radius: 220, color: "6, 10, 22" },
    coast: { alpha: 0.11, radius: 270, color: "8, 10, 16" },
    marsh: { alpha: 0.28, radius: 220, color: "5, 9, 10" },
    harbor: { alpha: 0.14, radius: 265, color: "7, 9, 14" },
    causeway: { alpha: 0.40, radius: 215, color: "4, 8, 14" },
    abyss: { alpha: 0.64, radius: 190, color: "2, 4, 12" },
    foundry: { alpha: 0.18, radius: 260, color: "8, 7, 10" },
    quarry: { alpha: 0.16, radius: 265, color: "8, 6, 4" },
    factory: { alpha: 0.34, radius: 225, color: "7, 5, 5" },
    boiler: { alpha: 0.48, radius: 205, color: "4, 6, 9" },
    engine: { alpha: 0.58, radius: 195, color: "4, 4, 10" },
    feywood: { alpha: 0.24, radius: 250, color: "8, 10, 18" },
    gloam: { alpha: 0.44, radius: 205, color: "4, 4, 10" },
    moonmere: { alpha: 0.28, radius: 235, color: "5, 8, 16" },
    dream: { alpha: 0.50, radius: 205, color: "4, 3, 12" },
    interior_fey: { alpha: 0.34, radius: 245, color: "5, 6, 14" },
    interior_wood: { alpha: 0.42, radius: 235, color: "5, 3, 8" },
    interior_temple: { alpha: 0.34, radius: 245, color: "6, 4, 10" },
    interior_forge: { alpha: 0.56, radius: 220, color: "6, 3, 6" },
  };
  const visuals = {
    areaId: null,
    player: { x: 0, y: 0 },
    entities: new Map(),
    camera: { x: 0, y: 0, ready: false },
    baseCamX: 0,
    baseCamY: 0,
    lastTime: 0,
    shakeUntil: 0,
    shakeMag: 0,
  };
  let lightCanvas = null;
  let lightCtx = null;

  function ensureLightCanvas() {
    if (lightCanvas) return;
    lightCanvas = document.createElement("canvas");
    lightCanvas.width = width;
    lightCanvas.height = height;
    lightCtx = lightCanvas.getContext("2d");
  }

  function getCamera() {
    return { camX: visuals.baseCamX, camY: visuals.baseCamY };
  }

  function screenToTile(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const scaleX = width / rect.width;
    const scaleY = height / rect.height;
    const px = (clientX - rect.left) * scaleX;
    const py = (clientY - rect.top) * scaleY;
    const { camX, camY } = getCamera();
    return { x: Math.floor((px + camX) / TILE), y: Math.floor((py + camY) / TILE) };
  }

  function resetVisuals(state) {
    visuals.areaId = state ? state.areaId : null;
    visuals.entities.clear();
    visuals.camera.ready = false;
    floats = [];
    particles = [];
    effects = [];
    flashes.clear();
    if (state) {
      visuals.player.x = state.playerPos.x;
      visuals.player.y = state.playerPos.y;
      for (const e of state.entities) visuals.entities.set(e.id, { x: e.x, y: e.y });
    }
  }

  function actorPos(state, id) {
    if (id === "player") return state.playerPos;
    const ent = (state.entities || []).find((e) => e.id === id);
    return ent ? { x: ent.x, y: ent.y } : null;
  }

  function abilityColor(abilityName = "") {
    if (/fire/i.test(abilityName)) return "#ff8a3c";
    if (/staff/i.test(abilityName)) return "#a591ff";
    if (/power|quick|shot|volley/i.test(abilityName)) return "#cfe58a";
    if (/heavy|cleave/i.test(abilityName)) return "#ffd27a";
    if (/frost/i.test(abilityName)) return "#8fe3ff";
    if (/dawn|smite/i.test(abilityName)) return "#ffe08a";
    if (/heal/i.test(abilityName)) return "#9be59b";
    if (/cinder/i.test(abilityName)) return "#ff7a3c";
    return "#e8a986";
  }

  function spawnParticles(x, y, color, count, opts = {}) {
    const now = opts.now ?? (typeof performance !== "undefined" ? performance.now() : Date.now());
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.8;
      const sp = (opts.speed ?? 0.035) * (0.5 + Math.random());
      particles.push({
        x,
        y: y + (opts.yOff ?? 0),
        vx: Math.cos(ang) * sp + (opts.vx ?? 0),
        vy: Math.sin(ang) * sp + (opts.vy ?? -0.02),
        g: opts.g ?? 0.0012,
        life: opts.life ?? 520,
        maxLife: opts.life ?? 520,
        size: opts.size ?? (1.6 + Math.random() * 2),
        color,
        start: now,
      });
    }
    if (particles.length > 180) particles = particles.slice(particles.length - 180);
  }

  function pushEvents(events, state) {
    if (!state) return;
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    for (const ev of events) {
      if (ev.type === "area_changed") {
        resetVisuals(state);
        continue;
      }
      if (ev.type === "damage") {
        const tgt = actorPos(state, ev.targetId);
        if (tgt) {
          spawnParticles(tgt.x + 0.5, tgt.y + 0.45, ev.targetId === "player" ? "#ff8f7a" : "#ffd88a", ev.targetId === "player" ? 7 : 6, { now });
          floats.push({
            text: ev.targetId === "player" ? `-${ev.amount}` : `${ev.amount}`,
            x: tgt.x + 0.5,
            y: tgt.y,
            color: ev.targetId === "player" ? "#ff9b8c" : "#ffe6a6",
            start: now,
          });
        }
        flashes.set(ev.targetId, now + 130);
        const src = actorPos(state, ev.sourceId);
        const color = abilityColor(ev.abilityName);
        if (src && tgt) {
          const dist = manhattan(src.x, src.y, tgt.x, tgt.y);
          if (dist <= 1.6) {
            effects.push({ kind: "slash", x: tgt.x + 0.5, y: tgt.y + 0.45, color, start: now, dur: 170, dx: src.x - tgt.x, dy: src.y - tgt.y });
          } else {
            effects.push({
              kind: "projectile",
              fromX: src.x + 0.5,
              fromY: src.y + 0.3,
              toX: tgt.x + 0.5,
              toY: tgt.y + 0.4,
              color,
              start: now,
              dur: 180,
              size: ev.sourceId === "player" ? 4 : 5,
            });
          }
        }
        if (ev.targetId === "player") {
          visuals.shakeUntil = now + 130;
          visuals.shakeMag = Math.max(visuals.shakeMag, Math.min(5, 2.2 + ev.amount * 0.12));
        } else if (ev.amount >= 14) {
          visuals.shakeUntil = now + 90;
          visuals.shakeMag = Math.max(visuals.shakeMag, 2.2);
        }
      } else if (ev.type === "heal" && ev.amount > 0) {
        const p = state.playerPos;
        floats.push({
          text: ev.resource === "mp" ? `+${ev.amount} MP` : `+${ev.amount}`,
          x: p.x + 0.5,
          y: p.y,
          color: ev.resource === "mp" ? "#9fd0ff" : "#9be59b",
          start: now,
        });
        effects.push({ kind: "ring", x: p.x + 0.5, y: p.y + 0.55, color: ev.resource === "mp" ? "#8fc3ef" : "#8fe38a", start: now, dur: 520 });
        spawnParticles(p.x + 0.5, p.y + 0.3, ev.resource === "mp" ? "#9fd0ff" : "#9be59b", 8, { now, vy: -0.055, g: -0.0004, life: 650 });
      } else if (ev.type === "level_up") {
        const p = state.playerPos;
        floats.push({ text: "LEVEL UP!", x: p.x + 0.5, y: p.y - 0.6, color: "#ffe08a", start: now, big: true });
        effects.push({ kind: "ring", x: p.x + 0.5, y: p.y + 0.55, color: "#ffd27a", start: now, dur: 850, big: true });
        spawnParticles(p.x + 0.5, p.y + 0.3, "#ffe08a", 16, { now, vy: -0.09, g: -0.0005, life: 900, speed: 0.05 });
      } else if (ev.type === "entity_died") {
        const tgt = actorPos(state, ev.entityId);
        if (tgt) {
          spawnParticles(tgt.x + 0.5, tgt.y + 0.4, "#d8c9a3", 12, { now, speed: 0.05, life: 620 });
          spawnParticles(tgt.x + 0.5, tgt.y + 0.4, "#8c7f6b", 6, { now, speed: 0.035, life: 700 });
        }
      } else if (ev.type === "attack_evaded") {
        const p = state.playerPos;
        floats.push({ text: "MISS", x: p.x + 0.5, y: p.y, color: "#9fd0ff", start: now });
        effects.push({ kind: "ring", x: p.x + 0.5, y: p.y + 0.55, color: "#9fd0ff", start: now, dur: 320 });
      } else if (ev.type === "telegraph") {
        const src = actorPos(state, ev.entityId);
        if (src) effects.push({ kind: "warn", x: src.x + 0.5, y: src.y + 0.45, color: "#ff8a5a", start: now, dur: Math.max(250, (ev.windupTicks || 3) * 100) });
      } else if (ev.type === "boss_enraged") {
        const ent = state.entities.find((e) => e.id === ev.entityId);
        if (ent) {
          floats.push({ text: "ENRAGED!", x: ent.x + 0.5, y: ent.y - 0.5, color: "#ff7a5a", start: now, big: true });
          effects.push({ kind: "ring", x: ent.x + 0.5, y: ent.y + 0.55, color: "#ff6a4a", start: now, dur: 800, big: true });
          spawnParticles(ent.x + 0.5, ent.y + 0.35, "#ff7a4a", 16, { now, speed: 0.06, life: 820 });
          visuals.shakeUntil = now + 220;
          visuals.shakeMag = Math.max(visuals.shakeMag, 4);
        }
      } else if (ev.type === "loot") {
        const pos = actorPos(state, ev.sourceId) || state.playerPos;
        spawnParticles(pos.x + 0.5, pos.y + 0.45, "#ffd27a", 7, { now, vy: -0.04, g: -0.0005, life: 600, speed: 0.03 });
      } else if (ev.type === "chest_opened") {
        const chestPos = (getAreaDef(registry, state.areaId)?.objects || []).find((o) => o.id === ev.objectId) || state.playerPos;
        spawnParticles(chestPos.x + 0.5, chestPos.y + 0.45, "#ffd27a", 9, { now, vy: -0.04, g: -0.0005, life: 650, speed: 0.035 });
        // Show the granted items / gold as stacked floating labels above the player.
        const p = state.playerPos;
        const lines = [];
        if (ev.gold > 0) lines.push({ text: `+${ev.gold} gold`, color: "#ffd27a" });
        for (const it of ev.items || []) {
          lines.push({ text: `+${it.name}${it.quantity > 1 ? ` x${it.quantity}` : ""}`, color: "#ffe6a6" });
        }
        for (const it of ev.lost || []) {
          lines.push({ text: `Left: ${it.name}${it.quantity > 1 ? ` x${it.quantity}` : ""}`, color: "#ffb0a0" });
        }
        lines.forEach((line, i) => {
          floats.push({
            text: line.text,
            x: p.x + 0.5,
            y: p.y - 0.55 - i * 0.36,
            color: line.color,
            start: now,
            ttl: 2400,
            drift: 0.010,
          });
        });
      } else if (ev.type === "item_used" && (ev.healedHp > 0 || ev.restoredMp > 0)) {
        const p = state.playerPos;
        effects.push({ kind: "ring", x: p.x + 0.5, y: p.y + 0.55, color: ev.healedHp > 0 ? "#8fe38a" : "#8fc3ef", start: now, dur: 420 });
      }
    }
    if (floats.length > 48) floats = floats.slice(floats.length - 48);
  }

  function updateVisuals(state, dt) {
    if (visuals.areaId !== state.areaId) resetVisuals(state);
    const ease = 1 - Math.exp(-dt / 55);
    const k = Math.min(1, ease);
    const lerpTo = (obj, tx, ty) => {
      if (Math.abs(obj.x - tx) > 2.8 || Math.abs(obj.y - ty) > 2.8) {
        obj.x = tx;
        obj.y = ty;
        return;
      }
      obj.x += (tx - obj.x) * k;
      obj.y += (ty - obj.y) * k;
      if (Math.abs(tx - obj.x) < 0.01) obj.x = tx;
      if (Math.abs(ty - obj.y) < 0.01) obj.y = ty;
    };
    lerpTo(visuals.player, state.playerPos.x, state.playerPos.y);
    const seen = new Set();
    for (const e of state.entities) {
      seen.add(e.id);
      let v = visuals.entities.get(e.id);
      if (!v || Math.abs(v.x - e.x) > 2.8 || Math.abs(v.y - e.y) > 2.8) {
        v = { x: e.x, y: e.y };
        visuals.entities.set(e.id, v);
      } else {
        v.x += (e.x - v.x) * k;
        v.y += (e.y - v.y) * k;
        if (Math.abs(e.x - v.x) < 0.01) v.x = e.x;
        if (Math.abs(e.y - v.y) < 0.01) v.y = e.y;
      }
    }
    for (const id of [...visuals.entities.keys()]) if (!seen.has(id)) visuals.entities.delete(id);

    const grid = getAreaGrid(registry, state.areaId);
    if (!grid) return;
    const mapW = grid.width * TILE;
    const mapH = grid.height * TILE;
    const tx = (visuals.player.x + 0.5) * TILE;
    const ty = (visuals.player.y + 0.5) * TILE;
    let targetCamX = tx - width / 2;
    let targetCamY = ty - height / 2;
    if (mapW <= width) targetCamX = (mapW - width) / 2;
    else targetCamX = Math.max(0, Math.min(mapW - width, targetCamX));
    if (mapH <= height) targetCamY = (mapH - height) / 2;
    else targetCamY = Math.max(0, Math.min(mapH - height, targetCamY));
    if (!visuals.camera.ready) {
      visuals.camera.x = targetCamX;
      visuals.camera.y = targetCamY;
      visuals.camera.ready = true;
    } else {
      const camEase = 1 - Math.exp(-dt / 85);
      visuals.camera.x += (targetCamX - visuals.camera.x) * camEase;
      visuals.camera.y += (targetCamY - visuals.camera.y) * camEase;
    }
    visuals.baseCamX = Math.round(visuals.camera.x);
    visuals.baseCamY = Math.round(visuals.camera.y);
  }

  function carveLight(lx, ly, radius, strength = 1) {
    if (radius <= 0) return;
    const grad = lightCtx.createRadialGradient(lx, ly, 0, lx, ly, radius);
    grad.addColorStop(0, `rgba(0,0,0,${strength})`);
    grad.addColorStop(0.55, `rgba(0,0,0,${strength * 0.72})`);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    lightCtx.fillStyle = grad;
    lightCtx.beginPath();
    lightCtx.arc(lx, ly, radius, 0, Math.PI * 2);
    lightCtx.fill();
  }

  function drawLighting(state, grid, area, camX, camY, time, playerVis) {
    ensureLightCanvas();
    const preset = ambient[area.theme] || ambient.town;
    const flicker = 0.96 + 0.04 * Math.sin(time / 190);
    lightCtx.setTransform(1, 0, 0, 1, 0, 0);
    lightCtx.clearRect(0, 0, width, height);
    lightCtx.globalCompositeOperation = "source-over";
    lightCtx.fillStyle = `rgba(${preset.color}, ${preset.alpha})`;
    lightCtx.fillRect(0, 0, width, height);
    lightCtx.globalCompositeOperation = "destination-out";
    const px = (playerVis.x + 0.5) * TILE - camX;
    const py = (playerVis.y + 0.45) * TILE - camY;
    carveLight(px, py, preset.radius * flicker, 1);
    // Static light sources from NPCs, objects and special tiles.
    for (const placement of area.npcs || []) {
      const lx = (placement.x + 0.5) * TILE - camX;
      const ly = (placement.y + 0.4) * TILE - camY;
      if (lx < -130 || ly < -130 || lx > width + 130 || ly > height + 130) continue;
      carveLight(lx, ly, 92, 0.85);
    }
    for (const obj of area.objects || []) {
      const lx = (obj.x + 0.5) * TILE - camX;
      const ly = (obj.y + 0.4) * TILE - camY;
      if (lx < -100 || ly < -100 || lx > width + 100 || ly > height + 100) continue;
      carveLight(lx, ly, obj.type === "chest" ? 58 : 44, 0.75);
    }
    for (const tr of area.transitions || []) {
      const lx = (tr.x + 0.5) * TILE - camX;
      const ly = (tr.y + 0.5) * TILE - camY;
      if (lx < -100 || ly < -100 || lx > width + 100 || ly > height + 100) continue;
      carveLight(lx, ly, 58, 0.8);
    }
    const startCol = Math.max(0, Math.floor(camX / TILE));
    const endCol = Math.min(grid.width - 1, Math.ceil((camX + width) / TILE));
    const startRow = Math.max(0, Math.floor(camY / TILE));
    const endRow = Math.min(grid.height - 1, Math.ceil((camY + height) / TILE));
    for (let y = startRow; y <= endRow; y++) {
      for (let x = startCol; x <= endCol; x++) {
        const tid = grid.tileIds[y][x];
        if (tid === "lamp") carveLight((x + 0.5) * TILE - camX, (y + 0.4) * TILE - camY, 110 * flicker, 0.95);
        else if (tid === "crystal") carveLight((x + 0.5) * TILE - camX, (y + 0.5) * TILE - camY, 78 * flicker, 0.8);
        else if (tid === "monolith") carveLight((x + 0.5) * TILE - camX, (y + 0.45) * TILE - camY, 66, 0.55);
        else if (tid === "fountain") carveLight((x + 0.5) * TILE - camX, (y + 0.5) * TILE - camY, 60, 0.55);
        else if (tid === "cave_mouth") carveLight((x + 0.5) * TILE - camX, (y + 0.45) * TILE - camY, 52, 0.6);
      }
    }
    for (const b of area.buildings || []) {
      const lx = (b.door.x + 0.5) * TILE - camX;
      const ly = (b.door.y + 0.6) * TILE - camY;
      if (lx < -160 || ly < -160 || lx > width + 160 || ly > height + 160) continue;
      carveLight(lx, ly, 130 * flicker, 0.95);
      carveLight((b.x + b.w / 2) * TILE - camX, (b.y + b.h / 2) * TILE - camY, Math.max(120, b.w * 22), 0.55);
    }
    for (const pr of area.props || []) {
      const lx = (pr.x + 0.5) * TILE - camX;
      const ly = (pr.y + 0.45) * TILE - camY;
      if (lx < -160 || ly < -160 || lx > width + 160 || ly > height + 160) continue;
      if (pr.type === "hearth") carveLight(lx, ly, 155 * flicker, 0.95);
      else if (pr.type === "forge") carveLight(lx, ly, 128 * flicker, 0.9);
      else if (pr.type === "candle_stand") carveLight(lx, ly, 92 * flicker, 0.85);
      else if (pr.type === "altar") carveLight(lx, ly, 96 * flicker, 0.8);
      else if (pr.type === "campfire") carveLight(lx, ly, 150 * flicker, 0.95);
      else if (pr.type === "boiler") carveLight(lx, ly, 138 * flicker, 0.92);
      else if (pr.type === "steam_vent") carveLight(lx, ly, 70 * flicker, 0.58);
      else if (pr.type === "mushroom") carveLight(lx, ly, 46 * flicker, 0.55);
    }
    lightCtx.globalCompositeOperation = "source-over";
    ctx.drawImage(lightCanvas, 0, 0);
    // Soft vignette for mood.
    const vg = ctx.createRadialGradient(width / 2, height / 2, height * 0.28, width / 2, height / 2, width * 0.65);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    const vignette = area.theme === "cave" || area.theme === "abyss" ? 0.55
      : area.theme === "engine" ? 0.58
      : area.theme === "dream" ? 0.52
      : area.theme === "boiler" ? 0.48
      : area.theme === "gloam" ? 0.44
      : area.theme === "factory" ? 0.40
      : area.theme === "causeway" ? 0.42
      : area.theme === "feywood" ? 0.24
      : area.theme === "interior_fey" ? 0.30 : 0.34;
    vg.addColorStop(1, `rgba(0,0,0,${vignette})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, width, height);
  }

  function drawAmbientParticles(theme, time) {
    const count = theme === "cave" ? 16 : 24;
    for (let i = 0; i < count; i++) {
      const seed = hash2(i, 31, theme.length);
      let x, y, color, w, h, alpha;
      const t = time || 0;
      if (theme === "ridge") {
        x = ((seed * width + t * (0.03 + seed * 0.04)) % (width + 30)) - 15;
        y = ((hash2(i, 33, 4) * height + t * 0.055 * (0.6 + seed)) % (height + 20)) - 10;
        color = "#e6eff7";
        w = 2; h = 2; alpha = 0.34;
      } else if (theme === "woods" || theme === "meadow") {
        const isLeaf = theme === "woods" && i % 2 === 0;
        x = ((seed * width + Math.sin(t / 3200 + i) * 60 + t * 0.012) % width + width) % width;
        y = ((hash2(i, 35, 5) * height + t * 0.018 * (0.5 + seed)) % height);
        color = isLeaf ? (i % 4 === 0 ? "#c7a950" : "#6f9c55") : (theme === "meadow" ? "#f2e8b0" : "#e6df9a");
        w = isLeaf ? 3 : 2; h = isLeaf ? 2 : 2;
        alpha = isLeaf ? 0.5 : 0.35 + 0.25 * Math.sin(t / 700 + i);
      } else if (theme === "cave") {
        x = (seed * width + Math.sin(t / 2400 + i * 1.7) * 18) % width;
        y = (hash2(i, 37, 6) * height + Math.cos(t / 3100 + i) * 12) % height;
        color = i % 3 === 0 ? "#8fe8e0" : "#9a94a8";
        w = 2; h = 2; alpha = 0.25 + 0.4 * Math.abs(Math.sin(t / 1100 + i));
      } else if (theme === "coast" || theme === "harbor") {
        x = ((seed * width + t * 0.03 * (0.5 + seed)) % (width + 40)) - 20;
        y = ((hash2(i, 41, 8) * height + Math.sin(t / 1500 + i * 1.3) * 18) % height);
        color = theme === "harbor" && i % 3 === 0 ? "#ffe09a" : "#e8f6ff";
        w = theme === "harbor" && i % 3 === 0 ? 2 : 3;
        h = 2; alpha = 0.20 + 0.18 * Math.sin(t / 800 + i);
      } else if (theme === "marsh") {
        x = (seed * width + Math.sin(t / 1800 + i * 2.1) * 28) % width;
        y = (hash2(i, 43, 9) * height + Math.cos(t / 2300 + i) * 14) % height;
        color = i % 2 === 0 ? "#c8e88a" : "#8fd6c2";
        w = 2; h = 2; alpha = 0.22 + 0.28 * Math.abs(Math.sin(t / 650 + i * 1.7));
      } else if (theme === "causeway" || theme === "abyss") {
        x = ((seed * width + t * 0.014 * (0.5 + seed)) % width);
        y = ((hash2(i, 45, 10) * height + t * 0.02 * (0.4 + seed)) % height);
        color = theme === "abyss" ? (i % 3 === 0 ? "#8ff2ee" : "#7a9ad8") : "#d7e8f0";
        w = 2; h = 2; alpha = 0.18 + 0.22 * Math.sin(t / 1000 + i);
      } else if (theme === "feywood" || theme === "gloam" || theme === "moonmere" || theme === "dream" || theme === "interior_fey") {
        const slow = 0.010 + seed * 0.008;
        x = ((seed * width + Math.sin(t / 2600 + i * 1.7) * 42 + t * slow) % width + width) % width;
        y = ((hash2(i, 51, 13) * height + Math.cos(t / 3100 + i * 1.3) * 22) % height + height) % height;
        const isMote = i % 3 !== 0;
        color = theme === "moonmere" ? (isMote ? "#cfe8ff" : "#fff2b0")
          : theme === "dream" ? (isMote ? "#d8c8ff" : "#ffe6a0")
          : theme === "gloam" ? (isMote ? "#b8f2e0" : "#d8b8ff")
          : isMote ? "#f2f8b0" : "#d8e8ff";
        w = isMote ? 2 : 3; h = 2;
        alpha = 0.18 + 0.3 * Math.abs(Math.sin(t / 1100 + i * 1.6));
      } else if (theme === "foundry" || theme === "quarry" || theme === "factory" || theme === "boiler" || theme === "engine") {
        const isEmber = theme === "factory" || theme === "engine" || (theme === "quarry" && i % 3 === 0);
        if (isEmber) {
          x = ((seed * width + Math.sin(t / 2400 + i * 1.3) * 30) % width + width) % width;
          y = ((hash2(i, 47, 11) * height - t * 0.025 * (0.4 + seed)) % height + height) % height;
          color = i % 2 === 0 ? "#ff9b52" : "#ffd27a";
          w = 2; h = 2; alpha = 0.3 + 0.35 * Math.abs(Math.sin(t / 700 + i));
        } else {
          x = ((seed * width + t * 0.02 * (0.5 + seed)) % (width + 30)) - 15;
          y = ((hash2(i, 49, 12) * height + Math.sin(t / 1700 + i) * 14) % height);
          color = theme === "boiler" ? "#c9dfe0" : "#d6c6b0";
          w = 3; h = 2; alpha = 0.14 + 0.14 * Math.sin(t / 900 + i);
        }
      } else {
        x = ((seed * width + t * 0.008 * (0.5 + seed)) % width);
        y = ((hash2(i, 39, 7) * height - t * 0.012 * (0.4 + seed)) % height + height) % height;
        color = theme === "farm" ? "#e6d391" : "#f2ce7a";
        w = 2; h = 2; alpha = 0.22 + 0.18 * Math.sin(t / 900 + i);
      }
      ctx.fillStyle = rgba(color, Math.max(0.05, alpha));
      ctx.fillRect(x, y, w, h);
    }
  }

  function drawEffects(time, camX, camY, dt) {
    // Telegraphs are drawn separately with entities; here: projectiles, slashes, rings, particles.
    for (const fx of effects) {
      const age = time - fx.start;
      if (fx.kind === "ring") {
        if (age > fx.dur) continue;
        const t = age / fx.dur;
        const cx = fx.x * TILE - camX;
        const cy = fx.y * TILE - camY;
        const r = (fx.big ? 14 : 8) + t * (fx.big ? 34 : 20);
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.9;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = fx.big ? 3 : 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r, r * 0.48, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "projectile") {
        if (age > fx.dur) continue;
        const t = Math.min(1, age / fx.dur);
        const fx0 = fx.fromX * TILE - camX;
        const fy0 = fx.fromY * TILE - camY;
        const tx = fx.toX * TILE - camX;
        const ty = fx.toY * TILE - camY;
        const cx = fx0 + (tx - fx0) * t;
        const cy = fy0 + (ty - fy0) * t - Math.sin(t * Math.PI) * 6;
        ctx.save();
        ctx.strokeStyle = rgba(fx.color, 0.4);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(fx0 + (tx - fx0) * Math.max(0, t - 0.18), fy0 + (ty - fy0) * Math.max(0, t - 0.18));
        ctx.lineTo(cx, cy);
        ctx.stroke();
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.arc(cx, cy, fx.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.8)";
        ctx.beginPath();
        ctx.arc(cx - 1, cy - 1, fx.size * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (fx.kind === "slash") {
        if (age > fx.dur) continue;
        const t = age / fx.dur;
        const cx = fx.x * TILE - camX;
        const cy = fx.y * TILE - camY;
        const ang = Math.atan2(fx.dy || -1, fx.dx || 0);
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 3.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, 15 + t * 5, -0.85 + t * 0.3, 0.85 + t * 0.3);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.75)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 13 + t * 5, -0.55 + t * 0.3, 0.55 + t * 0.3);
        ctx.stroke();
        ctx.restore();
      }
    }
    effects = effects.filter((fx) => time - fx.start <= fx.dur);
    // Particles
    const dtt = Math.min(50, Math.max(0, dt || 16));
    for (const p of particles) {
      const age = time - p.start;
      if (age > p.maxLife) continue;
      p.x += p.vx * dtt * 0.06;
      p.y += p.vy * dtt * 0.06;
      p.vy += p.g * dtt * 0.06;
      const a = Math.max(0, 1 - age / p.maxLife);
      ctx.fillStyle = rgba(p.color, a);
      const sx = p.x * TILE - camX;
      const sy = p.y * TILE - camY - (age / p.maxLife) * 8;
      ctx.fillRect(sx, sy, p.size, p.size);
    }
    particles = particles.filter((p) => time - p.start <= p.maxLife);
    // Floating numbers
    if (floats.length > 0) {
      const alive = [];
      for (const fl of floats) {
        const age = time - fl.start;
        const ttl = fl.ttl || 950;
        if (age > ttl) continue;
        alive.push(fl);
        const wx = fl.x * TILE - camX;
        const wy = fl.y * TILE - camY - 18 - age * (fl.drift ?? 0.028);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - age / ttl);
        ctx.font = `${fl.big ? "700 14px" : "700 12px"} ui-monospace, Menlo, Consolas, monospace`;
        ctx.textAlign = "center";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(5, 8, 12, 0.95)";
        ctx.strokeText(fl.text, wx, wy);
        ctx.fillStyle = fl.color;
        ctx.fillText(fl.text, wx, wy);
        ctx.restore();
      }
      floats = alive;
    }
  }

  function render(state, time = 0) {
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!state) {
      const titleW = 640;
      const titleH = 448;
      const titleScale = Math.max(width / titleW, height / titleH);
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.scale(titleScale, titleScale);
      ctx.translate(-titleW / 2, -titleH / 2);
      drawTitleScene(ctx, time, titleW, titleH);
      ctx.restore();
      return;
    }
    const dt = visuals.lastTime ? Math.min(60, Math.max(0, time - visuals.lastTime)) : 16;
    visuals.lastTime = time;
    const area = getAreaDef(registry, state.areaId);
    const grid = getAreaGrid(registry, state.areaId);
    if (!area || !grid) return;
    updateVisuals(state, dt);
    const palette = PALETTES[area.theme] || PALETTES.town;
    let shakeX = 0;
    let shakeY = 0;
    if (time < visuals.shakeUntil) {
      const left = Math.max(0, (visuals.shakeUntil - time) / 130);
      shakeX = Math.sin(time / 16) * visuals.shakeMag * left;
      shakeY = Math.cos(time / 21) * visuals.shakeMag * left;
    }
    const camX = visuals.baseCamX + shakeX;
    const camY = visuals.baseCamY + shakeY;
    ctx.fillStyle = "#070a0f";
    ctx.fillRect(0, 0, width, height);

    const startCol = Math.max(0, Math.floor(camX / TILE));
    const endCol = Math.min(grid.width - 1, Math.ceil((camX + width) / TILE));
    const startRow = Math.max(0, Math.floor(camY / TILE));
    const endRow = Math.min(grid.height - 1, Math.ceil((camY + height) / TILE));
    for (let y = startRow; y <= endRow; y++) {
      for (let x = startCol; x <= endCol; x++) {
        drawTile(ctx, grid.tileIds[y][x], palette, x * TILE - camX, y * TILE - camY, x, y, time, grid);
      }
    }
    drawLighting(state, grid, area, camX, camY, time, visuals.player);
    drawAmbientParticles(area.theme, time);

    const px = visuals.player.x;
    const py = visuals.player.y;
    // Bespoke multi-tile buildings (drawn over their footprint tiles).
    const buildingDoorKeys = new Set();
    for (const b of area.buildings || []) {
      buildingDoorKeys.add(`${b.door.x},${b.door.y}`);
      drawBuilding(ctx, b, camX, camY, time, { x: px, y: py });
    }
    // Transition markers
    for (const tr of area.transitions || []) {
      if (buildingDoorKeys.has(`${tr.x},${tr.y}`)) continue;
      if (tr.x < startCol || tr.x > endCol || tr.y < startRow || tr.y > endRow) continue;
      const sx = tr.x * TILE - camX;
      const sy = tr.y * TILE - camY;
      const blockedByFlag = tr.requiresFlag && !state.flags?.[tr.requiresFlag];
      const blocked = tr.blocked === true || blockedByFlag;
      ctx.save();
      if (blocked) {
        ctx.fillStyle = "rgba(10, 8, 10, 0.5)";
        ctx.fillRect(sx + 3, sy + 3, TILE - 6, TILE - 6);
        ctx.fillStyle = "#a6783c";
        for (let i = 0; i < 4; i++) ctx.fillRect(sx + 6 + i * 6, sy + 4, 2.5, TILE - 8);
        ctx.fillStyle = "#e0b45c";
        ctx.fillRect(sx + 12, sy + 13, 8, 7);
        ctx.fillStyle = "#2a1c0d";
        ctx.fillRect(sx + 15, sy + 15, 2, 4);
      } else {
        const pulse = 0.65 + 0.35 * Math.sin(time / 380 + tr.x + tr.y);
        ctx.fillStyle = `rgba(224, 180, 92, ${0.16 + 0.16 * pulse})`;
        ctx.beginPath();
        ctx.ellipse(sx + 16, sy + 24, 11, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 224, 150, ${0.7 + 0.25 * pulse})`;
        ctx.beginPath();
        ctx.moveTo(sx + 16, sy + 24 + Math.sin(time / 420) * 1.5);
        ctx.lineTo(sx + 21, sy + 17);
        ctx.lineTo(sx + 16, sy + 19);
        ctx.lineTo(sx + 11, sy + 17);
        ctx.closePath();
        ctx.fill();
      }
      const dist = manhattan(px, py, tr.x, tr.y);
      if (dist <= 4 || blocked) {
        const short = tr.label.length > 30 ? `${tr.label.slice(0, 28)}…` : tr.label;
        const labelY = sy - 2 < 16 ? sy + 14 : sy - 2;
        drawLabel(ctx, short, sx + 16, labelY, blocked ? "#e0a37a" : "#f0e0b0");
      }
      ctx.restore();
    }

    // Objects
    for (const obj of area.objects || []) {
      const sx = obj.x * TILE - camX;
      const sy = obj.y * TILE - camY;
      if (sx < -64 || sy < -64 || sx > width + 64 || sy > height + 64) continue;
      const cx = sx + 16;
      drawShadow(ctx, cx, sy + 27, 9, 3.2);
      if (obj.type === "chest") {
        const opened = Boolean(state.flags?.[`object:${state.areaId}:${obj.id}`]);
        ctx.fillStyle = opened ? "#36261a" : "#7a4e2a";
        ctx.fillRect(cx - 10, sy + 12, 20, 13);
        ctx.fillStyle = opened ? "#231810" : "#9a6538";
        ctx.fillRect(cx - 10, sy + 11, 20, 5);
        ctx.fillStyle = opened ? "#5a4326" : "#e0b45c";
        ctx.fillRect(cx - 10, sy + 12, 20, 1.4);
        ctx.fillRect(cx - 3, sy + 15, 6, 5);
        ctx.fillStyle = "#2a1c0d";
        ctx.fillRect(cx - 1, sy + 16.4, 2, 2.4);
        if (!opened) {
          ctx.fillStyle = "rgba(255,220,130,0.45)";
          ctx.fillRect(cx - 9, sy + 18, 4, 1.4);
        } else {
          ctx.fillStyle = "#120d09";
          ctx.fillRect(cx - 7, sy + 12, 14, 3);
        }
      } else {
        ctx.fillStyle = "#5a3e26";
        ctx.fillRect(cx - 2, sy + 12, 4, 15);
        ctx.fillStyle = "#a1784a";
        ctx.fillRect(cx - 11, sy + 6, 22, 11);
        ctx.fillStyle = "#c99f68";
        ctx.fillRect(cx - 11, sy + 6, 22, 2);
        ctx.fillStyle = "#4a321d";
        ctx.fillRect(cx - 8, sy + 11, 13, 1.4);
        ctx.fillRect(cx - 8, sy + 14, 9, 1.4);
      }
      if (manhattan(px, py, obj.x, obj.y) <= 2) drawLabel(ctx, obj.name, cx, sy - 1, "#d8c9a3");
    }

    // Drawables sorted by Y depth.
    const drawables = [];
    for (const pr of area.props || []) {
      const sx = pr.x * TILE - camX;
      const sy = pr.y * TILE - camY;
      if (sx < -64 || sy < -64 || sx > width + 64 || sy > height + 64) continue;
      drawables.push({
        sortY: sy + 29,
        draw: () => drawProp(ctx, pr, sx, sy, time),
      });
    }
    for (const placement of area.npcs || []) {
      if (placement.x < startCol - 1 || placement.x > endCol + 1 || placement.y < startRow - 1 || placement.y > endRow + 1) continue;
      const npc = registry.get("npcs", placement.npcId);
      if (!npc) continue;
      const appearance = registry.get("appearances", npc.appearance);
      if (!appearance) continue;
      const sx = placement.x * TILE - camX;
      const sy = placement.y * TILE - camY;
      const cx = sx + 16;
      const baseY = sy + 29;
      drawables.push({
        sortY: baseY,
        draw: () => {
          drawShadow(ctx, cx, sy + 28, 10, (npc.scale || 1) * 3.5);
          const motion = npc.motion || "idle";
          let attack = 0;
          let nbob = Math.sin(time / 700 + placement.x) * 0.5;
          if (motion === "working") {
            attack = (Math.sin(time / 210 + placement.x * 1.7) + 1) * 0.34;
            nbob = Math.sin(time / 420 + placement.x) * 0.7;
          } else if (motion === "playing") {
            nbob = Math.sin(time / 300 + placement.x) * 1.4;
          } else if (motion === "praying") {
            nbob = Math.sin(time / 1000 + placement.x) * 0.4;
          } else if (motion === "pacing") {
            nbob = Math.abs(Math.sin(time / 360 + placement.x)) * -1.2;
          } else if (motion === "seated") {
            nbob = 0;
          }
          const nscale = npc.scale || 1;
          drawHumanoid(ctx, cx, baseY + (motion === "seated" ? 3 : 0), appearance, {
            scale: nscale,
            facing: "south",
            lookId: npc.id,
            bob: nbob,
            attack,
            motion,
          });
          if (manhattan(px, py, placement.x, placement.y) <= 3) drawLabel(ctx, npc.name, cx, sy - 1, "#f2dd9d");
        },
      });
    }
    for (const ent of state.entities) {
      if (!ent.alive) continue;
      if (ent.x < startCol - 1 || ent.x > endCol + 1 || ent.y < startRow - 1 || ent.y > endRow + 1) continue;
      const def = registry.get("creatures", ent.defId);
      if (!def) continue;
      const appearance = registry.get("appearances", def.appearance);
      if (!appearance) continue;
      const vis = visuals.entities.get(ent.id) || { x: ent.x, y: ent.y };
      const sx = vis.x * TILE - camX;
      const sy = vis.y * TILE - camY;
      const cx = sx + 16;
      const baseY = sy + 29;
      const sizeScale = def.size === "large" ? 1.34 : def.size === "small" ? 0.86 : 1;
      const dir = ent.engaged ? (px >= vis.x ? 1 : -1) : 1;
      const bob = Math.sin(time / 420 + ent.x * 1.3 + ent.y) * (ent.engaged ? 1.1 : 0.5);
      const flash = flashes.get(ent.id) > time;
      const cast = ent.pendingCast || null;
      drawables.push({
        sortY: baseY,
        draw: () => {
          if (ent.enraged) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            const aura = ctx.createRadialGradient(cx, sy + 12, 2, cx, sy + 12, 34);
            aura.addColorStop(0, "rgba(255, 90, 60, 0.34)");
            aura.addColorStop(1, "rgba(255, 90, 60, 0)");
            ctx.fillStyle = aura;
            ctx.fillRect(cx - 36, sy - 24, 72, 72);
            ctx.restore();
          }
          drawShadow(ctx, cx, sy + 28, 10 * sizeScale, 3.5 * sizeScale);
          // telegraph target tile / warning ring
          if (cast) {
            const txp = cast.targetX * TILE - camX + 16;
            const typ = cast.targetY * TILE - camY + 28;
            const prog = Math.max(0, Math.min(1, 1 - (cast.resolveTick - state.tick) / Math.max(1, cast.windupTicks)));
            const pulse = 0.55 + 0.45 * Math.sin(time / 80);
            ctx.save();
            ctx.strokeStyle = `rgba(255, 120, 80, ${0.55 + 0.35 * pulse})`;
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.ellipse(txp, typ, 13, 5.5, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = `rgba(255, 90, 60, ${0.12 + 0.2 * prog})`;
            ctx.beginPath();
            ctx.ellipse(txp, typ, 12 * prog + 2, (12 * prog + 2) * 0.44, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          if (state.targetId === ent.id) {
            ctx.strokeStyle = `rgba(224, 180, 92, ${0.7 + 0.3 * Math.sin(time / 200)})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(cx, sy + 27, 14 * sizeScale, 5 * sizeScale, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          drawCreatureAt(ctx, cx, baseY, appearance.shape, appearance, {
            scale: sizeScale,
            dir,
            bob,
            time,
            facing: "south",
          });
          if (flash) {
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            ctx.fillStyle = "rgba(255, 150, 120, 0.35)";
            ctx.beginPath();
            ctx.ellipse(cx, sy + 14, 12 * sizeScale, 13 * sizeScale, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          const dist = manhattan(px, py, ent.x, ent.y);
          const showBar = ent.hp < ent.maxHp || state.targetId === ent.id || ent.engaged || cast;
          if (showBar) {
            const bw = def.size === "large" ? 36 : 28;
            const bx = cx - bw / 2;
            const by = sy + 2 - (def.size === "large" ? 4 : 0);
            ctx.fillStyle = "rgba(6, 8, 12, 0.88)";
            ctx.fillRect(bx - 1, by - 1, bw + 2, 5.4);
            ctx.fillStyle = "#3a1f1d";
            ctx.fillRect(bx, by, bw, 3.2);
            const pct = Math.max(0, Math.min(1, ent.hp / ent.maxHp));
            ctx.fillStyle = pct > 0.5 ? "#7fb069" : pct > 0.25 ? "#e0b45c" : "#cf5b4e";
            ctx.fillRect(bx, by, bw * pct, 3.2);
          }
          if (cast) {
            // wind-up bar + exclamation
            const bw = 26;
            const bx = cx - bw / 2;
            const by = sy - 10;
            const prog = Math.max(0, Math.min(1, 1 - (cast.resolveTick - state.tick) / Math.max(1, cast.windupTicks)));
            ctx.fillStyle = "rgba(6, 8, 12, 0.85)";
            ctx.fillRect(bx - 1, by - 1, bw + 2, 4.5);
            ctx.fillStyle = "#ff965a";
            ctx.fillRect(bx, by, bw * prog, 2.5);
            drawLabel(ctx, `! ${def.name}`, cx, sy - (showBar ? 19 : 12), "#ffb27a");
          } else if (state.targetId === ent.id || ent.hp < ent.maxHp || dist <= 3 || ent.engaged) {
            drawLabel(ctx, def.name, cx, sy - (showBar ? 7 : 1), state.targetId === ent.id ? "#ffe6a6" : "#e6dcc6");
          }
          if (def.disposition === "friendly") {
            ctx.fillStyle = "rgba(127, 176, 105, 0.9)";
            ctx.beginPath();
            ctx.arc(cx, sy + 30, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        },
      });
    }
    // Player
    {
      const sx = visuals.player.x * TILE - camX;
      const sy = visuals.player.y * TILE - camY;
      const cx = sx + 16;
      const baseY = sy + 29;
      const vdef = registry.get("vocations", state.player.vocation);
      const appearance = vdef ? registry.get("appearances", vdef.appearance) : null;
      const moving = Math.abs(visuals.player.x - state.playerPos.x) > 0.05 || Math.abs(visuals.player.y - state.playerPos.y) > 0.05;
      const playerFlash = flashes.get("player") > time;
      drawables.push({
        sortY: baseY,
        draw: () => {
          ctx.save();
          ctx.strokeStyle = "rgba(143, 195, 239, 0.5)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(cx, sy + 28, 12, 4.5, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          drawShadow(ctx, cx, sy + 28, 10, 3.5);
          if (appearance) {
            const weaponItem = state.player.equipment.main_hand ? registry.get("items", state.player.equipment.main_hand) : null;
            let weaponKind = "sword";
            if (weaponItem) {
              if (weaponItem.weapon?.ammoId) weaponKind = "bow";
              else if ((weaponItem.id || "").includes("staff")) weaponKind = "staff";
              else if ((weaponItem.id || "").includes("mace") || (weaponItem.id || "").includes("hammer")) weaponKind = "mace";
            }
            drawHumanoid(ctx, cx, baseY, appearance, {
              scale: 1.05,
              facing: state.facing || "south",
              weapon: weaponKind,
              orb: appearance.colors.accent,
              lookId: vdef.id,
              moving,
              walkPhase: moving ? (time / 220) % 1 : 0,
              bob: Math.sin(time / 500) * 0.5,
            });
            if (playerFlash) {
              ctx.save();
              ctx.globalCompositeOperation = "lighter";
              ctx.fillStyle = "rgba(255, 140, 120, 0.35)";
              ctx.beginPath();
              ctx.ellipse(cx, sy + 14, 12, 13, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
          }
        },
      });
    }
    drawables.sort((a, b) => a.sortY - b.sortY);
    for (const d of drawables) d.draw();

    drawEffects(time, camX, camY, dt);
  }

  function reset() {
    floats = [];
    particles = [];
    effects = [];
    flashes.clear();
    visuals.areaId = null;
    visuals.entities.clear();
    visuals.camera.ready = false;
    visuals.lastTime = 0;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
  }

  function drawPortrait(portraitCanvas, state) {
    if (!portraitCanvas || !state) return;
    const pctx = portraitCanvas.getContext("2d");
    const pw = portraitCanvas.width;
    const ph = portraitCanvas.height;
    pctx.clearRect(0, 0, pw, ph);
    pctx.imageSmoothingEnabled = false;
    const vdef = registry.get("vocations", state.player.vocation);
    const appearance = vdef ? registry.get("appearances", vdef.appearance) : null;
    // framed backdrop
    pctx.fillStyle = "#101722";
    pctx.fillRect(0, 0, pw, ph);
    const g = pctx.createRadialGradient(pw / 2, ph * 0.55, 4, pw / 2, ph * 0.55, pw * 0.75);
    g.addColorStop(0, rgba(vdef?.color || "#5a6a7e", 0.55));
    g.addColorStop(1, "rgba(10,14,22,0)");
    pctx.fillStyle = g;
    pctx.fillRect(0, 0, pw, ph);
    pctx.strokeStyle = "rgba(224,180,92,0.55)";
    pctx.lineWidth = 2;
    pctx.strokeRect(1, 1, pw - 2, ph - 2);
    if (appearance) {
      pctx.save();
      pctx.translate(pw / 2, 8);
      drawHumanoid(pctx, 0, ph - 14, appearance, {
        scale: 1.95,
        facing: "south",
        lookId: vdef.id,
        weapon: vdef.id === "fighter" ? "sword" : vdef.id === "archer" ? "bow" : vdef.id === "magician" ? "staff" : "mace",
        orb: appearance.colors.accent,
        bob: Math.sin((typeof performance !== "undefined" ? performance.now() : 0) / 600) * 0.6,
      });
      pctx.restore();
    }
  }

  return { render, pushEvents, screenToTile, reset, drawPortrait, TILE };
}
