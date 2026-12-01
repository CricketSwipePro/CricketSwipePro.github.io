import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw, ShieldCheck, Volume2, VolumeX, Youtube, Home } from 'lucide-react';
import { getStadiumById } from './data/stadiums';
import {
  MatchFormat,
  MatchSummary,
  ShotRecord,
  StadiumId,
  SubscriberPerks,
  GameScreen,
} from './types/cricket';
import { CricketCanvas } from './components/CricketCanvas';
import { TitleScreen } from './components/TitleScreen';
import { SubscribePromoModal } from './components/SubscribePromoModal';
import { ScorecardModal } from './components/ScorecardModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { soundEngine } from './utils/sound';

const PERKS_STORAGE_KEY = 'creasemaster_perks_v1';
const BEST_SCORE_KEY = 'creasemaster_best_score_v1';

const DEFAULT_PERKS: SubscriberPerks = {
  isSubscribed: false,
  channelVisited: false,
  goldenBatEnabled: true,
  trajectoryAidEnabled: true,
  freeHitShieldEnabled: true,
};

function loadPerks(): SubscriberPerks {
  try {
    const raw = localStorage.getItem(PERKS_STORAGE_KEY);
    if (!raw) return DEFAULT_PERKS;
    return { ...DEFAULT_PERKS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PERKS;
  }
}

function loadBestScore(): number {
  try {
    const raw = localStorage.getItem(BEST_SCORE_KEY);
    return raw ? Math.max(0, Number(raw) || 0) : 0;
  } catch {
    return 0;
  }
}

function getFormatConfig(format: MatchFormat): {
  maxBalls: number | null;
  maxWickets: number;
  targetRuns: number | null;
  label: string;
} {
  switch (format) {
    case 'SUPER_OVER':
      return { maxBalls: 6, maxWickets: 2, targetRuns: 18, label: 'Super Over' };
    case 'T5_CHASE':
      return { maxBalls: 30, maxWickets: 5, targetRuns: 56, label: '5-Over Chase' };
    case 'ENDLESS_ARCADE':
      return { maxBalls: null, maxWickets: 3, targetRuns: null, label: 'Endless Survival' };
  }
}

export default function App() {
  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [stadiumId, setStadiumId] = useState<StadiumId>('heritage-oval');
  const [format, setFormat] = useState<MatchFormat>('T5_CHASE');
  const [perks, setPerks] = useState<SubscriberPerks>(loadPerks);
  const [bestScore, setBestScore] = useState<number>(loadBestScore);
  const [promoOpen, setPromoOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  // Active match state
  const [matchKey, setMatchKey] = useState(1);
  const [runs, setRuns] = useState(0);
  const [wickets, setWickets] = useState(0);
  const [ballsFaced, setBallsFaced] = useState(0);
  const [shots, setShots] = useState<ShotRecord[]>([]);
  const [shieldUsedInMatch, setShieldUsedInMatch] = useState(false);
  const [deliveryInfo, setDeliveryInfo] = useState<{
    label: string;
    speedKmh: number;
    style: string;
  } | null>(null);
  const [summary, setSummary] = useState<MatchSummary | null>(null);

  const stadium = useMemo(() => getStadiumById(stadiumId), [stadiumId]);
  const formatCfg = useMemo(() => getFormatConfig(format), [format]);

  useEffect(() => {
    try {
      localStorage.setItem(PERKS_STORAGE_KEY, JSON.stringify(perks));
    } catch {
      // Ignore storage errors in private mode
    }
  }, [perks]);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const startNewMatch = useCallback(() => {
    setRuns(0);
    setWickets(0);
    setBallsFaced(0);
    setShots([]);
    setShieldUsedInMatch(false);
    setDeliveryInfo(null);
    setSummary(null);
    setMatchKey((k) => k + 1);
    setScreen('PLAYING');
  }, []);

  const handleVisitChannel = useCallback(() => {
    setPerks((prev) => ({ ...prev, channelVisited: true }));
  }, []);

  const handleClaimSubscribe = useCallback(() => {
    soundEngine.playUnlock();
    setPerks((prev) => ({
      ...prev,
      isSubscribed: true,
      channelVisited: true,
      goldenBatEnabled: true,
      trajectoryAidEnabled: true,
      freeHitShieldEnabled: true,
    }));
  }, []);

  const handleTogglePerk = useCallback(
    (key: 'goldenBatEnabled' | 'trajectoryAidEnabled' | 'freeHitShieldEnabled') => {
      setPerks((prev) => ({ ...prev, [key]: !prev[key] }));
    },
    []
  );

  const finalizeMatch = useCallback(
    (
      finalRuns: number,
      finalWickets: number,
      finalBalls: number,
      allShots: ShotRecord[],
      won: boolean,
      headline: string
    ) => {
      if (finalRuns > bestScore) {
        setBestScore(finalRuns);
        try {
          localStorage.setItem(BEST_SCORE_KEY, String(finalRuns));
        } catch {
          // ignore
        }
      }
      if (won) {
        soundEngine.playCrowdCheer('WIN');
      }

      const fours = allShots.filter((s) => s.runs === 4).length;
      const sixes = allShots.filter((s) => s.runs === 6).length;
      const longestSix = allShots.reduce(
        (max, s) => (s.runs === 6 && s.distanceMeters > max ? s.distanceMeters : max),
        0
      );
      const strikeRate = finalBalls > 0 ? Math.round((finalRuns / finalBalls) * 100) : 0;

      setSummary({
        won,
        resultHeadline: headline,
        runs: finalRuns,
        wickets: finalWickets,
        maxWickets: formatCfg.maxWickets,
        ballsFaced: finalBalls,
        targetRuns: formatCfg.targetRuns,
        fours,
        sixes,
        longestSixMeters: longestSix,
        strikeRate,
        shots: allShots,
        format,
        stadiumId,
      });
      setScreen('GAME_OVER');
    },
    [bestScore, format, formatCfg.maxWickets, formatCfg.targetRuns, stadiumId]
  );

  const handleBallCompleted = useCallback(
    (record: ShotRecord, usedFreeHitShield: boolean) => {
      const nextRuns = runs + record.runs;
      const nextWickets = wickets + (record.isWicket ? 1 : 0);
      const nextBalls = ballsFaced + 1;
      const nextShots = [...shots, record];

      setRuns(nextRuns);
      setWickets(nextWickets);
      setBallsFaced(nextBalls);
      setShots(nextShots);
      if (usedFreeHitShield) {
        setShieldUsedInMatch(true);
      }

      // Check match completion conditions
      if (formatCfg.targetRuns !== null && nextRuns >= formatCfg.targetRuns) {
        const wicketsRemaining = formatCfg.maxWickets - nextWickets;
        finalizeMatch(
          nextRuns,
          nextWickets,
          nextBalls,
          nextShots,
          true,
          `Victory! Won by ${wicketsRemaining} ${wicketsRemaining === 1 ? 'wicket' : 'wickets'}`
        );
        return;
      }

      if (nextWickets >= formatCfg.maxWickets) {
        finalizeMatch(
          nextRuns,
          nextWickets,
          nextBalls,
          nextShots,
          formatCfg.targetRuns === null && nextRuns >= 30,
          formatCfg.targetRuns !== null
            ? `All Out · ${formatCfg.targetRuns - nextRuns} runs short`
            : `Innings Complete · ${nextRuns} Runs`
        );
        return;
      }

      if (formatCfg.maxBalls !== null && nextBalls >= formatCfg.maxBalls) {
        const won = formatCfg.targetRuns !== null ? nextRuns >= formatCfg.targetRuns : true;
        finalizeMatch(
          nextRuns,
          nextWickets,
          nextBalls,
          nextShots,
          won,
          won
            ? 'Victory!'
            : `Chase Short by ${(formatCfg.targetRuns ?? 0) - nextRuns} ${
                (formatCfg.targetRuns ?? 0) - nextRuns === 1 ? 'run' : 'runs'
              }`
        );
      }
    },
    [ballsFaced, finalizeMatch, formatCfg.maxBalls, formatCfg.maxWickets, formatCfg.targetRuns, runs, shots, wickets]
  );

  // Current over balls (up to 6)
  const currentOverShots = useMemo(() => {
    const startIdx = Math.floor(ballsFaced / 6) * 6;
    // When an over just finished (ballsFaced % 6 === 0 and > 0), show last 6 balls until next starts
    if (ballsFaced > 0 && ballsFaced % 6 === 0 && deliveryInfo === null) {
      return shots.slice(ballsFaced - 6, ballsFaced);
    }
    return shots.slice(startIdx);
  }, [ballsFaced, deliveryInfo, shots]);

  const strikeRate = ballsFaced > 0 ? Math.round((runs / ballsFaced) * 100) : 0;
  const freeHitShieldAvailable =
    perks.isSubscribed && perks.freeHitShieldEnabled && !shieldUsedInMatch;

  return (
    <>
      {screen === 'TITLE_MENU' ? (
        <TitleScreen
          selectedStadiumId={stadiumId}
          selectedFormat={format}
          perks={perks}
          bestScore={bestScore}
          isMuted={isMuted}
          onSelectStadium={setStadiumId}
          onSelectFormat={setFormat}
          onStartMatch={startNewMatch}
          onOpenPromo={() => setPromoOpen(true)}
          onToggleMute={handleToggleMute}
        />
      ) : (
        <div className="flex h-screen flex-col overflow-hidden bg-[#07130E] text-slate-100">
          {/* Broadcast Scoreboard Header (compact, never blocks canvas) */}
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/95 px-4 py-2.5 sm:px-6">
            {/* Score & Overs */}
            <div className="flex items-center gap-4">
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="font-mono-score text-2xl font-bold text-white sm:text-3xl">
                    {runs}/{wickets}
                  </span>
                  <span className="font-mono-score text-xs text-slate-400">
                    ({Math.floor(ballsFaced / 6)}.{ballsFaced % 6}
                    {formatCfg.maxBalls ? ` / ${formatCfg.maxBalls / 6}` : ''})
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-400">
                  <span>{stadium.name}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-score">SR {strikeRate}</span>
                  {formatCfg.targetRuns !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-score text-amber-400">
                        Need {Math.max(0, formatCfg.targetRuns - runs)}
                        {formatCfg.maxBalls !== null ? ` off ${formatCfg.maxBalls - ballsFaced}b` : ''}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Current Over Balls & Delivery Speed */}
            <div className="hidden md:flex flex-col items-center gap-1">
              <div className="flex items-center gap-1.5">
                {[0, 1, 2, 3, 4, 5].map((idx) => {
                  const s = currentOverShots[idx];
                  if (!s) {
                    return (
                      <span
                        key={`empty-slot-${idx}`}
                        className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-800 bg-slate-900 font-mono-score text-[11px] text-slate-600"
                      >
                        –
                      </span>
                    );
                  }
                  return (
                    <span
                      key={`ball-${s.ballNumber}-${idx}`}
                      className={`flex h-6 w-6 items-center justify-center rounded-md font-mono-score text-xs font-bold ${
                        s.isWicket
                          ? 'bg-red-600 text-white'
                          : s.runs === 6
                          ? 'bg-amber-500 text-slate-950'
                          : s.runs === 4
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      {s.isWicket ? 'W' : s.runs}
                    </span>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-400">
                {deliveryInfo
                  ? `${deliveryInfo.label} · ${deliveryInfo.speedKmh} km/h`
                  : `${formatCfg.label} · Ready`}
              </p>
            </div>

            {/* Right Controls: Shield indicator, @asbeyond2k27 Promo, Audio, Pause, PWA */}
            <div className="flex items-center gap-2">
              {freeHitShieldAvailable && (
                <span
                  title="Subscriber Free-Hit Shield active for this match"
                  className="hidden sm:inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-950/60 px-2 py-1 text-[11px] font-semibold text-emerald-300"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Shield</span>
                </span>
              )}

              <button
                type="button"
                onClick={() => setPromoOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  perks.isSubscribed
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                    : 'border-red-500/50 bg-red-600 text-white hover:bg-red-500'
                }`}
              >
                <Youtube className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">
                  {perks.isSubscribed ? 'Pro Perks' : 'Subscribe @asbeyond2k27'}
                </span>
                <span className="sm:hidden">{perks.isSubscribed ? 'Perks' : 'Boost'}</span>
              </button>

              <PWAInstallButton compact />

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
                className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => setScreen((s) => (s === 'PAUSED' ? 'PLAYING' : 'PAUSED'))}
                aria-label={screen === 'PAUSED' ? 'Resume match' : 'Pause match'}
                className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                {screen === 'PAUSED' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
            </div>
          </header>

          {/* Main 2.5D Stadium Canvas */}
          <main className="relative flex-1 p-2 sm:p-4">
            <CricketCanvas
              key={matchKey}
              stadium={stadium}
              perks={perks}
              isPaused={screen === 'PAUSED' || promoOpen}
              isMatchOver={screen === 'GAME_OVER'}
              freeHitShieldAvailable={freeHitShieldAvailable}
              ballsBowled={ballsFaced}
              onBallCompleted={handleBallCompleted}
              onDeliveryInfo={setDeliveryInfo}
            />

            {/* Pause Modal Overlay */}
            {screen === 'PAUSED' && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
                <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl space-y-3">
                  <h2 className="font-display text-3xl font-bold text-white">Match Paused</h2>
                  <p className="text-xs text-slate-400">
                    {stadium.name} · {runs}/{wickets} ({Math.floor(ballsFaced / 6)}.{ballsFaced % 6} overs)
                  </p>
                  <div className="pt-2 space-y-2.5">
                    <button
                      type="button"
                      onClick={() => setScreen('PLAYING')}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>Resume Match</span>
                    </button>
                    <button
                      type="button"
                      onClick={startNewMatch}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Restart Match</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setScreen('TITLE_MENU')}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-950 py-2.5 text-sm font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer"
                    >
                      <Home className="h-4 w-4" />
                      <span>Back to Stadium Lobby</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      )}

      {/* YouTube @asbeyond2k27 Promotion & Perks Modal */}
      <SubscribePromoModal
        open={promoOpen}
        perks={perks}
        onClose={() => setPromoOpen(false)}
        onVisitChannel={handleVisitChannel}
        onClaimSubscribe={handleClaimSubscribe}
        onTogglePerk={handleTogglePerk}
      />

      {/* End of Match Scorecard */}
      {screen === 'GAME_OVER' && summary && (
        <ScorecardModal
          summary={summary}
          onPlayAgain={startNewMatch}
          onBackToMenu={() => setScreen('TITLE_MENU')}
        />
      )}

      <OfflineIndicator />
    </>
  );
}
