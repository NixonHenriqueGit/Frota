import React from 'react';
import { ShieldCheck } from 'lucide-react';

export const Bloco2HubView: React.FC = () => {
  return (
    <div className="flex-1 flex flex-col gap-4 py-1">
      {/* Category Index Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#001A6F] via-[#06295A] to-[#0B3C7D] px-5 py-4 sm:px-6 sm:py-5 shadow-[0_10px_26px_rgba(6,41,90,0.18)] border border-[#1B4A94]/60">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-[#38BDF8]/10 blur-3xl"
        />

        <div className="relative z-10 flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]">
            <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-[#93C5FD]" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold tracking-wide text-[#93C5FD]">
              <span>Bloco 2</span>
              <span aria-hidden="true" className="text-white/35">
                ·
              </span>
              <span className="font-mono-tabular text-blue-100/90">
                00 módulos disponíveis
              </span>
            </div>

            <h2 className="font-display text-lg sm:text-[1.42rem] font-bold text-white tracking-[0.015em] [word-spacing:0.14em] leading-tight mt-0.5">
              BLOCO 2 — CONFIABILIDADE DA FROTA
            </h2>

            <p className="text-xs sm:text-[0.82rem] text-blue-100/85 mt-0.5 leading-snug max-w-2xl">
              Área reservada para os módulos de confiabilidade da frota.
            </p>
          </div>
        </div>
      </section>

      {/* Empty State */}
      <section className="flex-1 rounded-2xl bg-white border border-slate-200/90 p-10 flex flex-col items-center justify-center text-center shadow-[0_2px_10px_rgba(6,41,90,0.04)] min-h-[260px]">
        <div className="w-12 h-12 rounded-xl bg-[#EEF4FC] border border-[#CFE0F5] flex items-center justify-center mb-3">
          <ShieldCheck className="w-6 h-6 text-[#1565D8]" />
        </div>
        <h3 className="font-display text-base font-bold text-[#06295A]">
          BLOCO 2 — Confiabilidade da Frota
        </h3>
        <p className="text-xs text-slate-500 mt-1 max-w-md">
          Nenhum módulo adicionado ainda neste bloco. Quando desejar incluir os conteúdos e indicadores, eles aparecerão aqui.
        </p>
      </section>
    </div>
  );
};
