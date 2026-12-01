import React, { useCallback, useEffect, useRef } from 'react';
import {
  BallDelivery,
  Fielder,
  OutfieldBall,
  ShotRecord,
  StadiumConfig,
  SubscriberPerks,
  TimingQuality,
} from '../types/cricket';
import {
  PITCH_LENGTH,
  STUMP_HALF_WIDTH,
  STUMP_HEIGHT,
  createFielders,
  evaluateBatContact,
  generateDelivery,
  predictBallPath,
  stepBallDelivery,
  stepOutfieldSimulation,
} from '../engine/cricketPhysics';
import { soundEngine } from '../utils/sound';

interface CricketCanvasProps {
  stadium: StadiumConfig;
  perks: SubscriberPerks;
  isPaused: boolean;
  isMatchOver: boolean;
  freeHitShieldAvailable: boolean;
  ballsBowled: number;
  onBallCompleted: (record: ShotRecord, usedFreeHitShield: boolean) => void;
  onDeliveryInfo: (info: { label: string; speedKmh: number; style: string } | null) => void;
}

type Phase =
  | 'READY_WAIT'
  | 'BOWLER_RUNUP'
  | 'BALL_FLIGHT'
  | 'OUTFIELD_FLIGHT'
  | 'BALL_RESULT';

interface FlyingStump {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  angle: number;
  vAngle: number;
}

interface SwingVisual {
  active: boolean;
  startTime: number;
  duration: number;
  angleRad: number;
  power: number;
  evaluated: boolean;
}

interface CalloutBanner {
  title: string;
  subtitle: string;
  color: string;
  expiresAt: number;
}

export const CricketCanvas: React.FC<CricketCanvasProps> = ({
  stadium,
  perks,
  isPaused,
  isMatchOver,
  freeHitShieldAvailable,
  ballsBowled,
  onBallCompleted,
  onDeliveryInfo,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Mutable simulation state inside ref for 60fps zero-re-render loop
  const simRef = useRef<{
    phase: Phase;
    phaseTimer: number;
    bowlerZ: number;
    stanceX: number;
    delivery: BallDelivery | null;
    outfieldBall: OutfieldBall | null;
    fielders: Fielder[];
    swing: SwingVisual;
    flyingStumps: FlyingStump[];
    stumpsBroken: boolean;
    callout: CalloutBanner | null;
    crowdExcitement: number;
    camX: number;
    camY: number;
    camZ: number;
    camTilt: number;
    swipeActive: boolean;
    swipePoints: Array<{ x: number; y: number; t: number }>;
    pendingShotProcessed: boolean;
    lastTimingLabel: TimingQuality | null;
  }>({
    phase: 'READY_WAIT',
    phaseTimer: 0.75,
    bowlerZ: 25.5,
    stanceX: 0,
    delivery: null,
    outfieldBall: null,
    fielders: createFielders(stadium.boundaryMeters),
    swing: {
      active: false,
      startTime: 0,
      duration: 0.24,
      angleRad: 0,
      power: 0.7,
      evaluated: false,
    },
    flyingStumps: [],
    stumpsBroken: false,
    callout: null,
    crowdExcitement: 0,
    camX: 0,
    camY: 2.95,
    camZ: -6.4,
    camTilt: 0.036,
    swipeActive: false,
    swipePoints: [],
    pendingShotProcessed: false,
    lastTimingLabel: null,
  });

  // Sync props to ref so RAF loop always reads latest values without restarting
  const propsRef = useRef({
    stadium,
    perks,
    isPaused,
    isMatchOver,
    freeHitShieldAvailable,
    ballsBowled,
    onBallCompleted,
    onDeliveryInfo,
  });
  propsRef.current = {
    stadium,
    perks,
    isPaused,
    isMatchOver,
    freeHitShieldAvailable,
    ballsBowled,
    onBallCompleted,
    onDeliveryInfo,
  };

  // Reset fielders if stadium changes
  useEffect(() => {
    simRef.current.fielders = createFielders(stadium.boundaryMeters);
    simRef.current.phase = 'READY_WAIT';
    simRef.current.phaseTimer = 0.8;
    simRef.current.delivery = null;
    simRef.current.outfieldBall = null;
    simRef.current.stumpsBroken = false;
    simRef.current.flyingStumps = [];
    simRef.current.callout = null;
  }, [stadium.id, stadium.boundaryMeters]);

  const triggerSwing = useCallback((angleRad: number, power: number) => {
    const sim = simRef.current;
    if (propsRef.current.isPaused || propsRef.current.isMatchOver) return;
    if (sim.swing.active && performance.now() - sim.swing.startTime < 190) return;

    sim.swing = {
      active: true,
      startTime: performance.now(),
      duration: 0.24,
      angleRad,
      power: Math.max(0.25, Math.min(1, power)),
      evaluated: false,
    };
  }, []);

  // Keyboard controls (A/D or Left/Right for footwork; W/A/S/D/Space/Arrows for shots)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (propsRef.current.isPaused || propsRef.current.isMatchOver) return;
      const sim = simRef.current;
      if (e.key === 'ArrowLeft' && e.shiftKey) {
        sim.stanceX = Math.max(-0.48, sim.stanceX - 0.14);
        return;
      }
      if (e.key === 'ArrowRight' && e.shiftKey) {
        sim.stanceX = Math.min(0.48, sim.stanceX + 0.14);
        return;
      }

      if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        e.preventDefault();
        triggerSwing(0, 0.88);
      } else if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        e.preventDefault();
        triggerSwing(-1.15, 0.85);
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        e.preventDefault();
        triggerSwing(1.15, 0.85);
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        e.preventDefault();
        triggerSwing(Math.PI, 0.4);
      } else if (e.key === ' ') {
        e.preventDefault();
        triggerSwing(-0.3, 0.96);
      } else if (e.key === 'q' || e.key === 'Q') {
        sim.stanceX = Math.max(-0.48, sim.stanceX - 0.14);
      } else if (e.key === 'e' || e.key === 'E') {
        sim.stanceX = Math.min(0.48, sim.stanceX + 0.14);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerSwing]);

  // Pointer swipe handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPaused || isMatchOver) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    simRef.current.swipeActive = true;
    simRef.current.swipePoints = [{ x, y, t: performance.now() }];
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    if (!sim.swipeActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const now = performance.now();
    sim.swipePoints.push({ x, y, t: now });
    if (sim.swipePoints.length > 16) {
      sim.swipePoints.shift();
    }

    // Fast-flick instant trigger when ball is approaching close!
    if (sim.phase === 'BALL_FLIGHT' && sim.delivery && sim.delivery.z < 7.5 && !sim.swing.active) {
      const start = sim.swipePoints[0];
      const dx = x - start.x;
      const dy = y - start.y;
      const dist = Math.hypot(dx, dy);
      if (dist >= 46) {
        const dtMs = Math.max(16, now - start.t);
        const speedPxPerMs = dist / dtMs;
        const angleRad = Math.atan2(dx, -dy);
        const power = Math.min(1, Math.max(0.32, (dist / 135) * 0.6 + (speedPxPerMs / 1.4) * 0.4));
        triggerSwing(angleRad, power);
        sim.swipeActive = false;
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const sim = simRef.current;
    if (!sim.swipeActive) return;
    sim.swipeActive = false;
    const rect = e.currentTarget.getBoundingClientRect();
    const endX = e.clientX - rect.left;
    const endY = e.clientY - rect.top;
    const start = sim.swipePoints[0];
    if (!start) return;

    const dx = endX - start.x;
    const dy = endY - start.y;
    const dist = Math.hypot(dx, dy);
    const dtMs = Math.max(20, performance.now() - start.t);

    if (dist < 18) {
      // Quick tap near left/right adjusts stance footwork!
      if (sim.phase === 'READY_WAIT' || sim.phase === 'BOWLER_RUNUP') {
        const rel = endX / rect.width;
        if (rel < 0.42) sim.stanceX = Math.max(-0.46, sim.stanceX - 0.14);
        else if (rel > 0.58) sim.stanceX = Math.min(0.46, sim.stanceX + 0.14);
      } else if (sim.phase === 'BALL_FLIGHT') {
        // Quick tap during ball flight plays defensive block
        triggerSwing(Math.PI, 0.35);
      }
      return;
    }

    const angleRad = Math.atan2(dx, -dy);
    const speedPxPerMs = dist / dtMs;
    const power = Math.min(1, Math.max(0.3, (dist / 145) * 0.55 + (speedPxPerMs / 1.35) * 0.45));
    triggerSwing(angleRad, power);
  };

  // Main 60fps game loop & 2.5D renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();

    const finishBall = (
      runs: number,
      isWicket: boolean,
      shotName: string,
      wagonAngleRad: number,
      distanceMeters: number,
      dismissalText?: string,
      timing?: TimingQuality
    ) => {
      const sim = simRef.current;
      const p = propsRef.current;
      if (sim.pendingShotProcessed) return;
      sim.pendingShotProcessed = true;

      let finalWicket = isWicket;
      let finalDismissal = dismissalText;
      let usedShield = false;

      if (isWicket && p.perks.isSubscribed && p.perks.freeHitShieldEnabled && p.freeHitShieldAvailable) {
        finalWicket = false;
        usedShield = true;
        finalDismissal = 'Free-Hit Shield Save!';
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

      const overNum = Math.floor(p.ballsBowled / 6);
      const ballInOver = (p.ballsBowled % 6) + 1;
      const record: ShotRecord = {
        ballNumber: p.ballsBowled + 1,
        overLabel: `${overNum}.${ballInOver}`,
        runs: finalWicket ? 0 : runs,
        isWicket: finalWicket,
        dismissalText: finalDismissal,
        shotName,
        timing,
        wagonAngleRad,
        distanceMeters: Math.round(distanceMeters),
        deliveryLabel: sim.delivery?.label ?? 'Delivery',
        speedKmh: sim.delivery?.speedKmh ?? 130,
      };

      p.onBallCompleted(record, usedShield);
      sim.phase = 'BALL_RESULT';
      sim.phaseTimer = 1.35;
    };

    const loop = (now: number) => {
      animId = requestAnimationFrame(loop);
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.035, Math.max(0.001, rawDt));

      const p = propsRef.current;
      const sim = simRef.current;

      // Resize canvas sharply for HiDPI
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

      // --- UPDATE SIMULATION ---
      if (!p.isPaused && !p.isMatchOver) {
        if (sim.crowdExcitement > 0) {
          sim.crowdExcitement = Math.max(0, sim.crowdExcitement - dt * 0.7);
        }

        // Smoothly reset camera in batting phases
        if (sim.phase !== 'OUTFIELD_FLIGHT' && sim.phase !== 'BALL_RESULT') {
          sim.camX += (sim.stanceX * 0.28 - sim.camX) * Math.min(1, dt * 6);
          sim.camY += (2.95 - sim.camY) * Math.min(1, dt * 5);
          sim.camZ += (-6.4 - sim.camZ) * Math.min(1, dt * 5);
          sim.camTilt += (0.036 - sim.camTilt) * Math.min(1, dt * 5);
        }

        // Update flying stumps if bowled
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
            const nextDelivery = generateDelivery(p.stadium, p.ballsBowled);
            sim.delivery = nextDelivery;
            p.onDeliveryInfo({
              label: nextDelivery.label,
              speedKmh: nextDelivery.speedKmh,
              style: nextDelivery.style,
            });
          }
        } else if (sim.phase === 'BOWLER_RUNUP') {
          sim.bowlerZ -= 5.8 * dt;
          if (sim.bowlerZ <= PITCH_LENGTH) {
            sim.bowlerZ = PITCH_LENGTH;
            sim.phase = 'BALL_FLIGHT';
          }
        } else if (sim.phase === 'BALL_FLIGHT' && sim.delivery) {
          const { bouncedThisStep } = stepBallDelivery(sim.delivery, dt);
          if (bouncedThisStep) {
            soundEngine.playBounce();
          }

          // Check active bat swing peak
          if (sim.swing.active && !sim.swing.evaluated) {
            const elapsed = (now - sim.swing.startTime) / 1000;
            // Evaluate as soon as bat enters sweet-spot arc (0.04s to 0.14s) and ball is near hitting zone
            if (elapsed >= 0.03 && elapsed <= 0.16 && sim.delivery.z <= 2.35 && sim.delivery.z >= -0.25) {
              sim.swing.evaluated = true;
              const res = evaluateBatContact(
                sim.delivery,
                sim.swing.angleRad,
                sim.swing.power,
                sim.stanceX,
                p.perks
              );
              sim.lastTimingLabel = res.timing;

              if (res.contact && res.outfieldBall) {
                if (res.timing === 'EDGE') {
                  soundEngine.playEdge();
                } else {
                  soundEngine.playBatHit(sim.swing.power, res.timing === 'PERFECT');
                }
                sim.outfieldBall = res.outfieldBall;
                sim.phase = 'OUTFIELD_FLIGHT';

                if (res.timing === 'PERFECT') {
                  sim.callout = {
                    title: 'SWEET SPOT!',
                    subtitle: res.shotName,
                    color: '#F59E0B',
                    expiresAt: now + 900,
                  };
                }
              }
            } else if (elapsed > 0.18) {
              sim.swing.evaluated = true;
            }
          }

          // Deactivate swing visual after duration
          if (sim.swing.active && (now - sim.swing.startTime) / 1000 > sim.swing.duration) {
            sim.swing.active = false;
          }

          // Check Stumps (Clean Bowled) or Pad (LBW) or Wicketkeeper pass
          if (sim.phase === 'BALL_FLIGHT') {
            const b = sim.delivery;
            if (b.z <= 0.08 && b.z >= -0.35) {
              // Check stumps collision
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
                sim.callout = {
                  title: 'BOWLED!',
                  subtitle: `${b.label} · ${b.speedKmh} km/h`,
                  color: '#EF4444',
                  expiresAt: now + 1800,
                };
                finishBall(0, true, 'Missed', 0, 0, 'Clean Bowled', 'MISS');
              } else if (
                Math.abs(b.x - sim.stanceX) < 0.16 &&
                Math.abs(b.x) <= STUMP_HALF_WIDTH + 0.01 &&
                b.y < 0.52 &&
                !sim.swing.active
              ) {
                // Plumb LBW if not playing a shot in front of stumps
                soundEngine.playBounce();
                sim.callout = {
                  title: 'OUT · LBW!',
                  subtitle: `Plumb in front · ${b.label}`,
                  color: '#EF4444',
                  expiresAt: now + 1800,
                };
                finishBall(0, true, 'Pad Strike', 0, 0, 'LBW', 'MISS');
              }
            } else if (b.z < -2.4) {
              // Dot ball through to wicketkeeper
              sim.callout = {
                title: 'DOT BALL',
                subtitle: sim.swing.evaluated ? 'Play & Miss' : 'Well Left',
                color: '#94A3B8',
                expiresAt: now + 1100,
              };
              finishBall(0, false, sim.swing.evaluated ? 'Play & Miss' : 'Leave', 0, 0, undefined, sim.lastTimingLabel ?? 'MISS');
            }
          }
        } else if (sim.phase === 'OUTFIELD_FLIGHT' && sim.outfieldBall) {
          const ob = sim.outfieldBall;
          const outcome = stepOutfieldSimulation(ob, sim.fielders, p.stadium, dt);

          // Broadcast camera crane lift to follow shot
          const targetCamX = ob.x * 0.32;
          const targetCamY = Math.min(26, 7.5 + ob.distanceMeters * 0.28);
          const targetCamZ = Math.min(-14, ob.z - 40);
          const targetTilt = 0.34;
          sim.camX += (targetCamX - sim.camX) * Math.min(1, dt * 4);
          sim.camY += (targetCamY - sim.camY) * Math.min(1, dt * 4);
          sim.camZ += (targetCamZ - sim.camZ) * Math.min(1, dt * 4);
          sim.camTilt += (targetTilt - sim.camTilt) * Math.min(1, dt * 4);

          if (outcome.event === 'BOUNDARY_SIX') {
            sim.crowdExcitement = 1.0;
            soundEngine.playCrowdCheer('SIX');
            const dist = Math.round(ob.distanceMeters + 8 + ob.maxHeight * 0.8);
            sim.callout = {
              title: `SIX! · ${dist}m`,
              subtitle: ob.shotName,
              color: '#F59E0B',
              expiresAt: now + 1800,
            };
            finishBall(6, false, ob.shotName, Math.atan2(ob.x, ob.z), dist, undefined, ob.timing);
          } else if (outcome.event === 'BOUNDARY_FOUR') {
            sim.crowdExcitement = 0.75;
            soundEngine.playCrowdCheer('FOUR');
            sim.callout = {
              title: 'FOUR!',
              subtitle: ob.shotName,
              color: '#10B981',
              expiresAt: now + 1600,
            };
            finishBall(4, false, ob.shotName, Math.atan2(ob.x, ob.z), p.stadium.boundaryMeters, undefined, ob.timing);
          } else if (outcome.event === 'CAUGHT_OUT') {
            soundEngine.playCrowdCheer('FOUR');
            sim.callout = {
              title: 'CAUGHT OUT!',
              subtitle: `Caught by ${outcome.fielderName ?? 'Fielder'}`,
              color: '#EF4444',
              expiresAt: now + 1800,
            };
            finishBall(0, true, ob.shotName, Math.atan2(ob.x, ob.z), ob.distanceMeters, `Caught (${outcome.fielderName})`, ob.timing);
          } else if (outcome.event === 'STOPPED') {
            const r = outcome.runs;
            sim.callout = {
              title: r === 0 ? 'DOT BALL' : `${r} ${r === 1 ? 'RUN' : 'RUNS'}`,
              subtitle: ob.shotName,
              color: r > 0 ? '#38BDF8' : '#94A3B8',
              expiresAt: now + 1300,
            };
            finishBall(r, false, ob.shotName, Math.atan2(ob.x, ob.z), ob.distanceMeters, undefined, ob.timing);
          }
        } else if (sim.phase === 'BALL_RESULT') {
          sim.phaseTimer -= dt;
          if (sim.phaseTimer <= 0) {
            sim.phase = 'READY_WAIT';
            sim.phaseTimer = 0.45;
            sim.delivery = null;
            p.onDeliveryInfo(null);
          }
        }
      }

      // --- RENDER 2.5D STADIUM SCENE ---
      const horizonY = height * 0.27;
      const focal = Math.min(width, height) * 0.92;

      const project = (wx: number, wy: number, wz: number) => {
        const rx = wx - sim.camX;
        const ry = wy - sim.camY;
        const rz = wz - sim.camZ;
        const cosT = Math.cos(sim.camTilt);
        const sinT = Math.sin(sim.camTilt);
        const depth = rz * cosT - ry * sinT;
        const camUp = ry * cosT + rz * sinT;
        if (depth <= 0.35) return null;
        const scale = focal / depth;
        return {
          sx: width * 0.5 + rx * scale,
          sy: horizonY - camUp * scale,
          scale,
          depth,
        };
      };

      // 1. Sky backdrop
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 24);
      skyGrad.addColorStop(0, p.stadium.skyTop);
      skyGrad.addColorStop(1, p.stadium.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, horizonY + 24);

      // Sun or Twilight Moon + Stadium Floodlight Towers
      if (p.stadium.isNight) {
        // Stars
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        for (let i = 0; i < 24; i++) {
          const sx = ((i * 197) % 100) * 0.01 * width;
          const sy = ((i * 89) % 70) * 0.0028 * height;
          ctx.fillRect(sx, sy, 1.5, 1.5);
        }
        // 4 Floodlight Towers
        const towerXs = [width * 0.14, width * 0.34, width * 0.66, width * 0.86];
        for (const tx of towerXs) {
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(tx, horizonY - 4);
          ctx.lineTo(tx, horizonY - 82);
          ctx.stroke();

          // Floodlight bank
          ctx.fillStyle = '#E0F2FE';
          ctx.fillRect(tx - 16, horizonY - 92, 32, 12);

          // Soft light beam cone
          const beam = ctx.createLinearGradient(tx, horizonY - 84, tx, horizonY + 120);
          beam.addColorStop(0, 'rgba(186, 230, 253, 0.22)');
          beam.addColorStop(1, 'rgba(186, 230, 253, 0)');
          ctx.fillStyle = beam;
          ctx.beginPath();
          ctx.moveTo(tx - 15, horizonY - 80);
          ctx.lineTo(tx + 15, horizonY - 80);
          ctx.lineTo(tx + 95, horizonY + 110);
          ctx.lineTo(tx - 95, horizonY + 110);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        // Warm sun glow
        const sunX = p.stadium.id === 'heritage-oval' ? width * 0.82 : width * 0.22;
        const sunY = horizonY * 0.42;
        const sunGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 95);
        sunGlow.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
        sunGlow.addColorStop(0.3, 'rgba(253, 224, 71, 0.38)');
        sunGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = sunGlow;
        ctx.beginPath();
        ctx.arc(sunX, sunY, 95, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Distant Stadium Tier & Pavilion
      const standTop = horizonY - 38;
      ctx.fillStyle = p.stadium.standColor;
      ctx.fillRect(0, standTop, width, 42);

      // Sightscreen behind bowler
      const sightW = Math.min(130, width * 0.16);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(width * 0.5 - sightW * 0.5, horizonY - 34, sightW, 32);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      ctx.strokeRect(width * 0.5 - sightW * 0.5, horizonY - 34, sightW, 32);

      // Crowd dots in stands (reacting with jump wave when crowdExcitement > 0)
      const crowdCols = Math.floor(width / 12);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < crowdCols; c++) {
          const cx = c * 12 + (r % 2) * 5;
          if (Math.abs(cx - width * 0.5) < sightW * 0.54) continue;
          const wave = sim.crowdExcitement > 0.05 ? Math.sin(now * 0.015 + c * 0.7) * 4 * sim.crowdExcitement : 0;
          const cy = standTop + 10 + r * 10 - Math.abs(wave);
          ctx.fillStyle = (c + r) % 3 === 0 ? p.stadium.accentColor : (c + r) % 2 === 0 ? '#E2E8F0' : '#94A3B8';
          ctx.beginPath();
          ctx.arc(cx, cy, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 3. Outfield Grass Base + Mowing Stripes
      ctx.fillStyle = p.stadium.turfDark;
      ctx.fillRect(0, horizonY, width, height - horizonY);

      // Mowed horizontal turf bands projected across the field
      const bandZValues = [-45, -25, -10, 0, 8, 16, 25, 36, 48, 62, 78];
      for (let i = 0; i < bandZValues.length - 1; i++) {
        const p1 = project(0, 0, bandZValues[i]);
        const p2 = project(0, 0, bandZValues[i + 1]);
        if (!p1 || !p2) continue;
        const yTop = Math.max(horizonY, Math.min(height, p2.sy));
        const yBot = Math.max(horizonY, Math.min(height, p1.sy));
        if (yBot <= yTop) continue;
        if (i % 2 === 0) {
          ctx.fillStyle = p.stadium.turfLight;
          ctx.fillRect(0, yTop, width, yBot - yTop);
        }
      }

      // Boundary Rope Oval & 30-Yard Inner Ring
      const drawGroundRing = (radius: number, stroke: string, lineW: number, dash: number[] = []) => {
        ctx.save();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineW;
        ctx.setLineDash(dash);
        ctx.beginPath();
        let started = false;
        const segs = 72;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const pt = project(Math.sin(a) * radius, 0.02, Math.cos(a) * radius + 10);
          if (!pt || pt.sy < horizonY) {
            started = false;
            continue;
          }
          if (!started) {
            ctx.moveTo(pt.sx, pt.sy);
            started = true;
          } else {
            ctx.lineTo(pt.sx, pt.sy);
          }
        }
        ctx.stroke();
        ctx.restore();
      };

      drawGroundRing(p.stadium.boundaryMeters, '#F8FAFC', 3.5);
      drawGroundRing(27.5, 'rgba(255,255,255,0.28)', 1.5, [8, 8]);

      // 4. 22-Yard Clay Pitch Strip
      const pitchHalfW = 1.52;
      const bl = project(-pitchHalfW, 0, -1.8);
      const br = project(pitchHalfW, 0, -1.8);
      const tr = project(pitchHalfW, 0, PITCH_LENGTH + 1.8);
      const tl = project(-pitchHalfW, 0, PITCH_LENGTH + 1.8);
      if (bl && br && tr && tl) {
        ctx.fillStyle = p.stadium.pitchColor;
        ctx.beginPath();
        ctx.moveTo(bl.sx, bl.sy);
        ctx.lineTo(br.sx, br.sy);
        ctx.lineTo(tr.sx, tr.sy);
        ctx.lineTo(tl.sx, tl.sy);
        ctx.closePath();
        ctx.fill();

        // Subtle pitch wear marks
        const wearNear = project(-0.22, 0, 4.6);
        const wearFar = project(0.18, 0, 15.8);
        if (wearNear) {
          ctx.fillStyle = 'rgba(120, 80, 40, 0.16)';
          ctx.beginPath();
          ctx.ellipse(wearNear.sx, wearNear.sy, 0.55 * wearNear.scale, 0.2 * wearNear.scale, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (wearFar) {
          ctx.fillStyle = 'rgba(120, 80, 40, 0.14)';
          ctx.beginPath();
          ctx.ellipse(wearFar.sx, wearFar.sy, 0.45 * wearFar.scale, 0.18 * wearFar.scale, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Crease Markings (White lines)
      const drawPitchLine = (x1: number, z1: number, x2: number, z2: number, lw = 2) => {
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
      // Batting popping & bowling creases
      drawPitchLine(-1.82, 1.22, 1.82, 1.22, 2.5);
      drawPitchLine(-1.32, 0, 1.32, 0, 2);
      drawPitchLine(-1.32, -1.2, -1.32, 1.22, 1.8);
      drawPitchLine(1.32, -1.2, 1.32, 1.22, 1.8);
      // Bowler end creases
      drawPitchLine(-1.82, PITCH_LENGTH - 1.22, 1.82, PITCH_LENGTH - 1.22, 1.6);
      drawPitchLine(-1.32, PITCH_LENGTH, 1.32, PITCH_LENGTH, 1.4);

      // 5. Far End Stumps (Bowler's End)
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

      // 6. Fielders
      for (const f of sim.fielders) {
        const fp = project(f.x, 0, f.z);
        if (!fp || fp.sy < horizonY) continue;
        const hPx = Math.max(8, 1.72 * fp.scale);
        const wPx = Math.max(4, 0.45 * fp.scale);
        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.beginPath();
        ctx.ellipse(fp.sx, fp.sy, wPx * 0.9, wPx * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        // Jersey
        ctx.fillStyle = '#1D4ED8';
        ctx.fillRect(fp.sx - wPx * 0.45, fp.sy - hPx * 0.72, wPx * 0.9, hPx * 0.45);
        // Trousers
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(fp.sx - wPx * 0.38, fp.sy - hPx * 0.28, wPx * 0.76, hPx * 0.28);
        // Cap/Head
        ctx.fillStyle = '#FDBA74';
        ctx.beginPath();
        ctx.arc(fp.sx, fp.sy - hPx * 0.85, Math.max(2.2, wPx * 0.32), 0, Math.PI * 2);
        ctx.fill();
      }

      // 7. Bowler Sprite (during runup & delivery)
      const bowlerPos = project(-0.36, 0, sim.bowlerZ);
      if (bowlerPos) {
        const hPx = Math.max(16, 1.82 * bowlerPos.scale);
        const wPx = Math.max(6, 0.52 * bowlerPos.scale);
        ctx.fillStyle = 'rgba(0,0,0,0.26)';
        ctx.beginPath();
        ctx.ellipse(bowlerPos.sx, bowlerPos.sy, wPx, wPx * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();

        // Body
        ctx.fillStyle = '#DC2626';
        ctx.fillRect(bowlerPos.sx - wPx * 0.45, bowlerPos.sy - hPx * 0.74, wPx * 0.9, hPx * 0.42);
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(bowlerPos.sx - wPx * 0.35, bowlerPos.sy - hPx * 0.32, wPx * 0.7, hPx * 0.32);
        // Bowling Arm animation
        const armAngle = sim.phase === 'BOWLER_RUNUP' ? (25.5 - sim.bowlerZ) * 2.1 : 1.1;
        ctx.strokeStyle = '#FDBA74';
        ctx.lineWidth = Math.max(2, wPx * 0.22);
        ctx.beginPath();
        ctx.moveTo(bowlerPos.sx - wPx * 0.35, bowlerPos.sy - hPx * 0.65);
        ctx.lineTo(
          bowlerPos.sx - wPx * 0.35 + Math.cos(armAngle) * hPx * 0.38,
          bowlerPos.sy - hPx * 0.65 - Math.sin(armAngle) * hPx * 0.38
        );
        ctx.stroke();
        // Head
        ctx.fillStyle = '#FDBA74';
        ctx.beginPath();
        ctx.arc(bowlerPos.sx, bowlerPos.sy - hPx * 0.87, Math.max(3, wPx * 0.33), 0, Math.PI * 2);
        ctx.fill();
      }

      // 8. Pitch Bounce Marker & Hawk-Arc Predictor (if subscriber perk active!)
      if (sim.delivery && (sim.phase === 'BOWLER_RUNUP' || sim.phase === 'BALL_FLIGHT')) {
        const d = sim.delivery;
        const bounceProj = project(d.targetBounceX, 0.01, d.targetBounceZ);
        if (bounceProj) {
          const ringColor =
            d.kind === 'YORKER'
              ? 'rgba(239, 68, 68, 0.85)'
              : d.kind === 'BOUNCER'
              ? 'rgba(245, 158, 11, 0.85)'
              : d.style === 'SPIN'
              ? 'rgba(56, 189, 248, 0.85)'
              : 'rgba(255, 255, 255, 0.78)';
          const rX = Math.max(8, 0.26 * bounceProj.scale);
          const rY = Math.max(3, 0.09 * bounceProj.scale);
          ctx.strokeStyle = ringColor;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(bounceProj.sx, bounceProj.sy, rX, rY, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = ringColor.replace('0.85', '0.22').replace('0.78', '0.2');
          ctx.fill();
        }

        // Subscriber Hawk-Arc Ball Trajectory Predictor
        if (
          p.perks.isSubscribed &&
          p.perks.trajectoryAidEnabled &&
          sim.phase === 'BALL_FLIGHT'
        ) {
          const pred = predictBallPath(d, 22, 0.025);
          ctx.save();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 5]);
          ctx.beginPath();
          let started = false;
          for (const pt of pred) {
            const pr = project(pt.x, pt.y, pt.z);
            if (!pr) continue;
            if (!started) {
              ctx.moveTo(pr.sx, pr.sy);
              started = true;
            } else {
              ctx.lineTo(pr.sx, pr.sy);
            }
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      // 9. Batsman's End Stumps (Static or Flying!)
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
        const bLeft = project(-STUMP_HALF_WIDTH, STUMP_HEIGHT + 0.015, 0);
        const bRight = project(STUMP_HALF_WIDTH, STUMP_HEIGHT + 0.015, 0);
        if (bLeft && bRight) {
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(bLeft.sx, bLeft.sy);
          ctx.lineTo(bRight.sx, bRight.sy);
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

      // 10. Ball (Delivery Flight OR Outfield Flight)
      const activeBall =
        sim.phase === 'BALL_FLIGHT' && sim.delivery
          ? sim.delivery
          : sim.phase === 'OUTFIELD_FLIGHT' && sim.outfieldBall
          ? sim.outfieldBall
          : null;

      if (activeBall) {
        // Ball trail
        if (activeBall.trail.length > 1) {
          ctx.save();
          ctx.beginPath();
          let started = false;
          for (const t of activeBall.trail) {
            const tp = project(t.x, t.y, t.z);
            if (!tp) continue;
            if (!started) {
              ctx.moveTo(tp.sx, tp.sy);
              started = true;
            } else {
              ctx.lineTo(tp.sx, tp.sy);
            }
          }
          ctx.strokeStyle =
            sim.phase === 'OUTFIELD_FLIGHT'
              ? 'rgba(245, 158, 11, 0.52)'
              : 'rgba(255, 255, 255, 0.35)';
          ctx.lineWidth = sim.phase === 'OUTFIELD_FLIGHT' ? 3 : 2;
          ctx.stroke();
          ctx.restore();
        }

        // Ground shadow
        const sh = project(activeBall.x, 0.01, activeBall.z);
        if (sh) {
          const shR = Math.max(3, 0.06 * sh.scale * Math.max(0.45, 1 - activeBall.y * 0.14));
          ctx.fillStyle = 'rgba(0,0,0,0.42)';
          ctx.beginPath();
          ctx.ellipse(sh.sx, sh.sy, shR, shR * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // 3D Crimson Leather Ball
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

          // White stitched seam
          ctx.strokeStyle = 'rgba(254, 243, 199, 0.85)';
          ctx.lineWidth = Math.max(1, r * 0.16);
          const seam = sim.delivery?.seamAngle ?? 0.5;
          ctx.beginPath();
          ctx.moveTo(bp.sx + Math.cos(seam) * r * 0.8, bp.sy + Math.sin(seam) * r * 0.8);
          ctx.lineTo(bp.sx - Math.cos(seam) * r * 0.8, bp.sy - Math.sin(seam) * r * 0.8);
          ctx.stroke();
        }
      }

      // 11. Batter & Bat Swing at Crease (rendered in foreground with slight transparency so ball remains visible!)
      const batBase = project(sim.stanceX - 0.38, 0, 1.05);
      if (batBase && sim.phase !== 'OUTFIELD_FLIGHT') {
        const hPx = Math.max(60, 1.76 * batBase.scale);
        const wPx = Math.max(20, 0.46 * batBase.scale);
        const isGolden = p.perks.isSubscribed && p.perks.goldenBatEnabled;

        ctx.save();
        ctx.globalAlpha = 0.88;

        // Legs & Pads
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(batBase.sx - wPx * 0.38, batBase.sy - hPx * 0.42, wPx * 0.32, hPx * 0.42);
        ctx.fillRect(batBase.sx + wPx * 0.06, batBase.sy - hPx * 0.42, wPx * 0.32, hPx * 0.42);

        // Torso Jersey
        ctx.fillStyle = isGolden ? '#065F46' : '#0F172A';
        ctx.fillRect(batBase.sx - wPx * 0.44, batBase.sy - hPx * 0.78, wPx * 0.88, hPx * 0.38);

        // Helmet
        ctx.fillStyle = isGolden ? '#D97706' : '#1E293B';
        ctx.beginPath();
        ctx.arc(batBase.sx, batBase.sy - hPx * 0.9, wPx * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Cricket Bat (Swings based on swipe angle!)
        let batRot = -0.35;
        let batReachX = wPx * 0.45;
        let batReachY = -hPx * 0.48;
        if (sim.swing.active) {
          const t = Math.min(1, (now - sim.swing.startTime) / 1000 / sim.swing.duration);
          const swingArc = Math.sin(t * Math.PI);
          batRot = sim.swing.angleRad * 0.85 * swingArc;
          batReachX += Math.sin(sim.swing.angleRad) * wPx * 1.45 * swingArc;
          batReachY -= Math.cos(sim.swing.angleRad) * hPx * 0.16 * swingArc;

          // Swing motion arc flash
          if (swingArc > 0.25) {
            ctx.strokeStyle = isGolden ? 'rgba(245, 158, 11, 0.75)' : 'rgba(255, 255, 255, 0.55)';
            ctx.lineWidth = isGolden ? 5 : 3;
            ctx.beginPath();
            ctx.arc(batBase.sx + wPx * 0.3, batBase.sy - hPx * 0.45, hPx * 0.42, -1.2, 1.2);
            ctx.stroke();
          }
        }

        ctx.save();
        ctx.translate(batBase.sx + batReachX, batBase.sy + batReachY);
        ctx.rotate(batRot);
        // Handle
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(-3, -hPx * 0.24, 6, hPx * 0.18);
        // Blade
        ctx.fillStyle = isGolden ? '#FBBF24' : '#E5C07B';
        ctx.strokeStyle = isGolden ? '#B45309' : '#92400E';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-8, -hPx * 0.06, 16, hPx * 0.38);
        ctx.strokeRect(-8, -hPx * 0.06, 16, hPx * 0.38);
        ctx.restore();

        ctx.restore();
      }

      // 12. Real-time Pointer Swipe Trail
      if (sim.swipeActive && sim.swipePoints.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = perks.isSubscribed && perks.goldenBatEnabled ? '#FBBF24' : '#38BDF8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(sim.swipePoints[0].x, sim.swipePoints[0].y);
        for (let i = 1; i < sim.swipePoints.length; i++) {
          ctx.lineTo(sim.swipePoints[i].x, sim.swipePoints[i].y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // 13. Callout Overlay Banner (non-blocking)
      if (sim.callout && now < sim.callout.expiresAt) {
        const remaining = (sim.callout.expiresAt - now) / 1000;
        const alpha = Math.min(1, remaining * 2.5);
        ctx.save();
        ctx.globalAlpha = alpha;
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
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="touch-none-canvas block h-full w-full cursor-crosshair"
      />

      {/* Subtle Bottom Footwork & Control Hint Bar */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 flex items-center justify-between px-4">
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-slate-800/90 bg-slate-950/80 p-1 backdrop-blur-xs">
          <button
            type="button"
            onClick={() => {
              simRef.current.stanceX = Math.max(-0.48, simRef.current.stanceX - 0.14);
            }}
            className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 cursor-pointer"
            title="Step toward off-side"
          >
            ← Off
          </button>
          <span className="px-1.5 text-[11px] font-medium text-slate-400">Crease</span>
          <button
            type="button"
            onClick={() => {
              simRef.current.stanceX = Math.min(0.48, simRef.current.stanceX + 0.14);
            }}
            className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 cursor-pointer"
            title="Step toward leg-side"
          >
            Leg →
          </button>
        </div>

        <div className="hidden sm:block rounded-lg border border-slate-800/80 bg-slate-950/75 px-3 py-1.5 text-xs text-slate-300 backdrop-blur-xs">
          Swipe anywhere to bat · Fast swipe to loft · Down to block
        </div>
      </div>
    </div>
  );
};
