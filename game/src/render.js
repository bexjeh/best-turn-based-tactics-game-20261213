'use strict';
/* Emberfall Tactics — canvas renderer: procedural terrain, drawn unit
   figures, range highlights, particles and floating combat numbers.      */
EF.render = (() => {
  const OX = 8, T = EF.TILE;
  let cv = null, cx = null, time = 0;
  function init() { cv = document.getElementById('board'); cx = cv.getContext('2d'); }
  const px = x => OX + x * T, py = y => y * T;

  /* Stable per-tile pseudo-random for decoration that never flickers. */
  function tileRand(x, y, salt) {
    let n = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function drawTerrain(x, y, ch) {
    const X = px(x), Y = py(y), r = tileRand(x, y, 1);
    const base = { '.': ['#4a5a33', '#43522e'], 'F': ['#33482a', '#2d4025'], 'H': ['#6b5a3d', '#615033'],
                   '~': ['#274b63', '#22445a'], 'R': ['#5c5648', '#534e41'], '+': ['#5e5238', '#554a33'],
                   '=': ['#6e6250', '#645845'], '*': ['#5a4030', '#51392b'] }[ch];
    cx.fillStyle = base[(x + y) % 2];
    cx.fillRect(X, Y, T, T);
    if (ch === '.' || ch === 'F') {                       // grass flecks
      cx.strokeStyle = 'rgba(160,190,110,.35)'; cx.lineWidth = 1.4;
      for (let i = 0; i < 5; i++) {
        const gx = X + 6 + tileRand(x, y, 10 + i) * 52, gy = Y + 10 + tileRand(x, y, 20 + i) * 46;
        cx.beginPath(); cx.moveTo(gx, gy); cx.lineTo(gx + 2, gy - 6); cx.stroke();
      }
    }
    if (ch === 'F') {                                     // emberwood pines
      for (let i = 0; i < 3; i++) {
        const tx = X + 14 + tileRand(x, y, 30 + i) * 36, ty = Y + 16 + tileRand(x, y, 40 + i) * 30;
        const s = 0.8 + tileRand(x, y, 50 + i) * 0.5;
        cx.fillStyle = '#4a3520'; cx.fillRect(tx - 2, ty + 8 * s, 4, 7 * s);
        cx.fillStyle = i ? '#2e5a34' : '#38683c';
        for (let k = 0; k < 3; k++) {
          const w = (15 - k * 4) * s, yy = ty + 10 * s - k * 8 * s;
          cx.beginPath(); cx.moveTo(tx - w, yy); cx.lineTo(tx + w, yy); cx.lineTo(tx, yy - 13 * s);
          cx.closePath(); cx.fill();
        }
        cx.fillStyle = 'rgba(255,150,60,.8)';
        cx.beginPath(); cx.arc(tx + 4 * s, ty - 2 * s, 1.8, 0, 6.29); cx.fill();
      }
    }
    if (ch === 'H') {                                     // cinder hill
      cx.fillStyle = '#7a6845';
      cx.beginPath(); cx.moveTo(X + 6, Y + 52); cx.lineTo(X + 32, Y + 14); cx.lineTo(X + 58, Y + 52);
      cx.closePath(); cx.fill();
      cx.fillStyle = '#8d7a52';
      cx.beginPath(); cx.moveTo(X + 32, Y + 14); cx.lineTo(X + 58, Y + 52); cx.lineTo(X + 32, Y + 52);
      cx.closePath(); cx.fill();
      cx.fillStyle = 'rgba(255,170,80,.85)';
      cx.beginPath(); cx.arc(X + 32, Y + 16, 3, 0, 6.29); cx.fill();
    }
    if (ch === '~') {                                     // ashen river, animated
      cx.strokeStyle = 'rgba(150,210,240,.5)'; cx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const wy = Y + 14 + i * 18, off = Math.sin(time * 2 + x * 1.3 + i * 2.1) * 5;
        cx.beginPath();
        cx.moveTo(X + 6 + off, wy);
        cx.quadraticCurveTo(X + 32 + off, wy - 6, X + 58 + off, wy);
        cx.stroke();
      }
      cx.fillStyle = 'rgba(220,225,230,.16)';
      cx.beginPath(); cx.ellipse(X + 20 + r * 24, Y + 20 + r * 24, 12, 4, 0, 0, 6.29); cx.fill();
    }
    if (ch === '=') {                                     // stone bridge
      cx.fillStyle = '#7d7060'; cx.fillRect(X, Y + 8, T, 48);
      cx.strokeStyle = 'rgba(30,24,18,.55)'; cx.lineWidth = 2;
      for (let i = 0; i <= 4; i++) { cx.beginPath(); cx.moveTo(X + i * 16, Y + 8); cx.lineTo(X + i * 16, Y + 56); cx.stroke(); }
      cx.fillStyle = '#8d7f6a'; cx.fillRect(X, Y + 4, T, 6); cx.fillRect(X, Y + 54, T, 6);
    }
    if (ch === 'R') {                                     // broken ruins
      cx.fillStyle = '#8a8272';
      cx.fillRect(X + 10, Y + 18, 9, 34); cx.fillRect(X + 42, Y + 26, 9, 26);
      cx.fillRect(X + 7, Y + 13, 15, 6); cx.fillRect(X + 39, Y + 21, 15, 6);
      cx.fillStyle = '#6e6759';
      cx.fillRect(X + 24, Y + 46, 16, 7); cx.fillRect(X + 14, Y + 54, 10, 5);
      cx.strokeStyle = 'rgba(40,36,28,.6)'; cx.lineWidth = 1.4;
      cx.beginPath(); cx.moveTo(X + 14, Y + 20); cx.lineTo(X + 17, Y + 38); cx.stroke();
    }
    if (ch === '+') {                                     // banner fort
      cx.fillStyle = '#77683f'; cx.fillRect(X + 8, Y + 34, 48, 22);
      cx.fillStyle = '#8a7a4c';
      for (let i = 0; i < 4; i++) cx.fillRect(X + 8 + i * 13, Y + 27, 8, 9);
      cx.strokeStyle = '#3a2c18'; cx.lineWidth = 3;
      cx.beginPath(); cx.moveTo(X + 32, Y + 34); cx.lineTo(X + 32, Y + 8); cx.stroke();
      const wave = Math.sin(time * 3 + x) * 2.5;
      cx.fillStyle = '#c94f2e';
      cx.beginPath(); cx.moveTo(X + 32, Y + 8); cx.lineTo(X + 52, Y + 13 + wave);
      cx.lineTo(X + 32, Y + 20); cx.closePath(); cx.fill();
      cx.fillStyle = '#ffd75e'; cx.font = 'bold 11px Georgia'; cx.textAlign = 'center';
      cx.fillText('9', X + 39, Y + 17 + wave * 0.5);
    }
    if (ch === '*') {                                     // ember shrine
      const glow = 0.55 + Math.sin(time * 2.6 + x * 2) * 0.2;
      const g = cx.createRadialGradient(X + 32, Y + 32, 2, X + 32, Y + 32, 32);
      g.addColorStop(0, 'rgba(255,170,70,' + glow + ')'); g.addColorStop(1, 'rgba(255,120,40,0)');
      cx.fillStyle = g; cx.fillRect(X, Y, T, T);
      cx.fillStyle = '#9a8a76';
      cx.fillRect(X + 12, Y + 40, 40, 8); cx.fillRect(X + 18, Y + 32, 28, 8);
      cx.fillStyle = '#ffb35e';
      cx.beginPath(); cx.moveTo(X + 32, Y + 8); cx.lineTo(X + 39, Y + 30);
      cx.lineTo(X + 25, Y + 30); cx.closePath(); cx.fill();
      cx.fillStyle = '#fff0c0';
      cx.beginPath(); cx.arc(X + 32, Y + 24, 4.5, 0, 6.29); cx.fill();
    }
    cx.strokeStyle = 'rgba(12,9,6,.4)'; cx.lineWidth = 1;
    cx.strokeRect(X + 0.5, Y + 0.5, T - 1, T - 1);
  }

  function drawHighlights(s) {
    const pulse = 0.5 + Math.sin(time * 4) * 0.14;
    for (const t of s.moveTiles.values()) {
      cx.fillStyle = 'rgba(70,160,255,' + (0.34 * pulse + 0.16) + ')';
      cx.fillRect(px(t.x) + 2, py(t.y) + 2, T - 4, T - 4);
      cx.fillStyle = 'rgba(220,240,255,.92)';
      cx.font = 'bold 13px Georgia'; cx.textAlign = 'right';
      if (t.cost > 0) cx.fillText(String(t.cost), px(t.x) + T - 6, py(t.y) + T - 6);
    }
    for (const k of s.attackTiles) {
      const [x, y] = k.split(',').map(Number);
      const alsoMove = s.moveTiles.has(k);
      cx.fillStyle = 'rgba(255,64,48,' + (alsoMove ? 0.16 : 0.34 * pulse + 0.16) + ')';
      cx.fillRect(px(x) + 2, py(y) + 2, T - 4, T - 4);
      cx.strokeStyle = 'rgba(255,110,90,' + (alsoMove ? 0.45 : 0.9) + ')'; cx.lineWidth = alsoMove ? 1.2 : 2;
      cx.strokeRect(px(x) + 3.5, py(y) + 3.5, T - 7, T - 7);
      const occ = EF.unitAt(x, y);
      if (occ && s.selected && occ.side !== s.selected.side) {
        /* target reticle on every foe inside the attack ring */
        const cxp = px(x) + T / 2, cyp = py(y) + T / 2, rr = 25 + Math.sin(time * 5) * 2;
        cx.strokeStyle = '#ff5a4e'; cx.lineWidth = 2.6;
        for (const [sx, sy] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
          cx.beginPath();
          cx.moveTo(cxp + sx * rr, cyp + sy * rr - sy * 11);
          cx.lineTo(cxp + sx * rr, cyp + sy * rr);
          cx.lineTo(cxp + sx * rr - sx * 11, cyp + sy * rr);
          cx.stroke();
        }
      }
    }
    /* Path preview to the hovered destination. */
    if (s.hover && s.moveTiles.has(s.hover.x + ',' + s.hover.y)) {
      const path = s.moveTiles.get(s.hover.x + ',' + s.hover.y).path;
      cx.strokeStyle = 'rgba(255,230,160,.95)'; cx.lineWidth = 4; cx.lineJoin = 'round';
      cx.beginPath();
      path.forEach((p, i) => {
        const cxp = px(p.x) + T / 2, cyp = py(p.y) + T / 2;
        if (i === 0) cx.moveTo(cxp, cyp); else cx.lineTo(cxp, cyp);
      });
      cx.stroke();
      const last = path[path.length - 1];
      cx.fillStyle = '#ffe6a0';
      cx.beginPath(); cx.arc(px(last.x) + T / 2, py(last.y) + T / 2, 6, 0, 6.29); cx.fill();
    }
  }

  /* A drawn figure per class: cloak, head, and a signature weapon. */
  function drawFigure(u, X, Y) {
    const bob = Math.sin(time * 2.4 + u.bobSeed) * 1.6;
    const cxp = X + T / 2, baseY = Y + 52 + bob * 0.3, f = u.facing;
    cx.fillStyle = 'rgba(0,0,0,.38)';
    cx.beginPath(); cx.ellipse(cxp, Y + 55, 17, 5.5, 0, 0, 6.29); cx.fill();
    /* cloak / robe */
    const grad = cx.createLinearGradient(X, Y + 14, X, Y + 56);
    grad.addColorStop(0, u.color); grad.addColorStop(1, shade(u.color, -55));
    cx.fillStyle = grad;
    cx.beginPath();
    cx.moveTo(cxp - 14, baseY); cx.quadraticCurveTo(cxp - 15, Y + 26 + bob, cxp - 6, Y + 22 + bob);
    cx.lineTo(cxp + 6, Y + 22 + bob); cx.quadraticCurveTo(cxp + 15, Y + 26 + bob, cxp + 14, baseY);
    cx.quadraticCurveTo(cxp, baseY + 4, cxp - 14, baseY);
    cx.closePath(); cx.fill();
    cx.strokeStyle = 'rgba(20,12,6,.65)'; cx.lineWidth = 1.6; cx.stroke();
    /* belt + chest emblem */
    cx.fillStyle = 'rgba(30,20,12,.8)'; cx.fillRect(cxp - 10, Y + 38 + bob, 20, 4);
    cx.fillStyle = '#fff3d0'; cx.font = 'bold 13px Georgia'; cx.textAlign = 'center';
    cx.fillText(u.glyph, cxp, Y + 36 + bob);
    /* head */
    cx.fillStyle = u.side === 'hero' ? '#f0c8a0' : '#c9b8a4';
    cx.beginPath(); cx.arc(cxp, Y + 15 + bob, 8.5, 0, 6.29); cx.fill();
    cx.strokeStyle = 'rgba(20,12,6,.5)'; cx.lineWidth = 1.2; cx.stroke();
    /* helm / hood / crown by class */
    cx.fillStyle = shade(u.color, -25);
    if (u.cls.includes('Knight') || u.cls.includes('Warden') || u.cls.includes('Warlord')) {
      cx.beginPath(); cx.arc(cxp, Y + 14 + bob, 9.5, Math.PI, 0); cx.fill();
      cx.fillRect(cxp - 9.5, Y + 13 + bob, 19, 3.5);
      cx.fillStyle = '#ffd75e'; cx.fillRect(cxp - 1.5, Y + 2 + bob, 3, 6);
    } else if (u.cls.includes('Rogue') || u.cls.includes('Cultist') || u.cls.includes('Cleric')) {
      cx.beginPath(); cx.moveTo(cxp - 10, Y + 20 + bob); cx.quadraticCurveTo(cxp, Y - 2 + bob, cxp + 10, Y + 20 + bob);
      cx.quadraticCurveTo(cxp, Y + 12 + bob, cxp - 10, Y + 20 + bob); cx.fill();
    } else {
      cx.beginPath(); cx.arc(cxp, Y + 13 + bob, 9, Math.PI * 1.05, Math.PI * 1.95); cx.fill();
    }
    /* eyes */
    cx.fillStyle = u.side === 'hero' ? '#2a1c10' : '#ff4a3a';
    cx.fillRect(cxp + f * 3 - 1, Y + 14 + bob, 2.2, 2.6);
    drawWeapon(u, cxp, Y, f, bob);
    if (u.flash > 0) {
      cx.fillStyle = 'rgba(255,255,255,' + (u.flash * 0.65) + ')';
      cx.beginPath(); cx.arc(cxp, Y + 32, 21, 0, 6.29); cx.fill();
    }
    if (u.shield > 0) {
      cx.strokeStyle = 'rgba(127,208,255,.85)'; cx.lineWidth = 2.4;
      cx.beginPath(); cx.arc(cxp, Y + 32, 24 + Math.sin(time * 3) * 1.5, 0, 6.29); cx.stroke();
    }
  }

  function drawWeapon(u, cxp, Y, f, bob) {
    const hx = cxp + f * 13, hy = Y + 34 + bob;
    cx.lineCap = 'round';
    if (u.cls.includes('Archer') || u.cls.includes('Spitter')) {
      cx.strokeStyle = '#7a5230'; cx.lineWidth = 3;
      cx.beginPath(); cx.arc(hx, hy - 6, 15, -1.25 * f + (f < 0 ? Math.PI : 0), 1.25 * f + (f < 0 ? Math.PI : 0), f < 0);
      cx.stroke();
      cx.strokeStyle = 'rgba(240,240,220,.8)'; cx.lineWidth = 1.2;
      cx.beginPath(); cx.moveTo(hx + f * 5, hy - 20); cx.lineTo(hx + f * 5, hy + 8); cx.stroke();
    } else if (u.cls.includes('Mage') || u.cls.includes('Cleric') || u.cls.includes('Cultist')) {
      cx.strokeStyle = '#6a4a2c'; cx.lineWidth = 3.4;
      cx.beginPath(); cx.moveTo(hx, hy + 16); cx.lineTo(hx + f * 3, hy - 24); cx.stroke();
      const glow = 0.6 + Math.sin(time * 4 + u.bobSeed) * 0.3;
      cx.fillStyle = u.color; cx.globalAlpha = glow;
      cx.beginPath(); cx.arc(hx + f * 3, hy - 27, 5.5, 0, 6.29); cx.fill();
      cx.globalAlpha = 1; cx.fillStyle = '#fff6da';
      cx.beginPath(); cx.arc(hx + f * 3, hy - 27, 2.2, 0, 6.29); cx.fill();
    } else if (u.cls.includes('Lancer')) {
      cx.strokeStyle = '#8a6a42'; cx.lineWidth = 3.4;
      cx.beginPath(); cx.moveTo(hx - f * 8, hy + 14); cx.lineTo(hx + f * 16, hy - 26); cx.stroke();
      cx.fillStyle = '#dfe6ee';
      cx.beginPath(); cx.moveTo(hx + f * 16, hy - 26); cx.lineTo(hx + f * 11, hy - 18);
      cx.lineTo(hx + f * 19, hy - 17); cx.closePath(); cx.fill();
      cx.fillStyle = '#c94f2e'; cx.fillRect(hx + f * 12, hy - 20, f * 8, 4);
    } else if (u.cls.includes('Rogue')) {
      cx.strokeStyle = '#dfe6ee'; cx.lineWidth = 3;
      cx.beginPath(); cx.moveTo(hx, hy); cx.lineTo(hx + f * 13, hy - 8); cx.stroke();
      cx.strokeStyle = '#4a3520'; cx.lineWidth = 4;
      cx.beginPath(); cx.moveTo(hx - f * 4, hy + 2); cx.lineTo(hx, hy); cx.stroke();
    } else { /* sword + shield */
      cx.strokeStyle = '#e8eef6'; cx.lineWidth = 3.6;
      cx.beginPath(); cx.moveTo(hx, hy); cx.lineTo(hx + f * 12, hy - 17); cx.stroke();
      cx.strokeStyle = '#c9a24a'; cx.lineWidth = 3;
      cx.beginPath(); cx.moveTo(hx - f * 3, hy - 4); cx.lineTo(hx + f * 5, hy + 2); cx.stroke();
      cx.fillStyle = shade(u.color, -30);
      cx.beginPath();
      cx.moveTo(cxp - f * 16, Y + 26 + bob); cx.lineTo(cxp - f * 6, Y + 26 + bob);
      cx.lineTo(cxp - f * 7, Y + 42 + bob); cx.quadraticCurveTo(cxp - f * 11, Y + 48 + bob, cxp - f * 15, Y + 42 + bob);
      cx.closePath(); cx.fill();
      cx.strokeStyle = 'rgba(255,215,94,.8)'; cx.lineWidth = 1.4; cx.stroke();
    }
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (n >> 16) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function drawUnit(u, s) {
    const X = px(u.px + u.lungeX), Y = py(u.py + u.lungeY);
    const active = EF.activeUnit() === u && !s.over;
    if (active) {
      const r = 26 + Math.sin(time * 4.5) * 2.5;
      cx.strokeStyle = u.side === 'hero' ? '#ffd75e' : '#ff5a4e'; cx.lineWidth = 3;
      cx.beginPath(); cx.ellipse(X + T / 2, Y + 54, r, r * 0.34, 0, 0, 6.29); cx.stroke();
      cx.fillStyle = u.side === 'hero' ? '#ffd75e' : '#ff5a4e';
      const ay = Y - 4 + Math.sin(time * 5) * 3;
      cx.beginPath(); cx.moveTo(X + T / 2 - 7, ay); cx.lineTo(X + T / 2 + 7, ay);
      cx.lineTo(X + T / 2, ay + 9); cx.closePath(); cx.fill();
    }
    if (s.selected === u) {
      cx.strokeStyle = '#57b7ff'; cx.lineWidth = 3;
      cx.strokeRect(px(u.x) + 3.5, py(u.y) + 3.5, T - 7, T - 7);
    }
    drawFigure(u, X, Y);
    /* name + level plate */
    cx.font = 'bold 11.5px Georgia'; cx.textAlign = 'center';
    const label = u.name + ' Lv' + u.level;
    const w = cx.measureText(label).width + 10;
    cx.fillStyle = u.side === 'hero' ? 'rgba(24,40,20,.88)' : 'rgba(48,18,14,.88)';
    roundRect(X + T / 2 - w / 2, Y - 1, w, 15, 4); cx.fill();
    cx.fillStyle = u.side === 'hero' ? '#c9f0b8' : '#ffc4b0';
    cx.fillText(label, X + T / 2, Y + 10.5);
    /* HP bar with numbers */
    const bw = 52, bx = X + T / 2 - bw / 2, by = Y + 57;
    cx.fillStyle = 'rgba(10,8,6,.9)'; cx.fillRect(bx - 1, by - 1, bw + 2, 9);
    const frac = Math.max(0, u.hp / u.maxHp);
    cx.fillStyle = frac > 0.5 ? '#62c94e' : frac > 0.25 ? '#e8b93e' : '#e84a3a';
    cx.fillRect(bx, by, bw * frac, 7);
    if (u.shield > 0) { cx.fillStyle = '#7fd0ff'; cx.fillRect(bx, by, Math.min(bw, u.shield * 1.6), 3); }
    cx.font = 'bold 10.5px Georgia'; cx.fillStyle = '#fff';
    cx.strokeStyle = 'rgba(0,0,0,.85)'; cx.lineWidth = 3;
    const hpText = u.hp + '/' + u.maxHp;
    cx.strokeText(hpText, X + T / 2, by + 7); cx.fillText(hpText, X + T / 2, by + 7);
    /* status pips */
    let pip = 0;
    for (const k of Object.keys(u.status)) {
      if (!u.status[k]) continue;
      cx.fillStyle = EF.STATUS_INFO[k].color;
      cx.beginPath(); cx.arc(X + 8 + pip * 13, Y + 20, 6, 0, 6.29); cx.fill();
      cx.fillStyle = '#14100c'; cx.font = 'bold 9px Georgia';
      cx.fillText(k[0].toUpperCase() + u.status[k], X + 8 + pip * 13, Y + 23.5);
      pip++;
    }
    if (u.acted && !active) { cx.fillStyle = 'rgba(10,8,6,.34)'; cx.fillRect(px(u.x), py(u.y), T, T); }
  }

  function roundRect(x, y, w, h, r) {
    cx.beginPath();
    cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r);
    cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath();
  }

  function draw(dt) {
    const s = EF.state;
    if (!s || !cx) return;
    time += dt;
    cx.clearRect(0, 0, cv.width, cv.height);
    cx.fillStyle = '#14100c'; cx.fillRect(0, 0, cv.width, cv.height);
    for (let y = 0; y < EF.ROWS; y++)
      for (let x = 0; x < EF.COLS; x++) drawTerrain(x, y, s.map.rows[y][x]);
    drawHighlights(s);
    /* hover + keyboard cursor */
    if (s.hover && EF.inBounds(s.hover.x, s.hover.y)) {
      cx.strokeStyle = 'rgba(255,240,200,.9)'; cx.lineWidth = 2.4;
      cx.strokeRect(px(s.hover.x) + 2.5, py(s.hover.y) + 2.5, T - 5, T - 5);
    }
    if (s.cursorVisible) {
      cx.strokeStyle = '#ffd75e'; cx.lineWidth = 2.6; cx.setLineDash([7, 5]);
      cx.strokeRect(px(s.cursor.x) + 5.5, py(s.cursor.y) + 5.5, T - 11, T - 11);
      cx.setLineDash([]);
    }
    const sorted = s.units.filter(u => u.alive).sort((a, b) => a.py - b.py);
    sorted.forEach(u => drawUnit(u, s));
    /* particles */
    for (const p of s.particles) {
      cx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      cx.fillStyle = p.color;
      cx.beginPath(); cx.arc(px(p.x), py(p.y), p.r, 0, 6.29); cx.fill();
    }
    cx.globalAlpha = 1;
    /* floating numbers */
    cx.textAlign = 'center';
    for (const fl of s.floaters) {
      const rise = fl.t * 34, a = Math.max(0, 1 - fl.t / fl.life);
      cx.globalAlpha = a;
      cx.font = 'bold ' + (fl.big ? 25 : 18) + 'px Georgia';
      cx.strokeStyle = 'rgba(0,0,0,.9)'; cx.lineWidth = 4.5;
      const fx = px(fl.x) + T / 2, fy = py(fl.y) + 26 - rise;
      cx.strokeText(fl.text, fx, fy);
      cx.fillStyle = fl.color; cx.fillText(fl.text, fx, fy);
    }
    cx.globalAlpha = 1;
    /* drifting embers over the whole field */
    cx.fillStyle = 'rgba(255,170,80,.55)';
    for (let i = 0; i < 26; i++) {
      const ex = (tileRand(i, 7, 3) * 840 + time * (9 + i % 5 * 3)) % 848;
      const ey = 576 - ((tileRand(i, 9, 4) * 576 + time * (14 + i % 4 * 5)) % 576);
      cx.beginPath(); cx.arc(ex, ey, 1.4 + (i % 3) * 0.7, 0, 6.29); cx.fill();
    }
    /* vignette */
    const vg = cx.createRadialGradient(424, 288, 300, 424, 288, 620);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.42)');
    cx.fillStyle = vg; cx.fillRect(0, 0, cv.width, cv.height);
  }

  return { init, draw, tileFromEvent(e) {
    const r = cv.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left - OX) / T);
    const y = Math.floor((e.clientY - r.top) / T);
    return EF.inBounds(x, y) ? { x, y } : null;
  } };
})();
