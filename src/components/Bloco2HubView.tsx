import React, { useMemo, useState } from 'react';
import { ArrowLeft, Search, ShieldCheck, X } from 'lucide-react';
import { NavSection } from '../types/fleet';
import {
  PLATFORM_CARD_GRID_CLASS,
  PLATFORM_MAIN_CARD_GRID_CLASS,
  PlatformCard,
} from './PlatformCard';

interface Bloco2HubViewProps {
  onSelectSection: (section: NavSection) => void;
  politicaPecasCount: number;
  padraoCorretivaCount: number;
  activeGroup: '2.4' | null;
  onSelectGroup: (group: '2.4' | null) => void;
}

interface Bloco2ModuleCardConfig {
  id: NavSection;
  group: '2.4' | null;
  kicker: string;
  title: string;
  subtitle: string;
  countLabel: string;
  statusLabel?: string;
}

interface Bloco2RootCardConfig {
  id: string;
  group: '2.4' | null;
  section?: NavSection;
  kicker: string;
  title: string;
  subtitle: string;
  countLabel: string;
  statusLabel: string;
}

const GROUP_2_4_TITLE = '2.4 — POLÍTICA DE PEÇAS E INVENTÁRIO';
const GROUP_2_4_SUBTITLE =
  'Política de peças e reposições, política de inventário e acompanhamento do IC (IV) na Revenda Pau Brasil';

export const Bloco2HubView: React.FC<Bloco2HubViewProps> = ({
  onSelectSection,
  politicaPecasCount,
  padraoCorretivaCount,
  activeGroup,
  onSelectGroup,
}) => {
  const [search, setSearch] = useState('');

  const module121: Bloco2ModuleCardConfig = useMemo(
    () => ({
      id: 'padrao-manutencao-corretiva',
      group: null,
      kicker: 'BLOCO 2 · 1.2.1',
      title: '1.2.1 PADRÃO DE MANUTENÇÃO CORRETIVA',
      subtitle:
        'Documentos padrão de manutenção corretiva (Entrega e Puxada / Armazém — Word / PDF)',
      countLabel: `${String(padraoCorretivaCount).padStart(2, '0')} arq.`,
      statusLabel: 'Documento padrão',
    }),
    [padraoCorretivaCount]
  );

  const moduleManutencaoFrota: Bloco2ModuleCardConfig = useMemo(
    () => ({
      id: 'manutencoes-sistema-frota',
      group: null,
      kicker: 'BLOCO 2 · 2.1.2.3',
      title: '2.1.2.3 MANUTENÇÕES NO SISTEMA DE FROTA',
      subtitle:
        'Painel completo de manutenção corretiva, KPIs, gráficos de meta vs realizado e importação de relatório',
      countLabel: 'Painel',
      statusLabel: 'Ativo',
    }),
    []
  );

  const modules24: Bloco2ModuleCardConfig[] = useMemo(
    () => [
      {
        id: 'politica-pecas',
        group: '2.4',
        kicker: '2.4 · ITEM 1',
        title: 'POLÍTICA DE PEÇAS E REPOSIÇÕES',
        subtitle:
          'Documento padrão de política de peças e reposições da frota (Word / PDF)',
        countLabel: `${String(politicaPecasCount).padStart(2, '0')} arq.`,
      },
      {
        id: 'politica-inventario',
        group: '2.4',
        kicker: '2.4 · ITEM 2',
        title: 'POLÍTICA DE INVENTÁRIO DEFINIDA',
        subtitle:
          'Informação oficial de que não temos estoque na Revenda Pau Brasil Guarabira',
        countLabel: 'Sem estoque',
      },
      {
        id: 'ic-iv-pecas',
        group: '2.4',
        kicker: '2.4 · ITEM 6',
        title: 'A UNIDADE ESTÁ ACOMPANHANDO O IC (IV)',
        subtitle:
          'Painel de cotação e compra de peças, catálogo histórico GESTRAN, importação e comparativo de pneus',
        countLabel: '07 abas',
      },
    ],
    [politicaPecasCount]
  );

  const allModules = useMemo(
    () => [module121, moduleManutencaoFrota, ...modules24],
    [module121, moduleManutencaoFrota, modules24]
  );
  const query = search.trim().toLowerCase();

  const currentGroupModules = activeGroup === '2.4' ? modules24 : allModules;

  const filteredModules = useMemo(() => {
    if (!query) return currentGroupModules;
    if (activeGroup === '2.4' && GROUP_2_4_TITLE.toLowerCase().includes(query)) {
      return modules24;
    }
    return currentGroupModules.filter(
      (m) =>
        m.title.toLowerCase().includes(query) ||
        m.kicker.toLowerCase().includes(query) ||
        m.subtitle.toLowerCase().includes(query) ||
        (m.id === 'padrao-manutencao-corretiva' && '1.2.1'.includes(query)) ||
        (m.id === 'politica-pecas' && '2.4.1'.includes(query)) ||
        (m.id === 'politica-inventario' && '2.4.2'.includes(query)) ||
        (m.id === 'ic-iv-pecas' && '2.4.6'.includes(query))
    );
  }, [currentGroupModules, activeGroup, modules24, query]);

  const rootGroupCards: Bloco2RootCardConfig[] = useMemo(
    () => [
      {
        id: '1.2.1',
        group: null,
        section: 'padrao-manutencao-corretiva',
        kicker: 'BLOCO 2 · ABA 1.2.1',
        title: '1.2.1 PADRÃO DE MANUTENÇÃO CORRETIVA',
        subtitle:
          'Documentos padrão de manutenção corretiva (Entrega e Puxada / Armazém — Word / PDF)',
        countLabel: `${String(padraoCorretivaCount).padStart(2, '0')} arq.`,
        statusLabel: 'Documento padrão',
      },
      {
        id: '2.1.2.3',
        group: null,
        section: 'manutencoes-sistema-frota',
        kicker: 'BLOCO 2 · ABA 2.1.2.3',
        title: '2.1.2.3 MANUTENÇÕES NO SISTEMA DE FROTA',
        subtitle:
          'Painel completo de manutenção corretiva, KPIs, gráficos de meta vs realizado e importação de relatório',
        countLabel: 'Painel',
        statusLabel: 'Ativo',
      },
      {
        id: '2.4',
        group: '2.4',
        kicker: 'BLOCO 2 · PARTE 2.4',
        title: GROUP_2_4_TITLE,
        subtitle: GROUP_2_4_SUBTITLE,
        countLabel: `${String(modules24.length).padStart(2, '0')} mód.`,
        statusLabel: 'Módulo ativo',
      },
    ],
    [modules24.length, padraoCorretivaCount]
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
    activeGroup === '2.4' ? GROUP_2_4_TITLE : 'BLOCO 2 — CONFIABILIDADE DA FROTA';

  const heroSubtitle =
    activeGroup === '2.4'
      ? 'Selecione um módulo abaixo para acessar a política de peças, reposições e inventário da frota.'
      : 'Selecione uma aba ou categoria abaixo para abrir os módulos do Bloco 2.';

  const heroPlaceholder =
    activeGroup === '2.4' ? 'Filtrar em 2.4...' : 'Filtrar no Bloco 2...';

  return (
    <div className="flex-1 flex flex-col gap-4 py-1">
      {/* Category Index Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#001A6F] via-[#06295A] to-[#0B3C7D] px-5 py-4 sm:px-6 sm:py-5 shadow-[0_10px_26px_rgba(6,41,90,0.18)] border border-[#1B4A94]/60">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-52 w-52 rounded-full bg-[#38BDF8]/10 blur-3xl"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25)]">
              <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-[#93C5FD]" />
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
                      <span>Voltar ao Bloco 2</span>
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

          <div className="relative w-full lg:w-[19rem] shrink-0">
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={heroPlaceholder}
              aria-label="Filtrar módulos no Bloco 2"
              className="w-full h-10 pl-10 pr-9 rounded-xl bg-white text-[0.84rem] font-medium text-[#06295A] placeholder:text-slate-400 border border-white/80 shadow-[0_4px_14px_rgba(0,12,48,0.18)] focus:outline-none focus:ring-2 focus:ring-[#38BDF8] transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Limpar busca"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </section>

      {showRootGroups ? (
        <section aria-label="Categorias do Bloco 2">
          <div className={PLATFORM_MAIN_CARD_GRID_CLASS}>
            {matchingRootGroups.map((group) => (
              <PlatformCard
                key={group.id}
                size="lg"
                kicker={group.kicker}
                countLabel={group.countLabel}
                title={group.title}
                subtitle={group.subtitle}
                statusLabel={group.statusLabel}
                onClick={() => {
                  if (group.section) {
                    onSelectGroup(null);
                    onSelectSection(group.section);
                  } else {
                    onSelectGroup(group.group);
                  }
                }}
              />
            ))}
          </div>
        </section>
      ) : filteredModules.length === 0 ? (
        <div className="rounded-xl bg-white border border-slate-200/90 p-10 text-center shadow-[0_2px_10px_rgba(6,41,90,0.04)]">
          <p className="text-sm font-semibold text-[#06295A]">
            Nenhum módulo encontrado para &ldquo;{search}&rdquo;.
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Tente buscar pela parte (1.2.1, 2.4), pelo item (Item 1) ou pelo nome do módulo.
          </p>
          <button
            type="button"
            onClick={() => setSearch('')}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B3C7D] text-white text-xs font-semibold hover:bg-[#1256BA] transition-colors cursor-pointer"
          >
            Limpar filtro
          </button>
        </div>
      ) : (
        <section aria-label={heroTitle}>
          <div className={PLATFORM_CARD_GRID_CLASS}>
            {filteredModules.map((mod) => (
              <PlatformCard
                key={mod.id}
                kicker={mod.kicker}
                countLabel={mod.countLabel}
                title={mod.title}
                subtitle={mod.subtitle}
                statusLabel={mod.statusLabel}
                onClick={() => {
                  onSelectGroup(mod.group);
                  onSelectSection(mod.id);
                }}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
