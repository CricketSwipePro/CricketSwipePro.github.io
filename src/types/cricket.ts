export type GameScreen = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type MatchFormat = 'SUPER_OVER' | 'T5_CHASE' | 'ENDLESS_ARCADE';

export type StadiumId = 'heritage-oval' | 'marine-lights' | 'southern-bowl';

export interface StadiumConfig {
  id: StadiumId;
  name: string;
  city: string;
  tagline: string;
  imageUrl?: string;
  pitchType: string;
  swingFactor: number;
  spinFactor: number;
  bounceFactor: number;
  outfieldSpeed: number;
  boundaryMeters: number;
  skyTop: string;
  skyBottom: string;
  turfLight: string;
  turfDark: string;
  pitchColor: string;
  standColor: string;
  accentColor: string;
  isNight: boolean;
}

export type DeliveryKind =
  | 'OUTSWINGER'
  | 'INSWINGER'
  | 'SEAM_CUTTER'
  | 'YORKER'
  | 'BOUNCER'
  | 'OFF_SPIN'
  | 'LEG_SPIN'
  | 'GOOGLY';

export type BowlerStyle = 'PACE' | 'SPIN';

export interface BallDelivery {
  kind: DeliveryKind;
  style: BowlerStyle;
  label: string;
  speedKmh: number;
  // 3D position in meters: x=lateral (0 middle stump, +offside for RHB), y=height, z=distance from batter stumps (0 to 20.12)
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  swingAccelX: number; // aerodynamic lateral accel pre-bounce
  spinKickX: number; // lateral velocity kick at bounce
  bounceRestitution: number;
  targetBounceZ: number;
  targetBounceX: number;
  hasBounced: boolean;
  seamAngle: number;
  trail: Array<{ x: number; y: number; z: number }>;
}

export type TimingQuality = 'PERFECT' | 'GOOD' | 'EARLY' | 'LATE' | 'EDGE' | 'MISS';

export interface OutfieldBall {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  bounces: number;
  stopped: boolean;
  maxHeight: number;
  distanceMeters: number;
  shotName: string;
  timing: TimingQuality;
  isLofted: boolean;
  trail: Array<{ x: number; y: number; z: number }>;
}

export interface Fielder {
  id: number;
  name: string;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  speed: number;
  hasBall: boolean;
}

export interface ShotRecord {
  ballNumber: number;
  overLabel: string;
  runs: number;
  isWicket: boolean;
  dismissalText?: string;
  shotName: string;
  timing?: TimingQuality;
  wagonAngleRad: number;
  distanceMeters: number;
  deliveryLabel: string;
  speedKmh: number;
}

export interface SubscriberPerks {
  isSubscribed: boolean;
  channelVisited: boolean;
  goldenBatEnabled: boolean;
  trajectoryAidEnabled: boolean;
  freeHitShieldEnabled: boolean;
}

export interface MatchSummary {
  won: boolean;
  resultHeadline: string;
  runs: number;
  wickets: number;
  maxWickets: number;
  ballsFaced: number;
  targetRuns: number | null;
  fours: number;
  sixes: number;
  longestSixMeters: number;
  strikeRate: number;
  shots: ShotRecord[];
  format: MatchFormat;
  stadiumId: StadiumId;
}
