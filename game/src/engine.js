'use strict';
/* Emberfall Tactics — rules engine: state, movement, combat, skills, enemy AI.
   Pure logic with no DOM access; the renderer and UI read EF.state.          */

/* Deterministic seeded RNG (mulberry32) so staged screenshots are stable. */
EF.rngState = 20261213;
EF.rand = function () {
  EF.rngState |= 0; EF.rngState = (EF.rngState + 0x6D2B79F5) | 0;
  let t = Math.imul(EF.rngState ^ (EF.rngState >>> 15), 1 | EF.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
EF.seedRng = function (n) { EF.rngState = n | 0; };
EF.roll100 = function () { return 1 + Math.floor(EF.rand() * 100); };

EF.state = null;

EF.newCampaign = function () {
  return {
    mapIndex: 0, gold: 120, score: 0,
    heroes: EF.HEROES.map(h => ({ id: h.id, level: 1, xp: 0, bonus: { hp: 0, atk: 0, def: 0, spd: 0 } })),
    totals: { turns: 0, dealt: 0, taken: 0, kills: 0, lost: 0, crits: 0, heals: 0 },
  };
};

function makeUnit(base, side, x, y, name, extra) {
  return Object.assign({
    uid: side + '-' + name.toLowerCase().replace(/\W/g, '') + '-' + x + '-' + y,
    name, cls: base.cls, glyph: base.glyph, color: base.color, side, x, y,
    px: x, py: y, facing: side === 'hero' ? 1 : -1,
    maxHp: base.hp, hp: base.hp, atk: base.atk, def: base.def, mov: base.mov,
    rng: base.rng.slice(), spd: base.spd, crit: base.crit,
    energy: base.energy || 50, maxEnergy: base.energy || 50,
    skill: base.skill || null, skillCd: 0,
    level: 1, xp: 0, xpWorth: base.xp || 0, goldWorth: base.gold || 0,
    status: {}, shield: 0, acted: false, moved: false, alive: true,
    flash: 0, lungeX: 0, lungeY: 0, bobSeed: EF.rand() * 6.28,
    dealt: 0, kills: 0,
  }, extra || {});
}

EF.startMap = function (campaign, mapIndex) {
  const map = EF.MAPS[mapIndex];
  const units = [];
  map.heroes.forEach((pos, i) => {
    const base = EF.HEROES[i], prog = campaign.heroes[i];
    const u = makeUnit(base, 'hero', pos[0], pos[1], base.name);
    u.maxHp += prog.bonus.hp; u.hp = u.maxHp;
    u.atk += prog.bonus.atk; u.def += prog.bonus.def; u.spd += prog.bonus.spd;
    u.level = prog.level; u.xp = prog.xp; u.heroIndex = i;
    units.push(u);
  });
  map.foes.forEach((f, i) => {
    const base = EF.FOES[f[0]];
    const name = f[0] === 'warlord' ? 'Korvath' : EF.FOE_NAMES[(i + mapIndex * 7) % EF.FOE_NAMES.length];
    units.push(makeUnit(base, 'foe', f[1], f[2], name));
  });
  EF.state = {
    campaign, map, mapIndex, units, turn: 1, phase: 'hero',
    order: [], activeIdx: 0, selected: null, hover: null, cursor: { x: 1, y: 4 },
    moveTiles: new Map(), attackTiles: new Set(), mode: 'idle',
    forecast: null, log: [], floaters: [], particles: [], anim: null,
    queue: [], over: null, startedAt: Date.now(),
    stats: { dealt: 0, taken: 0, kills: 0, lost: 0, crits: 0, heals: 0, moves: 0 },
  };
  EF.buildOrder();
  EF.logLine('— ' + map.name + ' —', 't');
  EF.logLine(map.brief, 't');
  EF.logLine('Objective: defeat all ' + EF.foesAlive() + ' of the Ashen Host. Par ' + map.par + ' turns.', 't');
  return EF.state;
};

/* Initiative: every living unit acts once per round, fastest first.
   Ties break hero-first, then by name, so the order bar is stable. */
EF.buildOrder = function () {
  const s = EF.state;
  s.order = s.units.filter(u => u.alive).sort((a, b) =>
    b.spd - a.spd || (a.side === b.side ? a.name.localeCompare(b.name) : a.side === 'hero' ? -1 : 1));
  s.order.forEach(u => { u.acted = false; u.moved = false; });
  s.activeIdx = 0;
};
EF.activeUnit = function () { return EF.state.order[EF.state.activeIdx] || null; };
EF.foesAlive = function () { return EF.state.units.filter(u => u.alive && u.side === 'foe').length; };
EF.heroesAlive = function () { return EF.state.units.filter(u => u.alive && u.side === 'hero').length; };
EF.unitAt = function (x, y) { return EF.state.units.find(u => u.alive && u.x === x && u.y === y) || null; };
EF.terrainAt = function (x, y) { return EF.TERRAIN[EF.state.map.rows[y][x]]; };
EF.inBounds = function (x, y) { return x >= 0 && y >= 0 && x < EF.COLS && y < EF.ROWS; };
EF.dist = function (a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); };

EF.logLine = function (text, cls) {
  const s = EF.state;
  s.log.push({ text, cls: cls || '' });
  if (s.log.length > 60) s.log.splice(0, s.log.length - 60);
  if (EF.ui) EF.ui.renderLog();
};

/* Dijkstra over terrain costs; occupied tiles block, allies may be passed. */
EF.reachable = function (unit) {
  const s = EF.state, best = new Map(), prev = new Map();
  const key = (x, y) => x + ',' + y;
  const open = [{ x: unit.x, y: unit.y, c: 0 }];
  best.set(key(unit.x, unit.y), 0);
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].c < open[bi].c) bi = i;
    const cur = open.splice(bi, 1)[0];
    if (cur.c > best.get(key(cur.x, cur.y))) continue;
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!EF.inBounds(nx, ny)) continue;
      const terr = EF.terrainAt(nx, ny);
      if (terr.cost > 90) continue;
      const occ = EF.unitAt(nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const nc = cur.c + terr.cost;
      if (nc > unit.mov) continue;
      if (nc < (best.get(key(nx, ny)) ?? 999)) {
        best.set(key(nx, ny), nc);
        prev.set(key(nx, ny), key(cur.x, cur.y));
        open.push({ x: nx, y: ny, c: nc });
      }
    }
  }
  const tiles = new Map();
  for (const [k, c] of best) {
    const [x, y] = k.split(',').map(Number);
    if (EF.unitAt(x, y) && !(x === unit.x && y === unit.y)) continue;
    const path = [];
    let kk = k;
    while (kk) { const [px, py] = kk.split(',').map(Number); path.unshift({ x: px, y: py }); kk = prev.get(kk); }
    tiles.set(k, { x, y, cost: c, path });
  }
  return tiles;
};

/* Attack ring from a tile: min..max Manhattan range, hill extends max by 1. */
EF.attackRing = function (unit, fromX, fromY) {
  const bonus = EF.terrainAt(fromX, fromY).rangeBonus;
  const lo = unit.rng[0], hi = unit.rng[1] + bonus, out = new Set();
  for (let x = 0; x < EF.COLS; x++) for (let y = 0; y < EF.ROWS; y++) {
    const d = Math.abs(x - fromX) + Math.abs(y - fromY);
    if (d >= lo && d <= hi) out.add(x + ',' + y);
  }
  return out;
};
EF.canHitFrom = function (unit, fromX, fromY, target) {
  const bonus = EF.terrainAt(fromX, fromY).rangeBonus;
  const d = Math.abs(target.x - fromX) + Math.abs(target.y - fromY);
  return d >= unit.rng[0] && d <= unit.rng[1] + bonus;
};

/* The forecast the player confirms: damage, hit, crit and the counter. */
EF.forecast = function (att, def, fromX, fromY) {
  const fx = fromX === undefined ? att.x : fromX, fy = fromY === undefined ? att.y : fromY;
  const attTerr = EF.terrainAt(fx, fy), defTerr = EF.terrainAt(def.x, def.y);
  const guardBonus = def.status.guard ? 4 : 0;
  const dmg = Math.max(1, att.atk - (def.def + defTerr.def + guardBonus));
  const hit = Math.max(35, Math.min(100, 88 + attTerr.hit - defTerr.avoid + (att.spd - def.spd) * 2));
  let crit = att.crit + Math.max(0, att.spd - def.spd);
  if (att.cls === 'Gloom Rogue' && fx < def.x) crit += 30;
  const counter = EF.canHitFrom(def, def.x, def.y, { x: fx, y: fy });
  const cDmg = counter ? Math.max(1, def.atk - (att.def + attTerr.def + (att.status.guard ? 4 : 0))) : 0;
  const cHit = counter ? Math.max(35, Math.min(100, 88 + defTerr.hit - attTerr.avoid + (def.spd - att.spd) * 2)) : 0;
  return { dmg, hit, crit: Math.min(95, crit), counter, cDmg, cHit,
           kills: dmg >= def.hp + def.shield, diesToCounter: counter && cDmg >= att.hp + att.shield,
           attTerr: attTerr.name, defTerr: defTerr.name };
};

EF.addFloater = function (x, y, text, color, big) {
  EF.state.floaters.push({ x, y, text, color, big: !!big, t: 0, life: 1.25 });
};
EF.burst = function (x, y, color, n, speed) {
  for (let i = 0; i < (n || 16); i++) {
    const a = EF.rand() * 6.283, v = (speed || 1.6) * (0.35 + EF.rand());
    EF.state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.8,
      t: 0, life: 0.45 + EF.rand() * 0.5, color, r: 2 + EF.rand() * 3.5 });
  }
};

function applyDamage(target, raw, source, label) {
  let dmg = raw;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, dmg);
    target.shield -= absorbed; dmg -= absorbed;
    if (absorbed > 0) EF.addFloater(target.x, target.y - 0.55, 'shield -' + absorbed, '#7fd0ff');
  }
  target.hp -= dmg;
  target.flash = 1;
  if (source) { source.dealt += dmg; }
  const s = EF.state;
  if (target.side === 'hero') s.stats.taken += dmg; else s.stats.dealt += dmg;
  EF.addFloater(target.x, target.y - 0.25, (label || '') + '-' + dmg, target.side === 'hero' ? '#ff9d7d' : '#ffd75e', dmg >= 14);
  EF.burst(target.x + 0.5, target.y + 0.5, target.side === 'hero' ? '#ff8a6a' : '#ffb35e', 14, 1.8);
  if (target.hp <= 0 && target.alive) killUnit(target, source);
  return dmg;
}

function killUnit(u, killer) {
  const s = EF.state;
  u.alive = false; u.hp = 0;
  EF.burst(u.x + 0.5, u.y + 0.5, u.color, 34, 2.6);
  EF.addFloater(u.x, u.y - 0.6, 'FALLEN', '#ffffff', true);
  EF.audio.play('death');
  if (u.side === 'foe') {
    s.stats.kills++; s.campaign.gold += u.goldWorth;
    EF.logLine(u.name + ' the ' + u.cls + ' falls! +' + u.goldWorth + ' gold, +' + u.xpWorth + ' XP to ' + (killer ? killer.name : 'the banner') + '.', 'crit');
    if (killer && killer.side === 'hero') { killer.kills++; gainXp(killer, u.xpWorth); }
  } else {
    s.stats.lost++;
    EF.logLine(u.name + ' the ' + u.cls + ' has fallen. The banner dips, but does not break.', 'dmg');
  }
  checkEnd();
}

function gainXp(hero, amount) {
  hero.xp += amount;
  const need = 60 + (hero.level - 1) * 40;
  if (hero.xp >= need) {
    hero.xp -= need; hero.level++;
    const prog = EF.state.campaign.heroes[hero.heroIndex];
    prog.level = hero.level;
    const gains = { hp: 3 + ((EF.rand() * 3) | 0), atk: 1 + ((EF.rand() * 2) | 0),
                    def: (EF.rand() * 2) | 0, spd: EF.rand() < 0.4 ? 1 : 0 };
    hero.maxHp += gains.hp; hero.hp += gains.hp; hero.atk += gains.atk;
    hero.def += gains.def; hero.spd += gains.spd;
    prog.bonus.hp += gains.hp; prog.bonus.atk += gains.atk;
    prog.bonus.def += gains.def; prog.bonus.spd += gains.spd;
    EF.addFloater(hero.x, hero.y - 0.8, 'LEVEL ' + hero.level + '!', '#ffd75e', true);
    EF.burst(hero.x + 0.5, hero.y + 0.5, '#ffd75e', 30, 2.2);
    EF.audio.play('levelup');
    EF.logLine(hero.name + ' reaches level ' + hero.level + '! +' + gains.hp + ' HP, +' + gains.atk +
               ' ATK' + (gains.def ? ', +' + gains.def + ' DEF' : '') + (gains.spd ? ', +1 SPD' : '') + '.', 'crit');
  }
  const prog2 = EF.state.campaign.heroes[hero.heroIndex];
  if (prog2) prog2.xp = hero.xp;
}

/* One strike, with hit/crit rolls. Returns true if it connected. */
EF.strike = function (att, def, opts) {
  opts = opts || {};
  const f = EF.forecast(att, def);
  att.facing = def.x >= att.x ? 1 : -1;
  att.lungeX = Math.sign(def.x - att.x) * 0.32;
  att.lungeY = Math.sign(def.y - att.y) * 0.32;
  EF.audio.play(opts.ranged || att.rng[1] > 1 ? 'swing' : 'swing');
  if (EF.roll100() > f.hit && !opts.sure) {
    EF.addFloater(def.x, def.y - 0.3, 'MISS', '#cfd8e6');
    EF.audio.play('miss');
    EF.logLine(att.name + ' attacks ' + def.name + ' — miss! (' + f.hit + '% hit)', '');
    return false;
  }
  const isCrit = EF.roll100() <= f.crit;
  let dmg = f.dmg;
  if (isCrit) { dmg = Math.round(dmg * 1.6); EF.state.stats.crits++; }
  applyDamage(def, dmg, att, isCrit ? 'CRIT ' : '');
  EF.audio.play(isCrit ? 'crit' : 'hit');
  EF.logLine(att.name + ' hits ' + def.name + ' for ' + dmg + (isCrit ? ' — CRITICAL!' : '') +
             ' (' + def.name + ' ' + Math.max(0, def.hp) + '/' + def.maxHp + ' HP)', isCrit ? 'crit' : 'dmg');
  return true;
};

/* Full exchange: attacker strikes, defender counters if able and alive. */
EF.exchange = function (att, def) {
  const f = EF.forecast(att, def);
  EF.strike(att, def);
  if (def.alive && f.counter && att.alive) {
    EF.logLine(def.name + ' counters!', 't');
    EF.strike(def, att);
  }
  att.energy = Math.min(att.maxEnergy, att.energy + 8);
  if (def.alive) def.energy = Math.min(def.maxEnergy, def.energy + 6);
};

/* Signature skills. Target may be a unit or null for self skills. */
EF.useSkill = function (unit, target) {
  const sk = unit.skill, s = EF.state;
  unit.energy -= sk.cost; unit.skillCd = sk.cd;
  EF.logLine(unit.name + ' uses ' + sk.name + '!', 'crit');
  if (sk.kind === 'shield') {
    unit.shield += sk.power; unit.status.guard = 1;
    EF.addFloater(unit.x, unit.y - 0.6, '+' + sk.power + ' SHIELD', '#7fd0ff', true);
    EF.burst(unit.x + 0.5, unit.y + 0.5, '#7fd0ff', 22, 1.6);
    EF.audio.play('shield');
  } else if (sk.kind === 'heal' && target) {
    const healed = Math.min(sk.power, target.maxHp - target.hp);
    target.hp += healed; s.stats.heals += healed;
    delete target.status.poison; delete target.status.burn;
    EF.addFloater(target.x, target.y - 0.6, '+' + healed + ' HP', '#9fe88f', true);
    EF.burst(target.x + 0.5, target.y + 0.5, '#9fe88f', 24, 1.4);
    EF.audio.play('heal');
    EF.logLine(target.name + ' restored ' + healed + ' HP (' + target.hp + '/' + target.maxHp + ').', 'heal');
  } else if (sk.kind === 'aoe' && target) {
    EF.audio.play('fire');
    const victims = s.units.filter(u => u.alive && u.side !== unit.side &&
      Math.abs(u.x - target.x) + Math.abs(u.y - target.y) <= 1);
    victims.forEach(v => { applyDamage(v, sk.power, unit); EF.logLine('Thorns rake ' + v.name + ' for ' + sk.power + '.', 'dmg'); });
  } else if (sk.kind === 'burn' && target) {
    EF.audio.play('fire');
    target.status.burn = 3;
    applyDamage(target, sk.power, unit);
    EF.logLine(target.name + ' burns for ' + sk.power + ' and catches fire (Burn 4 x3).', 'dmg');
  } else if (sk.kind === 'poison' && target) {
    EF.audio.play('poison');
    target.status.poison = 3;
    applyDamage(target, sk.power, unit);
    EF.logLine(target.name + ' is envenomed (Poison 5 x3).', 'dmg');
  } else if (sk.kind === 'pierce' && target) {
    EF.audio.play('hit');
    const dx = Math.sign(target.x - unit.x), dy = Math.sign(target.y - unit.y);
    [target, EF.unitAt(target.x + dx, target.y + dy)].forEach(v => {
      if (v && v.alive && v.side !== unit.side) {
        const dmg = Math.max(1, sk.power - Math.floor(v.def / 2));
        applyDamage(v, dmg, unit);
        EF.logLine('The pike skewers ' + v.name + ' for ' + dmg + '.', 'dmg');
      }
    });
  }
};

function checkEnd() {
  const s = EF.state;
  if (s.over) return;
  if (EF.foesAlive() === 0) {
    s.over = 'victory';
    const c = s.campaign;
    c.totals.turns += s.turn; c.totals.dealt += s.stats.dealt; c.totals.taken += s.stats.taken;
    c.totals.kills += s.stats.kills; c.totals.lost += s.stats.lost;
    c.totals.crits += s.stats.crits; c.totals.heals += s.stats.heals;
    const parBonus = Math.max(0, (s.map.par - s.turn + 2)) * 60;
    const flawless = s.stats.lost === 0 ? 250 : 0;
    s.mapScore = 500 + s.stats.kills * 90 + parBonus + flawless + s.stats.crits * 25;
    c.score += s.mapScore;
    EF.audio.play('victory');
    EF.logLine('Victory on turn ' + s.turn + '! Map score ' + s.mapScore + '.', 'crit');
  } else if (EF.heroesAlive() === 0) {
    s.over = 'defeat';
    EF.audio.play('defeat');
    EF.logLine('The Ninth Banner falls on turn ' + s.turn + '.', 'dmg');
  }
}
EF.checkEnd = checkEnd;

/* Start-of-activation upkeep: status ticks, terrain healing, cooldowns. */
EF.upkeep = function (unit) {
  if (unit.status.poison) {
    unit.status.poison--;
    EF.logLine(unit.name + ' suffers 5 poison damage.', 'dmg');
    applyDamage(unit, 5, null);
    if (!unit.status.poison) delete unit.status.poison;
  }
  if (unit.alive && unit.status.burn) {
    unit.status.burn--;
    EF.logLine(unit.name + ' burns for 4 damage.', 'dmg');
    applyDamage(unit, 4, null);
    if (!unit.status.burn) delete unit.status.burn;
  }
  if (!unit.alive) return;
  const terr = EF.terrainAt(unit.x, unit.y);
  if (terr.heal && unit.hp < unit.maxHp) {
    const healed = Math.min(terr.heal, unit.maxHp - unit.hp);
    unit.hp += healed;
    EF.addFloater(unit.x, unit.y - 0.5, '+' + healed + ' HP', '#9fe88f');
    EF.logLine(unit.name + ' mends ' + healed + ' HP on the ' + terr.name + '.', 'heal');
  }
  if (unit.skillCd > 0) unit.skillCd--;
  unit.energy = Math.min(unit.maxEnergy, unit.energy + 12);
  delete unit.status.guard;
};

/* Enemy AI: pick the reachable tile + target with the best expected value.
   Prefers kills, wounded heroes, low counter risk and defensive terrain.  */
EF.planFoe = function (foe) {
  const tiles = EF.reachable(foe);
  const heroes = EF.state.units.filter(u => u.alive && u.side === 'hero');
  let best = null;
  for (const t of tiles.values()) {
    const terr = EF.terrainAt(t.x, t.y);
    for (const h of heroes) {
      if (!EF.canHitFrom(foe, t.x, t.y, h)) continue;
      const f = EF.forecast(foe, h, t.x, t.y);
      let value = f.dmg * (f.hit / 100) * 10 + f.crit * 0.25;
      if (f.kills) value += 260;
      value += (1 - h.hp / h.maxHp) * 55;              // focus the wounded
      if (h.cls === 'Dawn Cleric') value += 26;         // hunt the healer
      if (f.counter) value -= f.cDmg * (f.cHit / 100) * 6;
      if (f.diesToCounter) value -= 180;
      value += terr.def * 7 + terr.avoid * 0.35 - t.cost * 1.5;
      if (!best || value > best.value) best = { tile: t, target: h, value };
    }
  }
  if (best) return best;
  /* No attack in reach: advance toward the nearest hero, preferring cover. */
  let bestTile = null, bestScore = -1e9;
  for (const t of tiles.values()) {
    const nearest = Math.min(...heroes.map(h => Math.abs(h.x - t.x) + Math.abs(h.y - t.y)));
    const terr = EF.terrainAt(t.x, t.y);
    const score = -nearest * 12 + terr.def * 6 + terr.avoid * 0.3 - t.cost;
    if (score > bestScore) { bestScore = score; bestTile = t; }
  }
  return { tile: bestTile, target: null, value: 0 };
};

EF.rankFor = function (score, mapsCleared) {
  if (mapsCleared >= 3 && score >= 3400) return 'S';
  if (score >= 2600) return 'A';
  if (score >= 1800) return 'B';
  return 'C';
};
EF.mvp = function () {
  const heroes = EF.state.units.filter(u => u.side === 'hero');
  return heroes.sort((a, b) => (b.dealt + b.kills * 40) - (a.dealt + a.kills * 40))[0];
};
