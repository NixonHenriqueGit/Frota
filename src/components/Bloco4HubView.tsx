import React, { useMemo, useState } from 'react';
import { ArrowLeft, BarChart2, FolderOpen, LayoutGrid, Search, X } from 'lucide-react';
import { NavSection } from '../types/fleet';
import {
  PLATFORM_CARD_GRID_CLASS,
  PLATFORM_MAIN_CARD_GRID_CLASS,
  PlatformCard,
} from './PlatformCard';

interface Bloco4HubViewProps {
  onSelectSection: (section: NavSection) => void;
  activeGroup: '4.1' | '4.2' | null;
  onSelectGroup: (group: '4.1' | '4.2' | null) => void;
}

interface Bloco4ModuleCardConfig {
  id: NavSection;
  group: '4.1' | '4.2';
  kicker: string;
  title: string;
  subtitle: string;
  countLabel: string;
  statusLabel?: string;
}

interface Bloco4RootCardConfig {
  id: string;
  group: '4.1' | '4.2';
  kicker: string;
  title: string;
  subtitle: string;
  countLabel: string;
  statusLabel: string;
}

const GROUP_4_1_TITLE = '4.1 — INDICADORES ESTRATÉGICOS';
const GROUP_4_1_SUBTITLE =
  'Painéis executivos, consolidados de frota e relatórios gerenciais avançados';

const GROUP_4_2_TITLE = '4.2 — GOVERNANÇA E AUDITORIA';
const GROUP_4_2_SUBTITLE =
  'Controle de conformidade, histórico de auditorias e diretrizes operacionais';

export const Bloco4HubView: React.FC<Bloco4HubViewProps> = ({
  onSelectSection,
  activeGroup,
  onSelectGroup,
}) => {
  const [search, setSearch] = useState('');

  const modules41: Bloco4ModuleCardConfig[] = useMemo(
    () => [
      {
        id: 'bloco-4' as NavSection,
        group: '4.1',
        kicker: 'BLOCO 4 · ABA 4.1.1',
        title: '4.1.1 PAINEL EXECUTIVO DE FROTA',
        subtitle: 'Visão consolidadas de indicadores de desempenho, disponibilidade e custos globais',
        countLabel: 'Painel',
        statusLabel: 'Ativo',
      },
    ],
    []
  );

  const modules42: Bloco4ModuleCardConfig[] = useMemo(
    () => [
      {
        id: 'bloco-4' as NavSection,
        group: '4.2',
        kicker: 'BLOCO 4 · ABA 4.2.1',
        title: '4.2.1 AUDITORIA E GOVERNANÇA',
        subtitle: 'Controle de processos, conformidade regulatória e checklist de auditoria',
        countLabel: 'Painel',
        statusLabel: 'Ativo',
      },
    ],
    []
  );

  const allModules = useMemo(() => [...modules41, ...modules42], [modules41, modules42]);
  const query = search.trim().toLowerCase();

  const currentGroupModules =
    activeGroup === '4.1' ? modules41 : activeGroup === '4.2' ? modules42 : allModules;

  const filteredModules = useMemo(() => {
    if (!query) return currentGroupModules;
    return currentGroupModules.filter(
      (m) =>
        m.title.toLowerCase().includes(query) ||
        m.kicker.toLowerCase().includes(query) ||
        m.subtitle.toLowerCase().includes(query)
    );
  }, [currentGroupModules, query]);

  const rootGroupCards: Bloco4RootCardConfig[] = useMemo(
    () => [
      {
        id: '4.1',
        group: '4.1',
        kicker: 'BLOCO 4 · PARTE 4.1',
        title: GROUP_4_1_TITLE,
        subtitle: GROUP_4_1_SUBTITLE,
        countLabel: `${String(modules41.length).padStart(2, '0')} mód.`,
        statusLabel: 'Módulo ativo',
      },
      {
        id: '4.2',
        group: '4.2',
        kicker: 'BLOCO 4 · PARTE 4.2',
        title: GROUP_4_2_TITLE,
        subtitle: GROUP_4_2_SUBTITLE,
        countLabel: `${String(modules42.length).padStart(2, '0')} mód.`,
        statusLabel: 'Módulo ativo',
      },
    ],
    [modules41.length, modules42.length]
  );

  const matchingRootGroups = useMemo(() => {
    if (!query) return rootGroupCards;
    return rootGroupCards.filter(
      (g) =>
        g.title.toLowerCase().includes(query) ||
        g.kicker.toLowerCase().includes(query) ||
        g.subtitle.toLowerCase().includes(query)
    );
  }, [rootGroupCards, query]);

  const showRootGroups =
    activeGroup === null &&
    (query.length === 0 || (matchingRootGroups.length > 0 && filteredModules.length === 0));

  const heroTitle =
    activeGroup === '4.1'
      ? GROUP_4_1_TITLE
      : activeGroup === '4.2'
        ? GROUP_4_2_TITLE
        : 'BLOCO 4 — GESTÃO AVANÇADA E GOVERNANÇA';

  const heroSubtitle =
    activeGroup === '4.1'
      ? 'Selecione um módulo abaixo para acessar os indicadores estratégicos.'
      : activeGroup === '4.2'
        ? 'Selecione um módulo abaixo para acessar a governança e auditoria.'
        : 'Selecione uma aba ou categoria abaixo para abrir os módulos do Bloco 4.';

  const heroPlaceholder =
    activeGroup === '4.1'
      ? 'Filtrar em 4.1...'
      : activeGroup === '4.2'
        ? 'Filtrar em 4.2...'
        : 'Filtrar no Bloco 4...';

  return (
    <div className="flex-1 flex flex-col gap-4 py-1">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0231cc] via-[#012499] to-[#0231cc] px-5 py-4 sm:px-6 sm:py-5 shadow-[0_10px_26px_rgba(2,49,204,0.18)] border border-[#2956E0]/60">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-[#38BDF8]/10 blur-3xl"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]">
              <BarChart2 className="w-5 h-5 sm:w-6 sm:h-6 text-[#93C5FD]" />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold tracking-wide text-[#93C5FD]">
                {activeGroup !== null ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectGroup(null);
                        setSearch('');
                      }}
                      className="inline-flex items-center gap-1 text-white/90 hover:text-white transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Voltar ao Bloco 4</span>
                    </button>
                    <span aria-hidden="true" className="text-white/35">
                      ·
                    </span>
                    <span className="font-mono-tabular text-blue-100/90">
                      {currentGroupModules.length}{' '}
                      {currentGroupModules.length === 1
                        ? 'módulo disponível'
                        : 'módulos disponíveis'}
                    </span>
                  </>
                ) : (
                  <>
                    <span>Índice da Categoria</span>
                    <span aria-hidden="true" className="text-white/35">
                      ·
                    </span>
                    <span className="font-mono-tabular text-blue-100/90">
                      {String(rootGroupCards.length).padStart(2, '0')}{' '}
                      {rootGroupCards.length === 1 ? 'seção' : 'seções'} · {allModules.length}{' '}
                      {allModules.length === 1 ? 'módulo' : 'módulos'}
                    </span>
                  </>
                )}
              </div>

              <h2 className="font-display text-lg sm:text-[1.42rem] font-bold text-white tracking-[0.015em] [word-spacing:0.14em] leading-tight mt-0.5">
                {heroTitle}
              </h2>

              <p className="text-xs sm:text-[0.82rem] text-blue-100/85 mt-0.5 leading-snug max-w-2xl">
                {heroSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-72">
              <Search className="w-4 h-4 text-white/60 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={heroPlaceholder}
                className="w-full h-10 pl-9 pr-8 rounded-xl bg-white/10 border border-white/20 text-xs text-white placeholder:text-white/60 focus:outline-none focus:ring-2 focus:ring-white/40"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/60 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {showRootGroups ? (
        <section className="space-y-3">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
            Selecione uma Seção do Bloco 4
          </div>
          <div className={PLATFORM_MAIN_CARD_GRID_CLASS}>
            {matchingRootGroups.map((g) => (
              <PlatformCard
                key={g.id}
                kicker={g.kicker}
                title={g.title}
                subtitle={g.subtitle}
                countLabel={g.countLabel}
                statusLabel={g.statusLabel}
                onClick={() => {
                  onSelectGroup(g.group);
                  setSearch('');
                }}
              />
            ))}
          </div>
        </section>
      ) : (
        <section className="space-y-3">
          {activeGroup === null && query.length > 0 && matchingRootGroups.length > 0 && (
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
              Seções Correspondentes
            </div>
          )}
          {activeGroup === null && query.length > 0 && matchingRootGroups.length > 0 && (
            <div className={PLATFORM_MAIN_CARD_GRID_CLASS}>
              {matchingRootGroups.map((g) => (
                <PlatformCard
                  key={g.id}
                  kicker={g.kicker}
                  title={g.title}
                  subtitle={g.subtitle}
                  countLabel={g.countLabel}
                  statusLabel={g.statusLabel}
                  onClick={() => {
                    onSelectGroup(g.group);
                    setSearch('');
                  }}
                />
              ))}
            </div>
          )}

          {(filteredModules.length > 0 || (activeGroup !== null && query.length > 0)) && (
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1 pt-1">
              {activeGroup !== null ? 'Módulos da Seção' : 'Módulos Encontrados'}
            </div>
          )}

          {filteredModules.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200/90 py-16 text-center space-y-2.5">
              <FolderOpen className="w-9 h-9 text-slate-300 mx-auto" />
              <div className="text-sm font-bold text-slate-700">
                Nenhum módulo encontrado para "{search}"
              </div>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  onSelectGroup(null);
                }}
                className="text-xs font-semibold text-[#0231cc] hover:underline cursor-pointer"
              >
                Limpar busca e filtros
              </button>
            </div>
          ) : (
            <div className={PLATFORM_CARD_GRID_CLASS}>
              {filteredModules.map((m) => (
                <PlatformCard
                  key={m.id}
                  kicker={m.kicker}
                  title={m.title}
                  subtitle={m.subtitle}
                  countLabel={m.countLabel}
                  statusLabel={m.statusLabel}
                  onClick={() => onSelectSection(m.id)}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
