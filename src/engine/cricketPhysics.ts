import {
  BallDelivery,
  DeliveryKind,
  Fielder,
  OutfieldBall,
  StadiumConfig,
  SubscriberPerks,
  TimingQuality,
} from '../types/cricket';

export const GRAVITY = 9.81;
export const PITCH_LENGTH = 20.12; // 22 yards in meters
export const STUMP_HEIGHT = 0.71;
export const STUMP_HALF_WIDTH = 0.114;

const FIELDER_NAMES = [
  'Point',
  'Cover',
  'Mid-Off',
  'Long-Off',
  'Long-On',
  'Mid-Wicket',
  'Square Leg',
  'Fine Leg',
  'Third Man',
];

export function createFielders(boundaryMeters: number): Fielder[] {
  const ring = Math.min(34, boundaryMeters * 0.52);
  const deep = boundaryMeters * 0.84;
  // Angle 0 = straight down the ground (+z), negative = off-side (-x), positive = leg-side (+x)
  const positions: Array<{ angle: number; dist: number; speed: number }> = [
    { angle: -1.42, dist: ring * 0.92, speed: 7.4 }, // Point
    { angle: -0.82, dist: ring, speed: 7.6 }, // Cover
    { angle: -0.32, dist: ring * 0.95, speed: 7.3 }, // Mid-off
    { angle: -0.45, dist: deep, speed: 7.8 }, // Long-off
    { angle: 0.42, dist: deep, speed: 7.8 }, // Long-on
    { angle: 0.95, dist: ring, speed: 7.5 }, // Mid-wicket
    { angle: 1.52, dist: ring * 0.92, speed: 7.4 }, // Square leg
    { angle: 2.35, dist: deep * 0.85, speed: 7.2 }, // Fine leg
    { angle: -2.35, dist: deep * 0.85, speed: 7.2 }, // Third man
  ];

  return positions.map((p, idx) => {
    const x = Math.sin(p.angle) * p.dist;
    const z = Math.cos(p.angle) * p.dist;
    return {
      id: idx,
      name: FIELDER_NAMES[idx],
      x,
      z,
      homeX: x,
      homeZ: z,
      speed: p.speed,
      hasBall: false,
    };
  });
}

export function generateDelivery(
  stadium: StadiumConfig,
  ballsBowled: number
): BallDelivery {
  // Alternate pace and spin overs naturally
  const overIndex = Math.floor(ballsBowled / 6);
  const isSpinOver = overIndex % 2 === 1;

  const pacePool: DeliveryKind[] = ['OUTSWINGER', 'INSWINGER', 'SEAM_CUTTER', 'YORKER', 'BOUNCER'];
  const spinPool: DeliveryKind[] = ['OFF_SPIN', 'LEG_SPIN', 'GOOGLY'];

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
      swingAccelX = -1.65 * stadium.swingFactor; // curves away to off-side (-x)
      spinKickX = -0.45 * stadium.swingFactor;
      break;
    case 'INSWINGER':
      label = 'Inswinger';
      speedKmh = 133 + Math.random() * 13;
      targetBounceZ = 3.8 + Math.random() * 2.2;
      targetBounceX = -0.22 + (Math.random() - 0.5) * 0.18;
      swingAccelX = 1.75 * stadium.swingFactor; // curves in toward leg/stumps (+x)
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
      spinKickX = 1.95 * stadium.spinFactor; // turns sharply into RHB (+x)
      bounceRestitution = 0.66 * stadium.bounceFactor;
      break;
    case 'LEG_SPIN':
      label = 'Leg-Spin';
      speedKmh = 82 + Math.random() * 9;
      targetBounceZ = 3.7 + Math.random() * 2.0;
      targetBounceX = 0.16 + (Math.random() - 0.5) * 0.18;
      swingAccelX = -0.3 * stadium.spinFactor;
      spinKickX = -2.1 * stadium.spinFactor; // turns away toward off-side (-x)
      bounceRestitution = 0.68 * stadium.bounceFactor;
      break;
    case 'GOOGLY':
      label = 'Googly';
      speedKmh = 86 + Math.random() * 8;
      targetBounceZ = 3.4 + Math.random() * 1.9;
      targetBounceX = -0.12 + (Math.random() - 0.5) * 0.2;
      swingAccelX = 0.25 * stadium.spinFactor;
      spinKickX = 2.05 * stadium.spinFactor; // disguised turn back in (+x)
      bounceRestitution = 0.66 * stadium.bounceFactor;
      break;
  }

  const speedMs = speedKmh / 3.6;
  const vz = -speedMs;
  const distToBounce = releaseZ - targetBounceZ;
  const flightTime = distToBounce / speedMs;

  // Solve kinematic initial velocities so ball lands at (targetBounceX, 0, targetBounceZ)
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

export function stepBallDelivery(
  ball: BallDelivery,
  dt: number
): { bouncedThisStep: boolean } {
  let bouncedThisStep = false;

  if (!ball.hasBounced) {
    ball.vx += ball.swingAccelX * dt;
  }

  // Slight air drag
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
    // Slight pace drop off the pitch
    ball.vz *= ball.style === 'SPIN' ? 0.91 : 0.95;
    ball.vx += ball.spinKickX;
  }

  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 26) {
    ball.trail.shift();
  }

  return { bouncedThisStep };
}

export function predictBallPath(
  ball: BallDelivery,
  steps = 22,
  stepDt = 0.025
): Array<{ x: number; y: number; z: number }> {
  const sim: BallDelivery = {
    ...ball,
    trail: [],
  };
  const points: Array<{ x: number; y: number; z: number }> = [];
  for (let i = 0; i < steps; i++) {
    stepBallDelivery(sim, stepDt);
    points.push({ x: sim.x, y: sim.y, z: sim.z });
    if (sim.z < -0.5) break;
  }
  return points;
}

export interface ShotEvaluationResult {
  contact: boolean;
  timing: TimingQuality;
  outfieldBall: OutfieldBall | null;
  shotName: string;
  wagonAngleRad: number;
}

function classifyShotName(angleRad: number, isLofted: boolean, isDefensive: boolean, bounceZ: number): string {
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

export function evaluateBatContact(
  ball: BallDelivery,
  swipeAngleRad: number, // 0 straight (+z), -PI/2 offside (-x), +PI/2 legside (+x), |angle|>2.2 defensive
  swipePower: number, // 0.25 to 1.0
  stanceX: number,
  perks: SubscriberPerks
): ShotEvaluationResult {
  const isDefensive = Math.abs(swipeAngleRad) > 2.22;
  const isLofted = !isDefensive && swipePower > 0.66;

  // Ideal hitting zone is z between 0.25m and 2.1m (center 1.15m)
  const zOffset = ball.z - 1.15;
  const lateralOffset = Math.abs(ball.x - stanceX);

  const sweetBoost = perks.isSubscribed && perks.goldenBatEnabled ? 1.18 : 1.0;
  const powerBoost = perks.isSubscribed && perks.goldenBatEnabled ? 1.12 : 1.0;

  const maxReachZ = 1.05 * sweetBoost;
  const maxReachX = 0.72 * sweetBoost;

  if (Math.abs(zOffset) > maxReachZ || lateralOffset > maxReachX || ball.y > 1.75) {
    return {
      contact: false,
      timing: 'MISS',
      outfieldBall: null,
      shotName: 'Play & Miss',
      wagonAngleRad: 0,
    };
  }

  let timing: TimingQuality = 'GOOD';
  if (Math.abs(zOffset) <= 0.30 * sweetBoost && lateralOffset <= 0.36 * sweetBoost) {
    timing = 'PERFECT';
  } else if (Math.abs(zOffset) <= 0.64 * sweetBoost && lateralOffset <= 0.54 * sweetBoost) {
    timing = 'GOOD';
  } else if (lateralOffset > 0.54 * sweetBoost) {
    timing = 'EDGE';
  } else {
    timing = zOffset > 0 ? 'EARLY' : 'LATE';
  }

  // Check shot-line alignment penalty (e.g., trying to pull a wide off-side ball increases edge/mistime chance)
  const desiredSide = Math.sin(swipeAngleRad); // negative offside, positive legside
  const ballSide = ball.x - stanceX;
  const crossLinePenalty =
    !isDefensive && Math.sign(desiredSide) !== 0 && Math.sign(desiredSide) !== Math.sign(ballSide) && Math.abs(ballSide) > 0.28
      ? 0.22
      : 0;

  if (crossLinePenalty > 0 && timing === 'EARLY') {
    timing = 'EDGE';
  }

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
        isLofted: false,
        trail: [{ x: ball.x, y: ball.y, z: ball.z }],
      },
    };
  }

  if (timing === 'EDGE') {
    // Outside or inside edge flies behind/fine!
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
        isLofted: true,
        trail: [{ x: ball.x, y: ball.y, z: ball.z }],
      },
    };
  }

  // Clean or mistimed hit
  const qualityMult =
    timing === 'PERFECT' ? 1.0 : timing === 'GOOD' ? 0.84 : 0.62;
  const baseExitSpeed = (20 + swipePower * 17) * qualityMult * powerBoost * (1 - crossLinePenalty);
  const launchElevationRad = isLofted
    ? (timing === 'PERFECT' ? 0.56 : 0.68) // ~32-39 deg for big sixes!
    : 0.11 + (timing === 'GOOD' ? 0.04 : 0);

  const horizSpeed = baseExitSpeed * Math.cos(launchElevationRad);
  const vy = baseExitSpeed * Math.sin(launchElevationRad);
  const spreadJitter = timing === 'PERFECT' ? 0.04 : 0.14;
  const finalAngle = swipeAngleRad + (Math.random() - 0.5) * spreadJitter;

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
      isLofted,
      trail: [{ x: ball.x, y: ball.y, z: ball.z }],
    },
  };
}

export interface OutfieldStepOutcome {
  event: 'NONE' | 'BOUNDARY_FOUR' | 'BOUNDARY_SIX' | 'CAUGHT_OUT' | 'STOPPED';
  runs: number;
  fielderName?: string;
}

export function stepOutfieldSimulation(
  ball: OutfieldBall,
  fielders: Fielder[],
  stadium: StadiumConfig,
  dt: number
): OutfieldStepOutcome {
  if (ball.stopped) {
    return { event: 'NONE', runs: 0 };
  }

  // Air drag on hit ball
  const drag = ball.y > 0.15 ? 0.18 : 0.0;
  ball.vx *= 1 - drag * dt;
  ball.vz *= 1 - drag * dt;
  ball.vy -= GRAVITY * dt;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  if (ball.y > ball.maxHeight) {
    ball.maxHeight = ball.y;
  }

  // Ground bounce & grass friction
  if (ball.y <= 0.04) {
    ball.y = 0.04;
    if (Math.abs(ball.vy) > 1.2) {
      ball.bounces += 1;
      ball.vy = Math.abs(ball.vy) * 0.44;
      const bounceRetention = 0.84 + (stadium.outfieldSpeed - 1) * 0.15;
      ball.vx *= Math.min(0.92, bounceRetention);
      ball.vz *= Math.min(0.92, bounceRetention);
    } else {
      ball.vy = 0;
      ball.bounces = Math.max(1, ball.bounces);
      // Grass rolling friction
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
  if (ball.trail.length > 48) {
    ball.trail.shift();
  }

  // Check boundary rope
  if (ball.distanceMeters >= stadium.boundaryMeters) {
    ball.stopped = true;
    if (ball.bounces === 0 && ball.y > 0.1) {
      return { event: 'BOUNDARY_SIX', runs: 6 };
    }
    return { event: 'BOUNDARY_FOUR', runs: 4 };
  }

  // Move fielders toward ball
  for (const f of fielders) {
    const dx = ball.x - f.x;
    const dz = ball.z - f.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.25) {
      const move = Math.min(dist, f.speed * dt);
      f.x += (dx / dist) * move;
      f.z += (dz / dist) * move;
    }

    // Catch check if ball has not bounced and is within catchable height
    if (ball.bounces === 0 && dist < 1.65 && ball.y >= 0.15 && ball.y <= 2.35 && ball.distanceMeters > 8) {
      ball.stopped = true;
      f.hasBall = true;
      return { event: 'CAUGHT_OUT', runs: 0, fielderName: f.name };
    }

    // Ground fielding stop
    if (ball.bounces >= 1 && dist < 1.35 && ball.y <= 0.75) {
      ball.stopped = true;
      ball.vx = 0;
      ball.vz = 0;
      f.hasBall = true;
      const runs = estimateRunsFromDistance(ball.distanceMeters);
      return { event: 'STOPPED', runs, fielderName: f.name };
    }
  }

  if (ball.stopped) {
    const runs = estimateRunsFromDistance(ball.distanceMeters);
    return { event: 'STOPPED', runs };
  }

  return { event: 'NONE', runs: 0 };
}

function estimateRunsFromDistance(dist: number): number {
  if (dist < 11) return 0;
  if (dist < 28) return 1;
  if (dist < 48) return 2;
  return 3;
}
