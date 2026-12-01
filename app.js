const GRAVITY = 9.81;
const PITCH_LENGTH = 20.12;
const STUMP_HEIGHT = 0.71;
const STUMP_HALF_WIDTH = 0.114;

const PERKS_KEY = 'creasemaster_perks_v1';
const BEST_SCORE_KEY = 'creasemaster_best_score_v1';

const STADIUMS = {
  'heritage-oval': {
    id: 'heritage-oval',
    name: 'Heritage Oval',
    city: 'London',
    swingFactor: 1.28,
    spinFactor: 0.9,
    bounceFactor: 1.0,
    outfieldSpeed: 1.05,
    boundaryMeters: 68,
    skyTop: '#60A5FA',
    skyBottom: '#FDE68A',
    turfLight: '#1E7A44',
    turfDark: '#176437',
    pitchColor: '#D6BA8A',
    standColor: '#7C2D12',
    accentColor: '#F59E0B',
    isNight: false,
  },
  'marine-lights': {
    id: 'marine-lights',
    name: 'Marine Lights Arena',
    city: 'Mumbai',
    swingFactor: 0.92,
    spinFactor: 1.15,
    bounceFactor: 1.05,
    outfieldSpeed: 1.22,
    boundaryMeters: 65,
    skyTop: '#0B132B',
    skyBottom: '#1D3557',
    turfLight: '#166534',
    turfDark: '#11532B',
    pitchColor: '#DEC49A',
    standColor: '#1E293B',
    accentColor: '#38BDF8',
    isNight: true,
  },
  'southern-bowl': {
    id: 'southern-bowl',
    name: 'Southern Bowl',
    city: 'Melbourne',
    swingFactor: 1.04,
    spinFactor: 1.02,
    bounceFactor: 1.18,
    outfieldSpeed: 1.08,
    boundaryMeters: 76,
    skyTop: '#0284C7',
    skyBottom: '#BAE6FD',
    turfLight: '#15803D',
    turfDark: '#116932',
    pitchColor: '#D8BE90',
    standColor: '#334155',
    accentColor: '#10B981',
    isNight: false,
  },
};

const FORMATS = {
  SUPER_OVER: { maxBalls: 6, maxWickets: 2, targetRuns: 18, label: 'Super Over' },
  T5_CHASE: { maxBalls: 30, maxWickets: 5, targetRuns: 56, label: '5-Over Chase' },
  ENDLESS_ARCADE: { maxBalls: null, maxWickets: 3, targetRuns: null, label: 'Endless Survival' },
};

const FIELDER_NAMES = [
  'Point', 'Cover', 'Mid-Off', 'Long-Off', 'Long-On',
  'Mid-Wicket', 'Square Leg', 'Fine Leg', 'Third Man',
];

// --- Web Audio API Offline Synthesizer ---
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }
  getContext() {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }
  playBatHit(power, isSweet) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isSweet ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isSweet ? 260 + power * 80 : 180, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.09);
    gain.gain.setValueAtTime(0.32 * Math.min(1, 0.5 + power * 0.5), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    const bufferSize = Math.floor(ctx.sampleRate * 0.045);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = isSweet ? 1850 : 1100;
    filter.Q.value = 1.6;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.35, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  }
  playBounce() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.06);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }
  playEdge() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.05);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }
  playStumps() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.055, 0.11].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420 - i * 65, now + offset);
      osc.frequency.exponentialRampToValueAtTime(140, now + offset + 0.12);
      gain.gain.setValueAtTime(0.24, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.14);
    });
  }
  playCrowdCheer(intensity) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = intensity === 'FOUR' ? 0.85 : intensity === 'SIX' ? 1.35 : 1.75;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.linearRampToValueAtTime(intensity === 'FOUR' ? 950 : 1200, now + duration * 0.4);
    filter.Q.value = 0.7;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(intensity === 'FOUR' ? 0.11 : 0.17, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);

    if (intensity !== 'FOUR') {
      const notes = intensity === 'SIX' ? [523.25, 659.25, 783.99] : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const oGain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        oGain.gain.setValueAtTime(0.08, now + idx * 0.08);
        oGain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.3);
        osc.connect(oGain);
        oGain.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.32);
      });
    }
  }
  playUnlock() {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.14, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.3);
    });
  }
}

const soundEngine = new SoundEngine();

// --- State ---
const state = {
  screen: 'TITLE_MENU',
  stadiumId: 'heritage-oval',
  format: 'T5_CHASE',
  bestScore: 0,
  perks: {
    isSubscribed: false,
    channelVisited: false,
    goldenBatEnabled: true,
    trajectoryAidEnabled: true,
    freeHitShieldEnabled: true,
  },
  runs: 0,
  wickets: 0,
  ballsFaced: 0,
  shots: [],
  shieldUsedInMatch: false,
  promoOpen: false,
  deferredPrompt: null,
};

try {
  const savedPerks = localStorage.getItem(PERKS_KEY);
  if (savedPerks) state.perks = { ...state.perks, ...JSON.parse(savedPerks) };
  state.bestScore = Math.max(0, Number(localStorage.getItem(BEST_SCORE_KEY)) || 0);
} catch {
  // Ignore storage restrictions
}

function savePerks() {
  try {
    localStorage.setItem(PERKS_KEY, JSON.stringify(state.perks));
  } catch {}
}

// --- Physics ---
function createFielders(boundaryMeters) {
  const ring = Math.min(34, boundaryMeters * 0.52);
  const deep = boundaryMeters * 0.84;
  const positions = [
    { angle: -1.42, dist: ring * 0.92, speed: 7.4 },
    { angle: -0.82, dist: ring, speed: 7.6 },
    { angle: -0.32, dist: ring * 0.95, speed: 7.3 },
    { angle: -0.45, dist: deep, speed: 7.8 },
    { angle: 0.42, dist: deep, speed: 7.8 },
    { angle: 0.95, dist: ring, speed: 7.5 },
    { angle: 1.52, dist: ring * 0.92, speed: 7.4 },
    { angle: 2.35, dist: deep * 0.85, speed: 7.2 },
    { angle: -2.35, dist: deep * 0.85, speed: 7.2 },
  ];
  return positions.map((p, idx) => {
    const x = Math.sin(p.angle) * p.dist;
    const z = Math.cos(p.angle) * p.dist;
    return { id: idx, name: FIELDER_NAMES[idx], x, z, homeX: x, homeZ: z, speed: p.speed, hasBall: false };
  });
}

function generateDelivery(stadium, ballsBowled) {
  const overIndex = Math.floor(ballsBowled / 6);
  const isSpinOver = overIndex % 2 === 1;
  const pacePool = ['OUTSWINGER', 'INSWINGER', 'SEAM_CUTTER', 'YORKER', 'BOUNCER'];
  const spinPool = ['OFF_SPIN', 'LEG_SPIN', 'GOOGLY'];
  const pool = isSpinOver ? spinPool : pacePool;
  const kind = pool[Math.floor(Math.random() * pool.length)];

  const releaseX = (Math.random() > 0.25 ? -0.34 : 0.34) + (Math.random() - 0.5) * 0.08;
  const releaseY = isSpinOver ? 2.08 : 2.16;
  const releaseZ = PITCH_LENGTH;

  let speedKmh = 136;
  let targetBounceZ = 5.4;
  let targetBounceX = (Math.random() - 0.5) * 0.42;
  let swingAccelX = 0;
  let spinKickX = 0;
  let bounceRestitution = 0.62 * stadium.bounceFactor;
  let label = 'Outswinger';

  switch (kind) {
    case 'OUTSWINGER':
      label = 'Outswinger';
      speedKmh = 134 + Math.random() * 12;
      targetBounceZ = 4.0 + Math.random() * 2.2;
      targetBounceX = -0.14 + (Math.random() - 0.5) * 0.22;
      swingAccelX = -1.65 * stadium.swingFactor;
      spinKickX = -0.45 * stadium.swingFactor;
      break;
    case 'INSWINGER':
      label = 'Inswinger';
      speedKmh = 133 + Math.random() * 13;
      targetBounceZ = 3.8 + Math.random() * 2.2;
      targetBounceX = -0.22 + (Math.random() - 0.5) * 0.18;
      swingAccelX = 1.75 * stadium.swingFactor;
      spinKickX = 0.45 * stadium.swingFactor;
      break;
    case 'SEAM_CUTTER':
      label = 'Off Cutter';
      speedKmh = 124 + Math.random() * 10;
      targetBounceZ = 4.6 + Math.random() * 2.0;
      targetBounceX = -0.1 + (Math.random() - 0.5) * 0.24;
      swingAccelX = (Math.random() - 0.5) * 0.4;
      spinKickX = (Math.random() > 0.5 ? 1 : -1) * (1.35 * stadium.swingFactor);
      break;
    case 'YORKER':
      label = 'Toe-Crushing Yorker';
      speedKmh = 141 + Math.random() * 10;
      targetBounceZ = 0.65 + Math.random() * 0.95;
      targetBounceX = (Math.random() - 0.5) * 0.2;
      swingAccelX = 0.7 * stadium.swingFactor * (Math.random() > 0.5 ? 1 : -1);
      bounceRestitution = 0.46 * stadium.bounceFactor;
      break;
    case 'BOUNCER':
      label = 'Sharp Bouncer';
      speedKmh = 139 + Math.random() * 11;
      targetBounceZ = 7.6 + Math.random() * 2.0;
      targetBounceX = (Math.random() - 0.5) * 0.26;
      bounceRestitution = 0.78 * stadium.bounceFactor;
      break;
    case 'OFF_SPIN':
      label = 'Off-Break';
      speedKmh = 84 + Math.random() * 9;
      targetBounceZ = 3.6 + Math.random() * 2.1;
      targetBounceX = -0.22 + (Math.random() - 0.5) * 0.16;
      swingAccelX = 0.35 * stadium.spinFactor;
      spinKickX = 1.95 * stadium.spinFactor;
      bounceRestitution = 0.66 * stadium.bounceFactor;
      break;
    case 'LEG_SPIN':
      label = 'Leg-Spin';
      speedKmh = 82 + Math.random() * 9;
      targetBounceZ = 3.7 + Math.random() * 2.0;
      targetBounceX = 0.16 + (Math.random() - 0.5) * 0.18;
      swingAccelX = -0.3 * stadium.spinFactor;
      spinKickX = -2.1 * stadium.spinFactor;
      bounceRestitution = 0.68 * stadium.bounceFactor;
      break;
    case 'GOOGLY':
      label = 'Googly';
      speedKmh = 86 + Math.random() * 8;
      targetBounceZ = 3.4 + Math.random() * 1.9;
      targetBounceX = -0.12 + (Math.random() - 0.5) * 0.2;
      swingAccelX = 0.25 * stadium.spinFactor;
      spinKickX = 2.05 * stadium.spinFactor;
      bounceRestitution = 0.66 * stadium.bounceFactor;
      break;
  }

  const speedMs = speedKmh / 3.6;
  const vz = -speedMs;
  const flightTime = (releaseZ - targetBounceZ) / speedMs;
  const vx = (targetBounceX - releaseX - 0.5 * swingAccelX * flightTime * flightTime) / flightTime;
  const vy = (0.5 * GRAVITY * flightTime * flightTime - releaseY) / flightTime;

  return {
    kind,
    style: isSpinOver ? 'SPIN' : 'PACE',
    label,
    speedKmh: Math.round(speedKmh),
    x: releaseX,
    y: releaseY,
    z: releaseZ,
    vx,
    vy,
    vz,
    swingAccelX,
    spinKickX,
    bounceRestitution,
    targetBounceZ,
    targetBounceX,
    hasBounced: false,
    seamAngle: 0,
    trail: [{ x: releaseX, y: releaseY, z: releaseZ }],
  };
}

function stepBallDelivery(ball, dt) {
  let bouncedThisStep = false;
  if (!ball.hasBounced) ball.vx += ball.swingAccelX * dt;
  const drag = ball.style === 'SPIN' ? 0.08 : 0.12;
  ball.vz *= 1 - drag * dt * 0.25;
  ball.vy -= GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.seamAngle += (ball.style === 'SPIN' ? 26 : 16) * dt;

  if (!ball.hasBounced && ball.y <= 0.036) {
    ball.y = 0.036;
    ball.hasBounced = true;
    bouncedThisStep = true;
    ball.vy = Math.abs(ball.vy) * ball.bounceRestitution;
    ball.vz *= ball.style === 'SPIN' ? 0.91 : 0.95;
    ball.vx += ball.spinKickX;
  }
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 26) ball.trail.shift();
  return bouncedThisStep;
}

function predictBallPath(ball) {
  const sim = { ...ball, trail: [] };
  const pts = [];
  for (let i = 0; i < 22; i++) {
    stepBallDelivery(sim, 0.025);
    pts.push({ x: sim.x, y: sim.y, z: sim.z });
    if (sim.z < -0.5) break;
  }
  return pts;
}

function classifyShotName(angleRad, isLofted, isDefensive, bounceZ) {
  if (isDefensive) return 'Forward Defence';
  const deg = (angleRad * 180) / Math.PI;
  if (deg < -100) return isLofted ? 'Upper Cut' : 'Late Cut';
  if (deg < -55) return isLofted ? 'Lofted Cut' : 'Square Cut';
  if (deg < -20) return isLofted ? 'Inside-Out Loft' : 'Cover Drive';
  if (deg <= 20) return isLofted ? 'Lofted Straight Drive' : 'Straight Drive';
  if (deg <= 55) return isLofted ? 'Lofted On-Drive' : 'On Drive';
  if (deg <= 100) return bounceZ > 6.5 ? 'Pull Shot' : 'Whip Flick';
  return bounceZ > 6.5 ? 'Hook Shot' : 'Leg Glance';
}

function evaluateBatContact(ball, swipeAngleRad, swipePower, stanceX) {
  const isDefensive = Math.abs(swipeAngleRad) > 2.22;
  const isLofted = !isDefensive && swipePower > 0.66;
  const zOffset = ball.z - 1.15;
  const lateralOffset = Math.abs(ball.x - stanceX);

  const sweetBoost = state.perks.isSubscribed && state.perks.goldenBatEnabled ? 1.18 : 1.0;
  const powerBoost = state.perks.isSubscribed && state.perks.goldenBatEnabled ? 1.12 : 1.0;

  if (Math.abs(zOffset) > 1.05 * sweetBoost || lateralOffset > 0.72 * sweetBoost || ball.y > 1.75) {
    return { contact: false, timing: 'MISS', outfieldBall: null, shotName: 'Play & Miss', wagonAngleRad: 0 };
  }

  let timing = 'GOOD';
  if (Math.abs(zOffset) <= 0.30 * sweetBoost && lateralOffset <= 0.36 * sweetBoost) timing = 'PERFECT';
  else if (Math.abs(zOffset) <= 0.64 * sweetBoost && lateralOffset <= 0.54 * sweetBoost) timing = 'GOOD';
  else if (lateralOffset > 0.54 * sweetBoost) timing = 'EDGE';
  else timing = zOffset > 0 ? 'EARLY' : 'LATE';

  const desiredSide = Math.sin(swipeAngleRad);
  const ballSide = ball.x - stanceX;
  const crossLinePenalty =
    !isDefensive && Math.sign(desiredSide) !== 0 && Math.sign(desiredSide) !== Math.sign(ballSide) && Math.abs(ballSide) > 0.28
      ? 0.22
      : 0;
  if (crossLinePenalty > 0 && timing === 'EARLY') timing = 'EDGE';

  const shotName = classifyShotName(swipeAngleRad, isLofted, isDefensive, ball.targetBounceZ);

  if (isDefensive) {
    const defSpeed = 4.2 + Math.random() * 2.2;
    const defAngle = Math.max(-0.9, Math.min(0.9, swipeAngleRad * 0.25));
    return {
      contact: true,
      timing: timing === 'EDGE' ? 'GOOD' : timing,
      shotName,
      wagonAngleRad: defAngle,
      outfieldBall: {
        x: ball.x,
        y: Math.max(0.15, ball.y),
        z: Math.max(0.3, ball.z),
        vx: Math.sin(defAngle) * defSpeed,
        vy: 1.8,
        vz: Math.cos(defAngle) * defSpeed,
        bounces: 0,
        stopped: false,
        maxHeight: ball.y,
        distanceMeters: 0,
        shotName,
        timing: timing === 'EDGE' ? 'GOOD' : timing,
        trail: [{ x: ball.x, y: ball.y, z: ball.z }],
      },
    };
  }

  if (timing === 'EDGE') {
    const edgeDir = ball.x <= stanceX ? -2.45 - Math.random() * 0.35 : 2.45 + Math.random() * 0.35;
    const edgeSpeed = 16 + Math.random() * 8;
    return {
      contact: true,
      timing: 'EDGE',
      shotName: 'Thick Edge',
      wagonAngleRad: edgeDir,
      outfieldBall: {
        x: ball.x,
        y: Math.max(0.2, ball.y),
        z: Math.max(0.2, ball.z),
        vx: Math.sin(edgeDir) * edgeSpeed,
        vy: 5.8 + Math.random() * 3.5,
        vz: Math.cos(edgeDir) * edgeSpeed,
        bounces: 0,
        stopped: false,
        maxHeight: ball.y,
        distanceMeters: 0,
        shotName: 'Thick Edge',
        timing: 'EDGE',
        trail: [{ x: ball.x, y: ball.y, z: ball.z }],
      },
    };
  }

  const qualityMult = timing === 'PERFECT' ? 1.0 : timing === 'GOOD' ? 0.84 : 0.62;
  const baseExitSpeed = (20 + swipePower * 17) * qualityMult * powerBoost * (1 - crossLinePenalty);
  const launchElev = isLofted ? (timing === 'PERFECT' ? 0.56 : 0.68) : 0.11 + (timing === 'GOOD' ? 0.04 : 0);
  const horizSpeed = baseExitSpeed * Math.cos(launchElev);
  const vy = baseExitSpeed * Math.sin(launchElev);
  const finalAngle = swipeAngleRad + (Math.random() - 0.5) * (timing === 'PERFECT' ? 0.04 : 0.14);

  return {
    contact: true,
    timing,
    shotName,
    wagonAngleRad: finalAngle,
    outfieldBall: {
      x: ball.x,
      y: Math.max(0.25, ball.y),
      z: Math.max(0.35, ball.z),
      vx: Math.sin(finalAngle) * horizSpeed,
      vy,
      vz: Math.cos(finalAngle) * horizSpeed,
      bounces: 0,
      stopped: false,
      maxHeight: ball.y,
      distanceMeters: 0,
      shotName,
      timing,
      trail: [{ x: ball.x, y: ball.y, z: ball.z }],
    },
  };
}

function estimateRuns(dist) {
  if (dist < 11) return 0;
  if (dist < 28) return 1;
  if (dist < 48) return 2;
  return 3;
}

function stepOutfieldSimulation(ball, fielders, stadium, dt) {
  if (ball.stopped) return { event: 'NONE', runs: 0 };
  const drag = ball.y > 0.15 ? 0.18 : 0.0;
  ball.vx *= 1 - drag * dt;
  ball.vz *= 1 - drag * dt;
  ball.vy -= GRAVITY * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.y > ball.maxHeight) ball.maxHeight = ball.y;

  if (ball.y <= 0.04) {
    ball.y = 0.04;
    if (Math.abs(ball.vy) > 1.2) {
      ball.bounces += 1;
      ball.vy = Math.abs(ball.vy) * 0.44;
      const ret = Math.min(0.92, 0.84 + (stadium.outfieldSpeed - 1) * 0.15);
      ball.vx *= ret;
      ball.vz *= ret;
    } else {
      ball.vy = 0;
      ball.bounces = Math.max(1, ball.bounces);
      const rollFriction = 2.65 / stadium.outfieldSpeed;
      const speed = Math.hypot(ball.vx, ball.vz);
      if (speed > 0.4) {
        const drop = Math.max(0, speed - rollFriction * dt) / speed;
        ball.vx *= drop;
        ball.vz *= drop;
      } else {
        ball.vx = 0;
        ball.vz = 0;
        ball.stopped = true;
      }
    }
  }

  ball.distanceMeters = Math.hypot(ball.x, ball.z);
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 48) ball.trail.shift();

  if (ball.distanceMeters >= stadium.boundaryMeters) {
    ball.stopped = true;
    if (ball.bounces === 0 && ball.y > 0.1) return { event: 'BOUNDARY_SIX', runs: 6 };
    return { event: 'BOUNDARY_FOUR', runs: 4 };
  }

  for (const f of fielders) {
    const dx = ball.x - f.x;
    const dz = ball.z - f.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.25) {
      const move = Math.min(dist, f.speed * dt);
      f.x += (dx / dist) * move;
      f.z += (dz / dist) * move;
    }
    if (ball.bounces === 0 && dist < 1.65 && ball.y >= 0.15 && ball.y <= 2.35 && ball.distanceMeters > 8) {
      ball.stopped = true;
      f.hasBall = true;
      return { event: 'CAUGHT_OUT', runs: 0, fielderName: f.name };
    }
    if (ball.bounces >= 1 && dist < 1.35 && ball.y <= 0.75) {
      ball.stopped = true;
      ball.vx = 0;
      ball.vz = 0;
      f.hasBall = true;
      return { event: 'STOPPED', runs: estimateRuns(ball.distanceMeters), fielderName: f.name };
    }
  }

  if (ball.stopped) return { event: 'STOPPED', runs: estimateRuns(ball.distanceMeters) };
  return { event: 'NONE', runs: 0 };
}

// --- Canvas & Simulation Controller ---
const canvas = document.getElementById('cricket-canvas');
const ctx = canvas.getContext('2d');

const sim = {
  phase: 'READY_WAIT',
  phaseTimer: 0.75,
  bowlerZ: 25.5,
  stanceX: 0,
  delivery: null,
  outfieldBall: null,
  fielders: createFielders(STADIUMS['heritage-oval'].boundaryMeters),
  swing: { active: false, startTime: 0, duration: 0.24, angleRad: 0, power: 0.7, evaluated: false },
  flyingStumps: [],
  stumpsBroken: false,
  callout: null,
  crowdExcitement: 0,
  camX: 0,
  camY: 2.5,
  camZ: -4.9,
  camTilt: 0.045,
  swipeActive: false,
  swipePoints: [],
  pendingShotProcessed: false,
  lastTimingLabel: null,
};

function triggerSwing(angleRad, power) {
  if (state.screen !== 'PLAYING' || state.promoOpen) return;
  if (sim.swing.active && performance.now() - sim.swing.startTime < 190) return;
  sim.swing = {
    active: true,
    startTime: performance.now(),
    duration: 0.24,
    angleRad,
    power: Math.max(0.25, Math.min(1, power)),
    evaluated: false,
  };
}

// --- DOM Elements & UI Sync ---
const lobbyView = document.getElementById('lobby-view');
const gameView = document.getElementById('game-view');
const pauseModal = document.getElementById('pause-modal');
const promoModal = document.getElementById('promo-modal');
const scorecardModal = document.getElementById('scorecard-modal');
const installModal = document.getElementById('install-modal');

function updateLobbyUI() {
  document.getElementById('best-score-val').textContent = String(state.bestScore);
  document.querySelectorAll('.stadium-card').forEach((el) => {
    el.classList.toggle('selected', el.dataset.stadium === state.stadiumId);
  });
  document.querySelectorAll('.format-card').forEach((el) => {
    el.classList.toggle('selected', el.dataset.format === state.format);
  });

  const muteText = soundEngine.muted ? 'Muted' : 'Sound On';
  document.getElementById('mute-icon-lobby').textContent = muteText;
  document.getElementById('btn-mute-hud').textContent = soundEngine.muted ? 'Muted' : 'Sound';

  const promoHero = document.getElementById('btn-promo-hero');
  const promoHeroLabel = document.getElementById('promo-hero-label');
  const lockerStatus = document.getElementById('locker-status');
  const lockerCta = document.getElementById('locker-cta-label');
  const hudPromoBtn = document.getElementById('btn-promo-hud');

  if (state.perks.isSubscribed) {
    promoHero.classList.add('is-active');
    promoHeroLabel.textContent = '@asbeyond2k27 Pro Perks Active';
    lockerStatus.textContent = 'Unlocked';
    lockerCta.textContent = 'Manage Subscriber Perks';
    hudPromoBtn.innerHTML = '<span class="hud-promo-full">Pro Perks</span><span class="hud-promo-short">Perks</span>';
    hudPromoBtn.style.backgroundColor = 'rgba(245, 158, 11, 0.16)';
    hudPromoBtn.style.color = '#fcd34d';
    hudPromoBtn.style.borderColor = 'rgba(245, 158, 11, 0.45)';
  } else {
    promoHero.classList.remove('is-active');
    promoHeroLabel.textContent = 'Subscribe @asbeyond2k27 · Unlock Pro Perks';
    lockerStatus.textContent = '3 Perks Available';
    lockerCta.textContent = 'Subscribe & Claim Perks';
    hudPromoBtn.innerHTML = '<span class="hud-promo-full">Subscribe @asbeyond2k27</span><span class="hud-promo-short">@asbeyond2k27</span>';
    hudPromoBtn.style.backgroundColor = '';
    hudPromoBtn.style.color = '';
    hudPromoBtn.style.borderColor = '';
  }

  // Promo modal controls
  const claimBtn = document.getElementById('btn-claim-perks');
  const visitBtn = document.getElementById('btn-visit-youtube');
  const promoTitle = document.getElementById('promo-title');
  const promoHint = document.getElementById('promo-hint');

  promoTitle.textContent = state.perks.isSubscribed
    ? 'Subscriber Pro Perks Active'
    : 'Subscribe & Unlock Pro Batting Perks';

  visitBtn.textContent = state.perks.channelVisited ? 'Open @asbeyond2k27' : '1. Subscribe on YouTube';

  if (state.perks.isSubscribed) {
    claimBtn.textContent = 'Done · Ready to Bat';
    claimBtn.disabled = false;
    claimBtn.className = 'btn btn-emerald';
    claimBtn.style.flex = '1';
    claimBtn.style.padding = '0.7rem 1rem';
    promoHint.classList.add('hidden');
  } else {
    claimBtn.textContent = '2. Claim Pro Perks';
    claimBtn.disabled = !state.perks.channelVisited;
    claimBtn.className = 'btn btn-primary';
    claimBtn.style.flex = '1';
    claimBtn.style.padding = '0.7rem 1rem';
    claimBtn.style.opacity = state.perks.channelVisited ? '1' : '0.45';
    claimBtn.style.cursor = state.perks.channelVisited ? 'pointer' : 'not-allowed';
    promoHint.classList.toggle('hidden', state.perks.channelVisited);
  }

  const syncPerkBtn = (id, key, activeBg) => {
    const btn = document.getElementById(id);
    if (!state.perks.isSubscribed) {
      btn.textContent = 'Locked';
      btn.style.backgroundColor = '';
      btn.style.color = '#64748b';
      btn.disabled = true;
    } else {
      btn.disabled = false;
      const on = state.perks[key];
      btn.textContent = on ? 'Active' : 'Enable';
      btn.style.backgroundColor = on ? activeBg : '#1e293b';
      btn.style.color = on ? '#020617' : '#cbd5e1';
    }
  };
  syncPerkBtn('toggle-golden-bat', 'goldenBatEnabled', '#f59e0b');
  syncPerkBtn('toggle-trajectory', 'trajectoryAidEnabled', '#38bdf8');
  syncPerkBtn('toggle-shield', 'freeHitShieldEnabled', '#10b981');
}

function updateHUD() {
  const stadium = STADIUMS[state.stadiumId];
  const fmt = FORMATS[state.format];
  const oversStr = `${Math.floor(state.ballsFaced / 6)}.${state.ballsFaced % 6}`;
  const maxOversStr = fmt.maxBalls ? ` / ${fmt.maxBalls / 6}` : '';
  const sr = state.ballsFaced > 0 ? Math.round((state.runs / state.ballsFaced) * 100) : 0;

  document.getElementById('hud-score').textContent = `${state.runs}/${state.wickets}`;
  document.getElementById('hud-overs').textContent = `(${oversStr}${maxOversStr})`;
  document.getElementById('hud-stadium').textContent = stadium.name;
  document.getElementById('hud-sr').textContent = `SR ${sr}`;

  const needWrap = document.getElementById('hud-need-wrap');
  const needEl = document.getElementById('hud-need');
  if (fmt.targetRuns !== null) {
    needWrap.classList.remove('hidden');
    const remRuns = Math.max(0, fmt.targetRuns - state.runs);
    const remBalls = fmt.maxBalls !== null ? ` off ${fmt.maxBalls - state.ballsFaced}b` : '';
    needEl.textContent = `Need ${remRuns}${remBalls}`;
  } else {
    needWrap.classList.add('hidden');
  }

  const shieldActive = state.perks.isSubscribed && state.perks.freeHitShieldEnabled && !state.shieldUsedInMatch;
  document.getElementById('hud-shield').classList.toggle('hidden', !shieldActive);

  // Over balls
  const startIdx =
    state.ballsFaced > 0 && state.ballsFaced % 6 === 0 && !sim.delivery
      ? state.ballsFaced - 6
      : Math.floor(state.ballsFaced / 6) * 6;
  const overShots = state.shots.slice(startIdx);
  const container = document.getElementById('hud-over-balls');
  container.innerHTML = '';
  for (let i = 0; i < 6; i++) {
    const s = overShots[i];
    const span = document.createElement('span');
    if (!s) {
      span.className = 'ball-box';
      span.textContent = '–';
    } else {
      span.className = `ball-box ${s.isWicket ? 'wicket' : s.runs === 6 ? 'six' : s.runs === 4 ? 'four' : 'run'}`;
      span.textContent = s.isWicket ? 'W' : String(s.runs);
    }
    container.appendChild(span);
  }

  document.getElementById('hud-delivery').textContent = sim.delivery
    ? `${sim.delivery.label} · ${sim.delivery.speedKmh} km/h`
    : `${fmt.label} · Ready`;
}

function showScreen(next) {
  state.screen = next;
  lobbyView.classList.toggle('hidden', next !== 'TITLE_MENU');
  gameView.classList.toggle('hidden', next === 'TITLE_MENU');
  pauseModal.classList.toggle('hidden', next !== 'PAUSED');
  scorecardModal.classList.toggle('hidden', next !== 'GAME_OVER');
  if (next === 'PAUSED') {
    const stadium = STADIUMS[state.stadiumId];
    document.getElementById('pause-subtitle').textContent =
      `${stadium.name} · ${state.runs}/${state.wickets} (${Math.floor(state.ballsFaced / 6)}.${state.ballsFaced % 6} overs)`;
  }
}

function startNewMatch() {
  const stadium = STADIUMS[state.stadiumId];
  state.runs = 0;
  state.wickets = 0;
  state.ballsFaced = 0;
  state.shots = [];
  state.shieldUsedInMatch = false;

  sim.phase = 'READY_WAIT';
  sim.phaseTimer = 0.7;
  sim.bowlerZ = 25.5;
  sim.stanceX = 0;
  sim.delivery = null;
  sim.outfieldBall = null;
  sim.fielders = createFielders(stadium.boundaryMeters);
  sim.stumpsBroken = false;
  sim.flyingStumps = [];
  sim.callout = null;
  sim.pendingShotProcessed = false;

  showScreen('PLAYING');
  updateHUD();
}

function showScorecard(won, headline) {
  const stadium = STADIUMS[state.stadiumId];
  const fmt = FORMATS[state.format];
  if (state.runs > state.bestScore) {
    state.bestScore = state.runs;
    try {
      localStorage.setItem(BEST_SCORE_KEY, String(state.bestScore));
    } catch {}
  }
  if (won) soundEngine.playCrowdCheer('WIN');

  const fours = state.shots.filter((s) => s.runs === 4).length;
  const sixes = state.shots.filter((s) => s.runs === 6).length;
  const bestHit = state.shots.reduce((m, s) => (s.runs === 6 && s.distanceMeters > m ? s.distanceMeters : m), 0);
  const sr = state.ballsFaced > 0 ? Math.round((state.runs / state.ballsFaced) * 100) : 0;

  document.getElementById('sc-stadium').textContent = `${stadium.name} · ${stadium.city}`;
  const headEl = document.getElementById('sc-headline');
  headEl.textContent = headline;
  headEl.style.color = won ? '#34d399' : '#fbbf24';
  document.getElementById('sc-score').textContent = `${state.runs}/${state.wickets}`;
  document.getElementById('sc-overs').textContent =
    `Overs ${Math.floor(state.ballsFaced / 6)}.${state.ballsFaced % 6}` +
    (fmt.targetRuns !== null ? ` · Target ${fmt.targetRuns}` : '');
  document.getElementById('sc-sr').textContent = String(sr);
  document.getElementById('sc-fours').textContent = String(fours);
  document.getElementById('sc-sixes').textContent = String(sixes);
  document.getElementById('sc-best').textContent = bestHit > 0 ? `${bestHit}m` : '—';
  document.getElementById('sc-balls-count').textContent = `${state.shots.length} balls`;

  // Render SVG Wagon Wheel
  const svg = document.getElementById('wagon-wheel-svg');
  let linesHtml = `
    <circle cx="0" cy="0" r="98" fill="#0F5132" stroke="#F8FAFC" stroke-width="2" />
    <circle cx="0" cy="0" r="48" fill="none" stroke="rgba(255,255,255,0.25)" stroke-dasharray="4 4" />
    <rect x="-4" y="-14" width="8" height="28" fill="#D6BA8A" rx="1" />
  `;
  for (const s of state.shots) {
    if (s.runs <= 0) continue;
    const normDist = Math.min(96, Math.max(18, (s.distanceMeters / stadium.boundaryMeters) * 94));
    const x2 = Math.sin(s.wagonAngleRad) * normDist;
    const y2 = -Math.cos(s.wagonAngleRad) * normDist;
    const stroke = s.runs === 6 ? '#F59E0B' : s.runs === 4 ? '#10B981' : '#38BDF8';
    linesHtml += `<line x1="0" y1="0" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${stroke}" stroke-width="${s.runs >= 4 ? 2.5 : 1.5}" stroke-linecap="round" opacity="0.9" />`;
    linesHtml += `<circle cx="${x2.toFixed(1)}" cy="${y2.toFixed(1)}" r="${s.runs >= 4 ? 3 : 2}" fill="${stroke}" />`;
  }
  svg.innerHTML = linesHtml;

  // Timeline
  const timeline = document.getElementById('sc-timeline');
  timeline.innerHTML = '';
  for (const s of state.shots.slice().reverse()) {
    const row = document.createElement('div');
    row.className = 'timeline-item';
    const color = s.isWicket ? '#f87171' : s.runs === 6 ? '#fbbf24' : s.runs === 4 ? '#34d399' : '#cbd5e1';
    row.innerHTML = `
      <div style="display:flex;align-items:center;gap:0.6rem;min-width:0;">
        <span class="font-mono-score" style="color:#94a3b8;">${s.overLabel}</span>
        <span style="color:#e2e8f0;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${s.shotName}</span>
      </div>
      <span class="font-mono-score" style="font-weight:700;color:${color};">${s.isWicket ? 'W' : s.runs}</span>
    `;
    timeline.appendChild(row);
  }

  updateLobbyUI();
  showScreen('GAME_OVER');
}

function finishBall(runs, isWicket, shotName, wagonAngleRad, distanceMeters, dismissalText) {
  if (sim.pendingShotProcessed) return;
  sim.pendingShotProcessed = true;

  let finalWicket = isWicket;
  const shieldAvailable = state.perks.isSubscribed && state.perks.freeHitShieldEnabled && !state.shieldUsedInMatch;
  if (isWicket && shieldAvailable) {
    finalWicket = false;
    state.shieldUsedInMatch = true;
    sim.stumpsBroken = false;
    sim.flyingStumps = [];
    sim.callout = {
      title: 'SHIELD SAVE!',
      subtitle: '@asbeyond2k27 Free-Hit Rescue',
      color: '#10B981',
      expiresAt: performance.now() + 1900,
    };
    soundEngine.playUnlock();
  }

  const overNum = Math.floor(state.ballsFaced / 6);
  const ballInOver = (state.ballsFaced % 6) + 1;
  const record = {
    ballNumber: state.ballsFaced + 1,
    overLabel: `${overNum}.${ballInOver}`,
    runs: finalWicket ? 0 : runs,
    isWicket: finalWicket,
    dismissalText,
    shotName,
    wagonAngleRad,
    distanceMeters: Math.round(distanceMeters),
    deliveryLabel: sim.delivery ? sim.delivery.label : 'Delivery',
  };

  state.runs += record.runs;
  if (record.isWicket) state.wickets += 1;
  state.ballsFaced += 1;
  state.shots.push(record);
  updateHUD();

  sim.phase = 'BALL_RESULT';
  sim.phaseTimer = 1.35;

  const fmt = FORMATS[state.format];
  if (fmt.targetRuns !== null && state.runs >= fmt.targetRuns) {
    const remW = fmt.maxWickets - state.wickets;
    showScorecard(true, `Victory! Won by ${remW} ${remW === 1 ? 'wicket' : 'wickets'}`);
  } else if (state.wickets >= fmt.maxWickets) {
    showScorecard(
      fmt.targetRuns === null && state.runs >= 30,
      fmt.targetRuns !== null ? `All Out · ${fmt.targetRuns - state.runs} runs short` : `Innings Complete · ${state.runs} Runs`
    );
  } else if (fmt.maxBalls !== null && state.ballsFaced >= fmt.maxBalls) {
    const won = fmt.targetRuns !== null ? state.runs >= fmt.targetRuns : true;
    const diff = (fmt.targetRuns || 0) - state.runs;
    showScorecard(won, won ? 'Victory!' : `Chase Short by ${diff} ${diff === 1 ? 'run' : 'runs'}`);
  }
}

// --- Canvas Pointer & Keyboard Handlers ---
canvas.addEventListener('pointerdown', (e) => {
  if (state.screen !== 'PLAYING' || state.promoOpen) return;
  canvas.setPointerCapture(e.pointerId);
  const rect = canvas.getBoundingClientRect();
  sim.swipeActive = true;
  sim.swipePoints = [{ x: e.clientX - rect.left, y: e.clientY - rect.top, t: performance.now() }];
});

canvas.addEventListener('pointermove', (e) => {
  if (!sim.swipeActive) return;
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  const now = performance.now();
  sim.swipePoints.push({ x, y, t: now });
  if (sim.swipePoints.length > 16) sim.swipePoints.shift();

  if (sim.phase === 'BALL_FLIGHT' && sim.delivery && sim.delivery.z < 7.5 && !sim.swing.active) {
    const start = sim.swipePoints[0];
    const dx = x - start.x;
    const dy = y - start.y;
    const dist = Math.hypot(dx, dy);
    if (dist >= 46) {
      const dtMs = Math.max(16, now - start.t);
      const speedPx = dist / dtMs;
      const angleRad = Math.atan2(dx, -dy);
      const power = Math.min(1, Math.max(0.32, (dist / 135) * 0.6 + (speedPx / 1.4) * 0.4));
      triggerSwing(angleRad, power);
      sim.swipeActive = false;
    }
  }
});

function onPointerEnd(e) {
  if (!sim.swipeActive) return;
  sim.swipeActive = false;
  const rect = canvas.getBoundingClientRect();
  const endX = e.clientX - rect.left;
  const endY = e.clientY - rect.top;
  const start = sim.swipePoints[0];
  if (!start) return;

  const dx = endX - start.x;
  const dy = endY - start.y;
  const dist = Math.hypot(dx, dy);
  const dtMs = Math.max(20, performance.now() - start.t);

  if (dist < 18) {
    if (sim.phase === 'READY_WAIT' || sim.phase === 'BOWLER_RUNUP') {
      const rel = endX / rect.width;
      if (rel < 0.42) sim.stanceX = Math.max(-0.46, sim.stanceX - 0.14);
      else if (rel > 0.58) sim.stanceX = Math.min(0.46, sim.stanceX + 0.14);
    } else if (sim.phase === 'BALL_FLIGHT') {
      triggerSwing(Math.PI, 0.35);
    }
    return;
  }

  const angleRad = Math.atan2(dx, -dy);
  const speedPx = dist / dtMs;
  const power = Math.min(1, Math.max(0.3, (dist / 145) * 0.55 + (speedPx / 1.35) * 0.45));
  triggerSwing(angleRad, power);
}
canvas.addEventListener('pointerup', onPointerEnd);
canvas.addEventListener('pointercancel', onPointerEnd);

window.addEventListener('keydown', (e) => {
  if (state.screen !== 'PLAYING' || state.promoOpen) return;
  if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') { e.preventDefault(); triggerSwing(0, 0.88); }
  else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') { e.preventDefault(); triggerSwing(-1.15, 0.85); }
  else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') { e.preventDefault(); triggerSwing(1.15, 0.85); }
  else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') { e.preventDefault(); triggerSwing(Math.PI, 0.4); }
  else if (e.key === ' ') { e.preventDefault(); triggerSwing(-0.3, 0.96); }
  else if (e.key === 'q' || e.key === 'Q') sim.stanceX = Math.max(-0.48, sim.stanceX - 0.14);
  else if (e.key === 'e' || e.key === 'E') sim.stanceX = Math.min(0.48, sim.stanceX + 0.14);
});

// --- Main 60fps Game Loop ---
let lastTime = performance.now();
function gameLoop(now) {
  requestAnimationFrame(gameLoop);
  const dt = Math.min(0.035, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  if (state.screen !== 'PLAYING' && state.screen !== 'PAUSED') return;

  const stadium = STADIUMS[state.stadiumId];
  const parent = canvas.parentElement;
  if (parent) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = parent.clientWidth;
    const h = parent.clientHeight;
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const width = canvas.clientWidth || 960;
  const height = canvas.clientHeight || 540;

  if (state.screen === 'PLAYING' && !state.promoOpen) {
    if (sim.crowdExcitement > 0) sim.crowdExcitement = Math.max(0, sim.crowdExcitement - dt * 0.7);
    if (sim.phase !== 'OUTFIELD_FLIGHT' && sim.phase !== 'BALL_RESULT') {
      sim.camX += (sim.stanceX * 0.25 - sim.camX) * Math.min(1, dt * 10);
      sim.camY += (2.5 - sim.camY) * Math.min(1, dt * 9);
      sim.camZ += (-4.9 - sim.camZ) * Math.min(1, dt * 9);
      sim.camTilt += (0.045 - sim.camTilt) * Math.min(1, dt * 9);
    }

    for (const fs of sim.flyingStumps) {
      fs.vy -= 9.81 * dt;
      fs.x += fs.vx * dt;
      fs.y += fs.vy * dt;
      fs.z += fs.vz * dt;
      fs.angle += fs.vAngle * dt;
      if (fs.y < 0.05) {
        fs.y = 0.05;
        fs.vy = Math.abs(fs.vy) * 0.35;
        fs.vx *= 0.7;
        fs.vz *= 0.7;
      }
    }

    if (sim.phase === 'READY_WAIT') {
      sim.phaseTimer -= dt;
      if (sim.phaseTimer <= 0) {
        sim.phase = 'BOWLER_RUNUP';
        sim.bowlerZ = 25.5;
        sim.stumpsBroken = false;
        sim.flyingStumps = [];
        sim.pendingShotProcessed = false;
        sim.outfieldBall = null;
        sim.lastTimingLabel = null;
        for (const f of sim.fielders) {
          f.x = f.homeX;
          f.z = f.homeZ;
          f.hasBall = false;
        }
        sim.delivery = generateDelivery(stadium, state.ballsFaced);
        updateHUD();
      }
    } else if (sim.phase === 'BOWLER_RUNUP') {
      sim.bowlerZ -= 5.8 * dt;
      if (sim.bowlerZ <= PITCH_LENGTH) {
        sim.bowlerZ = PITCH_LENGTH;
        sim.phase = 'BALL_FLIGHT';
      }
    } else if (sim.phase === 'BALL_FLIGHT' && sim.delivery) {
      if (stepBallDelivery(sim.delivery, dt)) soundEngine.playBounce();

      if (sim.swing.active && !sim.swing.evaluated) {
        const elapsed = (now - sim.swing.startTime) / 1000;
        if (elapsed >= 0.03 && elapsed <= 0.16 && sim.delivery.z <= 2.35 && sim.delivery.z >= -0.25) {
          sim.swing.evaluated = true;
          const res = evaluateBatContact(sim.delivery, sim.swing.angleRad, sim.swing.power, sim.stanceX);
          sim.lastTimingLabel = res.timing;
          if (res.contact && res.outfieldBall) {
            if (res.timing === 'EDGE') soundEngine.playEdge();
            else soundEngine.playBatHit(sim.swing.power, res.timing === 'PERFECT');
            sim.outfieldBall = res.outfieldBall;
            sim.phase = 'OUTFIELD_FLIGHT';
            if (res.timing === 'PERFECT') {
              sim.callout = { title: 'SWEET SPOT!', subtitle: res.shotName, color: '#F59E0B', expiresAt: now + 900 };
            }
          }
        } else if (elapsed > 0.18) {
          sim.swing.evaluated = true;
        }
      }

      if (sim.swing.active && (now - sim.swing.startTime) / 1000 > sim.swing.duration) {
        sim.swing.active = false;
      }

      if (sim.phase === 'BALL_FLIGHT') {
        const b = sim.delivery;
        if (b.z <= 0.08 && b.z >= -0.35) {
          if (Math.abs(b.x) <= STUMP_HALF_WIDTH + 0.04 && b.y <= STUMP_HEIGHT + 0.03) {
            sim.stumpsBroken = true;
            soundEngine.playStumps();
            sim.flyingStumps = [-1, 0, 1].map((idx) => ({
              x: idx * STUMP_HALF_WIDTH,
              y: 0.35,
              z: 0,
              vx: (Math.random() - 0.5) * 3.5 + idx * 1.4,
              vy: 3.4 + Math.random() * 2.2,
              vz: -4.2 - Math.random() * 2.5,
              angle: 0,
              vAngle: (Math.random() - 0.5) * 14,
            }));
            sim.callout = { title: 'BOWLED!', subtitle: `${b.label} · ${b.speedKmh} km/h`, color: '#EF4444', expiresAt: now + 1800 };
            finishBall(0, true, 'Missed', 0, 0, 'Clean Bowled');
          } else if (Math.abs(b.x - sim.stanceX) < 0.16 && Math.abs(b.x) <= STUMP_HALF_WIDTH + 0.01 && b.y < 0.52 && !sim.swing.active) {
            soundEngine.playBounce();
            sim.callout = { title: 'OUT · LBW!', subtitle: `Plumb in front · ${b.label}`, color: '#EF4444', expiresAt: now + 1800 };
            finishBall(0, true, 'Pad Strike', 0, 0, 'LBW');
          }
        } else if (b.z < -2.4) {
          sim.callout = { title: 'DOT BALL', subtitle: sim.swing.evaluated ? 'Play & Miss' : 'Well Left', color: '#94A3B8', expiresAt: now + 1100 };
          finishBall(0, false, sim.swing.evaluated ? 'Play & Miss' : 'Leave', 0, 0);
        }
      }
    } else if (sim.phase === 'OUTFIELD_FLIGHT' && sim.outfieldBall) {
      const ob = sim.outfieldBall;
      const outcome = stepOutfieldSimulation(ob, sim.fielders, stadium, dt);

      sim.camX += (ob.x * 0.28 - sim.camX) * Math.min(1, dt * 4);
      sim.camY += (Math.min(22, 8 + ob.distanceMeters * 0.24) - sim.camY) * Math.min(1, dt * 4);
      sim.camZ += (Math.min(-14, ob.z - 34) - sim.camZ) * Math.min(1, dt * 4);
      sim.camTilt += (0.22 - sim.camTilt) * Math.min(1, dt * 4);

      if (outcome.event === 'BOUNDARY_SIX') {
        sim.crowdExcitement = 1.0;
        soundEngine.playCrowdCheer('SIX');
        const dist = Math.round(ob.distanceMeters + 8 + ob.maxHeight * 0.8);
        sim.callout = { title: `SIX! · ${dist}m`, subtitle: ob.shotName, color: '#F59E0B', expiresAt: now + 1800 };
        finishBall(6, false, ob.shotName, Math.atan2(ob.x, ob.z), dist);
      } else if (outcome.event === 'BOUNDARY_FOUR') {
        sim.crowdExcitement = 0.75;
        soundEngine.playCrowdCheer('FOUR');
        sim.callout = { title: 'FOUR!', subtitle: ob.shotName, color: '#10B981', expiresAt: now + 1600 };
        finishBall(4, false, ob.shotName, Math.atan2(ob.x, ob.z), stadium.boundaryMeters);
      } else if (outcome.event === 'CAUGHT_OUT') {
        soundEngine.playCrowdCheer('FOUR');
        sim.callout = { title: 'CAUGHT OUT!', subtitle: `Caught by ${outcome.fielderName || 'Fielder'}`, color: '#EF4444', expiresAt: now + 1800 };
        finishBall(0, true, ob.shotName, Math.atan2(ob.x, ob.z), ob.distanceMeters, `Caught (${outcome.fielderName})`);
      } else if (outcome.event === 'STOPPED') {
        const r = outcome.runs;
        sim.callout = { title: r === 0 ? 'DOT BALL' : `${r} ${r === 1 ? 'RUN' : 'RUNS'}`, subtitle: ob.shotName, color: r > 0 ? '#38BDF8' : '#94A3B8', expiresAt: now + 1300 };
        finishBall(r, false, ob.shotName, Math.atan2(ob.x, ob.z), ob.distanceMeters);
      }
    } else if (sim.phase === 'BALL_RESULT') {
      sim.phaseTimer -= dt;
      if (sim.phaseTimer <= 0) {
        sim.phase = 'READY_WAIT';
        sim.phaseTimer = 0.45;
        sim.delivery = null;
        updateHUD();
      }
    }
  }

  // --- Render 2.5D Stadium Scene ---
  const isOutfieldCam = sim.phase === 'OUTFIELD_FLIGHT' || sim.phase === 'BALL_RESULT';
  const targetGroundHorizon = isOutfieldCam ? height * 0.22 : height * 0.28;
  const groundHorizonY = targetGroundHorizon;
  const focal = Math.max(360, Math.min(width * 1.12, height * 0.84));
  const horizonOffset = groundHorizonY + focal * Math.tan(sim.camTilt);

  const project = (wx, wy, wz) => {
    const rx = wx - sim.camX;
    const ry = wy - sim.camY;
    const rz = wz - sim.camZ;
    const cosT = Math.cos(sim.camTilt);
    const sinT = Math.sin(sim.camTilt);
    const depth = rz * cosT - ry * sinT;
    const camUp = ry * cosT + rz * sinT;
    if (depth <= 0.6) return null;
    const scale = focal / depth;
    return { sx: width * 0.5 + rx * scale, sy: horizonOffset - camUp * scale, scale, depth };
  };

  // Sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundHorizonY + 12);
  skyGrad.addColorStop(0, stadium.skyTop);
  skyGrad.addColorStop(1, stadium.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, groundHorizonY + 12);

  if (stadium.isNight) {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let i = 0; i < 24; i++) {
      ctx.fillRect(((i * 197) % 100) * 0.01 * width, ((i * 89) % 70) * 0.0024 * height, 1.5, 1.5);
    }
    for (const tx of [width * 0.14, width * 0.34, width * 0.66, width * 0.86]) {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(tx, groundHorizonY - 4);
      ctx.lineTo(tx, groundHorizonY - 76);
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.fillRect(tx - 16, groundHorizonY - 86, 32, 12);
      const beam = ctx.createLinearGradient(tx, groundHorizonY - 78, tx, groundHorizonY + 120);
      beam.addColorStop(0, 'rgba(186, 230, 253, 0.22)');
      beam.addColorStop(1, 'rgba(186, 230, 253, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(tx - 15, groundHorizonY - 74);
      ctx.lineTo(tx + 15, groundHorizonY - 74);
      ctx.lineTo(tx + 95, groundHorizonY + 110);
      ctx.lineTo(tx - 95, groundHorizonY + 110);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const sunX = stadium.id === 'heritage-oval' ? width * 0.82 : width * 0.22;
    const sunY = groundHorizonY * 0.44;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 90);
    sunGlow.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
    sunGlow.addColorStop(0.3, 'rgba(253, 224, 71, 0.38)');
    sunGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 90, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant Stadium Tier Wall (strictly above groundHorizonY so pitch never overlaps stands!)
  const standH = 38;
  const standTop = groundHorizonY - standH;
  ctx.fillStyle = stadium.standColor;
  ctx.fillRect(0, standTop, width, standH);

  // Sightscreen aligned with world center (x=0) at far boundary!
  const sightCenterProj = project(0, 0, stadium.boundaryMeters + 6);
  const sightScreenX = sightCenterProj ? sightCenterProj.sx : width * 0.5;
  const sightW = Math.min(110, width * 0.22);
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(sightScreenX - sightW * 0.5, groundHorizonY - 32, sightW, 32);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1;
  ctx.strokeRect(sightScreenX - sightW * 0.5, groundHorizonY - 32, sightW, 32);

  const crowdCols = Math.floor(width / 12);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < crowdCols; c++) {
      const cx = c * 12 + (r % 2) * 5;
      if (Math.abs(cx - sightScreenX) < sightW * 0.55) continue;
      const wave = sim.crowdExcitement > 0.05 ? Math.sin(now * 0.015 + c * 0.7) * 4 * sim.crowdExcitement : 0;
      const cy = standTop + 9 + r * 10 - Math.abs(wave);
      ctx.fillStyle = (c + r) % 3 === 0 ? stadium.accentColor : (c + r) % 2 === 0 ? '#E2E8F0' : '#94A3B8';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Outfield Grass Base (strictly from groundHorizonY downward)
  ctx.fillStyle = stadium.turfDark;
  ctx.fillRect(0, groundHorizonY, width, height - groundHorizonY);

  // Mowed Turf Stripes projected accurately below groundHorizonY
  const bandZ = [-45, -25, -10, 0, 8, 16, 25, 36, 48, 62, 82, 110];
  for (let i = 0; i < bandZ.length - 1; i++) {
    const p1 = project(0, 0, bandZ[i]);
    const p2 = project(0, 0, bandZ[i + 1]);
    if (!p1 || !p2) continue;
    const yTop = Math.max(groundHorizonY, Math.min(height, p2.sy));
    const yBot = Math.max(groundHorizonY, Math.min(height, p1.sy));
    if (yBot > yTop && i % 2 === 0) {
      ctx.fillStyle = stadium.turfLight;
      ctx.fillRect(0, yTop, width, yBot - yTop);
    }
  }

  // Stadium Perimeter Track & Boundary Oval
  const drawRing = (radius, stroke, lineW, dash = [], fillStyle = null) => {
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineW;
    ctx.setLineDash(dash);
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const pt = project(Math.sin(a) * radius, 0.02, Math.cos(a) * radius + 10);
      if (!pt || pt.sy < groundHorizonY) { started = false; continue; }
      if (!started) { ctx.moveTo(pt.sx, pt.sy); started = true; }
      else ctx.lineTo(pt.sx, pt.sy);
    }
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    ctx.stroke();
    ctx.restore();
  };
  drawRing(stadium.boundaryMeters, '#F8FAFC', 3.5);
  drawRing(27.5, 'rgba(255,255,255,0.28)', 1.5, [8, 8]);

  // 22-Yard Clay Pitch (with safe near-plane clamping)
  const nearZ = Math.max(sim.camZ + 1.1, -1.8);
  const bl = project(-1.52, 0, nearZ);
  const br = project(1.52, 0, nearZ);
  const tr = project(1.52, 0, PITCH_LENGTH + 1.8);
  const tl = project(-1.52, 0, PITCH_LENGTH + 1.8);
  if (bl && br && tr && tl) {
    ctx.fillStyle = stadium.pitchColor;
    ctx.beginPath();
    ctx.moveTo(bl.sx, bl.sy);
    ctx.lineTo(br.sx, br.sy);
    ctx.lineTo(tr.sx, tr.sy);
    ctx.lineTo(tl.sx, tl.sy);
    ctx.closePath();
    ctx.fill();
  }

  const drawLine = (x1, z1, x2, z2, lw) => {
    const a = project(x1, 0.005, z1);
    const b = project(x2, 0.005, z2);
    if (!a || !b) return;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.stroke();
  };
  drawLine(-1.82, 1.22, 1.82, 1.22, 2.5);
  drawLine(-1.32, 0, 1.32, 0, 2);
  drawLine(-1.32, -1.2, -1.32, 1.22, 1.8);
  drawLine(1.32, -1.2, 1.32, 1.22, 1.8);
  drawLine(-1.82, PITCH_LENGTH - 1.22, 1.82, PITCH_LENGTH - 1.22, 1.6);

  // Far Stumps
  for (const sx of [-STUMP_HALF_WIDTH, 0, STUMP_HALF_WIDTH]) {
    const bot = project(sx, 0, PITCH_LENGTH);
    const top = project(sx, STUMP_HEIGHT, PITCH_LENGTH);
    if (bot && top) {
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = Math.max(1.5, 0.025 * bot.scale);
      ctx.beginPath();
      ctx.moveTo(bot.sx, bot.sy);
      ctx.lineTo(top.sx, top.sy);
      ctx.stroke();
    }
  }

  // Fielders
  for (const f of sim.fielders) {
    const fp = project(f.x, 0, f.z);
    if (!fp || fp.sy < groundHorizonY) continue;
    const hPx = Math.max(8, 1.72 * fp.scale);
    const wPx = Math.max(4, 0.45 * fp.scale);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(fp.sx, fp.sy, wPx * 0.9, wPx * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1D4ED8';
    ctx.fillRect(fp.sx - wPx * 0.45, fp.sy - hPx * 0.72, wPx * 0.9, hPx * 0.45);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(fp.sx - wPx * 0.38, fp.sy - hPx * 0.28, wPx * 0.76, hPx * 0.28);
    ctx.fillStyle = '#FDBA74';
    ctx.beginPath();
    ctx.arc(fp.sx, fp.sy - hPx * 0.85, Math.max(2.2, wPx * 0.32), 0, Math.PI * 2);
    ctx.fill();
  }

  // Bowler
  const bowlerPos = project(-0.36, 0, sim.bowlerZ);
  if (bowlerPos) {
    const hPx = Math.max(16, 1.82 * bowlerPos.scale);
    const wPx = Math.max(6, 0.52 * bowlerPos.scale);
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(bowlerPos.sx, bowlerPos.sy, wPx, wPx * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#DC2626';
    ctx.fillRect(bowlerPos.sx - wPx * 0.45, bowlerPos.sy - hPx * 0.74, wPx * 0.9, hPx * 0.42);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(bowlerPos.sx - wPx * 0.35, bowlerPos.sy - hPx * 0.32, wPx * 0.7, hPx * 0.32);
    const armAngle = sim.phase === 'BOWLER_RUNUP' ? (25.5 - sim.bowlerZ) * 2.1 : 1.1;
    ctx.strokeStyle = '#FDBA74';
    ctx.lineWidth = Math.max(2, wPx * 0.22);
    ctx.beginPath();
    ctx.moveTo(bowlerPos.sx - wPx * 0.35, bowlerPos.sy - hPx * 0.65);
    ctx.lineTo(bowlerPos.sx - wPx * 0.35 + Math.cos(armAngle) * hPx * 0.38, bowlerPos.sy - hPx * 0.65 - Math.sin(armAngle) * hPx * 0.38);
    ctx.stroke();
    ctx.fillStyle = '#FDBA74';
    ctx.beginPath();
    ctx.arc(bowlerPos.sx, bowlerPos.sy - hPx * 0.87, Math.max(3, wPx * 0.33), 0, Math.PI * 2);
    ctx.fill();
  }

  // Bounce target & Hawk-Arc Predictor
  if (sim.delivery && (sim.phase === 'BOWLER_RUNUP' || sim.phase === 'BALL_FLIGHT')) {
    const d = sim.delivery;
    const bp = project(d.targetBounceX, 0.01, d.targetBounceZ);
    if (bp) {
      const ringColor =
        d.kind === 'YORKER' ? 'rgba(239, 68, 68, 0.85)'
        : d.kind === 'BOUNCER' ? 'rgba(245, 158, 11, 0.85)'
        : d.style === 'SPIN' ? 'rgba(56, 189, 248, 0.85)'
        : 'rgba(255, 255, 255, 0.78)';
      const rX = Math.max(8, 0.26 * bp.scale);
      const rY = Math.max(3, 0.09 * bp.scale);
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(bp.sx, bp.sy, rX, rY, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (state.perks.isSubscribed && state.perks.trajectoryAidEnabled && sim.phase === 'BALL_FLIGHT') {
      const pred = predictBallPath(d);
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      ctx.beginPath();
      let started = false;
      for (const pt of pred) {
        const pr = project(pt.x, pt.y, pt.z);
        if (!pr) continue;
        if (!started) { ctx.moveTo(pr.sx, pr.sy); started = true; }
        else ctx.lineTo(pr.sx, pr.sy);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  // Near Stumps
  if (!sim.stumpsBroken) {
    for (const sx of [-STUMP_HALF_WIDTH, 0, STUMP_HALF_WIDTH]) {
      const bot = project(sx, 0, 0);
      const top = project(sx, STUMP_HEIGHT, 0);
      if (bot && top) {
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = Math.max(3, 0.032 * bot.scale);
        ctx.beginPath();
        ctx.moveTo(bot.sx, bot.sy);
        ctx.lineTo(top.sx, top.sy);
        ctx.stroke();
      }
    }
    const bL = project(-STUMP_HALF_WIDTH, STUMP_HEIGHT + 0.015, 0);
    const bR = project(STUMP_HALF_WIDTH, STUMP_HEIGHT + 0.015, 0);
    if (bL && bR) {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(bL.sx, bL.sy);
      ctx.lineTo(bR.sx, bR.sy);
      ctx.stroke();
    }
  } else {
    for (const fs of sim.flyingStumps) {
      const c = project(fs.x, fs.y, fs.z);
      if (!c) continue;
      const len = Math.max(18, STUMP_HEIGHT * 0.5 * c.scale);
      ctx.save();
      ctx.translate(c.sx, c.sy);
      ctx.rotate(fs.angle);
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -len);
      ctx.lineTo(0, len);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Ball
  const activeBall = sim.phase === 'BALL_FLIGHT' ? sim.delivery : sim.phase === 'OUTFIELD_FLIGHT' ? sim.outfieldBall : null;
  if (activeBall) {
    if (activeBall.trail.length > 1) {
      ctx.save();
      ctx.beginPath();
      let started = false;
      for (const t of activeBall.trail) {
        const tp = project(t.x, t.y, t.z);
        if (!tp) continue;
        if (!started) { ctx.moveTo(tp.sx, tp.sy); started = true; }
        else ctx.lineTo(tp.sx, tp.sy);
      }
      ctx.strokeStyle = sim.phase === 'OUTFIELD_FLIGHT' ? 'rgba(245, 158, 11, 0.52)' : 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = sim.phase === 'OUTFIELD_FLIGHT' ? 3 : 2;
      ctx.stroke();
      ctx.restore();
    }
    const sh = project(activeBall.x, 0.01, activeBall.z);
    if (sh) {
      const shR = Math.max(3, 0.06 * sh.scale * Math.max(0.45, 1 - activeBall.y * 0.14));
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(sh.sx, sh.sy, shR, shR * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const bp = project(activeBall.x, activeBall.y, activeBall.z);
    if (bp) {
      const r = Math.max(4, Math.min(18, 0.048 * bp.scale));
      const grad = ctx.createRadialGradient(bp.sx - r * 0.3, bp.sy - r * 0.3, r * 0.1, bp.sx, bp.sy, r);
      grad.addColorStop(0, '#F87171');
      grad.addColorStop(0.55, '#DC2626');
      grad.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bp.sx, bp.sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.85)';
      ctx.lineWidth = Math.max(1, r * 0.16);
      const seam = sim.delivery ? sim.delivery.seamAngle : 0.5;
      ctx.beginPath();
      ctx.moveTo(bp.sx + Math.cos(seam) * r * 0.8, bp.sy + Math.sin(seam) * r * 0.8);
      ctx.lineTo(bp.sx - Math.cos(seam) * r * 0.8, bp.sy - Math.sin(seam) * r * 0.8);
      ctx.stroke();
    }
  }

  // Batter
  const batBase = project(sim.stanceX - 0.38, 0, 1.05);
  if (batBase && batBase.sy >= groundHorizonY) {
    const hPx = Math.max(14, 1.76 * batBase.scale);
    const wPx = Math.max(5, 0.46 * batBase.scale);
    const isGolden = state.perks.isSubscribed && state.perks.goldenBatEnabled;
    ctx.save();
    ctx.globalAlpha = sim.phase === 'OUTFIELD_FLIGHT' ? 0.96 : 0.88;
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(batBase.sx - wPx * 0.38, batBase.sy - hPx * 0.42, wPx * 0.32, hPx * 0.42);
    ctx.fillRect(batBase.sx + wPx * 0.06, batBase.sy - hPx * 0.42, wPx * 0.32, hPx * 0.42);
    ctx.fillStyle = isGolden ? '#065F46' : '#0F172A';
    ctx.fillRect(batBase.sx - wPx * 0.44, batBase.sy - hPx * 0.78, wPx * 0.88, hPx * 0.38);
    ctx.fillStyle = isGolden ? '#D97706' : '#1E293B';
    ctx.beginPath();
    ctx.arc(batBase.sx, batBase.sy - hPx * 0.9, Math.max(2.5, wPx * 0.34), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = Math.max(1, wPx * 0.05);
    ctx.stroke();

    let batRot = -0.35;
    let batReachX = wPx * 0.45;
    let batReachY = -hPx * 0.48;
    if (sim.swing.active) {
      const t = Math.min(1, (now - sim.swing.startTime) / 1000 / sim.swing.duration);
      const swingArc = Math.sin(t * Math.PI);
      batRot = sim.swing.angleRad * 0.85 * swingArc;
      batReachX += Math.sin(sim.swing.angleRad) * wPx * 1.45 * swingArc;
      batReachY -= Math.cos(sim.swing.angleRad) * hPx * 0.16 * swingArc;
      if (swingArc > 0.25) {
        ctx.strokeStyle = isGolden ? 'rgba(245, 158, 11, 0.75)' : 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = Math.max(1.5, wPx * (isGolden ? 0.16 : 0.1));
        ctx.beginPath();
        ctx.arc(batBase.sx + wPx * 0.3, batBase.sy - hPx * 0.45, hPx * 0.42, -1.2, 1.2);
        ctx.stroke();
      }
    }
    const handleW = Math.max(1.5, wPx * 0.16);
    const bladeW = Math.max(4, wPx * 0.42);
    ctx.save();
    ctx.translate(batBase.sx + batReachX, batBase.sy + batReachY);
    ctx.rotate(batRot);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-handleW * 0.5, -hPx * 0.24, handleW, hPx * 0.18);
    ctx.fillStyle = isGolden ? '#FBBF24' : '#E5C07B';
    ctx.strokeStyle = isGolden ? '#B45309' : '#92400E';
    ctx.lineWidth = Math.max(1, wPx * 0.04);
    ctx.fillRect(-bladeW * 0.5, -hPx * 0.06, bladeW, hPx * 0.38);
    ctx.strokeRect(-bladeW * 0.5, -hPx * 0.06, bladeW, hPx * 0.38);
    ctx.restore();
    ctx.restore();
  }

  // Swipe trail
  if (sim.swipeActive && sim.swipePoints.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = state.perks.isSubscribed && state.perks.goldenBatEnabled ? '#FBBF24' : '#38BDF8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sim.swipePoints[0].x, sim.swipePoints[0].y);
    for (let i = 1; i < sim.swipePoints.length; i++) ctx.lineTo(sim.swipePoints[i].x, sim.swipePoints[i].y);
    ctx.stroke();
    ctx.restore();
  }

  // Callout Banner
  if (sim.callout && now < sim.callout.expiresAt) {
    const remaining = (sim.callout.expiresAt - now) / 1000;
    ctx.save();
    ctx.globalAlpha = Math.min(1, remaining * 2.5);
    const boxW = Math.min(340, width * 0.72);
    const boxH = 64;
    const bx = (width - boxW) * 0.5;
    const by = height * 0.16;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 12);
    ctx.fill();
    ctx.strokeStyle = sim.callout.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = sim.callout.color;
    ctx.font = '800 28px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sim.callout.title, width * 0.5, by + 32);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(sim.callout.subtitle, width * 0.5, by + 51);
    ctx.restore();
  }
}

// --- Event Wiring ---
document.querySelectorAll('.stadium-card').forEach((card) => {
  card.addEventListener('click', () => {
    state.stadiumId = card.dataset.stadium;
    updateLobbyUI();
  });
});

document.querySelectorAll('.format-card').forEach((card) => {
  card.addEventListener('click', () => {
    state.format = card.dataset.format;
    updateLobbyUI();
  });
});

document.getElementById('btn-start-match').addEventListener('click', startNewMatch);
document.getElementById('btn-play-again').addEventListener('click', startNewMatch);
document.getElementById('btn-change-stadium').addEventListener('click', () => showScreen('TITLE_MENU'));

function toggleMute() {
  soundEngine.muted = !soundEngine.muted;
  updateLobbyUI();
}
document.getElementById('btn-mute-lobby').addEventListener('click', toggleMute);
document.getElementById('btn-mute-hud').addEventListener('click', toggleMute);

document.getElementById('btn-pause-hud').addEventListener('click', () => {
  showScreen(state.screen === 'PAUSED' ? 'PLAYING' : 'PAUSED');
});
document.getElementById('btn-resume').addEventListener('click', () => showScreen('PLAYING'));
document.getElementById('btn-restart').addEventListener('click', startNewMatch);
document.getElementById('btn-exit-lobby').addEventListener('click', () => showScreen('TITLE_MENU'));

document.getElementById('btn-step-off').addEventListener('click', () => {
  sim.stanceX = Math.max(-0.48, sim.stanceX - 0.14);
});
document.getElementById('btn-step-leg').addEventListener('click', () => {
  sim.stanceX = Math.min(0.48, sim.stanceX + 0.14);
});

function openPromoModal() {
  state.promoOpen = true;
  promoModal.classList.remove('hidden');
  updateLobbyUI();
}
function closePromoModal() {
  state.promoOpen = false;
  promoModal.classList.add('hidden');
  updateLobbyUI();
}

document.getElementById('btn-promo-hero').addEventListener('click', openPromoModal);
document.getElementById('btn-promo-locker').addEventListener('click', openPromoModal);
document.getElementById('btn-promo-hud').addEventListener('click', openPromoModal);
document.getElementById('btn-close-promo').addEventListener('click', closePromoModal);

document.getElementById('btn-visit-youtube').addEventListener('click', () => {
  state.perks.channelVisited = true;
  savePerks();
  updateLobbyUI();
});

document.getElementById('btn-claim-perks').addEventListener('click', () => {
  if (state.perks.isSubscribed) {
    closePromoModal();
    return;
  }
  if (!state.perks.channelVisited) return;
  soundEngine.playUnlock();
  state.perks.isSubscribed = true;
  state.perks.goldenBatEnabled = true;
  state.perks.trajectoryAidEnabled = true;
  state.perks.freeHitShieldEnabled = true;
  savePerks();
  updateLobbyUI();
  if (state.screen !== 'TITLE_MENU') updateHUD();
});

['toggle-golden-bat', 'toggle-trajectory', 'toggle-shield'].forEach((id) => {
  document.getElementById(id).addEventListener('click', () => {
    if (!state.perks.isSubscribed) return;
    const key = id === 'toggle-golden-bat' ? 'goldenBatEnabled'
      : id === 'toggle-trajectory' ? 'trajectoryAidEnabled'
      : 'freeHitShieldEnabled';
    state.perks[key] = !state.perks[key];
    savePerks();
    updateLobbyUI();
    if (state.screen !== 'TITLE_MENU') updateHUD();
  });
});

// --- PWA Install & Offline Handling ---
const isStandalone =
  window.matchMedia('(display-mode: standalone)').matches ||
  window.navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);

function syncInstallButtons() {
  const lobbyBtn = document.getElementById('btn-pwa-lobby');
  const hudBtn = document.getElementById('btn-pwa-hud');
  if (isStandalone) {
    lobbyBtn.classList.add('hidden');
    hudBtn.classList.add('hidden');
    return;
  }
  if (state.deferredPrompt) {
    lobbyBtn.className = 'btn btn-emerald';
    lobbyBtn.textContent = 'Install Offline App';
    hudBtn.className = 'btn btn-emerald';
    hudBtn.textContent = 'Install';
  } else if (isIOS) {
    lobbyBtn.textContent = 'Install on iOS';
    hudBtn.textContent = 'iOS App';
  }
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  state.deferredPrompt = e;
  syncInstallButtons();
});

window.addEventListener('appinstalled', () => {
  state.deferredPrompt = null;
  document.getElementById('btn-pwa-lobby').classList.add('hidden');
  document.getElementById('btn-pwa-hud').classList.add('hidden');
});

async function handleInstallClick() {
  if (state.deferredPrompt) {
    await state.deferredPrompt.prompt();
    const res = await state.deferredPrompt.userChoice;
    if (res.outcome === 'accepted') {
      state.deferredPrompt = null;
      syncInstallButtons();
    }
    return;
  }
  const titleEl = document.getElementById('install-modal-title');
  const bodyEl = document.getElementById('install-modal-body');
  if (isIOS) {
    titleEl.textContent = 'Install on iPhone or iPad';
    bodyEl.innerHTML = '1. Tap the <strong>Share</strong> icon in Safari.<br/>2. Scroll down and select <strong>Add to Home Screen</strong>.<br/>3. Launch Cricket Swipe Pro anytime offline.';
  } else {
    titleEl.textContent = 'Play Offline Anytime';
    bodyEl.innerHTML = 'Cricket Swipe Pro caches all stadiums, sound effects, and game physics locally via its Service Worker. Use your browser menu <strong>Install App / Add to Home Screen</strong> option to launch standalone offline.';
  }
  installModal.classList.remove('hidden');
}

document.getElementById('btn-pwa-lobby').addEventListener('click', handleInstallClick);
document.getElementById('btn-pwa-hud').addEventListener('click', handleInstallClick);
document.getElementById('btn-close-install').addEventListener('click', () => installModal.classList.add('hidden'));
document.getElementById('btn-install-ok').addEventListener('click', () => installModal.classList.add('hidden'));

function syncOnlineStatus() {
  document.getElementById('offline-toast').classList.toggle('hidden', navigator.onLine);
}
window.addEventListener('online', syncOnlineStatus);
window.addEventListener('offline', syncOnlineStatus);

if ('serviceWorker' in navigator) {
  try {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  } catch {}
}

updateLobbyUI();
syncInstallButtons();
syncOnlineStatus();
requestAnimationFrame(gameLoop);
