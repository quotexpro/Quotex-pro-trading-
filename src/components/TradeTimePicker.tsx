import React, { useEffect, useMemo, useRef, useState } from 'react';

export type TradeTimeMode = 'timer' | 'time';

export interface TimerPreset {
  label: string;
  seconds: number;
}

export const TIMER_PRESETS: TimerPreset[] = [
  { label: '00:05', seconds: 5 },
  { label: '00:10', seconds: 10 },
  { label: '00:15', seconds: 15 },
  { label: '00:30', seconds: 30 },
  { label: '01:00', seconds: 60 },
  { label: '02:00', seconds: 120 },
  { label: '05:00', seconds: 300 },
  { label: '10:00', seconds: 600 },
  { label: '15:00', seconds: 900 },
  { label: '30:00', seconds: 1800 },
  { label: '01:00:00', seconds: 3600 },
  { label: '02:00:00', seconds: 7200 },
];

export function formatDurationHHMMSS(totalSeconds: number): string {
  const safe = Math.max(5, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatClockHHMM(timestampMs: number): string {
  const d = new Date(timestampMs);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

interface TradeTimePickerProps {
  mode: TradeTimeMode;
  onModeChange: (mode: TradeTimeMode) => void;
  durationSeconds: number;
  onSelectDuration: (seconds: number) => void;
  targetExpiryMs: number | null;
  onSelectTargetExpiry: (expiryMs: number) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  labelBgClass?: string;
  placement?: 'top' | 'bottom';
  triggerHeightClass?: string;
}

export const TradeTimePicker: React.FC<TradeTimePickerProps> = ({
  mode,
  onModeChange,
  durationSeconds,
  onSelectDuration,
  targetExpiryMs,
  onSelectTargetExpiry,
  isOpen,
  onToggleOpen,
  onClose,
  labelBgClass = 'bg-[#1f2330]',
  placement = 'top',
  triggerHeightClass = 'h-[40px]',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isManualEditorOpen, setIsManualEditorOpen] = useState(false);

  // Manual TIMER editor state (HH:MM:SS)
  const [manualHours, setManualHours] = useState(0);
  const [manualMinutes, setManualMinutes] = useState(1);
  const [manualSeconds, setManualSeconds] = useState(0);

  // Manual TIME editor state (HH:MM)
  const [manualClockValue, setManualClockValue] = useState('00:00');

  // Tick every 5s while TIME tab or TIME mode is active so clock presets stay current
  const [clockTick, setClockTick] = useState(() => Date.now());
  useEffect(() => {
    if (!isOpen && mode !== 'time') return;
    setClockTick(Date.now());
    const id = setInterval(() => setClockTick(Date.now()), 5000);
    return () => clearInterval(id);
  }, [isOpen, mode]);

  // Close on outside click/tap
  useEffect(() => {
    if (!isOpen) {
      setIsManualEditorOpen(false);
      return;
    }
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, [isOpen, onClose]);

  const timePresets = useMemo(() => {
    const now = new Date(clockTick);
    const secondsIntoMin = now.getSeconds();
    // Base minute aligned so the very first slot always has >= 15s remaining
    const baseMs =
      new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        now.getHours(),
        now.getMinutes() + (secondsIntoMin >= 45 ? 2 : 1),
        0,
        0
      ).getTime();

    const offsetsMin = [0, 1, 2, 3, 4, 9, 14, 19, 29, 44, 59, 119];
    return offsetsMin.map((offset) => {
      const ts = baseMs + offset * 60_000;
      return {
        ts,
        label: formatClockHHMM(ts),
      };
    });
  }, [clockTick]);

  const openManualEditor = () => {
    if (mode === 'timer') {
      const safe = Math.max(5, Math.floor(durationSeconds));
      setManualHours(Math.floor(safe / 3600));
      setManualMinutes(Math.floor((safe % 3600) / 60));
      setManualSeconds(safe % 60);
    } else {
      const fallbackTs = targetExpiryMs && targetExpiryMs > Date.now()
        ? targetExpiryMs
        : timePresets[0]?.ts || Date.now() + 60_000;
      setManualClockValue(formatClockHHMM(fallbackTs));
    }
    setIsManualEditorOpen(true);
  };

  const handleApplyManual = () => {
    if (mode === 'timer') {
      const total = Math.max(
        5,
        Math.min(86399, manualHours * 3600 + manualMinutes * 60 + manualSeconds)
      );
      onSelectDuration(total);
      setIsManualEditorOpen(false);
      onClose();
    } else {
      const [hhStr, mmStr] = manualClockValue.split(':');
      const hh = Number(hhStr);
      const mm = Number(mmStr);
      if (Number.isFinite(hh) && Number.isFinite(mm)) {
        const target = new Date();
        target.setHours(hh, mm, 0, 0);
        if (target.getTime() <= Date.now() + 5000) {
          target.setDate(target.getDate() + 1);
        }
        onSelectTargetExpiry(target.getTime());
      }
      setIsManualEditorOpen(false);
      onClose();
    }
  };

  const displayValue =
    mode === 'time' && targetExpiryMs
      ? formatClockHHMM(targetExpiryMs)
      : formatDurationHHMMSS(durationSeconds);

  const isTop = placement === 'top';

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Floating Popover Matching Quotex Timer / Time Selector */}
      {isOpen && (
        <div
          className={`absolute z-50 ${
            isTop
              ? 'bottom-[calc(100%+10px)] left-0 w-[264px] sm:w-[288px]'
              : 'top-[calc(100%+10px)] right-0 w-full min-w-[264px]'
          } bg-[#21252f] rounded-[10px] p-3 shadow-[0_14px_34px_rgba(0,0,0,0.72)] border border-white/[0.07]`}
        >
          {/* Caret Pointer */}
          <span
            aria-hidden="true"
            className={`absolute w-3 h-3 bg-[#21252f] rotate-45 ${
              isTop
                ? '-bottom-[6px] left-7 border-r border-b border-white/[0.07]'
                : '-top-[6px] right-7 border-l border-t border-white/[0.07]'
            }`}
          />

          {/* Segmented Tabs: TIMER | TIME */}
          <div className="grid grid-cols-2 rounded-[7px] bg-[#363b47] overflow-hidden h-[36px]">
            <button
              type="button"
              onClick={() => {
                setIsManualEditorOpen(false);
                onModeChange('timer');
              }}
              className={`h-full text-[12.5px] font-bold tracking-wide uppercase transition-colors cursor-pointer ${
                mode === 'timer'
                  ? 'bg-[#0284fe] text-white rounded-[7px]'
                  : 'bg-transparent text-white/95 hover:text-white'
              }`}
            >
              TIMER
            </button>
            <button
              type="button"
              onClick={() => {
                setIsManualEditorOpen(false);
                onModeChange('time');
              }}
              className={`h-full text-[12.5px] font-bold tracking-wide uppercase transition-colors cursor-pointer ${
                mode === 'time'
                  ? 'bg-[#0284fe] text-white rounded-[7px]'
                  : 'bg-transparent text-white/95 hover:text-white'
              }`}
            >
              TIME
            </button>
          </div>

          {isManualEditorOpen ? (
            <div className="mt-3 space-y-3">
              {mode === 'timer' ? (
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      label: 'HRS',
                      value: manualHours,
                      max: 23,
                      setter: setManualHours,
                    },
                    {
                      label: 'MIN',
                      value: manualMinutes,
                      max: 59,
                      setter: setManualMinutes,
                    },
                    {
                      label: 'SEC',
                      value: manualSeconds,
                      max: 59,
                      setter: setManualSeconds,
                    },
                  ].map((unit) => (
                    <div
                      key={unit.label}
                      className="bg-[#2c313d] rounded-[6px] p-2 flex flex-col items-center gap-1"
                    >
                      <span className="text-[10px] font-bold text-[#9ca3b5] tracking-wider">
                        {unit.label}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          unit.setter((prev) => (prev >= unit.max ? 0 : prev + 1))
                        }
                        className="w-full h-7 rounded bg-[#3c414d] hover:bg-[#494f5e] text-white font-bold text-sm cursor-pointer"
                      >
                        +
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={unit.max}
                        value={String(unit.value).padStart(2, '0')}
                        onChange={(e) => {
                          const parsed = Math.max(
                            0,
                            Math.min(unit.max, Math.floor(Number(e.target.value) || 0))
                          );
                          unit.setter(parsed);
                        }}
                        className="w-full bg-transparent text-center text-[15px] font-semibold text-white tabular-nums focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          unit.setter((prev) => (prev <= 0 ? unit.max : prev - 1))
                        }
                        className="w-full h-7 rounded bg-[#3c414d] hover:bg-[#494f5e] text-white font-bold text-sm cursor-pointer"
                      >
                        -
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-[#2c313d] rounded-[6px] p-3 space-y-2">
                  <label className="block text-[11px] font-semibold text-[#9ca3b5]">
                    Expiration Clock Time (HH:MM)
                  </label>
                  <input
                    type="time"
                    value={manualClockValue}
                    onChange={(e) => setManualClockValue(e.target.value)}
                    className="w-full h-[42px] px-3 rounded-[6px] bg-[#1a1e28] border border-[#434a5d] text-white text-[15px] font-medium tabular-nums focus:outline-none focus:border-[#0284fe]"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsManualEditorOpen(false)}
                  className="h-[40px] rounded-[6px] bg-[#3c414d] hover:bg-[#494f5e] text-white text-[13px] font-medium transition-colors cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleApplyManual}
                  className="h-[40px] rounded-[6px] bg-[#0284fe] hover:bg-[#0073e6] text-white text-[13px] font-semibold transition-colors cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* 4x3 Grid of Presets */}
              {mode === 'timer' ? (
                <div className="grid grid-cols-3 gap-2 mt-3">
                  {TIMER_PRESETS.map((preset) => {
                    const isSelected = durationSeconds === preset.seconds;
                    return (
                      <button
                        key={preset.seconds}
                        type="button"
                        onClick={() => {
                          onSelectDuration(preset.seconds);
                          onClose();
                        }}
                        className={`h-[42px] rounded-[6px] text-[13.5px] font-medium tabular-nums transition-colors cursor-pointer flex items-center justify-center whitespace-nowrap ${
                          isSelected
                            ? 'bg-[#0284fe] text-white font-semibold'
                            : 'bg-[#3c414d] hover:bg-[#494f5e] text-white'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 mt-3">
                  {timePresets.map((slot) => {
                    const isSelected =
                      targetExpiryMs !== null &&
                      Math.abs(targetExpiryMs - slot.ts) < 30_000;
                    return (
                      <button
                        key={slot.ts}
                        type="button"
                        onClick={() => {
                          onSelectTargetExpiry(slot.ts);
                          onClose();
                        }}
                        className={`h-[42px] rounded-[6px] text-[13.5px] font-medium tabular-nums transition-colors cursor-pointer flex items-center justify-center whitespace-nowrap ${
                          isSelected
                            ? 'bg-[#0284fe] text-white font-semibold'
                            : 'bg-[#3c414d] hover:bg-[#494f5e] text-white'
                        }`}
                      >
                        {slot.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Bottom Full-Width "Set manually" Button */}
              <button
                type="button"
                onClick={openManualEditor}
                className="mt-2 w-full h-[42px] rounded-[6px] bg-[#3c414d] hover:bg-[#494f5e] text-white text-[13.5px] font-medium transition-colors cursor-pointer flex items-center justify-center"
              >
                Set manually
              </button>
            </>
          )}
        </div>
      )}

      {/* Outlined Trigger Box with Floating Label */}
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={isOpen}
        className={`relative w-full ${triggerHeightClass} rounded-[6px] border ${
          isOpen
            ? 'border-[#0284fe]'
            : 'border-[#434a5d] hover:border-[#5b647d]'
        } bg-transparent flex items-center px-3 text-left transition-colors cursor-pointer`}
      >
        <span
          className={`absolute -top-[7px] left-2.5 ${labelBgClass} px-1 text-[10.5px] font-medium text-[#7e879c] leading-none`}
        >
          {mode === 'time' ? 'Time' : 'Timer'}
        </span>
        <span className="text-[14.5px] font-medium text-white tabular-nums tracking-wide">
          {displayValue}
        </span>
      </button>
    </div>
  );
};
