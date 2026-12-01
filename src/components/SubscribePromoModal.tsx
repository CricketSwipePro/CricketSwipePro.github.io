import React from 'react';
import { CheckCircle2, ExternalLink, ShieldCheck, Sparkles, Target, Youtube, X } from 'lucide-react';
import { SubscriberPerks } from '../types/cricket';

interface SubscribePromoModalProps {
  open: boolean;
  perks: SubscriberPerks;
  onClose: () => void;
  onVisitChannel: () => void;
  onClaimSubscribe: () => void;
  onTogglePerk: (key: 'goldenBatEnabled' | 'trajectoryAidEnabled' | 'freeHitShieldEnabled') => void;
}

const CHANNEL_URL = 'https://youtube.com/@asbeyond2k27';

export const SubscribePromoModal: React.FC<SubscribePromoModalProps> = ({
  open,
  perks,
  onClose,
  onVisitChannel,
  onClaimSubscribe,
  onTogglePerk,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-7 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-amber-400">
              Creator Support · @asbeyond2k27
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-white">
              {perks.isSubscribed ? 'Subscriber Pro Perks Active' : 'Subscribe & Unlock Pro Batting Perks'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close subscriber perks dialog"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-sm text-slate-300 leading-relaxed">
          Subscribe to <strong className="text-white">@asbeyond2k27</strong> on YouTube to unlock permanent offline gameplay upgrades in Cricket Swipe Pro.
        </p>

        {/* Three Concrete Perks */}
        <div className="mt-5 space-y-2.5">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-lg bg-amber-500/15 p-2 text-amber-400">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Golden Willow Pro Bat</p>
                <p className="text-xs text-slate-400">+18% wider sweet-spot timing &amp; +12% loft power</p>
              </div>
            </div>
            {perks.isSubscribed ? (
              <button
                type="button"
                onClick={() => onTogglePerk('goldenBatEnabled')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  perks.goldenBatEnabled
                    ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {perks.goldenBatEnabled ? 'Active' : 'Enable'}
              </button>
            ) : (
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">Locked</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-lg bg-sky-500/15 p-2 text-sky-400">
                <Target className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Hawk-Arc Ball Predictor</p>
                <p className="text-xs text-slate-400">Shows subtle dotted swing &amp; spin arc after bounce</p>
              </div>
            </div>
            {perks.isSubscribed ? (
              <button
                type="button"
                onClick={() => onTogglePerk('trajectoryAidEnabled')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  perks.trajectoryAidEnabled
                    ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {perks.trajectoryAidEnabled ? 'Active' : 'Enable'}
              </button>
            ) : (
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">Locked</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-lg bg-emerald-500/15 p-2 text-emerald-400">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold text-white">Free-Hit Second Chance Shield</p>
                <p className="text-xs text-slate-400">Saves your first wicket once per match as a Free-Hit</p>
              </div>
            </div>
            {perks.isSubscribed ? (
              <button
                type="button"
                onClick={() => onTogglePerk('freeHitShieldEnabled')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  perks.freeHitShieldEnabled
                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {perks.freeHitShieldEnabled ? 'Active' : 'Enable'}
              </button>
            ) : (
              <span className="text-xs font-medium text-slate-500 whitespace-nowrap">Locked</span>
            )}
          </div>
        </div>

        {/* Action Steps */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <a
            href={CHANNEL_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onVisitChannel}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-red-500 whitespace-nowrap cursor-pointer"
          >
            <Youtube className="h-4 w-4 shrink-0" />
            <span>{perks.channelVisited ? 'Open @asbeyond2k27' : '1. Subscribe on YouTube'}</span>
            <ExternalLink className="h-3.5 w-3.5 opacity-80 shrink-0" />
          </a>

          {!perks.isSubscribed ? (
            <button
              type="button"
              onClick={onClaimSubscribe}
              disabled={!perks.channelVisited}
              className={`flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                perks.channelVisited
                  ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>2. Claim Pro Perks</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Done · Ready to Bat</span>
            </button>
          )}
        </div>

        {!perks.isSubscribed && !perks.channelVisited && (
          <p className="mt-3 text-center text-xs text-slate-400">
            Step 1 opens the channel in a new tab. Once subscribed, return here and tap Claim Pro Perks.
          </p>
        )}
      </div>
    </div>
  );
};
