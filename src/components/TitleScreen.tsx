import React, { useState } from 'react';
import { Award, Play, Sparkles, Volume2, VolumeX, Youtube } from 'lucide-react';
import { STADIUMS } from '../data/stadiums';
import { MatchFormat, StadiumId, SubscriberPerks } from '../types/cricket';
import { PWAInstallButton } from './PWAControls';

interface TitleScreenProps {
  selectedStadiumId: StadiumId;
  selectedFormat: MatchFormat;
  perks: SubscriberPerks;
  bestScore: number;
  isMuted: boolean;
  onSelectStadium: (id: StadiumId) => void;
  onSelectFormat: (fmt: MatchFormat) => void;
  onStartMatch: () => void;
  onOpenPromo: () => void;
  onToggleMute: () => void;
}

const FORMAT_OPTIONS: Array<{
  id: MatchFormat;
  title: string;
  meta: string;
  desc: string;
}> = [
  {
    id: 'SUPER_OVER',
    title: 'Super Over',
    meta: '6 Balls · Target 18',
    desc: 'One high-pressure over. Every swipe counts.',
  },
  {
    id: 'T5_CHASE',
    title: '5-Over Chase',
    meta: '30 Balls · Target 56',
    desc: 'Build a partnership across pace and spin overs.',
  },
  {
    id: 'ENDLESS_ARCADE',
    title: 'Endless Survival',
    meta: '3 Wickets · Unlimited Overs',
    desc: 'Survive against escalating swing and spin variations.',
  },
];

const StadiumIllustrationFallback: React.FC<{ stadiumId: StadiumId }> = ({ stadiumId }) => {
  const isNight = stadiumId === 'marine-lights';
  const isBowl = stadiumId === 'southern-bowl';
  return (
    <svg
      viewBox="0 0 400 225"
      className="h-full w-full object-cover"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`sky-${stadiumId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={isNight ? '#0B132B' : isBowl ? '#0284C7' : '#60A5FA'} />
          <stop offset="100%" stopColor={isNight ? '#1D3557' : isBowl ? '#BAE6FD' : '#FDE68A'} />
        </linearGradient>
      </defs>
      <rect width="400" height="225" fill={`url(#sky-${stadiumId})`} />
      {/* Sun / Floodlights */}
      {isBowl ? (
        <>
          <circle cx="72" cy="46" r="22" fill="#FEF08A" opacity="0.9" />
          <path d="M 10 112 Q 200 62 390 112 L 390 128 L 10 128 Z" fill="#1E293B" />
          <path d="M 22 104 Q 200 52 378 104" fill="none" stroke="#E2E8F0" strokeWidth="4" />
        </>
      ) : (
        <path d="M 10 110 Q 200 78 390 110 L 390 128 L 10 128 Z" fill="#334155" />
      )}
      {/* Turf Oval */}
      <rect x="0" y="124" width="400" height="101" fill="#15803D" />
      <ellipse cx="200" cy="176" rx="175" ry="44" fill="#16A34A" stroke="#F8FAFC" strokeWidth="2.5" />
      {/* Pitch */}
      <polygon points="186,154 214,154 226,214 174,214" fill="#D6BA8A" />
      <line x1="184" y1="204" x2="216" y2="204" stroke="#FFFFFF" strokeWidth="2" />
    </svg>
  );
};

export const TitleScreen: React.FC<TitleScreenProps> = ({
  selectedStadiumId,
  selectedFormat,
  perks,
  bestScore,
  isMuted,
  onSelectStadium,
  onSelectFormat,
  onStartMatch,
  onOpenPromo,
  onToggleMute,
}) => {
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  return (
    <div className="min-h-screen bg-[#07130E] text-slate-100">
      {/* Top Bar Contract: 3 zones */}
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-8 border-b border-slate-800/80 px-5 py-4 sm:px-8">
        <span className="font-display text-2xl font-extrabold tracking-wide text-white whitespace-nowrap shrink-0">
          Cricket Swipe Pro
        </span>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300">
          <a href="#stadiums" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Stadiums
          </a>
          <a href="#formats" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Formats
          </a>
          <a href="#controls" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
            Swipe Guide
          </a>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute game audio' : 'Mute game audio'}
            className="rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-300 transition-colors hover:border-slate-700 hover:text-white cursor-pointer"
          >
            {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <PWAInstallButton />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10 space-y-10">
        {/* Hero Split */}
        <section className="grid gap-8 lg:grid-cols-12 lg:items-stretch">
          <div className="flex flex-col justify-between space-y-6 lg:col-span-7">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium text-emerald-400">
                <span>Offline Ready</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>Realistic Swing &amp; Spin Physics</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>Best Score: <strong className="font-mono-score text-white">{bestScore}</strong></span>
              </div>

              <h1 className="font-display text-4xl font-extrabold tracking-tight text-white sm:text-6xl leading-[1.02] text-balance">
                Read the seam. Swipe cleanly through the gap.
              </h1>

              <p className="max-w-xl text-base text-slate-300 leading-relaxed">
                Face 145 km/h outswingers, toe-crushing yorkers, and sharp turning googlies across three iconic stadiums. Runs offline anywhere in your browser or installed as an app.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={onStartMatch}
                className="inline-flex items-center gap-2.5 rounded-xl bg-amber-500 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/15 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Start Match</span>
              </button>

              <button
                type="button"
                onClick={onOpenPromo}
                className={`inline-flex items-center gap-2.5 rounded-xl border px-5 py-3.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  perks.isSubscribed
                    ? 'border-emerald-500/50 bg-emerald-950/60 text-emerald-300 hover:bg-emerald-900/60'
                    : 'border-red-500/40 bg-red-950/40 text-red-200 hover:border-red-400/60 hover:bg-red-950/70'
                }`}
              >
                {perks.isSubscribed ? (
                  <>
                    <Sparkles className="h-4 w-4 text-amber-400" />
                    <span>@asbeyond2k27 Pro Perks Active</span>
                  </>
                ) : (
                  <>
                    <Youtube className="h-4 w-4 text-red-400" />
                    <span>Subscribe @asbeyond2k27 · Unlock Pro Perks</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Creator Promotion & Perk Summary Card */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/75 p-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-amber-400">
                  Subscriber Bonus · YouTube
                </span>
                <span className="text-xs font-medium text-slate-400">
                  {perks.isSubscribed ? 'Unlocked' : '3 Perks Available'}
                </span>
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold text-white">
                @asbeyond2k27 Locker
              </h2>
              <p className="mt-1.5 text-sm text-slate-300 leading-relaxed">
                Support the channel to unlock Golden Willow bat power, Hawk-Arc bounce predictor, and one Free-Hit wicket rescue per match.
              </p>

              <ul className="mt-4 space-y-2 text-sm text-slate-200">
                <li className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span>Golden Willow Pro Bat</span>
                  <span className="font-mono-score text-xs text-amber-400">+18% Sweet Spot</span>
                </li>
                <li className="flex items-center justify-between border-b border-slate-800/80 pb-2">
                  <span>Hawk-Arc Ball Predictor</span>
                  <span className="font-mono-score text-xs text-sky-400">Swing &amp; Turn Arc</span>
                </li>
                <li className="flex items-center justify-between">
                  <span>Free-Hit Shield</span>
                  <span className="font-mono-score text-xs text-emerald-400">1 Wicket Save</span>
                </li>
              </ul>
            </div>

            <button
              type="button"
              onClick={onOpenPromo}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-500 cursor-pointer"
            >
              <Youtube className="h-4 w-4" />
              <span>{perks.isSubscribed ? 'Manage Subscriber Perks' : 'Subscribe & Claim Perks'}</span>
            </button>
          </div>
        </section>

        {/* Stadium Selector */}
        <section id="stadiums" className="space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              Select Stadium
            </h2>
            <span className="text-xs text-slate-400">
              Each ground changes swing, spin grip, bounce &amp; boundary size
            </span>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {STADIUMS.map((stadium) => {
              const selected = stadium.id === selectedStadiumId;
              const showFallback = !stadium.imageUrl || failedImages[stadium.id];
              return (
                <button
                  key={stadium.id}
                  type="button"
                  onClick={() => onSelectStadium(stadium.id)}
                  className={`group flex flex-col overflow-hidden rounded-2xl border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-amber-500 bg-slate-900 shadow-lg shadow-amber-500/10'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-700 hover:bg-slate-900'
                  }`}
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-slate-950">
                    {showFallback ? (
                      <StadiumIllustrationFallback stadiumId={stadium.id} />
                    ) : (
                      <img
                        src={stadium.imageUrl}
                        alt={`${stadium.name} cricket stadium in ${stadium.city}`}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => ({ ...prev, [stadium.id]: true }))}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />
                    <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2">
                      <div>
                        <p className="text-xs font-medium text-slate-300">{stadium.city}</p>
                        <h3 className="font-display text-xl font-bold text-white leading-tight">
                          {stadium.name}
                        </h3>
                      </div>
                      {selected && (
                        <span className="rounded-md bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-slate-950">
                          Selected
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4 space-y-2.5">
                    <p className="text-xs text-slate-300 leading-relaxed">{stadium.tagline}</p>
                    <div className="flex items-center justify-between border-t border-slate-800 pt-2.5 text-xs text-slate-400">
                      <span>{stadium.pitchType}</span>
                      <span className="font-mono-score text-slate-200">{stadium.boundaryMeters}m</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Format Selector + Swipe Controls */}
        <section id="formats" className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              Match Format
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {FORMAT_OPTIONS.map((fmt) => {
                const active = fmt.id === selectedFormat;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => onSelectFormat(fmt.id)}
                    className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-emerald-500 bg-emerald-950/40'
                        : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <h3 className="font-display text-xl font-bold text-white">{fmt.title}</h3>
                      <p className="mt-0.5 font-mono-score text-xs text-emerald-400">{fmt.meta}</p>
                    </div>
                    <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">{fmt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div id="controls" className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 lg:col-span-5">
            <div className="flex items-center gap-2 text-white">
              <Award className="h-4 w-4 text-amber-400" />
              <h2 className="font-display text-xl font-bold tracking-wide">How to Bat</h2>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-slate-300">
              <div><strong className="text-white">Swipe Left / Up-Left:</strong> Cover Drive &amp; Cut</div>
              <div><strong className="text-white">Swipe Right / Up-Right:</strong> Pull, Hook &amp; Flick</div>
              <div><strong className="text-white">Fast Long Swipe:</strong> Lofted Six Attempt</div>
              <div><strong className="text-white">Swipe Down / Tap:</strong> Forward Defence</div>
              <div><strong className="text-white">Crease Buttons / Q, E:</strong> Shift Stance</div>
              <div><strong className="text-white">Desktop Keys:</strong> W / A / S / D / Space</div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
