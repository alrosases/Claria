import React from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { formatNumber } from '../../engine/financialEngine';

export type AssumptionDomainTone = 'critica' | 'mercado' | 'operativa' | 'financiera';

interface AssumptionControlProps {
  label: string;
  value: number;
  referenceValue: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  decimals?: number;
  originTag: 'Real' | 'Supuesto' | 'Proyectado';
  sourceNote?: string;
  icon?: React.ComponentType<{ className?: string }>;
  tone?: AssumptionDomainTone;
  onChange: (newVal: number) => void;
  onReset?: () => void;
  highlight?: boolean;
}

const TONE_STYLES: Record<
  AssumptionDomainTone,
  { iconBg: string; iconText: string; topBar: string; borderHover: string }
> = {
  critica: {
    iconBg: 'bg-[#D9FBF6] border-[#14E0CF]/60',
    iconText: 'text-[#007D73]',
    topBar: 'bg-[#14E0CF]',
    borderHover: 'hover:border-[#007D73]',
  },
  mercado: {
    iconBg: 'bg-[#F6F8F7] border-[#DDE3E1]',
    iconText: 'text-[#0E1116]',
    topBar: 'bg-[#1A1F24]',
    borderHover: 'hover:border-[#0E1116]',
  },
  operativa: {
    iconBg: 'bg-[#FFF1C2] border-[#FFC21A]',
    iconText: 'text-[#8A5A00]',
    topBar: 'bg-[#FFC21A]',
    borderHover: 'hover:border-[#8A5A00]',
  },
  financiera: {
    iconBg: 'bg-[#D9FBF6] border-[#007D73]/30',
    iconText: 'text-[#007D73]',
    topBar: 'bg-[#007D73]',
    borderHover: 'hover:border-[#007D73]',
  },
};

export const AssumptionControl: React.FC<AssumptionControlProps> = ({
  label,
  value,
  referenceValue,
  min,
  max,
  step,
  unit,
  decimals = 0,
  originTag,
  sourceNote,
  icon: Icon,
  tone = 'critica',
  onChange,
  onReset,
  highlight = false,
}) => {
  const isModified = Math.abs(value - referenceValue) > 1e-6;
  const styles = TONE_STYLES[tone];

  const handleStep = (delta: number) => {
    const next = Math.max(min, Math.min(max, Number((value + delta).toFixed(4))));
    onChange(next);
  };

  return (
    <div
      className={`relative overflow-hidden p-4 rounded-[20px] border transition-colors ${
        highlight
          ? 'bg-[#D9FBF6]/35 border-[#007D73]/40'
          : `bg-white border-[#DDE3E1] ${styles.borderHover}`
      }`}
    >
      <div className={`absolute inset-x-0 top-0 h-1 ${styles.topBar}`} />

      <div className="flex items-start justify-between gap-2.5 mb-3 pt-0.5">
        <div className="flex items-start gap-2.5 min-w-0">
          {Icon && (
            <div
              className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${styles.iconBg}`}
            >
              <Icon className={`w-4 h-4 ${styles.iconText}`} />
            </div>
          )}
          <div className="min-w-0">
            <div className="font-display text-xs font-semibold text-[#0E1116] leading-snug">
              {label}
            </div>
            <div className="text-[11px] text-[#4A5358] mt-0.5 truncate">
              {originTag}
              {sourceNote ? ` · ${sourceNote}` : ''}
              {isModified ? ` · Ref: ${formatNumber(referenceValue, decimals)}` : ''}
            </div>
          </div>
        </div>

        {isModified && onReset && (
          <button
            type="button"
            onClick={onReset}
            title="Restaurar valor de referencia"
            className="text-[#4A5358] hover:text-[#0E1116] p-1.5 rounded-full hover:bg-[#F6F8F7] cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => handleStep(-step)}
          className="w-9 h-10 flex items-center justify-center rounded-xl bg-[#F6F8F7] border border-[#DDE3E1] text-[#0E1116] hover:bg-[#D9FBF6] hover:border-[#007D73] cursor-pointer shrink-0 transition-colors"
          aria-label={`Disminuir ${label}`}
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <div className="relative flex-1">
          <input
            type="number"
            value={value}
            step={step}
            min={min}
            max={max}
            onChange={(e) => {
              const parsed = Number(e.target.value);
              if (Number.isFinite(parsed)) {
                onChange(Math.max(0, parsed));
              }
            }}
            className="w-full h-10 px-3 pr-14 bg-white border border-[#DDE3E1] focus:border-[#0E1116] rounded-xl text-right font-mono tabular-nums text-sm font-semibold text-[#0E1116] outline-none transition-colors"
          />
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#4A5358] pointer-events-none">
            {unit}
          </span>
        </div>

        <button
          type="button"
          onClick={() => handleStep(step)}
          className="w-9 h-10 flex items-center justify-center rounded-xl bg-[#F6F8F7] border border-[#DDE3E1] text-[#0E1116] hover:bg-[#D9FBF6] hover:border-[#007D73] cursor-pointer shrink-0 transition-colors"
          aria-label={`Aumentar ${label}`}
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={Math.min(max, Math.max(min, value))}
          onChange={(e) => onChange(Number(e.target.value))}
          className="cred-slider w-full"
          aria-label={`Deslizador ${label}`}
        />
      </div>
    </div>
  );
};
