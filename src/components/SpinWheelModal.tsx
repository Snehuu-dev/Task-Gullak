import React, { useState } from 'react';
import { X, Sparkles, Flame, CheckCircle2, Coins } from 'lucide-react';
import { DEFAULT_SPIN_SLICES, SpinWheelSlice } from '../types/models';
import { useAppStore } from '../store/AppStoreContext';

export const SpinWheelModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onNotify: (msg: string) => void;
}> = ({ isOpen, onClose, onNotify }) => {
  const { currentUser, spinWheelReward } = useAppStore();
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [wonSlice, setWonSlice] = useState<SpinWheelSlice | null>(null);

  if (!isOpen) return null;

  const slices = DEFAULT_SPIN_SLICES;
  const sliceCount = slices.length;
  const sliceAngle = 360 / sliceCount;

  const handleSpin = () => {
    if (isSpinning) return;
    setWonSlice(null);
    setIsSpinning(true);

    const chosenIndex = Math.floor(Math.random() * sliceCount);
    const chosen = slices[chosenIndex];

    // Calculate target angle so pointer at top (270 deg in SVG coordinate system, or 0 deg top) lands on chosenIndex
    const sliceCenterAngle = chosenIndex * sliceAngle + sliceAngle / 2;
    const extraSpins = (5 + Math.floor(Math.random() * 3)) * 360;
    const targetRotation = rotation + extraSpins + (360 - sliceCenterAngle) - (rotation % 360);

    setRotation(targetRotation);

    setTimeout(() => {
      setIsSpinning(false);
      setWonSlice(chosen);
      spinWheelReward(chosen.rewardValue);
      onNotify(`Congratulations! You won ${chosen.label} on the Daily Gullak Spin Wheel!`);
    }, 3400);
  };

  // Helper to create SVG path for each pie slice
  const createSlicePath = (index: number) => {
    const startAngleDeg = index * sliceAngle - 90;
    const endAngleDeg = (index + 1) * sliceAngle - 90;
    const startRad = (startAngleDeg * Math.PI) / 180;
    const endRad = (endAngleDeg * Math.PI) / 180;
    const r = 140;
    const cx = 150;
    const cy = 150;

    const x1 = cx + r * Math.cos(startRad);
    const y1 = cy + r * Math.sin(startRad);
    const x2 = cx + r * Math.cos(endRad);
    const y2 = cy + r * Math.sin(endRad);

    return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <button
          onClick={onClose}
          disabled={isSpinning}
          className="absolute top-4 right-4 rounded-full p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40 dark:hover:bg-slate-800"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="text-center">
          <div className="mx-auto inline-flex items-center gap-1.5 rounded-md bg-amber-500/15 px-3 py-1 font-mono text-xs font-bold text-amber-600 uppercase dark:text-amber-400">
            <Flame className="h-3.5 w-3.5" /> {currentUser.dailyStreakDays} Day Active Streak
          </div>
          <h2 className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            Gullak Daily Lucky Spin
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Spin the reward wheel for instant guaranteed wallet cash up to ₹50
          </p>
        </div>

        {/* Wheel Container */}
        <div className="relative mx-auto my-6 flex h-76 w-76 items-center justify-center">
          {/* Top Pointer */}
          <div className="absolute -top-2 z-20 flex flex-col items-center">
            <div className="h-0 w-0 border-x-[12px] border-t-[22px] border-x-transparent border-t-amber-400 drop-shadow-md" />
          </div>

          {/* Outer Gold Rim */}
          <div className="rounded-full border-8 border-amber-400/90 bg-slate-900 p-1.5 shadow-xl">
            <svg
              viewBox="0 0 300 300"
              className="h-64 w-64 transition-transform duration-[3400ms] ease-out"
              style={{ transform: `rotate(${rotation}deg)` }}
            >
              {slices.map((slice, idx) => {
                const midAngleDeg = idx * sliceAngle + sliceAngle / 2 - 90;
                const midRad = (midAngleDeg * Math.PI) / 180;
                const textRadius = 92;
                const tx = 150 + textRadius * Math.cos(midRad);
                const ty = 150 + textRadius * Math.sin(midRad);

                return (
                  <g key={idx}>
                    <path
                      d={createSlicePath(idx)}
                      fill={slice.backgroundColor}
                      stroke="#1E1B4B"
                      strokeWidth="2"
                    />
                    <text
                      x={tx}
                      y={ty}
                      fill={slice.textColor}
                      fontSize="15"
                      fontWeight="800"
                      fontFamily="JetBrains Mono, monospace"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${idx * sliceAngle + sliceAngle / 2}, ${tx}, ${ty})`}
                    >
                      {slice.label}
                    </text>
                  </g>
                );
              })}
              {/* Center Cap */}
              <circle cx="150" cy="150" r="26" fill="#FFB800" stroke="#FFFFFF" strokeWidth="4" />
              <circle cx="150" cy="150" r="10" fill="#6738DF" />
            </svg>
          </div>
        </div>

        {wonSlice && (
          <div className="mb-4 flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-900/60 dark:bg-emerald-950/50">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                  Instant Reward Credited!
                </p>
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                  Added directly to your Task Gullak wallet
                </p>
              </div>
            </div>
            <span className="font-mono text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
              +{wonSlice.label}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 rounded-xl bg-slate-100 px-3.5 py-2.5 dark:bg-slate-800">
            <Coins className="h-4 w-4 text-amber-500" />
            <div>
              <p className="text-[10px] font-semibold text-slate-500 uppercase dark:text-slate-400">
                Wallet Balance
              </p>
              <p className="font-mono text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                ₹{currentUser.walletBalance}
              </p>
            </div>
          </div>

          <button
            onClick={handleSpin}
            disabled={isSpinning}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6738DF] to-indigo-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-[#6738DF]/25 transition hover:opacity-95 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {isSpinning ? 'Spinning Wheel...' : wonSlice ? 'Spin Again' : 'Spin Now for Cash'}
          </button>
        </div>
      </div>
    </div>
  );
};
