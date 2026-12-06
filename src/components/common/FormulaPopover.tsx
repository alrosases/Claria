import React from 'react';
import { Calculator, X } from 'lucide-react';

export interface FormulaDetail {
  titulo: string;
  formula: string;
  variables: { nombre: string; valor: string }[];
  resultado: string;
  unidad: string;
  periodo: string;
  nota?: string;
}

export const FormulaModal: React.FC<{
  detail: FormulaDetail | null;
  onClose: () => void;
}> = ({ detail, onClose }) => {
  if (!detail) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1116]/45 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Fórmula de ${detail.titulo}`}
    >
      <div className="w-full max-w-lg bg-white border border-[#DDE3E1] rounded-[28px] shadow-xl p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#DDE3E1]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#D9FBF6] border border-[#14E0CF]/60 flex items-center justify-center">
              <Calculator className="w-4 h-4 text-[#007D73]" />
            </div>
            <h3 className="font-display text-base font-semibold text-[#0E1116]">
              {detail.titulo}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-[#4A5358] hover:text-[#0E1116] p-1.5 rounded-full hover:bg-[#F6F8F7] cursor-pointer"
            aria-label="Cerrar fórmula"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm">
          <div>
            <p className="text-xs text-[#4A5358] mb-1.5 font-bold">Fórmula aplicada</p>
            <div className="bg-[#D9FBF6]/50 border border-[#14E0CF]/50 rounded-xl px-3.5 py-2.5 font-mono text-xs text-[#0E1116] font-semibold">
              {detail.formula}
            </div>
          </div>

          <div>
            <p className="text-xs text-[#4A5358] mb-1.5 font-bold">
              Variables y valores utilizados
            </p>
            <div className="divide-y divide-[#DDE3E1] border border-[#DDE3E1] rounded-xl bg-[#F6F8F7]">
              {detail.variables.map((v) => (
                <div key={v.nombre} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
                  <span className="text-[#4A5358]">{v.nombre}</span>
                  <span className="font-mono tabular-nums text-[#0E1116] font-semibold">
                    {v.valor}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-[#DDE3E1]">
            <div className="text-xs text-[#4A5358]">
              Periodo: <span className="text-[#0E1116] font-bold">{detail.periodo}</span> · Unidad:{' '}
              <span className="text-[#0E1116] font-bold">{detail.unidad}</span>
            </div>
            <div className="font-display font-bold font-mono tabular-nums text-lg text-[#0E1116] claria-highlight">
              {detail.resultado}
            </div>
          </div>

          {detail.nota && (
            <p className="text-xs text-[#8A5A00] bg-[#FFF1C2] border border-[#8A5A00]/30 rounded-xl p-3">
              {detail.nota}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
