(function (root) {
  'use strict';

  const MG = (root.MarioGame = root.MarioGame || {});
  const S = MG.RENDER_SCALE || 3;
  const INK = '#2e1b12';

  function makeCanvas(w, h) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  function makeScaled(lw, lh, drawFn, flipX) {
    const c = makeCanvas(lw * S, lh * S);
    if (!c) return null;
    c._lw = lw;
    c._lh = lh;
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.scale(S, S);
    if (flipX) {
      ctx.translate(lw, 0);
      ctx.scale(-1, 1);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    drawFn(ctx, lw, lh);
    ctx.restore();
    return c;
  }

  function makePair(lw, lh, drawFn) {
    return {
      r: makeScaled(lw, lh, drawFn, false),
      l: makeScaled(lw, lh, drawFn, true),
    };
  }

  function rrect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawEllipse(ctx, cx, cy, rx, ry, rot) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, rot || 0, 0, Math.PI * 2);
  }

  // Hand-painted subtle paper grain specks for rich organic texture
  function paintSpecks(ctx, seed, count, w, h, color, maxR) {
    ctx.save();
    ctx.fillStyle = color;
    let st = seed;
    const rand = () => {
      st = (st * 16807) % 2147483647;
      return (st - 1) / 2147483646;
    };
    for (let i = 0; i < count; i++) {
      ctx.globalAlpha = 0.08 + rand() * 0.14;
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 0.35 + rand() * (maxR || 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Palettes
  const PAL_SMALL = {
    capTop: '#ff6d52',
    capMid: '#e03a28',
    capDeep: '#a61f16',
    shirt: '#e33b28',
    shirtDeep: '#a82217',
    overallTop: '#4c88f5',
    overallMid: '#2c5ec4',
    overallDeep: '#1a387a',
    skinTop: '#ffe0bd',
    skinMid: '#f7b988',
    skinDeep: '#d98f60',
    hair: '#5c3317',
    bootTop: '#874c24',
    bootDeep: '#4a250e',
    btn: '#ffe169',
    glove: '#fffaf0',
    gloveShade: '#d9d3c7',
    eye: '#1c2438',
    cheek: '#f58478',
  };

  const PAL_FIRE = {
    capTop: '#ffffff',
    capMid: '#f5efe6',
    capDeep: '#d4cabd',
    shirt: '#e83d28',
    shirtDeep: '#a61e12',
    overallTop: '#fffaf0',
    overallMid: '#ede4d5',
    overallDeep: '#bfb3a1',
    skinTop: '#ffe0bd',
    skinMid: '#f7b988',
    skinDeep: '#d98f60',
    hair: '#5c3317',
    bootTop: '#a83d22',
    bootDeep: '#5e1d0e',
    btn: '#ffcf40',
    glove: '#fff6d6',
    gloveShade: '#e3c898',
    eye: '#1c2438',
    cheek: '#f58478',
  };

  const PAL_STAR_1 = Object.assign({}, PAL_SMALL, {
    capTop: '#fff59c',
    capMid: '#ffd026',
    capDeep: '#d98300',
    shirt: '#ff7d38',
    shirtDeep: '#c73a10',
    overallTop: '#fff3a8',
    overallMid: '#f5a623',
    overallDeep: '#b35c00',
    btn: '#ffffff',
  });

  const PAL_STAR_2 = Object.assign({}, PAL_SMALL, {
    capTop: '#c4ffe2',
    capMid: '#36d990',
    capDeep: '#12855c',
    shirt: '#5cd9ff',
    shirtDeep: '#1c7db8',
    overallTop: '#96ffcf',
    overallMid: '#24b87d',
    overallDeep: '#0d6347',
    btn: '#fff8ad',
  });

  // Hand-painted articulated hero renderer (generous padded offscreen canvas so no pose clips)
  function drawHero(ctx, w, h, pal, pose, isBig) {
    // Ground baseline is flush at bottom (0.5px allowance for outer ink stroke)
    const sc = isBig ? 1.0 : 0.62;
    const cx = w * 0.5;
    const footY = h - 0.5;

    // Pose kinematics
    let bodyTilt = 0;
    let bobY = 0;
    let lLeg = { x: -2.4, y: 0, rot: 0 };
    let rLeg = { x: 2.4, y: 0, rot: 0 };
    let lArm = { x: -4.2, y: -11.5, rot: 0.35 };
    let rArm = { x: 4.1, y: -11.5, rot: -0.35 };
    let headOffsetY = 0;
    let headTilt = 0;

    if (pose === 'run1') {
      bobY = -1.2;
      bodyTilt = 0.08;
      lLeg = { x: -4.2, y: -1.4, rot: 0.5 };
      rLeg = { x: 4.0, y: -0.3, rot: -0.55 };
      lArm = { x: -4.4, y: -11.4, rot: -0.5 };
      rArm = { x: 4.8, y: -12.6, rot: 0.85 };
    } else if (pose === 'run2') {
      bobY = -0.2;
      bodyTilt = 0.06;
      lLeg = { x: -1.2, y: 0, rot: 0.1 };
      rLeg = { x: 1.4, y: -0.8, rot: -0.15 };
      lArm = { x: -4.0, y: -11.2, rot: 0.1 };
      rArm = { x: 4.0, y: -11.2, rot: -0.1 };
    } else if (pose === 'run3') {
      bobY = -1.3;
      bodyTilt = 0.09;
      lLeg = { x: 3.6, y: -1.0, rot: -0.55 };
      rLeg = { x: -3.8, y: -0.6, rot: 0.55 };
      lArm = { x: -4.6, y: -12.4, rot: 0.85 };
      rArm = { x: 4.6, y: -11.0, rot: -0.6 };
    } else if (pose === 'jump') {
      bobY = -1.0;
      bodyTilt = -0.05;
      lLeg = { x: -3.6, y: -1.5, rot: 0.55 };
      rLeg = { x: 3.8, y: -3.2, rot: -0.45 };
      lArm = { x: -4.8, y: -11.8, rot: 0.75 };
      rArm = { x: 4.2, y: -18.5, rot: -1.95 };
    } else if (pose === 'skid') {
      bodyTilt = -0.18;
      headTilt = 0.08;
      lLeg = { x: -3.4, y: 0, rot: 0.2 };
      rLeg = { x: 3.8, y: -0.2, rot: -0.35 };
      lArm = { x: -5.2, y: -12.8, rot: 1.05 };
      rArm = { x: 5.0, y: -13.2, rot: -0.95 };
    } else if (pose === 'crouch') {
      bobY = 3.0;
      bodyTilt = 0.16;
      headOffsetY = 3.2;
      lLeg = { x: -2.9, y: -3.2, rot: 0.18 };
      rLeg = { x: 2.9, y: -3.2, rot: -0.18 };
      lArm = { x: -4.2, y: -9.8, rot: 0.5 };
      rArm = { x: 4.0, y: -9.6, rot: -0.5 };
    } else if (pose === 'climb1') {
      bobY = -0.6;
      lLeg = { x: -2.8, y: -1.4, rot: 0.35 };
      rLeg = { x: 2.8, y: -0.2, rot: -0.1 };
      lArm = { x: -3.8, y: -13.5, rot: -0.5 };
      rArm = { x: 4.8, y: -16.2, rot: -1.35 };
    } else if (pose === 'climb2') {
      bobY = -0.2;
      lLeg = { x: -2.6, y: -0.2, rot: 0.1 };
      rLeg = { x: 2.8, y: -1.8, rot: -0.35 };
      lArm = { x: -3.8, y: -16.0, rot: -1.1 };
      rArm = { x: 4.8, y: -13.4, rot: -0.65 };
    } else if (pose === 'die') {
      bobY = -2.2;
      lLeg = { x: -3.6, y: -1.8, rot: 0.5 };
      rLeg = { x: 3.6, y: -1.8, rot: -0.5 };
      lArm = { x: -5.4, y: -14.8, rot: 1.5 };
      rArm = { x: 5.4, y: -14.8, rot: -1.5 };
    }

    ctx.save();
    ctx.translate(cx, footY + bobY * sc);
    ctx.scale(sc, isBig ? 1.0 : 0.61);

    const drawBoot = (x, y, rot) => {
      ctx.save();
      ctx.translate(x, y - 2.3);
      ctx.rotate(rot);
      const grad = ctx.createLinearGradient(0, -2.5, 0, 2.5);
      grad.addColorStop(0, pal.bootTop);
      grad.addColorStop(1, pal.bootDeep);
      ctx.fillStyle = grad;
      drawEllipse(ctx, 0.5, 0.3, 3.1, 2.2, 0);
      ctx.fill();
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // toe highlight
      ctx.fillStyle = 'rgba(255,245,220,0.32)';
      drawEllipse(ctx, 1.4, -0.5, 1.1, 0.6, -0.2);
      ctx.fill();
      ctx.restore();
    };

    const drawGlovedArm = (x, y, rot, isFront) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      // Sleeve
      ctx.fillStyle = isFront ? pal.shirt : pal.shirtDeep;
      rrect(ctx, -1.9, -1.4, 3.8, 5.2, 1.8);
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
      // Glove
      const gGrad = ctx.createRadialGradient(-0.5, 4.1, 0.2, 0, 4.8, 2.6);
      gGrad.addColorStop(0, pal.glove);
      gGrad.addColorStop(1, pal.gloveShade);
      ctx.fillStyle = gGrad;
      drawEllipse(ctx, 0, 4.8, 2.3, 2.1, 0);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    };

    // Back arm & back leg
    drawGlovedArm(lArm.x, lArm.y, lArm.rot, false);
    // Back pants leg
    ctx.save();
    ctx.translate(lLeg.x, lLeg.y - 4.5);
    ctx.rotate(lLeg.rot * 0.6);
    ctx.fillStyle = pal.overallDeep;
    rrect(ctx, -2.2, -2.5, 4.4, 5.5, 2.0);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
    drawBoot(lLeg.x, lLeg.y, lLeg.rot);

    // Front pants leg
    ctx.save();
    ctx.translate(rLeg.x, rLeg.y - 4.5);
    ctx.rotate(rLeg.rot * 0.6);
    const legGrad = ctx.createLinearGradient(-2, -2, 2, 3);
    legGrad.addColorStop(0, pal.overallTop);
    legGrad.addColorStop(1, pal.overallMid);
    ctx.fillStyle = legGrad;
    rrect(ctx, -2.2, -2.5, 4.4, 5.5, 2.0);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
    drawBoot(rLeg.x, rLeg.y, rLeg.rot);

    // Torso
    ctx.save();
    ctx.translate(0, -10.5);
    ctx.rotate(bodyTilt);

    // Shirt base
    const sGrad = ctx.createLinearGradient(-5, -4, 5, 4);
    sGrad.addColorStop(0, pal.shirt);
    sGrad.addColorStop(1, pal.shirtDeep);
    ctx.fillStyle = sGrad;
    drawEllipse(ctx, 0, -0.5, 5.2, 5.0, 0);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Overalls belly
    const oGrad = ctx.createLinearGradient(-4, -3, 4, 6);
    oGrad.addColorStop(0, pal.overallTop);
    oGrad.addColorStop(0.55, pal.overallMid);
    oGrad.addColorStop(1, pal.overallDeep);
    ctx.fillStyle = oGrad;
    rrect(ctx, -4.4, -1.0, 8.8, 7.2, 3.3);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Overalls straps
    ctx.fillStyle = pal.overallTop;
    rrect(ctx, -3.5, -4.2, 2.0, 4.4, 0.8);
    ctx.fill();
    ctx.stroke();
    rrect(ctx, 1.5, -4.2, 2.0, 4.4, 0.8);
    ctx.fill();
    ctx.stroke();

    // Brass buttons with shine
    [-2.5, 2.5].forEach((bx) => {
      ctx.fillStyle = pal.btn;
      ctx.beginPath();
      ctx.arc(bx, -0.2, 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.55;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(bx - 0.35, -0.55, 0.35, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    // Head
    ctx.save();
    ctx.translate(0, -19.2 + headOffsetY);
    ctx.rotate(bodyTilt * 0.6 + headTilt);

    // Back hair / ear
    ctx.fillStyle = pal.hair;
    drawEllipse(ctx, -4.6, 1.8, 2.0, 2.6, 0.2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Face sphere
    const fGrad = ctx.createRadialGradient(-1.5, -1.5, 1.0, 0, 1, 7.0);
    fGrad.addColorStop(0, pal.skinTop);
    fGrad.addColorStop(0.7, pal.skinMid);
    fGrad.addColorStop(1, pal.skinDeep);
    ctx.fillStyle = fGrad;
    drawEllipse(ctx, 0.2, 1.4, 5.7, 5.0, 0);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Rosy ear
    ctx.fillStyle = pal.skinMid;
    drawEllipse(ctx, -4.2, 1.8, 1.5, 1.9, -0.1);
    ctx.fill();
    ctx.stroke();

    // Cheek blush
    ctx.fillStyle = pal.cheek;
    ctx.globalAlpha = 0.36;
    drawEllipse(ctx, 1.4, 2.9, 1.5, 0.9, 0);
    ctx.fill();
    ctx.globalAlpha = 1;

    // Hair tuft sideburn
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(-4.0, -1.2);
    ctx.quadraticCurveTo(-2.5, 1.0, -2.2, 2.8);
    ctx.lineTo(-3.6, 2.6);
    ctx.quadraticCurveTo(-4.4, 0.8, -4.4, -1.2);
    ctx.closePath();
    ctx.fill();

    // Eye (expressive vertical oval)
    if (pose === 'die') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.moveTo(1.2, -0.5);
      ctx.lineTo(2.9, 1.2);
      ctx.moveTo(2.9, -0.5);
      ctx.lineTo(1.2, 1.2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff';
      drawEllipse(ctx, 2.0, 0.4, 1.45, 2.0, 0);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.55;
      ctx.stroke();
      ctx.fillStyle = pal.eye;
      drawEllipse(ctx, 2.35, 0.45, 0.9, 1.4, 0);
      ctx.fill();
      // Eye sparkle
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(2.05, -0.25, 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eyebrow
    ctx.strokeStyle = pal.hair;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(0.8, -1.9);
    ctx.quadraticCurveTo(2.1, -2.4, 3.4, -1.7);
    ctx.stroke();

    // Nose (rounded storybook knob)
    const nGrad = ctx.createRadialGradient(4.6, 1.2, 0.3, 5.1, 1.8, 2.5);
    nGrad.addColorStop(0, pal.skinTop);
    nGrad.addColorStop(1, pal.skinDeep);
    ctx.fillStyle = nGrad;
    drawEllipse(ctx, 5.0, 1.9, 2.3, 1.9, 0.1);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.78;
    ctx.stroke();

    // Classic lush scalloped mustache
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(0.8, 3.3);
    ctx.quadraticCurveTo(1.8, 4.9, 3.2, 4.4);
    ctx.quadraticCurveTo(4.3, 5.0, 5.3, 4.0);
    ctx.quadraticCurveTo(5.8, 3.2, 4.6, 2.9);
    ctx.quadraticCurveTo(2.8, 2.6, 0.8, 3.3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // Hand-painted cap crown
    const cGrad = ctx.createRadialGradient(-1.5, -5.8, 1.2, 0, -2.5, 8.2);
    cGrad.addColorStop(0, pal.capTop);
    cGrad.addColorStop(0.6, pal.capMid);
    cGrad.addColorStop(1, pal.capDeep);
    ctx.fillStyle = cGrad;
    ctx.beginPath();
    ctx.moveTo(-6.2, -1.4);
    ctx.quadraticCurveTo(-6.0, -7.2, 0.2, -7.4);
    ctx.quadraticCurveTo(5.5, -7.2, 5.5, -2.0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Cap front badge (subtle star emblem for original charm)
    ctx.fillStyle = '#ffffff';
    drawEllipse(ctx, 1.8, -4.6, 1.9, 1.75, 0);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.5;
    ctx.stroke();
    ctx.fillStyle = pal.capMid;
    ctx.beginPath();
    ctx.arc(1.8, -4.6, 0.9, 0, Math.PI * 2);
    ctx.fill();

    // Cap brim
    const bGrad = ctx.createLinearGradient(0, -2.8, 7.6, -1.0);
    bGrad.addColorStop(0, pal.capMid);
    bGrad.addColorStop(1, pal.capDeep);
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.moveTo(-1.0, -2.2);
    ctx.quadraticCurveTo(4.0, -3.5, 7.6, -1.6);
    ctx.quadraticCurveTo(6.2, -0.4, 0.2, -1.1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Soft top rim highlight on cap
    ctx.fillStyle = 'rgba(255,255,245,0.42)';
    drawEllipse(ctx, -1.8, -5.2, 2.2, 0.9, -0.35);
    ctx.fill();
    ctx.restore();

    // Front gloved arm
    drawGlovedArm(rArm.x, rArm.y, rArm.rot, true);
    ctx.restore();
  }

  function buildHeroSet(pal, isBig) {
    // Extra horizontal/top padding prevents clipping outstretched hands/hats during skid, jump, climb, die
    const lw = isBig ? 24 : 20;
    const lh = isBig ? 34 : 20;
    const poses = isBig
      ? ['idle', 'run1', 'run2', 'run3', 'skid', 'jump', 'crouch', 'climb1', 'climb2']
      : ['idle', 'run1', 'run2', 'run3', 'skid', 'jump', 'climb1', 'climb2', 'die'];
    const out = {};
    for (let i = 0; i < poses.length; i++) {
      const pose = poses[i];
      out[pose] = makePair(lw, lh, (ctx, w, h) => drawHero(ctx, w, h, pal, pose, isBig));
    }
    return out;
  }

  // Hand-painted Goomba (chestnut forest cap)
  function drawGoomba(ctx, w, h, frame) {
    const flat = frame === 2;
    ctx.save();
    if (flat) {
      ctx.translate(w * 0.5, h);
      ctx.scale(1.16, 0.45);
      ctx.translate(-w * 0.5, -h);
    }

    const lFootX = frame === 0 ? 4.4 : 5.2;
    const rFootX = frame === 0 ? 11.4 : 10.6;
    const lFootY = frame === 0 ? 13.7 : 13.1;
    const rFootY = frame === 0 ? 13.1 : 13.7;

    // Feet
    const drawFoot = (fx, fy) => {
      const fg = ctx.createRadialGradient(fx - 0.5, fy - 0.5, 0.4, fx, fy, 2.8);
      fg.addColorStop(0, '#5e3c26');
      fg.addColorStop(1, '#2d1a0f');
      ctx.fillStyle = fg;
      drawEllipse(ctx, fx, fy, 2.6, 1.75, 0);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.75;
      ctx.stroke();
    };
    drawFoot(lFootX, lFootY);
    drawFoot(rFootX, rFootY);

    // Stem body
    const stemG = ctx.createLinearGradient(4, 9, 12, 14);
    stemG.addColorStop(0, '#fff0d6');
    stemG.addColorStop(1, '#d9b186');
    ctx.fillStyle = stemG;
    rrect(ctx, 4.4, 9.2, 7.2, 4.7, 2.1);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.75;
    ctx.stroke();

    // Chestnut mushroom cap
    const capG = ctx.createRadialGradient(6.0, 4.5, 1.2, 8.0, 7.2, 7.8);
    capG.addColorStop(0, '#e38742');
    capG.addColorStop(0.55, '#b85322');
    capG.addColorStop(1, '#732e10');
    ctx.fillStyle = capG;
    ctx.beginPath();
    ctx.moveTo(1.2, 9.2);
    ctx.quadraticCurveTo(1.0, 5.2, 5.2, 2.2);
    ctx.quadraticCurveTo(8.0, 0.7, 10.8, 2.2);
    ctx.quadraticCurveTo(15.0, 5.2, 14.8, 9.2);
    ctx.quadraticCurveTo(8.0, 11.1, 1.2, 9.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Sunlit highlight & speckles on cap
    ctx.fillStyle = 'rgba(255,235,205,0.34)';
    drawEllipse(ctx, 5.8, 3.8, 2.4, 1.1, -0.45);
    ctx.fill();
    ctx.fillStyle = 'rgba(92,32,12,0.35)';
    ctx.beginPath();
    ctx.arc(11.6, 5.2, 1.0, 0, Math.PI * 2);
    ctx.arc(10.0, 3.4, 0.65, 0, Math.PI * 2);
    ctx.fill();

    // Eyes & stern brows
    ctx.fillStyle = '#fffcf5';
    drawEllipse(ctx, 5.9, 7.4, 1.5, 1.9, 0);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.5;
    ctx.stroke();
    drawEllipse(ctx, 10.1, 7.4, 1.5, 1.9, 0);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1f1612';
    drawEllipse(ctx, 6.2, 7.6, 0.75, 1.15, 0);
    ctx.fill();
    drawEllipse(ctx, 9.8, 7.6, 0.75, 1.15, 0);
    ctx.fill();

    ctx.strokeStyle = '#2d160c';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(4.1, 5.5);
    ctx.lineTo(7.3, 6.6);
    ctx.moveTo(11.9, 5.5);
    ctx.lineTo(8.7, 6.6);
    ctx.stroke();

    // Tiny fangs
    ctx.fillStyle = '#fffcf5';
    ctx.beginPath();
    ctx.moveTo(5.6, 10.1);
    ctx.lineTo(6.2, 8.9);
    ctx.lineTo(6.8, 10.0);
    ctx.moveTo(9.2, 10.0);
    ctx.lineTo(9.8, 8.9);
    ctx.lineTo(10.4, 10.1);
    ctx.fill();

    ctx.restore();
  }

  // Hand-painted Koopa Troopa (16x24)
  function drawKoopa(ctx, w, h, step) {
    const legShift = step === 0 ? -1.4 : 1.4;
    // Back leg
    ctx.fillStyle = '#d6ab45';
    rrect(ctx, 5.0 - legShift, 18.8, 3.4, 4.4, 1.4);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.75;
    ctx.stroke();

    // Belly & neck
    const bG = ctx.createLinearGradient(5, 10, 12, 20);
    bG.addColorStop(0, '#fff4bf');
    bG.addColorStop(1, '#d9a84a');
    ctx.fillStyle = bG;
    drawEllipse(ctx, 9.2, 14.8, 3.8, 5.0, -0.2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.75;
    ctx.stroke();

    // Glossy green turtle shell
    const shG = ctx.createRadialGradient(5.2, 10.8, 1.0, 6.6, 13.5, 6.8);
    shG.addColorStop(0, '#7df07a');
    shG.addColorStop(0.55, '#29ad44');
    shG.addColorStop(1, '#125c23');
    ctx.fillStyle = shG;
    drawEllipse(ctx, 6.5, 13.5, 5.0, 5.8, 0.25);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Hex pattern highlight lines on shell
    ctx.strokeStyle = 'rgba(200,255,180,0.45)';
    ctx.lineWidth = 0.65;
    drawEllipse(ctx, 5.8, 12.6, 2.2, 2.8, 0.25);
    ctx.stroke();

    // White shell rim
    ctx.fillStyle = '#f5eedc';
    rrect(ctx, 2.5, 17.5, 8.6, 1.8, 0.9);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.65;
    ctx.stroke();

    // Front leg & cute shoe
    ctx.fillStyle = '#f5cc58';
    rrect(ctx, 8.0 + legShift * 0.7, 19.0, 3.8, 4.4, 1.6);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.75;
    ctx.stroke();

    // Head
    const hG = ctx.createRadialGradient(10.8, 4.4, 0.8, 11.4, 6.0, 4.2);
    hG.addColorStop(0, '#ffe88a');
    hG.addColorStop(1, '#e0a938');
    ctx.fillStyle = hG;
    drawEllipse(ctx, 11.4, 6.2, 3.5, 3.3, 0.12);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Eye
    ctx.fillStyle = '#ffffff';
    drawEllipse(ctx, 12.4, 5.4, 1.15, 1.55, 0);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.5;
    ctx.stroke();
    ctx.fillStyle = '#1d2430';
    drawEllipse(ctx, 12.7, 5.5, 0.55, 0.95, 0);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(12.5, 5.0, 0.28, 0, Math.PI * 2);
    ctx.fill();

    // Smile beak
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(11.6, 8.2);
    ctx.quadraticCurveTo(13.2, 8.6, 14.3, 7.6);
    ctx.stroke();
  }

  function drawShell(ctx, w, h, waking) {
    if (waking) {
      // Tiny peeking yellow feet
      ctx.fillStyle = '#f5cb56';
      drawEllipse(ctx, 3.6, 14.2, 1.9, 1.4, 0.2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.7;
      ctx.stroke();
      drawEllipse(ctx, 12.4, 14.2, 1.9, 1.4, -0.2);
      ctx.fill();
      ctx.stroke();
    }

    // Dome shell
    const shG = ctx.createRadialGradient(6.2, 6.0, 1.2, 8.0, 9.5, 7.8);
    shG.addColorStop(0, '#8ff582');
    shG.addColorStop(0.55, '#26a841');
    shG.addColorStop(1, '#115420');
    ctx.fillStyle = shG;
    ctx.beginPath();
    ctx.moveTo(1.5, 11.4);
    ctx.quadraticCurveTo(1.6, 3.5, 8.0, 3.2);
    ctx.quadraticCurveTo(14.4, 3.5, 14.5, 11.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Gloss highlight & hex panels
    ctx.fillStyle = 'rgba(235,255,220,0.45)';
    drawEllipse(ctx, 5.8, 5.8, 2.5, 1.1, -0.4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(12,68,26,0.45)';
    ctx.lineWidth = 0.7;
    drawEllipse(ctx, 8.0, 8.2, 2.8, 2.0, 0);
    ctx.stroke();

    // Cream rim & belly
    const rG = ctx.createLinearGradient(0, 11, 0, 15.6);
    rG.addColorStop(0, '#fffaf0');
    rG.addColorStop(1, '#d9c59c');
    ctx.fillStyle = rG;
    rrect(ctx, 1.3, 11.0, 13.4, 4.4, 2.1);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Hand-painted items
  function drawMushroom(ctx, w, h, isOneUp) {
    // Stem
    const stG = ctx.createLinearGradient(4.5, 9, 11.5, 15);
    stG.addColorStop(0, '#fff7e6');
    stG.addColorStop(1, '#e6c596');
    ctx.fillStyle = stG;
    rrect(ctx, 4.2, 8.6, 7.6, 6.8, 2.6);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#241812';
    drawEllipse(ctx, 6.3, 12.0, 0.7, 1.25, 0);
    ctx.fill();
    drawEllipse(ctx, 9.7, 12.0, 0.7, 1.25, 0);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(6.1, 11.5, 0.25, 0, Math.PI * 2);
    ctx.arc(9.5, 11.5, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Glossy dome cap
    const cg = ctx.createRadialGradient(5.8, 3.8, 1.0, 8.0, 6.4, 7.8);
    if (isOneUp) {
      cg.addColorStop(0, '#85ff91');
      cg.addColorStop(0.55, '#26b848');
      cg.addColorStop(1, '#106626');
    } else {
      cg.addColorStop(0, '#ff8066');
      cg.addColorStop(0.55, '#e03424');
      cg.addColorStop(1, '#8f160d');
    }
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(1.1, 9.6);
    ctx.quadraticCurveTo(0.8, 1.8, 8.0, 1.2);
    ctx.quadraticCurveTo(15.2, 1.8, 14.9, 9.6);
    ctx.quadraticCurveTo(8.0, 10.9, 1.1, 9.6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Cream spots
    ctx.fillStyle = '#fffcf5';
    drawEllipse(ctx, 8.0, 4.6, 2.2, 1.7, 0);
    ctx.fill();
    drawEllipse(ctx, 3.2, 7.0, 1.3, 1.7, 0.25);
    ctx.fill();
    drawEllipse(ctx, 12.8, 7.0, 1.3, 1.7, -0.25);
    ctx.fill();

    // Specular sheen
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    drawEllipse(ctx, 5.4, 3.0, 2.0, 0.8, -0.4);
    ctx.fill();
  }

  function drawFireFlower(ctx, w, h, frame) {
    // Stem & leaves
    ctx.strokeStyle = '#186b28';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(8, 9);
    ctx.lineTo(8, 14.4);
    ctx.stroke();
    ctx.strokeStyle = '#47d156';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const drawLeaf = (dir) => {
      ctx.save();
      ctx.translate(8, 13.0);
      ctx.scale(dir, 1);
      ctx.fillStyle = '#2ebf46';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(3.5, -2.5, 5.5, -0.2);
      ctx.quadraticCurveTo(3.0, 2.4, 0, 1.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.65;
      ctx.stroke();
      ctx.restore();
    };
    drawLeaf(-1);
    drawLeaf(1);

    // Outer petal color cycles
    const outerColors = ['#ff5126', '#ffaa1d', '#fff170', '#ff8033'];
    const innerColors = ['#ffd93d', '#fff7a8', '#ff5930', '#ffe35c'];
    const oc = outerColors[frame % 4];
    const ic = innerColors[frame % 4];

    // Blossom ellipse
    const g = ctx.createRadialGradient(7.2, 5.2, 1.0, 8.0, 6.2, 6.2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.42, ic);
    g.addColorStop(1, oc);
    ctx.fillStyle = g;
    drawEllipse(ctx, 8, 6.2, 6.2, 4.4, 0);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Inner bright face oval
    ctx.fillStyle = '#fff9d6';
    drawEllipse(ctx, 8, 6.2, 3.3, 2.1, 0);
    ctx.fill();
    // Cute eyes
    ctx.fillStyle = '#2e1b12';
    drawEllipse(ctx, 6.8, 6.2, 0.55, 1.0, 0);
    ctx.fill();
    drawEllipse(ctx, 9.2, 6.2, 0.55, 1.0, 0);
    ctx.fill();
  }

  function drawStar(ctx, w, h, frame) {
    const fills = ['#ffe347', '#fff29c', '#69ffb6', '#8ce0ff'];
    const shades = ['#e08900', '#ff8c26', '#1ba868', '#2c6fe0'];
    ctx.save();
    ctx.translate(8, 8.3);
    const g = ctx.createRadialGradient(-1.5, -2.0, 0.8, 0, 0, 7.2);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.4, fills[frame % 4]);
    g.addColorStop(1, shades[frame % 4]);
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI * 0.5 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? 7.0 : 3.2;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Eyes
    ctx.fillStyle = '#241812';
    drawEllipse(ctx, -1.6, -0.2, 0.55, 1.35, 0);
    ctx.fill();
    drawEllipse(ctx, 1.6, -0.2, 0.55, 1.35, 0);
    ctx.fill();
    ctx.restore();
  }

  function drawCoin(ctx, w, h, frame) {
    const widthScales = [1.0, 0.68, 0.28, 0.68];
    const sx = widthScales[frame % 4];
    ctx.save();
    ctx.translate(8, 8);
    ctx.scale(sx, 1);

    // Side rim for 3D depth
    ctx.fillStyle = '#b36b00';
    drawEllipse(ctx, sx < 0.9 ? 1.2 : 0.6, 0, 5.2, 6.6, 0);
    ctx.fill();
    ctx.strokeStyle = '#5c3300';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Face
    const cg = ctx.createLinearGradient(-4, -6, 4, 6);
    cg.addColorStop(0, '#fff7a8');
    cg.addColorStop(0.45, '#ffd42e');
    cg.addColorStop(1, '#e68c0b');
    ctx.fillStyle = cg;
    drawEllipse(ctx, 0, 0, 5.2, 6.6, 0);
    ctx.fill();
    ctx.strokeStyle = '#5c3300';
    ctx.lineWidth = 0.85;
    ctx.stroke();

    // Inner bevel shine
    if (sx > 0.4) {
      ctx.fillStyle = '#ffeb82';
      rrect(ctx, -1.5, -3.7, 3.0, 7.4, 1.2);
      ctx.fill();
      ctx.strokeStyle = '#b36b00';
      ctx.lineWidth = 0.65;
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    drawEllipse(ctx, -2.0, -3.0, 1.2, 2.0, -0.2);
    ctx.fill();
    ctx.restore();
  }

  // Hand-painted tiles (auto-tiled grass ground + carved stone/brick + glossy pipes)
  function buildTileSprites() {
    const tiles = {};

    const drawSubEarth = (ctx, w, h, seed) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#9e542a');
      g.addColorStop(1, '#6e3518');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Soft warm hand-painted rounded cobbles/strata
      const rocks = [
        [2, 2, 7.5, 5.5, '#b8683a'],
        [10.5, 1, 5.0, 6.2, '#8c4722'],
        [1, 9, 5.8, 6.0, '#854320'],
        [7.6, 8.8, 7.6, 6.4, '#b36236'],
      ];
      rocks.forEach(([x, y, rw, rh, col]) => {
        ctx.fillStyle = col;
        rrect(ctx, x, y, rw, rh, 2.0);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,210,165,0.16)';
        rrect(ctx, x + 0.7, y + 0.7, rw - 1.4, 1.6, 0.8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(54,22,10,0.45)';
        ctx.lineWidth = 0.6;
        rrect(ctx, x, y, rw, rh, 2.0);
        ctx.stroke();
      });
      paintSpecks(ctx, seed, 18, w, h, '#3d1c0c', 0.65);
    };

    const drawGrassTop = (leftCap, rightCap, seed) =>
      makeScaled(16, 16, (ctx, w, h) => {
        drawSubEarth(ctx, w, h, seed);

        // Under-turf dark shadow for lush depth
        ctx.fillStyle = 'rgba(38,16,8,0.34)';
        ctx.beginPath();
        ctx.moveTo(0, 5.2);
        ctx.quadraticCurveTo(4, 8.2, 8, 6.0);
        ctx.quadraticCurveTo(12, 8.4, 16, 5.6);
        ctx.lineTo(16, 4.0);
        ctx.lineTo(0, 4.0);
        ctx.closePath();
        ctx.fill();

        // Rich overhanging storybook grass
        const gg = ctx.createLinearGradient(0, 0, 0, 7.2);
        gg.addColorStop(0, '#8ef054');
        gg.addColorStop(0.55, '#3cbd3c');
        gg.addColorStop(1, '#1e7826');
        ctx.fillStyle = gg;

        ctx.beginPath();
        const lx = leftCap ? 0.6 : 0;
        const rx = rightCap ? 15.4 : 16;
        ctx.moveTo(lx, leftCap ? 3.2 : 0);
        if (leftCap) ctx.quadraticCurveTo(lx, 0.4, 3.2, 0.4);
        ctx.lineTo(rightCap ? 12.8 : 16, rightCap ? 0.4 : 0);
        if (rightCap) ctx.quadraticCurveTo(rx, 0.4, rx, 3.2);
        ctx.lineTo(rx, 5.0);
        ctx.quadraticCurveTo(13.2, 7.8, 10.6, 5.2);
        ctx.quadraticCurveTo(8.0, 8.2, 5.2, 5.4);
        ctx.quadraticCurveTo(2.4, 7.8, lx, 5.0);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#184d1b';
        ctx.lineWidth = 0.7;
        ctx.stroke();

        // Sunlit top rim stroke
        ctx.fillStyle = 'rgba(225,255,168,0.55)';
        ctx.fillRect(leftCap ? 2.5 : 0, 0.5, (rightCap ? 13.5 : 16) - (leftCap ? 2.5 : 0), 1.3);

        // Occasional tiny wildflowers on mid tiles
        if (seed % 3 === 0 && !leftCap && !rightCap) {
          ctx.fillStyle = '#fffce0';
          ctx.beginPath();
          ctx.arc(4.2, 2.2, 0.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffd633';
          ctx.beginPath();
          ctx.arc(4.2, 2.2, 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      });

    tiles.groundSub = makeScaled(16, 16, (ctx, w, h) => drawSubEarth(ctx, w, h, 77));
    tiles.groundTopMid = drawGrassTop(false, false, 12);
    tiles.groundTopL = drawGrassTop(true, false, 23);
    tiles.groundTopR = drawGrassTop(false, true, 37);
    tiles.groundTopSingle = drawGrassTop(true, true, 41);
    tiles.ground = tiles.groundTopMid;

    // Hand-painted warm terracotta brick
    tiles.brick = makeScaled(16, 16, (ctx, w, h) => {
      ctx.fillStyle = '#401b0e';
      ctx.fillRect(0, 0, w, h);
      const bList = [
        [0.4, 0.4, 7.2, 4.6], [8.2, 0.4, 7.4, 4.6],
        [0.4, 5.6, 3.4, 4.8], [4.4, 5.6, 7.4, 4.8], [12.4, 5.6, 3.2, 4.8],
        [0.4, 11.0, 7.2, 4.6], [8.2, 11.0, 7.4, 4.6],
      ];
      bList.forEach(([x, y, rw, rh], idx) => {
        const bg = ctx.createLinearGradient(x, y, x, y + rh);
        bg.addColorStop(0, idx % 2 === 0 ? '#e37242' : '#d66638');
        bg.addColorStop(1, '#9e3b1b');
        ctx.fillStyle = bg;
        rrect(ctx, x, y, rw, rh, 1.0);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,220,185,0.32)';
        ctx.fillRect(x + 0.6, y + 0.5, rw - 1.2, 1.0);
      });
      // Tiny moss tuft for storybook charm
      ctx.fillStyle = '#45b83b';
      ctx.beginPath();
      ctx.arc(2.0, 1.2, 1.1, 0, Math.PI * 2);
      ctx.arc(3.5, 0.9, 0.8, 0, Math.PI * 2);
      ctx.fill();
      paintSpecks(ctx, 19, 12, w, h, '#2e1208', 0.5);
    });

    // Underground carved stone ground & glowing crystal brick
    tiles.ugGround = makeScaled(16, 16, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#2e617d');
      g.addColorStop(1, '#18374a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const slabs = [
        [0.5, 0.5, 7.0, 7.0], [8.2, 0.5, 7.3, 7.0],
        [0.5, 8.2, 10.0, 7.3], [11.2, 8.2, 4.3, 7.3],
      ];
      slabs.forEach(([x, y, rw, rh]) => {
        ctx.fillStyle = '#25526b';
        rrect(ctx, x, y, rw, rh, 1.4);
        ctx.fill();
        ctx.fillStyle = 'rgba(130,220,255,0.22)';
        ctx.fillRect(x + 0.8, y + 0.6, rw - 1.6, 1.1);
        ctx.strokeStyle = 'rgba(9,24,36,0.65)';
        ctx.lineWidth = 0.65;
        rrect(ctx, x, y, rw, rh, 1.4);
        ctx.stroke();
      });
      // Soft glowing mineral fleck
      ctx.fillStyle = 'rgba(120,240,255,0.55)';
      ctx.beginPath();
      ctx.arc(4.2, 11.4, 0.9, 0, Math.PI * 2);
      ctx.fill();
    });

    tiles.ugBrick = makeScaled(16, 16, (ctx, w, h) => {
      ctx.fillStyle = '#0d202e';
      ctx.fillRect(0, 0, w, h);
      const bList = [
        [0.4, 0.4, 7.2, 4.6], [8.2, 0.4, 7.4, 4.6],
        [0.4, 5.6, 3.4, 4.8], [4.4, 5.6, 7.4, 4.8], [12.4, 5.6, 3.2, 4.8],
        [0.4, 11.0, 7.2, 4.6], [8.2, 11.0, 7.4, 4.6],
      ];
      bList.forEach(([x, y, rw, rh]) => {
        const bg = ctx.createLinearGradient(x, y, x, y + rh);
        bg.addColorStop(0, '#3685a3');
        bg.addColorStop(1, '#1a4c63');
        ctx.fillStyle = bg;
        rrect(ctx, x, y, rw, rh, 1.0);
        ctx.fill();
        ctx.fillStyle = 'rgba(155,235,255,0.32)';
        ctx.fillRect(x + 0.6, y + 0.5, rw - 1.2, 1.0);
      });
    });

    // Ornate golden Question Block (4 shimmering frames)
    tiles.question = [0, 1, 2, 3].map((f) =>
      makeScaled(16, 16, (ctx, w, h) => {
        const glow = [0.0, 0.14, 0.28, 0.14][f];
        const g = ctx.createLinearGradient(0, 0, 16, 16);
        g.addColorStop(0, '#ffe378');
        g.addColorStop(0.5, '#f5a623');
        g.addColorStop(1, '#c46a0e');
        ctx.fillStyle = g;
        rrect(ctx, 0.6, 0.6, 14.8, 14.8, 2.6);
        ctx.fill();
        ctx.strokeStyle = '#5c2b08';
        ctx.lineWidth = 0.9;
        ctx.stroke();

        // Inner beveled panel
        if (glow > 0) {
          ctx.fillStyle = 'rgba(255,250,210,' + glow.toFixed(2) + ')';
          rrect(ctx, 2.0, 2.0, 12.0, 12.0, 1.8);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(255,244,194,0.65)';
        ctx.lineWidth = 0.65;
        rrect(ctx, 1.8, 1.8, 12.4, 12.4, 2.0);
        ctx.stroke();

        // Corner brass rivets
        [[2.7, 2.7], [13.3, 2.7], [2.7, 13.3], [13.3, 13.3]].forEach(([rx, ry]) => {
          ctx.fillStyle = '#5c2d09';
          ctx.beginPath();
          ctx.arc(rx, ry, 0.85, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff0a8';
          ctx.beginPath();
          ctx.arc(rx - 0.2, ry - 0.2, 0.35, 0, Math.PI * 2);
          ctx.fill();
        });

        // Hand-lettered plump '?'
        ctx.font = 'bold 11.5px "Trebuchet MS", "Arial Rounded MT Bold", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#6b3207';
        ctx.fillText('?', 8.5, 9.0);
        ctx.fillStyle = '#fffce8';
        ctx.fillText('?', 7.9, 8.3);
      })
    );

    // Aged riveted bronze Used Block
    tiles.used = makeScaled(16, 16, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 16, 16);
      g.addColorStop(0, '#ab7b52');
      g.addColorStop(1, '#6b4528');
      ctx.fillStyle = g;
      rrect(ctx, 0.6, 0.6, 14.8, 14.8, 2.4);
      ctx.fill();
      ctx.strokeStyle = '#331d0e';
      ctx.lineWidth = 0.85;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,220,180,0.22)';
      ctx.lineWidth = 0.6;
      rrect(ctx, 2.0, 2.0, 12.0, 12.0, 1.8);
      ctx.stroke();
      [[2.8, 2.8], [13.2, 2.8], [2.8, 13.2], [13.2, 13.2]].forEach(([rx, ry]) => {
        ctx.fillStyle = '#3a2212';
        ctx.beginPath();
        ctx.arc(rx, ry, 0.7, 0, Math.PI * 2);
        ctx.fill();
      });
    });

    // Carved stair pedestal stone
    tiles.hard = makeScaled(16, 16, (ctx) => {
      const g = ctx.createLinearGradient(0, 0, 16, 16);
      g.addColorStop(0, '#d9986c');
      g.addColorStop(0.5, '#b56a3c');
      g.addColorStop(1, '#753d1e');
      ctx.fillStyle = g;
      rrect(ctx, 0.5, 0.5, 15.0, 15.0, 1.8);
      ctx.fill();
      ctx.strokeStyle = '#3b1c0c';
      ctx.lineWidth = 0.85;
      ctx.stroke();
      ctx.fillStyle = '#c47b4b';
      rrect(ctx, 2.8, 2.8, 10.4, 10.4, 1.2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,228,196,0.38)';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(2.8, 12.6);
      ctx.lineTo(2.8, 2.8);
      ctx.lineTo(12.6, 2.8);
      ctx.stroke();
    });

    // Glossy cylindrical painted green pipes
    const makePipeTop = (isLeft) =>
      makeScaled(16, 16, (ctx) => {
        const g = ctx.createLinearGradient(isLeft ? 0 : -16, 0, isLeft ? 32 : 16, 0);
        g.addColorStop(0.0, '#186e20');
        g.addColorStop(0.18, '#6de64e');
        g.addColorStop(0.32, '#c8ff8c');
        g.addColorStop(0.48, '#2cb036');
        g.addColorStop(0.82, '#14691d');
        g.addColorStop(1.0, '#0a3d10');
        ctx.fillStyle = g;
        rrect(ctx, isLeft ? 0.5 : -2, 0.4, isLeft ? 18 : 17.5, 15.2, 2.2);
        ctx.fill();
        ctx.strokeStyle = '#0c2e10';
        ctx.lineWidth = 0.9;
        ctx.stroke();
        // Top rim highlight
        ctx.fillStyle = 'rgba(235,255,195,0.52)';
        ctx.fillRect(isLeft ? 1.5 : 0, 1.3, isLeft ? 14.5 : 14.2, 2.0);
        // Bottom lip cast shadow
        ctx.fillStyle = 'rgba(8,36,12,0.42)';
        ctx.fillRect(isLeft ? 1.2 : 0, 13.6, isLeft ? 14.8 : 14.8, 1.8);
      });

    const makePipeBody = (isLeft) =>
      makeScaled(16, 16, (ctx) => {
        const g = ctx.createLinearGradient(isLeft ? 1 : -15, 0, isLeft ? 31 : 15, 0);
        g.addColorStop(0.0, '#135e1a');
        g.addColorStop(0.2, '#5ad640');
        g.addColorStop(0.34, '#b8ff78');
        g.addColorStop(0.5, '#259e2f');
        g.addColorStop(0.82, '#125919');
        g.addColorStop(1.0, '#09330d');
        ctx.fillStyle = g;
        ctx.fillRect(isLeft ? 1.4 : 0, 0, isLeft ? 14.6 : 14.6, 16);
        ctx.strokeStyle = '#0c2e10';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        if (isLeft) {
          ctx.moveTo(1.4, 0);
          ctx.lineTo(1.4, 16);
        } else {
          ctx.moveTo(14.6, 0);
          ctx.lineTo(14.6, 16);
        }
        ctx.stroke();
      });

    tiles.pipeTL = makePipeTop(true);
    tiles.pipeTR = makePipeTop(false);
    tiles.pipeBL = makePipeBody(true);
    tiles.pipeBR = makePipeBody(false);

    return tiles;
  }

  // Hand-painted parallax scenery & architecture
  function buildScenery() {
    // Distant alpine ridge for rich aerial depth (0.15x parallax)
    const mountainFar = makeScaled(220, 90, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 6, 0, h);
      g.addColorStop(0, '#88b3e6');
      g.addColorStop(0.65, '#a8cdf2');
      g.addColorStop(1, '#cde6ff');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.quadraticCurveTo(38, 22, 66, 16);
      ctx.quadraticCurveTo(96, 12, 122, 46);
      ctx.quadraticCurveTo(156, 4, 184, 24);
      ctx.quadraticCurveTo(206, 44, w, h);
      ctx.closePath();
      ctx.fill();

      // Sunlit snow caps clipped cleanly inside the alpine ridge silhouette
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255,252,242,0.62)';
      ctx.beginPath();
      ctx.moveTo(40, 28);
      ctx.quadraticCurveTo(66, 8, 94, 28);
      ctx.quadraticCurveTo(78, 22, 68, 29);
      ctx.quadraticCurveTo(56, 21, 40, 28);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(142, 28);
      ctx.quadraticCurveTo(168, 6, 196, 28);
      ctx.quadraticCurveTo(178, 22, 168, 29);
      ctx.quadraticCurveTo(156, 21, 142, 28);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });

    const drawCloud = (units) =>
      makeScaled(units * 20 + 22, 30, (ctx, w) => {
        const g = ctx.createLinearGradient(0, 4, 0, 26);
        g.addColorStop(0, '#fffef7');
        g.addColorStop(0.68, '#f0f7ff');
        g.addColorStop(1, '#cfe3fa');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(13, 18, 8.5, 0, Math.PI * 2);
        for (let i = 0; i < units; i++) {
          ctx.arc(22 + i * 16, i % 2 === 0 ? 12 : 14, 10.5, 0, Math.PI * 2);
        }
        ctx.arc(w - 13, 18, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(12, 16, w - 24, 10);
        // Subtle warm golden top rim
        ctx.fillStyle = 'rgba(255,244,204,0.45)';
        ctx.beginPath();
        ctx.arc(22, 8.5, 5.2, Math.PI * 1.1, Math.PI * 1.85);
        ctx.fill();
      });

    const drawBush = (units) =>
      makeScaled(units * 18 + 18, 20, (ctx, w) => {
        const g = ctx.createLinearGradient(0, 2, 0, 20);
        g.addColorStop(0, '#62db54');
        g.addColorStop(0.6, '#2ca339');
        g.addColorStop(1, '#145e23');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(9, 14, 6.2, 0, Math.PI * 2);
        for (let i = 0; i < units; i++) {
          ctx.arc(17 + i * 14, i % 2 === 0 ? 10 : 12, 8.2, 0, Math.PI * 2);
        }
        ctx.arc(w - 9, 14, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#124219';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(2, 19);
        ctx.quadraticCurveTo(w * 0.25, 2, w * 0.5, 4);
        ctx.quadraticCurveTo(w * 0.75, 2, w - 2, 19);
        ctx.stroke();

        // Warm leaf highlights & tiny blossoms
        ctx.fillStyle = 'rgba(218,255,155,0.45)';
        for (let i = 0; i < units; i++) {
          drawEllipse(ctx, 15 + i * 14, 6.6, 3.0, 1.5, -0.35);
          ctx.fill();
        }
        for (let i = 0; i < units; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#fff9d6' : '#ffb8ab';
          ctx.beginPath();
          ctx.arc(14 + i * 16, 13.5, 1.05, 0, Math.PI * 2);
          ctx.fill();
        }
      });

    const drawHill = (lw, lh) =>
      makeScaled(lw, lh, (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, w * 0.7, h);
        g.addColorStop(0, '#5fd664');
        g.addColorStop(0.5, '#2fa849');
        g.addColorStop(1, '#1a6e30');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(-2, h);
        ctx.quadraticCurveTo(w * 0.28, 2, w * 0.5, 2);
        ctx.quadraticCurveTo(w * 0.72, 2, w + 2, h);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#134d22';
        ctx.lineWidth = 0.9;
        ctx.stroke();

        // Sunlit warm left slope
        ctx.fillStyle = 'rgba(205,255,148,0.22)';
        ctx.beginPath();
        ctx.moveTo(4, h);
        ctx.quadraticCurveTo(w * 0.3, 6, w * 0.49, 4);
        ctx.quadraticCurveTo(w * 0.42, h * 0.55, w * 0.36, h);
        ctx.closePath();
        ctx.fill();

        // Storybook oval grass markings
        ctx.fillStyle = 'rgba(18,82,34,0.28)';
        drawEllipse(ctx, w * 0.34, h * 0.62, 2.2, 4.2, -0.1);
        ctx.fill();
        drawEllipse(ctx, w * 0.64, h * 0.48, 2.2, 4.0, 0.1);
        ctx.fill();
        if (lw > 60) {
          drawEllipse(ctx, w * 0.5, h * 0.28, 2.4, 4.2, 0);
          ctx.fill();
        }
      });

    // Hand-painted medieval stone castle with vines, glowing windows, wooden arch
    const castle = makeScaled(96, 88, (ctx) => {
      // Main tower wall
      const wg = ctx.createLinearGradient(8, 36, 88, 88);
      wg.addColorStop(0, '#db8960');
      wg.addColorStop(0.5, '#ba653f');
      wg.addColorStop(1, '#7a3b20');
      ctx.fillStyle = wg;
      rrect(ctx, 8, 36, 80, 52, 2.5);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.0;
      ctx.stroke();

      // Upper keep
      const ug = ctx.createLinearGradient(24, 14, 72, 40);
      ug.addColorStop(0, '#e3966d');
      ug.addColorStop(1, '#9c4e2d');
      ctx.fillStyle = ug;
      rrect(ctx, 24, 14, 48, 26, 2.0);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Subtle painted masonry courses
      ctx.strokeStyle = 'rgba(66,28,14,0.28)';
      ctx.lineWidth = 0.65;
      for (let y = 44; y < 88; y += 8) {
        ctx.beginPath();
        ctx.moveTo(9, y);
        ctx.lineTo(87, y);
        ctx.stroke();
        const off = ((y / 8) % 2) * 8;
        for (let x = 16 + off; x < 84; x += 16) {
          ctx.beginPath();
          ctx.moveTo(x, y - 8);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
      }

      // Battlements (upper & lower)
      const drawMerlon = (x, y) => {
        ctx.fillStyle = '#cf7a53';
        rrect(ctx, x, y, 8.5, 8.5, 1.2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,228,194,0.4)';
        ctx.fillRect(x + 0.8, y + 0.6, 6.8, 1.8);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      };
      for (let x = 24; x < 68; x += 11.5) drawMerlon(x, 6);
      for (let x = 8; x < 84; x += 11.5) drawMerlon(x, 28);

      // Warm lit arched windows
      [34, 54].forEach((wx) => {
        const wGlow = ctx.createRadialGradient(wx + 4, 28, 1, wx + 4, 28, 7);
        wGlow.addColorStop(0, '#fff7b8');
        wGlow.addColorStop(0.6, '#f5b041');
        wGlow.addColorStop(1, '#5e3015');
        ctx.fillStyle = wGlow;
        rrect(ctx, wx, 21, 8, 12, 3.5);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.85;
        ctx.stroke();
        // Mullion cross
        ctx.strokeStyle = '#5c3118';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(wx + 4, 21);
        ctx.lineTo(wx + 4, 33);
        ctx.moveTo(wx, 27);
        ctx.lineTo(wx + 8, 27);
        ctx.stroke();
      });

      // Arched doorway with stone surround
      ctx.fillStyle = '#24140e';
      ctx.beginPath();
      ctx.moveTo(37, 88);
      ctx.lineTo(37, 62);
      ctx.arc(48, 62, 11, Math.PI, 0);
      ctx.lineTo(59, 88);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f2be91';
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.9;
      ctx.stroke();

      // Ivy vines climbing castle wall
      ctx.strokeStyle = '#2b7d2e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(14, 88);
      ctx.quadraticCurveTo(18, 68, 14, 52);
      ctx.quadraticCurveTo(20, 44, 24, 40);
      ctx.stroke();
      [[15, 76], [17, 64], [14, 54], [20, 46]].forEach(([vx, vy]) => {
        ctx.fillStyle = '#4dcc4a';
        drawEllipse(ctx, vx, vy, 2.2, 1.4, 0.5);
        ctx.fill();
      });
    });

    const flag = makeScaled(16, 16, (ctx) => {
      const g = ctx.createLinearGradient(1, 2, 15, 13);
      g.addColorStop(0, '#6af074');
      g.addColorStop(1, '#189631');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(15, 1.5);
      ctx.quadraticCurveTo(8, 3.5, 1.2, 7.5);
      ctx.quadraticCurveTo(8, 10.5, 15, 13.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0f4f1c';
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.fillStyle = '#fff9c4';
      ctx.beginPath();
      ctx.arc(10.2, 7.4, 1.7, 0, Math.PI * 2);
      ctx.fill();
    });

    const castleFlag = makeScaled(16, 16, (ctx) => {
      ctx.fillStyle = '#3d2416';
      ctx.fillRect(7.2, 0, 1.8, 16);
      const g = ctx.createLinearGradient(0, 1, 7.5, 9);
      g.addColorStop(0, '#ff6e54');
      g.addColorStop(1, '#bd2619');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(7.4, 1);
      ctx.lineTo(0.8, 4.5);
      ctx.lineTo(7.4, 8.8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.fillStyle = '#ffe975';
      ctx.beginPath();
      ctx.arc(4.8, 4.6, 1.2, 0, Math.PI * 2);
      ctx.fill();
    });

    const flagBall = makeScaled(8, 8, (ctx) => {
      const g = ctx.createRadialGradient(2.8, 2.5, 0.5, 4, 4, 3.6);
      g.addColorStop(0, '#fff9bd');
      g.addColorStop(0.55, '#ffd038');
      g.addColorStop(1, '#bd7900');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(4, 4, 3.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5c3800';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    });

    const makeCheckpoint = (active) =>
      makeScaled(16, 32, (ctx) => {
        // Pole
        const pg = ctx.createLinearGradient(2, 0, 5, 0);
        pg.addColorStop(0, '#c2ccd9');
        pg.addColorStop(1, '#4c5769');
        ctx.fillStyle = pg;
        rrect(ctx, 2.0, 2.0, 3.0, 30, 1.0);
        ctx.fill();
        ctx.strokeStyle = '#1d2430';
        ctx.lineWidth = 0.7;
        ctx.stroke();

        // Top lantern orb
        ctx.fillStyle = active ? '#8dff82' : '#ffd966';
        ctx.beginPath();
        ctx.arc(3.5, 2.6, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#242b38';
        ctx.lineWidth = 0.65;
        ctx.stroke();

        // Pennant flag
        const fy = active ? 5.2 : 16.5;
        const fg = ctx.createLinearGradient(5, fy, 15, fy + 8);
        if (active) {
          fg.addColorStop(0, '#6af074');
          fg.addColorStop(1, '#198f32');
        } else {
          fg.addColorStop(0, '#ff735c');
          fg.addColorStop(1, '#bf2a1d');
        }
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.moveTo(4.8, fy);
        ctx.lineTo(15.2, fy + 3.6);
        ctx.lineTo(4.8, fy + 7.6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.75;
        ctx.stroke();
      });

    return {
      mountainFar,
      cloud1: drawCloud(1),
      cloud2: drawCloud(2),
      cloud3: drawCloud(3),
      bush1: drawBush(1),
      bush2: drawBush(2),
      bush3: drawBush(3),
      hillSmall: drawHill(56, 26),
      hillBig: drawHill(96, 44),
      castle,
      flag,
      castleFlag,
      flagBall,
      cpOff: makeCheckpoint(false),
      cpOn: makeCheckpoint(true),
    };
  }

  function buildFxSprites() {
    const fireball = [0, 1, 2, 3].map((rot) =>
      makeScaled(8, 8, (ctx) => {
        ctx.save();
        ctx.translate(4, 4);
        ctx.rotate((rot * Math.PI) / 2);
        const g = ctx.createRadialGradient(-0.6, -0.6, 0.3, 0, 0, 3.8);
        g.addColorStop(0, '#ffffdb');
        g.addColorStop(0.45, '#ffba26');
        g.addColorStop(0.82, '#ff4800');
        g.addColorStop(1, 'rgba(200,30,0,0.0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5ab';
        ctx.beginPath();
        ctx.arc(-0.9, -0.8, 1.0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      })
    );

    const fireballPop = [0, 1, 2].map((f) =>
      makeScaled(16, 16, (ctx) => {
        ctx.save();
        ctx.translate(8, 8);
        const r = 3.0 + f * 2.2;
        ctx.globalAlpha = 1 - f * 0.28;
        const g = ctx.createRadialGradient(0, 0, 0.5, 0, 0, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.5, '#ffd452');
        g.addColorStop(1, 'rgba(255,95,20,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      })
    );

    const makeDebris = (isUg) =>
      makeScaled(8, 8, (ctx) => {
        const g = ctx.createLinearGradient(0, 0, 8, 8);
        if (isUg) {
          g.addColorStop(0, '#62c4de');
          g.addColorStop(1, '#1a4c63');
        } else {
          g.addColorStop(0, '#ed8e5c');
          g.addColorStop(1, '#993818');
        }
        ctx.fillStyle = g;
        rrect(ctx, 0.6, 0.6, 6.8, 6.8, 1.4);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 0.7;
        ctx.stroke();
      });

    return {
      fireball,
      fireballPop,
      brickPiece: makeDebris(false),
      ugBrickPiece: makeDebris(true),
    };
  }

  class SpriteBank {
    constructor() {
      this.ready = typeof document !== 'undefined';
      if (!this.ready) return;

      this.hero = {
        small: buildHeroSet(PAL_SMALL, false),
        big: buildHeroSet(PAL_SMALL, true),
        fire: buildHeroSet(PAL_FIRE, true),
        starSmall1: buildHeroSet(PAL_STAR_1, false),
        starSmall2: buildHeroSet(PAL_STAR_2, false),
        starBig1: buildHeroSet(PAL_STAR_1, true),
        starBig2: buildHeroSet(PAL_STAR_2, true),
      };

      this.goomba = {
        walk1: makeScaled(16, 16, (ctx, w, h) => drawGoomba(ctx, w, h, 0)),
        walk2: makeScaled(16, 16, (ctx, w, h) => drawGoomba(ctx, w, h, 1)),
        squashed: makeScaled(16, 16, (ctx, w, h) => drawGoomba(ctx, w, h, 2)),
      };

      this.koopa = {
        walk1: makePair(16, 24, (ctx, w, h) => drawKoopa(ctx, w, h, 0)),
        walk2: makePair(16, 24, (ctx, w, h) => drawKoopa(ctx, w, h, 1)),
        shell: makeScaled(16, 16, (ctx, w, h) => drawShell(ctx, w, h, false)),
        shellWake: makeScaled(16, 16, (ctx, w, h) => drawShell(ctx, w, h, true)),
      };

      this.items = {
        mushroom: makeScaled(16, 16, (ctx, w, h) => drawMushroom(ctx, w, h, false)),
        oneUp: makeScaled(16, 16, (ctx, w, h) => drawMushroom(ctx, w, h, true)),
        flower: [0, 1, 2, 3].map((f) => makeScaled(16, 16, (ctx, w, h) => drawFireFlower(ctx, w, h, f))),
        star: [0, 1, 2, 3].map((f) => makeScaled(16, 16, (ctx, w, h) => drawStar(ctx, w, h, f))),
        coin: [0, 1, 2, 3].map((f) => makeScaled(16, 16, (ctx, w, h) => drawCoin(ctx, w, h, f))),
      };

      this.tiles = buildTileSprites();
      this.scenery = buildScenery();
      this.fx = buildFxSprites();
    }
  }

  MG.SpriteBank = SpriteBank;
})(typeof window !== 'undefined' ? window : globalThis);
