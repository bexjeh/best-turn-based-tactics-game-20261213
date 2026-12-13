'use strict';
/* Emberfall Tactics — DOM HUD: turn order bar, objective, unit card,
   damage forecast, combat log, title / help / end screens.               */
EF.ui = (() => {
  const $ = id => document.getElementById(id);
  let lastLogLen = -1;

  function renderTop() {
    const s = EF.state, c = s.campaign;
    $('hudstats').innerHTML =
      'Turn <b>' + s.turn + '</b> / par ' + s.map.par + ' &nbsp; Gold <b>' + c.gold + '</b><br>' +
      'Score <b>' + c.score + '</b> &nbsp; Map <b>' + (s.mapIndex + 1) + '/3</b>';
    const active = EF.activeUnit();
    $('turnorder').innerHTML = s.order.filter(u => u.alive).map(u =>
      '<div class="to-chip' + (u.side === 'foe' ? ' foe' : '') +
      (u === active ? ' now' : '') + (u.acted ? ' done' : '') + '">' +
      '<b style="color:' + u.color + '">' + u.glyph + ' ' + u.name + '</b>' +
      'SPD ' + u.spd + ' · ' + u.hp + ' HP</div>').join('');
  }

  function renderObjective() {
    const s = EF.state;
    const total = s.map.foes.length, left = EF.foesAlive();
    $('objective').innerHTML =
      '<b>' + s.map.name + '</b><br>' +
      'Defeat the Ashen Host: <b>' + (total - left) + ' / ' + total + '</b> fallen, ' +
      '<b>' + left + '</b> remain.<br>' +
      'Heroes standing: <b>' + EF.heroesAlive() + ' / 6</b> · Turn <b>' + s.turn +
      '</b> (par ' + s.map.par + ')<br>' +
      'Damage dealt <b>' + s.stats.dealt + '</b> · taken <b>' + s.stats.taken +
      '</b> · crits <b>' + s.stats.crits + '</b>';
  }

  function statusText(u) {
    const parts = [];
    for (const k of Object.keys(u.status)) {
      if (u.status[k]) parts.push('<span style="color:' + EF.STATUS_INFO[k].color + '">' +
        EF.STATUS_INFO[k].label + ' ' + u.status[k] + '</span>');
    }
    if (u.shield > 0) parts.push('<span style="color:#7fd0ff">Shield ' + u.shield + '</span>');
    return parts.length ? parts.join(' · ') : '—';
  }

  function renderUnit(u) {
    const el = $('unitcard');
    if (!u) {
      el.innerHTML = '<h3>UNIT</h3><div>Select a hero to see stats, move range ' +
        '(<span style="color:#57b7ff">blue</span>) and attack range ' +
        '(<span style="color:#ff5a4e">red</span>).</div>';
      return;
    }
    const terr = EF.terrainAt(u.x, u.y);
    const skill = u.skill
      ? '<div style="margin-top:5px"><b style="color:#ffd75e">' + u.skill.name + '</b> — ' +
        u.skill.cost + ' energy, cooldown ' + u.skill.cd + (u.skillCd ? ' (' + u.skillCd + ' left)' : ' ready') +
        '<br><span style="color:#b8a888">' + u.skill.text + '</span></div>'
      : '<div style="margin-top:5px;color:#b8a888">No signature skill. Worth ' +
        u.xpWorth + ' XP and ' + u.goldWorth + ' gold.</div>';
    el.innerHTML =
      '<h3>' + (u.side === 'hero' ? 'HERO' : 'ASHEN HOST') + ' · ' + terr.name.toUpperCase() +
      ' (+' + terr.def + ' DEF, +' + terr.avoid + ' avoid)</h3>' +
      '<span class="uname" style="color:' + u.color + '">' + u.name + '</span> ' +
      '<span style="color:#b8a888">' + u.cls + ' · Level ' + u.level +
      (u.side === 'hero' ? ' · XP ' + u.xp + '/' + (60 + (u.level - 1) * 40) : '') + '</span>' +
      '<div class="hpbar' + (u.side === 'foe' ? ' foe' : '') + '"><i style="width:' +
      Math.max(0, u.hp / u.maxHp * 100) + '%"></i></div>' +
      '<div>HP <b>' + u.hp + ' / ' + u.maxHp + '</b> &nbsp; Energy <b>' + u.energy + ' / ' + u.maxEnergy + '</b></div>' +
      '<div class="enbar"><i style="width:' + (u.energy / u.maxEnergy * 100) + '%"></i></div>' +
      '<div class="statgrid">' +
      '<div><span>ATK</span><b>' + u.atk + '</b></div>' +
      '<div><span>DEF</span><b>' + u.def + '</b></div>' +
      '<div><span>MOV</span><b>' + u.mov + '</b></div>' +
      '<div><span>RNG</span><b>' + u.rng[0] + '–' + (u.rng[1] + terr.rangeBonus) + '</b></div>' +
      '<div><span>SPD</span><b>' + u.spd + '</b></div>' +
      '<div><span>CRIT</span><b>' + u.crit + '%</b></div>' +
      '<div><span>Kills</span><b>' + u.kills + '</b></div>' +
      '<div><span>Dealt</span><b>' + u.dealt + '</b></div></div>' +
      '<div>Status: ' + statusText(u) + '</div>' + skill;
  }

  function renderForecast(att, def) {
    const el = $('forecast');
    if (!att || !def) { el.style.display = 'none'; el.innerHTML = ''; return; }
    const f = EF.forecast(att, def);
    el.style.display = 'block';
    el.innerHTML =
      '<h3>DAMAGE FORECAST — CLICK AGAIN TO STRIKE</h3>' +
      '<div class="frow"><span><b style="color:' + att.color + '">' + att.name + '</b> (' + f.attTerr + ')</span>' +
      '<span>DMG <b>' + f.dmg + '</b> · HIT <b>' + f.hit + '%</b> · CRIT <b>' + f.crit + '%</b></span></div>' +
      '<div class="frow"><span><b style="color:' + def.color + '">' + def.name + '</b> ' + def.hp + '/' + def.maxHp +
      ' HP (' + f.defTerr + ')</span><span>' + (f.kills ? '<b style="color:#ff5a4e">LETHAL!</b>' :
      'survives at <b>' + (def.hp - f.dmg) + '</b> HP') + '</span></div>' +
      '<div class="frow"><span>Counterattack</span><span>' + (f.counter
        ? 'DMG <b>' + f.cDmg + '</b> · HIT <b>' + f.cHit + '%</b>' +
          (f.diesToCounter ? ' · <b style="color:#ff5a4e">YOU WOULD FALL</b>' : '')
        : '<b>none</b> — out of range') + '</span></div>';
  }

  function renderLog() {
    const s = EF.state;
    if (!s || s.log.length === lastLogLen) return;
    lastLogLen = s.log.length;
    $('log').innerHTML = s.log.slice(-9).map(l =>
      '<div class="' + l.cls + '">' + l.text + '</div>').join('');
  }

  function renderHint(text) { $('hint').textContent = text; }

  function renderButtons() {
    const s = EF.state, u = EF.activeUnit();
    const mine = u && u.side === 'hero' && !u.acted && !s.over && !s.anim;
    $('btn-attack').disabled = !(mine && s.mode !== 'attack');
    $('btn-skill').disabled = !(mine && u.skill && u.skillCd === 0 && u.energy >= u.skill.cost);
    $('btn-skill').textContent = u && u.skill
      ? 'Skill: ' + u.skill.name + ' (' + u.skill.cost + ')' : 'Skill';
    $('btn-wait').disabled = !mine;
    $('btn-end').disabled = !!s.over;
    $('btn-attack').classList.toggle('hot', s.mode === 'attack');
    $('btn-skill').classList.toggle('hot', s.mode === 'skill');
  }

  function refresh() {
    renderTop(); renderObjective(); renderLog(); renderButtons();
    const s = EF.state;
    renderUnit(s.selected || EF.activeUnit());
    if (s.forecast) renderForecast(s.forecast.att, s.forecast.def);
    else renderForecast(null, null);
  }

  function heroRosterHtml() {
    return EF.HEROES.map(h =>
      '<div><b style="color:' + h.color + '">' + h.name + '</b> ' + h.cls +
      ' — HP ' + h.hp + ' ATK ' + h.atk + ' DEF ' + h.def + ' MOV ' + h.mov +
      ' RNG ' + h.rng[0] + '–' + h.rng[1] + ' SPD ' + h.spd + '<br>' +
      '<span style="color:#b8a888">' + h.skill.name + ': ' + h.skill.text + '</span></div>').join('');
  }

  function showTitle() {
    const el = $('ov-title');
    el.innerHTML = '<div class="sheet">' +
      '<h1>EMBERFALL</h1><h2>TACTICS · ASHES OF THE NINTH BANNER</h2>' +
      '<p>Six heroes. Three maps. One banner that must not fall. Move on the ' +
      '<span style="color:#57b7ff">blue</span> tiles, strike inside the ' +
      '<span style="color:#ff5a4e">red</span> ring, mind the turn order — fastest acts first — ' +
      'and break the Ashen Host before it breaks you.</p>' +
      '<div class="cols"><div>' + heroRosterHtml() + '</div>' +
      '<div><b style="color:#ffd75e">How to play</b><br>' +
      'Click a hero, click a blue tile to move, click a foe in the red ring to see the ' +
      'damage forecast, click again to strike.<br><br>' +
      '<kbd>Arrows</kbd>/<kbd>WASD</kbd> cursor · <kbd>Enter</kbd> select · ' +
      '<kbd>Tab</kbd> next hero · <kbd>Space</kbd> end turn · <kbd>Esc</kbd> cancel<br><br>' +
      '<b style="color:#ffd75e">Terrain</b><br>' +
      'Emberwood +2 DEF · Ruins +3 DEF · Cinder Hill +1 range · Banner Fort heals 6 · ' +
      'Ember Shrine +4 DEF · River blocks all but the bridge.<br><br>' +
      'Campaign: 3 maps, gold + XP + level-ups carry over. Score for speed, ' +
      'flawless maps and critical hits. Rank S awaits.</div></div>' +
      '<button class="big hot" id="btn-start">Raise the Banner — Map 1 of 3</button>' +
      '<p style="margin-top:10px;color:#b8a888">Keyboard + mouse · sound on for synth steel and ember</p>' +
      '</div>';
    el.classList.add('on');
    $('btn-start').onclick = () => { EF.audio.unlock(); EF.audio.play('turn'); hideTitle(); EF.game.begin(); };
  }
  function hideTitle() { $('ov-title').classList.remove('on'); }

  function showHelp() {
    const el = $('ov-help');
    el.innerHTML = '<div class="sheet"><h1 style="font-size:38px">Field Manual</h1>' +
      '<div class="cols"><div>' +
      '<b style="color:#ffd75e">A turn</b><br>Units act in SPD order (top bar). ' +
      'On a hero\'s activation: move up to MOV tiles (terrain costs apply), then attack, ' +
      'use a skill, or wait. Attacking ends the activation. Foes counter when you are in their range.<br><br>' +
      '<b style="color:#ffd75e">Forecast</b><br>Damage = ATK − (DEF + terrain). ' +
      'Hit starts at 88%, terrain and SPD shift it. Crits deal 1.6x. ' +
      'The forecast panel shows all of it before you commit.</div>' +
      '<div><b style="color:#ffd75e">Status</b><br>' +
      'Poison 5/turn · Burn 4/turn · Shield absorbs first · Guard +4 DEF · Stun skips an activation.<br><br>' +
      '<b style="color:#ffd75e">Keys</b><br><kbd>Arrows</kbd>/<kbd>WASD</kbd> move cursor, ' +
      '<kbd>Enter</kbd> confirm, <kbd>Tab</kbd> cycle hero, <kbd>A</kbd> attack mode, ' +
      '<kbd>K</kbd> skill, <kbd>Space</kbd> end turn, <kbd>Esc</kbd> cancel, <kbd>M</kbd> mute.<br><br>' +
      '<b style="color:#ffd75e">Enemy AI</b><br>The Host focuses wounded heroes, hunts your cleric, ' +
      'takes kills when offered and holds defensive ground. Bait it onto plains.</div></div>' +
      '<button class="big hot" id="btn-close-help">Back to Battle</button></div>';
    el.classList.add('on');
    $('btn-close-help').onclick = () => { el.classList.remove('on'); EF.audio.play('click'); };
  }

  function showEnd() {
    const s = EF.state, c = s.campaign, el = $('ov-end');
    const won = s.over === 'victory';
    const finalMap = s.mapIndex >= 2;
    const mvp = EF.mvp();
    const rank = EF.rankFor(c.score, won ? s.mapIndex + 1 : s.mapIndex);
    el.innerHTML = '<div class="sheet">' +
      '<h1 style="font-size:46px">' + (won ? (finalMap ? 'THE BANNER STANDS' : 'MAP CLEARED') : 'THE BANNER FALLS') + '</h1>' +
      '<h2>' + s.map.name.toUpperCase() + ' · TURN ' + s.turn + ' (PAR ' + s.map.par + ')</h2>' +
      (won && finalMap ? '<div class="rankbadge">' + rank + '</div>' : '') +
      '<div class="endstats">' +
      '<div><b>' + s.turn + '</b>turns</div>' +
      '<div><b>' + s.stats.kills + '/' + s.map.foes.length + '</b>foes felled</div>' +
      '<div><b>' + s.stats.dealt + '</b>damage dealt</div>' +
      '<div><b>' + s.stats.taken + '</b>damage taken</div>' +
      '<div><b>' + s.stats.crits + '</b>critical hits</div>' +
      '<div><b>' + s.stats.heals + '</b>HP mended</div>' +
      '<div><b>' + (6 - s.stats.lost) + '/6</b>heroes standing</div>' +
      '<div><b>' + c.gold + '</b>gold held</div></div>' +
      '<p>' + (mvp ? 'MVP: <b style="color:' + mvp.color + '">' + mvp.name + '</b> the ' + mvp.cls +
        ' — ' + mvp.dealt + ' damage, ' + mvp.kills + ' kills, level ' + mvp.level + '. ' : '') +
      (won ? 'Map score <b>' + s.mapScore + '</b> · campaign score <b>' + c.score + '</b>' +
        (s.stats.lost === 0 ? ' · flawless +250' : '') + '.'
        : 'The Ashen Host holds the field. Regroup and try the map again.') + '</p>' +
      '<button class="big hot" id="btn-next">' +
      (won ? (finalMap ? 'New Campaign' : 'March to Map ' + (s.mapIndex + 2) + ' of 3') : 'Retry This Map') +
      '</button></div>';
    el.classList.add('on');
    $('btn-next').onclick = () => {
      el.classList.remove('on'); EF.audio.play('turn');
      if (won && !finalMap) EF.game.nextMap();
      else if (won) EF.game.restart();
      else EF.game.retryMap();
    };
  }
  function hideEnd() { $('ov-end').classList.remove('on'); }

  return { refresh, renderLog, renderHint, renderUnit, renderForecast,
           showTitle, hideTitle, showHelp, showEnd, hideEnd };
})();
