'use strict';
/* Emberfall Tactics — game flow, smooth animation, input (mouse + keyboard
   with buffering), enemy activation sequencing and screenshot staging.    */
EF.game = (() => {
  let campaign = EF.newCampaign();
  let lastTs = 0, started = false;

  const easeInOut = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  function select(unit) {
    const s = EF.state;
    s.selected = unit;
    s.forecast = null;
    if (unit && unit.side === 'hero' && !unit.acted && unit === EF.activeUnit()) {
      s.moveTiles = unit.moved ? new Map([[unit.x + ',' + unit.y,
        { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] }]])
        : EF.reachable(unit);
      s.attackTiles = new Set();
      for (const t of s.moveTiles.values())
        for (const k of EF.attackRing(unit, t.x, t.y)) s.attackTiles.add(k);
      s.mode = 'move';
      EF.ui.renderHint(unit.name + ' the ' + unit.cls + ' to act — bright blue tiles move, bright red ring is attack reach.');
    } else if (unit) {
      s.moveTiles = EF.reachable(unit);
      s.attackTiles = EF.attackRing(unit, unit.x, unit.y);
      s.mode = 'inspect';
      EF.ui.renderHint(unit.name + ' the ' + unit.cls + ' — blue is its move reach, red its attack ring.');
    } else {
      s.moveTiles = new Map(); s.attackTiles = new Set(); s.mode = 'idle';
    }
    EF.ui.refresh();
  }

  /* Glide a unit along its path tile by tile with eased acceleration. */
  function animateMove(unit, path, done) {
    const s = EF.state;
    if (path.length <= 1) { done(); return; }
    s.anim = { kind: 'move', unit, path, seg: 1, t: 0, done };
    EF.audio.play('move');
  }

  function stepAnim(dt) {
    const s = EF.state, a = s.anim;
    if (!a) return;
    a.t += dt * 3.4;                       /* ~0.3 s per tile, eased */
    const from = a.path[a.seg - 1], to = a.path[a.seg];
    const e = easeInOut(Math.min(1, a.t));
    a.unit.px = from.x + (to.x - from.x) * e;
    a.unit.py = from.y + (to.y - from.y) * e;
    a.unit.facing = to.x !== from.x ? Math.sign(to.x - from.x) : a.unit.facing;
    if (a.t >= 1) {
      a.unit.x = to.x; a.unit.y = to.y; a.unit.px = to.x; a.unit.py = to.y;
      EF.audio.play('step');
      a.seg++; a.t = 0;
      if (a.seg >= a.path.length) {
        s.anim = null;
        const done = a.done;
        drainQueue();
        done();
      }
    }
  }

  /* Input buffering: clicks/keys during an animation queue up (max 4). */
  function buffered(fn) {
    const s = EF.state;
    if (s.anim) { if (s.queue.length < 4) s.queue.push(fn); return; }
    fn();
  }
  function drainQueue() {
    const s = EF.state;
    while (s.queue.length && !s.anim) s.queue.shift()();
  }

  function finishActivation(unit) {
    const s = EF.state;
    unit.acted = true;
    s.selected = null; s.forecast = null;
    s.moveTiles = new Map(); s.attackTiles = new Set(); s.mode = 'idle';
    EF.ui.refresh();
    if (s.over) { setTimeout(() => EF.ui.showEnd(), 900); return; }
    advance();
  }

  function advance() {
    const s = EF.state;
    if (s.over) return;
    s.activeIdx++;
    while (s.activeIdx < s.order.length && !s.order[s.activeIdx].alive) s.activeIdx++;
    if (s.activeIdx >= s.order.length) {
      s.turn++;
      EF.buildOrder();
      EF.logLine('— Turn ' + s.turn + ' — initiative reshuffled by SPD.', 't');
      EF.audio.play('turn');
    }
    const unit = EF.activeUnit();
    if (!unit) return;
    EF.upkeep(unit);
    EF.ui.refresh();
    if (s.over) { setTimeout(() => EF.ui.showEnd(), 900); return; }
    if (!unit.alive) { finishActivation(unit); return; }
    if (unit.status.stun) {
      delete unit.status.stun;
      EF.logLine(unit.name + ' is stunned and loses the activation!', 'dmg');
      EF.addFloater(unit.x, unit.y - 0.5, 'STUNNED', '#ffe97d', true);
      setTimeout(() => finishActivation(unit), 650);
      return;
    }
    if (unit.side === 'foe') {
      s.selected = unit;
      s.moveTiles = EF.reachable(unit);
      s.attackTiles = EF.attackRing(unit, unit.x, unit.y);
      EF.ui.renderHint(unit.name + ' the ' + unit.cls + ' moves…');
      EF.ui.refresh();
      setTimeout(() => foeAct(unit), 620);
    } else {
      select(unit);
      EF.audio.play('select');
    }
  }

  function foeAct(foe) {
    const s = EF.state;
    if (s.over || !foe.alive) { finishActivation(foe); return; }
    const plan = EF.planFoe(foe);
    const path = plan.tile ? plan.tile.path : [{ x: foe.x, y: foe.y }];
    animateMove(foe, path, () => {
      foe.moved = true;
      s.stats.moves++;
      if (plan.target && plan.target.alive && EF.canHitFrom(foe, foe.x, foe.y, plan.target)) {
        EF.exchange(foe, plan.target);
        EF.ui.refresh();
        setTimeout(() => finishActivation(foe), 720);
      } else {
        EF.logLine(foe.name + ' advances and holds the ground.', 't');
        setTimeout(() => finishActivation(foe), 380);
      }
    });
  }

  function heroAttack(att, def) {
    const s = EF.state;
    s.forecast = null;
    EF.exchange(att, def);
    EF.ui.refresh();
    setTimeout(() => finishActivation(att), 760);
  }

  function heroSkill(unit, target) {
    EF.useSkill(unit, target);
    EF.ui.refresh();
    setTimeout(() => finishActivation(unit), 760);
  }

  function onTile(tile) {
    const s = EF.state;
    if (!tile || s.over) return;
    const unit = EF.activeUnit();
    const clicked = EF.unitAt(tile.x, tile.y);
    s.cursor = tile; s.cursorVisible = false;

    if (unit && unit.side === 'hero' && !unit.acted) {
      /* Confirm a forecast by clicking the same foe again. */
      if (s.forecast && clicked === s.forecast.def) { heroAttack(unit, clicked); return; }
      /* Skill targeting. */
      if (s.mode === 'skill' && clicked) {
        const sk = unit.skill;
        const wantAlly = sk.kind === 'heal';
        const d = EF.dist(unit, clicked);
        const maxR = sk.kind === 'heal' ? 3 : unit.rng[1] + 1;
        if ((wantAlly ? clicked.side === 'hero' : clicked.side === 'foe') && d <= maxR && d >= (wantAlly ? 0 : 1)) {
          heroSkill(unit, clicked); return;
        }
        EF.audio.play('denied');
        EF.ui.renderHint('Invalid skill target — ' + sk.name + ' needs ' +
          (wantAlly ? 'an ally within 3' : 'a foe within ' + maxR) + ' tiles.');
        return;
      }
      /* Attack a foe inside the ring from the current tile. */
      if (clicked && clicked.side === 'foe' && EF.canHitFrom(unit, unit.x, unit.y, clicked)) {
        s.selected = unit;
        s.forecast = { att: unit, def: clicked };
        EF.audio.play('select');
        EF.ui.renderHint('Forecast ready — click ' + clicked.name + ' again (or press Enter) to strike, Esc to cancel.');
        EF.ui.refresh();
        return;
      }
      /* Move to a blue tile. */
      const dest = s.moveTiles.get(tile.x + ',' + tile.y);
      if (dest && !unit.moved && (tile.x !== unit.x || tile.y !== unit.y)) {
        s.forecast = null;
        animateMove(unit, dest.path, () => {
          unit.moved = true; s.stats.moves++;
          EF.logLine(unit.name + ' moves to (' + (unit.x + 1) + ',' + (unit.y + 1) + ') — ' +
            EF.terrainAt(unit.x, unit.y).name + '.', 't');
          select(unit);
          EF.ui.renderHint(unit.name + ' moved. Now attack a foe in the red ring, use a skill, or Wait.');
        });
        return;
      }
      if (clicked === unit) { select(unit); EF.audio.play('select'); return; }
    }
    if (clicked) { select(clicked); EF.audio.play('select'); }
    else if (unit && unit.side === 'hero') select(unit);
  }

  function endTurn() {
    const s = EF.state, unit = EF.activeUnit();
    if (s.over || s.anim) return;
    if (unit && unit.side === 'hero' && !unit.acted) {
      EF.logLine(unit.name + ' waits, banner held high.', 't');
      finishActivation(unit);
    }
  }

  function bindInput() {
    const board = document.getElementById('board');
    board.addEventListener('mousemove', e => {
      const t = EF.render.tileFromEvent(e);
      EF.state.hover = t;
      if (t) {
        const u = EF.unitAt(t.x, t.y);
        if (u && EF.state.mode !== 'skill') EF.ui.renderUnit(u);
      }
    });
    board.addEventListener('mouseleave', () => { EF.state.hover = null; });
    board.addEventListener('click', e => {
      EF.audio.unlock();
      const t = EF.render.tileFromEvent(e);
      buffered(() => onTile(t));
    });
    document.getElementById('btn-attack').onclick = () => buffered(() => {
      const s = EF.state, u = EF.activeUnit();
      if (!u || u.side !== 'hero') return;
      s.mode = 'attack';
      s.attackTiles = EF.attackRing(u, u.x, u.y);
      EF.audio.play('click');
      EF.ui.renderHint('Attack mode: click a foe inside the red ring (range ' +
        u.rng[0] + '–' + u.rng[1] + ') to see the forecast.');
      EF.ui.refresh();
    });
    document.getElementById('btn-skill').onclick = () => buffered(() => {
      const s = EF.state, u = EF.activeUnit();
      if (!u || u.side !== 'hero' || !u.skill) return;
      if (u.skill.kind === 'shield') { heroSkill(u, null); return; }
      s.mode = 'skill';
      EF.audio.play('click');
      EF.ui.renderHint(u.skill.name + ': ' + u.skill.text + ' Click a target.');
      EF.ui.refresh();
    });
    document.getElementById('btn-wait').onclick = () => buffered(endTurn);
    document.getElementById('btn-end').onclick = () => buffered(endTurn);
    document.getElementById('btn-help').onclick = () => { EF.audio.play('click'); EF.ui.showHelp(); };
    document.getElementById('btn-sound').onclick = e => {
      const muted = EF.audio.toggle();
      e.target.textContent = muted ? 'Sound: Off' : 'Sound: On';
      if (!muted) EF.audio.play('click');
    };
    document.addEventListener('keydown', e => {
      const s = EF.state;
      const k = e.key.toLowerCase();
      const dirs = { arrowup: [0,-1], w: [0,-1], arrowdown: [0,1], s: [0,1],
                     arrowleft: [-1,0], a: [-1,0], arrowright: [1,0], d: [1,0] };
      if (k === 'tab') {
        e.preventDefault();
        buffered(() => {
          const heroes = s.units.filter(u => u.alive && u.side === 'hero');
          const cur = heroes.indexOf(s.selected);
          const next = heroes[(cur + 1) % heroes.length];
          s.cursor = { x: next.x, y: next.y }; s.cursorVisible = true;
          select(next); EF.audio.play('select');
        });
        return;
      }
      if (dirs[k] && k.length > 1 || ['w','a','s','d'].includes(k) && !e.metaKey && !e.ctrlKey) {
        if (dirs[k]) {
          e.preventDefault();
          s.cursor.x = Math.max(0, Math.min(EF.COLS - 1, s.cursor.x + dirs[k][0]));
          s.cursor.y = Math.max(0, Math.min(EF.ROWS - 1, s.cursor.y + dirs[k][1]));
          s.cursorVisible = true; s.hover = { x: s.cursor.x, y: s.cursor.y };
          const u = EF.unitAt(s.cursor.x, s.cursor.y);
          if (u) EF.ui.renderUnit(u);
          EF.audio.play('click');
          return;
        }
      }
      if (k === 'enter') { e.preventDefault(); buffered(() => onTile({ x: s.cursor.x, y: s.cursor.y })); }
      else if (k === 'escape') {
        s.forecast = null;
        const u = EF.activeUnit();
        if (u && u.side === 'hero') select(u);
        EF.audio.play('click');
      }
      else if (k === ' ') { e.preventDefault(); buffered(endTurn); }
      else if (k === 'k') document.getElementById('btn-skill').click();
      else if (k === 'm') document.getElementById('btn-sound').click();
      else if (k === 'h') EF.ui.showHelp();
    });
  }

  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts;
    const s = EF.state;
    if (s) {
      stepAnim(dt);
      for (const u of s.units) {
        u.flash = Math.max(0, u.flash - dt * 3.2);
        u.lungeX *= Math.pow(0.0018, dt);   /* spring back from the lunge */
        u.lungeY *= Math.pow(0.0018, dt);
        if (Math.abs(u.lungeX) < 0.002) u.lungeX = 0;
        if (Math.abs(u.lungeY) < 0.002) u.lungeY = 0;
      }
      s.floaters = s.floaters.filter(f => (f.t += dt) < f.life);
      s.particles = s.particles.filter(p => {
        p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 2.4 * dt;
        return p.t < p.life;
      });
      EF.render.draw(dt);
    }
    requestAnimationFrame(loop);
  }

  function begin() {
    started = true;
    EF.startMap(campaign, campaign.mapIndex);
    const first = EF.activeUnit();
    if (first && first.side === 'hero') select(first);
    else if (first) setTimeout(() => advanceFromStart(first), 700);
    EF.ui.refresh();
  }
  function advanceFromStart(unit) {
    EF.upkeep(unit);
    EF.state.selected = unit;
    setTimeout(() => foeAct(unit), 500);
  }

  /* ---- Screenshot staging: ?shot=cover|battle|forecast|victory ----
     Real renders of the live game, frozen at a composed moment.       */
  function stageShot(kind) {
    EF.seedRng(987654);
    campaign = EF.newCampaign();
    campaign.gold = 284; campaign.score = 1450;
    campaign.heroes.forEach((h, i) => {
      h.level = 2 + (i % 2); h.xp = 24 + i * 7;
      h.bonus = { hp: 6, atk: 2, def: 1, spd: i % 2 };
    });
    EF.startMap(campaign, { cover: 0, battle: 1, forecast: 2, victory: 2 }[kind] || 0);
    const s = EF.state;
    const byName = n => s.units.find(u => u.name === n);
    if (kind === 'cover') {
      /* Cover = full battle scene, no modal: heroes on the bridge, foes
         in the red ring, Sylvi's blue move field across the river.      */
      s.turn = 4;
      const put = (n, x, y, hp) => { const u = byName(n); u.x = x; u.y = y; u.px = x; u.py = y; u.hp = hp; return u; };
      put('Kael', 6, 4, 35); put('Sylvi', 5, 3, 30); put('Orun', 5, 5, 22);
      put('Mira', 4, 4, 31); put('Vex', 7, 5, 27); put('Bram', 6, 3, 33);
      const host = s.units.filter(u => u.side === 'foe');
      const posts = [[9,2,18],[10,5,26],[11,3,24],[8,4,21],[8,6,12],[11,6,19],[10,4,41]];
      host.forEach((f, i) => { f.x = posts[i][0]; f.y = posts[i][1]; f.px = f.x; f.py = f.y; f.hp = posts[i][2]; });
      host[3].status.poison = 2; host[6].status.burn = 2;
      byName('Kael').shield = 12; byName('Kael').status.guard = 1;
      byName('Sylvi').kills = 1; byName('Sylvi').dealt = 38;
      s.stats = { dealt: 163, taken: 58, kills: 0, lost: 0, crits: 3, heals: 18, moves: 21 };
      EF.buildOrder();
      const archer = byName('Sylvi');
      s.activeIdx = s.order.indexOf(archer);
      s.order.forEach((u, i) => { u.acted = i < s.activeIdx; });
      select(archer);
      s.hover = { x: 7, y: 3 };
      s.floaters = [
        { x: 8, y: 3.4, text: '-19 CRIT!', color: '#ffd75e', big: true, t: 0.25, life: 999 },
        { x: 5, y: 4.4, text: '+18 HP', color: '#9fe88f', big: false, t: 0.25, life: 999 },
        { x: 10, y: 3.4, text: 'BURN 4', color: '#ff8a5e', big: false, t: 0.25, life: 999 },
      ];
      s.log = [
        { text: '— Turn 4 — initiative reshuffled by SPD.', cls: 't' },
        { text: 'Vex hits Ghor for 19 — CRITICAL!', cls: 'crit' },
        { text: 'Kael uses Shieldwall! +12 shield.', cls: 'crit' },
        { text: 'Mira restored 18 HP to Orun.', cls: 'heal' },
        { text: 'Orun burns the Grave Warden for 13.', cls: 'dmg' },
        { text: 'Sylvi to act — MOV 5, RNG 2–3, SPD 12.', cls: '' },
      ];
    } else if (kind === 'battle' || kind === 'forecast') {
      s.turn = 4;
      /* Mid-battle composition: heroes across the bridge, foes bloodied. */
      const place = (n, x, y, hp) => { const u = byName(n); u.x = x; u.y = y; u.px = x; u.py = y; if (hp) u.hp = hp; return u; };
      place('Kael', 6, 4, 35); place('Sylvi', 5, 3, 30); place('Orun', 5, 5, 22);
      place('Mira', 4, 4, 31); place('Vex', 7, 5, 27); place('Bram', 6, 3, 33);
      const foes = s.units.filter(u => u.side === 'foe');
      const spots = [[9,2,18],[10,5,26],[11,3,24],[8,4,21],[8,6,12],[11,6,19],[10,4,41],[12,2,20],[11,4,58]];
      foes.forEach((f, i) => { f.x = spots[i][0]; f.y = spots[i][1]; f.px = f.x; f.py = f.y; f.hp = spots[i][2]; });
      foes[3].status.poison = 2; foes[6].status.burn = 2;
      byName('Kael').shield = 12; byName('Kael').status.guard = 1;
      byName('Vex').kills = 2; byName('Vex').dealt = 47;
      byName('Sylvi').kills = 1; byName('Sylvi').dealt = 38;
      byName('Orun').kills = 1; byName('Orun').dealt = 44;
      s.stats = { dealt: 163, taken: 58, kills: 0, lost: 0, crits: 3, heals: 18, moves: 21 };
      EF.buildOrder();
      /* Make Sylvi the active hero with her full move+attack preview. */
      const sylvi = byName('Sylvi');
      s.activeIdx = s.order.indexOf(sylvi);
      s.order.forEach((u, i) => { u.acted = i < s.activeIdx; });
      select(sylvi);
      s.hover = { x: 7, y: 3 };
      if (kind === 'battle') {
        /* Map 2 skill scene: Orun lines up Cinder Nova on the shrine lane. */
        const mage = byName('Orun');
        s.activeIdx = s.order.indexOf(mage);
        s.order.forEach((u, i) => { u.acted = i < s.activeIdx; });
        select(mage);
        s.mode = 'skill';
        s.hover = { x: 8, y: 4 };
        s.floaters = [
          { x: 8, y: 3.4, text: 'POISON 5', color: '#a8d86a', big: false, t: 0.25, life: 999 },
          { x: 6, y: 3.4, text: '+12 SHIELD', color: '#7fd0ff', big: false, t: 0.25, life: 999 },
        ];
        EF.ui.renderHint('Cinder Nova: 13 fire damage and Burn 4/turn for 3 turns. Click a target.');
      }
      s.log = [
        { text: '— Turn 4 — initiative reshuffled by SPD.', cls: 't' },
        { text: 'Vex hits Ghor for 19 — CRITICAL!', cls: 'crit' },
        { text: 'Ghor is envenomed — Poison ticks.', cls: 'dmg' },
        { text: 'Kael uses Shieldwall! +12 shield, +4 DEF.', cls: 'crit' },
        { text: 'Cinder Reaver hits Kael for 3.', cls: 'dmg' },
        { text: 'Mira restored 18 HP to Orun.', cls: 'heal' },
        { text: 'Orun burns the Grave Warden for 13.', cls: 'dmg' },
        { text: kind === 'battle' ? 'Orun to act — Cinder Nova ready, 35 energy.' : 'Sylvi to act — MOV 5, RNG 2–3, SPD 12.', cls: '' },
      ];
      if (kind === 'forecast') {
        /* Map 3: Bram forecasts a strike on Warlord Korvath himself. */
        const bram = byName('Bram');
        const korvath = foes[foes.length - 1];
        korvath.x = 8; korvath.y = 3; korvath.px = 8; korvath.py = 3; korvath.hp = 58;
        bram.x = 7; bram.y = 3; bram.px = 7; bram.py = 3;
        bram.kills = 2; bram.dealt = 64;
        s.activeIdx = s.order.indexOf(bram);
        s.order.forEach((u, i) => { u.acted = i < s.activeIdx; });
        select(bram);
        s.forecast = { att: bram, def: korvath };
        s.hover = { x: korvath.x, y: korvath.y };
        s.floaters = [
          { x: 8, y: 2.55, text: 'WARLORD', color: '#ffd75e', big: true, t: 0.25, life: 999 },
        ];
        EF.ui.renderHint('Forecast ready — click Korvath again to strike, Esc to cancel.');
        s.log.push({ text: 'Bram sizes up Korvath the Ash Warlord…', cls: '' });
      }
    } else if (kind === 'victory') {
      s.turn = 11;
      const foes = s.units.filter(u => u.side === 'foe');
      foes.forEach(f => { f.alive = false; f.hp = 0; });
      const place = (n, x, y, hp) => { const u = byName(n); u.x = x; u.y = y; u.px = x; u.py = y; u.hp = hp; return u; };
      place('Kael', 9, 4, 28); place('Sylvi', 8, 3, 24); place('Orun', 8, 5, 19);
      place('Mira', 7, 4, 31); place('Vex', 10, 5, 22); place('Bram', 9, 3, 30);
      byName('Vex').dealt = 132; byName('Vex').kills = 4;
      byName('Kael').dealt = 96; byName('Kael').kills = 2;
      s.stats = { dealt: 512, taken: 141, kills: 9, lost: 0, crits: 7, heals: 54, moves: 63 };
      campaign.score = 2980; campaign.gold = 612;
      s.over = 'victory'; s.mapScore = 1530;
      EF.buildOrder();
      s.log = [
        { text: 'Korvath the Ash Warlord falls! +150 gold, +120 XP to Vex.', cls: 'crit' },
        { text: 'Vex reaches level 4! +5 HP, +2 ATK, +1 SPD.', cls: 'crit' },
        { text: 'Victory on turn 11! Map score 1530.', cls: 'crit' },
      ];
      select(byName('Vex'));
      EF.ui.showEnd();
    }
    EF.ui.refresh();
  }

  function boot() {
    EF.render.init();
    campaign = EF.newCampaign();
    EF.startMap(campaign, 0);
    bindInput();
    const shot = new URLSearchParams(location.search).get('shot');
    if (shot) stageShot(shot);
    else {
      const first = EF.activeUnit();
      if (first) select(first);
      EF.ui.showTitle();
    }
    EF.ui.refresh();
    requestAnimationFrame(loop);
    window.__emberfallReady = true;
  }

  return {
    boot, begin,
    nextMap() { campaign.mapIndex++; EF.startMap(campaign, campaign.mapIndex);
      const f = EF.activeUnit(); if (f && f.side === 'hero') select(f); EF.ui.refresh(); },
    retryMap() { EF.startMap(campaign, campaign.mapIndex);
      const f = EF.activeUnit(); if (f && f.side === 'hero') select(f); EF.ui.refresh(); },
    restart() { campaign = EF.newCampaign(); EF.startMap(campaign, 0);
      const f = EF.activeUnit(); if (f && f.side === 'hero') select(f); EF.ui.refresh(); },
    /* exposed for the headless playtest */
    _test: { onTile, endTurn, select, get campaign() { return campaign; } },
  };
})();

document.addEventListener('DOMContentLoaded', EF.game.boot);
