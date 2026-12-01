import React from 'react';
import { RotateCcw, Home, Trophy } from 'lucide-react';
import { MatchSummary } from '../types/cricket';
import { getStadiumById } from '../data/stadiums';

interface ScorecardModalProps {
  summary: MatchSummary;
  onPlayAgain: () => void;
  onBackToMenu: () => void;
}

export const ScorecardModal: React.FC<ScorecardModalProps> = ({
  summary,
  onPlayAgain,
  onBackToMenu,
}) => {
  const stadium = getStadiumById(summary.stadiumId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="my-auto w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8 shadow-2xl">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <p className="text-xs font-medium text-slate-400">
              {stadium.name} · {stadium.city}
            </p>
            <h2
              className={`mt-1 font-display text-4xl font-extrabold tracking-tight ${
                summary.won ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {summary.resultHeadline}
            </h2>
          </div>

          <div className="text-right">
            <div className="font-mono-score text-3xl font-bold text-white">
              {summary.runs}/{summary.wickets}
            </div>
            <p className="font-mono-score text-xs text-slate-400">
              Overs {Math.floor(summary.ballsFaced / 6)}.{summary.ballsFaced % 6}
              {summary.targetRuns !== null ? ` · Target ${summary.targetRuns}` : ''}
            </p>
          </div>
        </div>

        {/* Key Stats Row */}
        <div className="mt-5 grid grid-cols-4 gap-3 text-center">
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <p className="text-[11px] text-slate-400">Strike Rate</p>
            <p className="mt-0.5 font-mono-score text-lg font-bold text-white">{summary.strikeRate}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <p className="text-[11px] text-slate-400">Fours</p>
            <p className="mt-0.5 font-mono-score text-lg font-bold text-emerald-400">{summary.fours}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <p className="text-[11px] text-slate-400">Sixes</p>
            <p className="mt-0.5 font-mono-score text-lg font-bold text-amber-400">{summary.sixes}</p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
            <p className="text-[11px] text-slate-400">Best Hit</p>
            <p className="mt-0.5 font-mono-score text-lg font-bold text-sky-400">
              {summary.longestSixMeters > 0 ? `${summary.longestSixMeters}m` : '—'}
            </p>
          </div>
        </div>

        {/* Wagon Wheel + Ball-by-Ball Log */}
        <div className="mt-6 grid gap-5 sm:grid-cols-12">
          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:col-span-5">
            <p className="mb-2 text-xs font-semibold text-slate-300">360° Wagon Wheel</p>
            <svg viewBox="-110 -110 220 220" className="h-44 w-44">
              <circle cx="0" cy="0" r="98" fill="#0F5132" stroke="#F8FAFC" strokeWidth="2" />
              <circle cx="0" cy="0" r="48" fill="none" stroke="rgba(255,255,255,0.25)" strokeDasharray="4 4" />
              <rect x="-4" y="-14" width="8" height="28" fill="#D6BA8A" rx="1" />
              {summary.shots
                .filter((s) => s.runs > 0)
                .map((s, idx) => {
                  const normDist = Math.min(96, Math.max(18, (s.distanceMeters / stadium.boundaryMeters) * 94));
                  // Angle 0 is straight down the ground (top of wheel: y = -dist)
                  const x2 = Math.sin(s.wagonAngleRad) * normDist;
                  const y2 = -Math.cos(s.wagonAngleRad) * normDist;
                  const stroke =
                    s.runs === 6 ? '#F59E0B' : s.runs === 4 ? '#10B981' : '#38BDF8';
                  return (
                    <g key={`wagon-${s.ballNumber}-${idx}`}>
                      <line
                        x1="0"
                        y1="0"
                        x2={x2}
                        y2={y2}
                        stroke={stroke}
                        strokeWidth={s.runs >= 4 ? 2.5 : 1.5}
                        strokeLinecap="round"
                        opacity="0.9"
                      />
                      <circle cx={x2} cy={y2} r={s.runs >= 4 ? 3 : 2} fill={stroke} />
                    </g>
                  );
                })}
            </svg>
            <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-400">
              <span className="text-sky-400">1–3 Runs</span>
              <span className="text-emerald-400">4s</span>
              <span className="text-amber-400">6s</span>
            </div>
          </div>

          <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-950/70 p-4 sm:col-span-7">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-300">Innings Timeline</span>
              <span className="text-[11px] text-slate-500">{summary.shots.length} balls</span>
            </div>
            <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
              {summary.shots.slice().reverse().map((s, idx) => (
                <div
                  key={`timeline-${s.ballNumber}-${idx}`}
                  className="flex items-center justify-between rounded-lg bg-slate-900/90 px-3 py-1.5 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-score text-slate-400">{s.overLabel}</span>
                    <span className="truncate font-medium text-slate-200">{s.shotName}</span>
                    <span className="hidden sm:inline text-[11px] text-slate-500 truncate">
                      ({s.deliveryLabel})
                    </span>
                  </div>
                  <span
                    className={`font-mono-score font-bold shrink-0 ${
                      s.isWicket
                        ? 'text-red-400'
                        : s.runs === 6
                        ? 'text-amber-400'
                        : s.runs === 4
                        ? 'text-emerald-400'
                        : 'text-slate-300'
                    }`}
                  >
                    {s.isWicket ? 'W' : s.runs}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Play Again</span>
          </button>
          <button
            type="button"
            onClick={onBackToMenu}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-700 cursor-pointer"
          >
            {summary.won ? <Trophy className="h-4 w-4 text-amber-400" /> : <Home className="h-4 w-4" />}
            <span>Change Stadium / Format</span>
          </button>
        </div>
      </div>
    </div>
  );
};
