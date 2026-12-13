'use strict';
/* Emberfall Tactics — static design data: terrain, classes, skills, maps. */
const EF = window.EF = window.EF || {};

EF.TILE = 64;
EF.COLS = 13;
EF.ROWS = 9;

/* Terrain legend used by the map strings below.
   . plains   F forest (+2 DEF, +15 avoid, cost 2)   H hill (+1 RNG, +10 hit, cost 2)
   ~ river (impassable)   R ruins (+3 DEF, cost 2)   + fort (+2 DEF, heals 6/turn)
   = bridge (cost 1)      * ember shrine (+4 DEF, +20 hit, cost 2)            */
EF.TERRAIN = {
  '.': { name: 'Plains',      def: 0, avoid: 0,  hit: 0,  cost: 1, rangeBonus: 0, heal: 0 },
  'F': { name: 'Emberwood',   def: 2, avoid: 15, hit: 0,  cost: 2, rangeBonus: 0, heal: 0 },
  'H': { name: 'Cinder Hill', def: 1, avoid: 5,  hit: 10, cost: 2, rangeBonus: 1, heal: 0 },
  '~': { name: 'Ashen River', def: 0, avoid: 0,  hit: 0,  cost: 99, rangeBonus: 0, heal: 0 },
  'R': { name: 'Old Ruins',   def: 3, avoid: 10, hit: 0,  cost: 2, rangeBonus: 0, heal: 0 },
  '+': { name: 'Banner Fort', def: 2, avoid: 10, hit: 5,  cost: 1, rangeBonus: 0, heal: 6 },
  '=': { name: 'Stone Bridge',def: 0, avoid: 0,  hit: 0,  cost: 1, rangeBonus: 0, heal: 0 },
  '*': { name: 'Ember Shrine',def: 4, avoid: 10, hit: 20, cost: 2, rangeBonus: 0, heal: 4 },
};

/* Six hero classes. Stats: hp, atk, def, mov, rng [min,max], spd, crit, energy.
   Each carries one signature skill with an energy cost and a cooldown.       */
EF.HEROES = [
  { id:'kael',  name:'Kael',  cls:'Banner Knight', glyph:'K', color:'#ffb35e', hp:42, atk:15, def:9,
    mov:4, rng:[1,1], spd:7,  crit:10, energy:60,
    skill:{ name:'Shieldwall', cost:25, cd:3, kind:'shield', power:12,
            text:'Gain a 12-point shield and +4 DEF until your next turn.' } },
  { id:'sylvi', name:'Sylvi', cls:'Thorn Archer',  glyph:'S', color:'#8fe388', hp:30, atk:14, def:5,
    mov:5, rng:[2,3], spd:11, crit:18, energy:55,
    skill:{ name:'Rain of Thorns', cost:30, cd:3, kind:'aoe', power:9,
            text:'Strike the target and every foe beside it for 9 damage.' } },
  { id:'orun',  name:'Orun',  cls:'Ember Mage',    glyph:'O', color:'#ff7d5e', hp:27, atk:18, def:4,
    mov:4, rng:[1,2], spd:8,  crit:14, energy:80,
    skill:{ name:'Cinder Nova', cost:35, cd:4, kind:'burn', power:13,
            text:'13 fire damage and Burn 4/turn for 3 turns. Ignores terrain DEF.' } },
  { id:'mira',  name:'Mira',  cls:'Dawn Cleric',   glyph:'M', color:'#ffe9a8', hp:31, atk:11, def:6,
    mov:4, rng:[1,2], spd:9,  crit:6,  energy:75,
    skill:{ name:'Dawn Mend', cost:25, cd:2, kind:'heal', power:18,
            text:'Restore 18 HP to an ally within range 3 and cleanse poison/burn.' } },
  { id:'vex',   name:'Vex',   cls:'Gloom Rogue',   glyph:'V', color:'#c39bff', hp:32, atk:16, def:5,
    mov:6, rng:[1,1], spd:14, crit:28, energy:50,
    skill:{ name:'Venom Kiss', cost:20, cd:2, kind:'poison', power:8,
            text:'8 damage plus Poison 5/turn for 3 turns. +30 crit from behind.' } },
  { id:'bram',  name:'Bram',  cls:'Pike Lancer',   glyph:'B', color:'#7fd0ff', hp:38, atk:16, def:7,
    mov:5, rng:[1,2], spd:10, crit:12, energy:55,
    skill:{ name:'Skewer Charge', cost:25, cd:3, kind:'pierce', power:15,
            text:'15 piercing damage in a line of 2 tiles. Ignores half of DEF.' } },
];

/* Enemy archetypes for the Ashen Host. */
EF.FOES = {
  husk:    { cls:'Ash Husk',     glyph:'h', color:'#b8b0a4', hp:26, atk:11, def:4, mov:4, rng:[1,1], spd:6,  crit:5,  xp:22, gold:14 },
  reaver:  { cls:'Cinder Reaver',glyph:'r', color:'#ff8a6a', hp:34, atk:15, def:6, mov:5, rng:[1,1], spd:9,  crit:12, xp:34, gold:24 },
  spitter: { cls:'Bile Spitter', glyph:'s', color:'#a8d86a', hp:24, atk:13, def:3, mov:4, rng:[2,3], spd:8,  crit:8,  xp:30, gold:20 },
  warden:  { cls:'Grave Warden', glyph:'w', color:'#9aa7c7', hp:48, atk:14, def:11,mov:3, rng:[1,1], spd:5,  crit:6,  xp:46, gold:38 },
  cultist: { cls:'Ember Cultist',glyph:'c', color:'#ff5e8a', hp:25, atk:16, def:4, mov:4, rng:[1,2], spd:10, crit:14, xp:38, gold:30 },
  warlord: { cls:'Ash Warlord',  glyph:'W', color:'#ffd75e', hp:72, atk:19, def:10,mov:4, rng:[1,2], spd:9,  crit:18, xp:120,gold:150 },
};
EF.FOE_NAMES = ['Ghor','Malach','Vess','Tarn','Iskra','Dunmore','Sable','Korv','Hessa','Rurik','Odile','Fenwick'];

/* Three campaign maps. Rows are 13 wide, 9 tall. Heroes deploy on the left,
   the Ashen Host holds the right; every map ends when one side falls.       */
EF.MAPS = [
  {
    name: 'Map 1 — The Ford of Cinders', par: 9,
    brief: 'Cross the Ashen River and break the host guarding the ford. The bridge is narrow: hold it, or wade the shallows at the forest edge.',
    rows: [
      '..F....~~..F..',
      '.F..H..~~....R',
      '....F..~~.F...',
      '..R....==..H..',
      '.+.....==....+',
      '....F..~~...F.',
      '..H....~~.R...',
      '.F...F.~~....F',
      '....H..~~..F..',
    ],
    heroes: [[1,2],[1,4],[0,3],[0,5],[2,6],[1,6]],
    foes: [ ['husk',9,2],['husk',10,5],['spitter',11,3],['reaver',9,4],
            ['husk',8,6],['spitter',11,6],['warden',10,4] ],
  },
  {
    name: 'Map 2 — Ruins of the Ninth Banner', par: 11,
    brief: 'The old banner-hall is a maze of ruins and emberwood. Cultists burn from the shrine; wardens choke the lanes. Use the fort to mend.',
    rows: [
      '.F..R...F..R..',
      '..F.RR....F...',
      '.H...F.RR...H.',
      '...R.....*..F.',
      '.+..F.R.......+',
      '...R....F.R...',
      '.F...RR....F..',
      '..H..F...R....',
      '.R..F....F..R.',
    ],
    heroes: [[1,3],[1,5],[0,4],[0,2],[2,6],[1,6]],
    foes: [ ['reaver',9,3],['cultist',10,2],['warden',8,4],['husk',10,5],
            ['spitter',11,4],['cultist',9,6],['reaver',11,6],['husk',8,1] ],
  },
  {
    name: 'Map 3 — The Ember Throne', par: 13,
    brief: 'Warlord Korvath waits on the shrine with his chosen guard. Every tile of high ground matters now. End the Ashen Host, or fall trying.',
    rows: [
      '..F.H....H.F..',
      '.R...F..F...R.',
      '..H.R....R.H..',
      '.F....*.....F.',
      '.+..F...F...+.',
      '.F....*.....F.',
      '..H.R....R.H..',
      '.R...F..F...R.',
      '..F.H....H.F..',
    ],
    heroes: [[1,2],[1,4],[0,3],[0,5],[2,6],[1,6]],
    foes: [ ['warden',9,3],['warden',9,5],['cultist',10,2],['cultist',10,6],
            ['reaver',8,4],['spitter',12,4],['reaver',10,4],['husk',8,2],
            ['warlord',11,4] ],
  },
];

EF.STATUS_INFO = {
  poison: { label:'Poison', color:'#a8d86a', text:'takes 5 damage at turn start' },
  burn:   { label:'Burn',   color:'#ff8a5e', text:'takes 4 damage at turn start' },
  stun:   { label:'Stun',   color:'#ffe97d', text:'loses its next activation' },
  shield: { label:'Shield', color:'#7fd0ff', text:'absorbs damage before HP' },
  guard:  { label:'Guard',  color:'#ffd75e', text:'+4 DEF until next turn' },
};
