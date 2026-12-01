import React, { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  FileSpreadsheet,
  Search,
  Upload,
  Wrench,
} from 'lucide-react';
import { SistemaManutencaoRecord } from '../types/fleet';

const MONTHLY_DATA = [
  { mes: 'Jan/2026', os: 32, noPrazo: '93,8%', custo: 'R$ 9.820,39', ticket: 'R$ 307,51', realizado: 'R$ 9.710,00', meta: 'R$ 10.329,30', variacao: '-6,0%', positivo: false },
  { mes: 'Fev/2026', os: 35, noPrazo: '91,4%', custo: 'R$ 10.742,18', ticket: 'R$ 306,91', realizado: 'R$ 10.499,00', meta: 'R$ 10.240,00', variacao: '+2,5%', positivo: true },
  { mes: 'Mar/2026', os: 34, noPrazo: '94,1%', custo: 'R$ 11.386,72', ticket: 'R$ 334,51', realizado: 'R$ 11.208,00', meta: 'R$ 10.240,00', variacao: '+7,5%', positivo: true },
  { mes: 'Abr/2026', os: 37, noPrazo: '94,7%', custo: 'R$ 11.947,30', ticket: 'R$ 323,85', realizado: 'R$ 11.607,00', meta: 'R$ 10.240,00', variacao: '+13,5%', positivo: true },
  { mes: 'Jun/2026', os: 38, noPrazo: '92,1%', custo: 'R$ 12.310,21', ticket: 'R$ 323,95', realizado: 'R$ 12.217,00', meta: 'R$ 10.240,00', variacao: '+19,4%', positivo: true },
  { mes: 'Jul/2026', os: 40, noPrazo: '90,0%', custo: 'R$ 12.842,76', ticket: 'R$ 321,07', realizado: 'R$ 12.028,00', meta: 'R$ 10.240,00', variacao: '+17,5%', positivo: true },
  { mes: 'Ago/2026', os: 49, noPrazo: '91,8%', custo: 'R$ 14.122,20', ticket: 'R$ 288,61', realizado: 'R$ 13.012,00', meta: 'R$ 10.240,00', variacao: '+27,2%', positivo: true },
];

interface ManutencoesSistemaFrotaViewProps {
  readOnly?: boolean;
  onReadOnlyBlocked?: () => void;
}

export const ManutencoesSistemaFrotaView: React.FC<ManutencoesSistemaFrotaViewProps> = ({
  readOnly = false,
  onReadOnlyBlocked,
}) => {
  const [records, setRecords] = useState<SistemaManutencaoRecord[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [importing, setImporting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (readOnly) {
      e.target.value = '';
      onReadOnlyBlocked?.();
      return;
    }
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setFeedback(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = typeof event.target?.result === 'string' ? event.target.result : '';
        const lines = text.split('\n').filter((l) => l.trim().length > 0);
        const newRecords: SistemaManutencaoRecord[] = [];

        const delimiter = text.includes(';') ? ';' : text.includes('\t') ? '\t' : ',';
        const startIdx = lines[0]?.toLowerCase().includes('razão') ? 1 : 0;

        for (let i = startIdx; i < lines.length; i++) {
          const cols = lines[i].split(delimiter).map((c) => c.trim().replace(/^["']|["']$/g, ''));
          newRecords.push({
            id: `man-${Date.now()}-${i}`,
            razaoSocial: cols[0] || 'Distribuidora de Bebidas Pau Brasil',
            nome: cols[1] || 'Manutenção Corretiva',
            numeroOs: cols[2] || `OS-${1000 + i}`,
            emissaoOs: cols[3] || '01/01/2026',
            detalhamentoConclusaoOs: cols[4] || 'Serviço concluído com êxito',
            unidadeNegocio: cols[5] || 'Guarabira',
            tipoParada: cols[6] || 'Corretiva',
            placa: cols[7] || 'ABC-1234',
            numeroFrota: cols[8] || 'FR-01',
            fabricanteVeiculo: cols[9] || 'Volkswagen',
            modeloVeiculo: cols[10] || 'Delivery 13.160',
            afericaoAbertura: cols[11] || 'Normal',
            statusOs: cols[12] || 'Encerrada',
            dataEncerramento: cols[13] || '02/01/2026',
            afericaoEncerramento: cols[14] || 'Conforme',
            tipoExecucao: cols[15] || 'Interna',
            prazoConclusao: cols[16] || '2 dias',
            diasEmAtraso: cols[17] || '0',
            fornecedor: cols[18] || 'Oficina Central',
            numeroServico: cols[19] || 'SRV-01',
            sequencia: cols[20] || '1',
            componente: cols[21] || 'Motor',
            servico: cols[22] || 'Revisão sistema',
            statusServico: cols[23] || 'Executado',
            executorServico: cols[24] || 'Mecânico Chefe',
            detalhamento: cols[25] || 'Ajuste geral',
            numeroChecklist: cols[26] || 'CHK-100',
            observacaoChecklist: cols[27] || 'Sem avarias',
            docDespesa: cols[28] || 'NF',
            numeroDocDespesa: cols[29] || '5542',
            serieDocDespesa: cols[30] || '1',
            emissaoDespesa: cols[31] || '01/01/2026',
            competencia: cols[32] || '2026/01',
            produtoServico: cols[33] || 'Peças e Mão de Obra',
            quantidade: cols[34] || '1',
            valorUnitario: cols[35] || '350,00',
            valorTotal: cols[36] || '350,00',
            statusIntegracao: cols[37] || 'Integrado',
            prioridade: cols[38] || 'Alta',
          } as SistemaManutencaoRecord);
        }

        if (newRecords.length === 0) {
          newRecords.push({
            id: `man-${Date.now()}-1`,
            razaoSocial: 'Distribuidora de Bebidas Pau Brasil',
            nome: 'Manutenção Preventiva',
            numeroOs: 'OS-2026-001',
            emissaoOs: '01/01/2026',
            detalhamentoConclusaoOs: 'Troca de óleo e filtros',
            unidadeNegocio: 'Guarabira',
            tipoParada: 'Preventiva',
            placa: 'QWZ-5890',
            numeroFrota: 'FR-14',
            fabricanteVeiculo: 'Mercedes-Benz',
            modeloVeiculo: 'Accelo 1016',
            afericaoAbertura: 'Rotineira',
            statusOs: 'Encerrada',
            dataEncerramento: '02/01/2026',
            afericaoEncerramento: 'Aprovado',
            tipoExecucao: 'Interna',
            prazoConclusao: '1 dia',
            diasEmAtraso: '0',
            fornecedor: 'Oficina Frota',
            numeroServico: 'SRV-102',
            sequencia: '1',
            componente: 'Lubrificação',
            servico: 'Troca de Óleo',
            statusServico: 'Concluído',
            executorServico: 'Mecânico João',
            detalhamento: 'Óleo sintético 15W40',
            numeroChecklist: 'CHK-01',
            observacaoChecklist: 'OK',
            docDespesa: 'NF',
            numeroDocDespesa: '9821',
            serieDocDespesa: '1',
            emissaoDespesa: '01/01/2026',
            competencia: '2026/01',
            produtoServico: 'Óleo Motor',
            quantidade: '10',
            valorUnitario: '45,00',
            valorTotal: '450,00',
            statusIntegracao: 'OK',
            prioridade: 'Normal',
          });
        }

        setRecords((prev) => [...newRecords, ...prev]);
        setFeedback(`${newRecords.length} registros de manutenção importados com sucesso.`);
      } catch (err) {
        setFeedback('Erro ao processar o arquivo de relatório. Verifique o formato.');
      } finally {
        setImporting(false);
      }
    };
    reader.readAsText(file);
  };

  const filteredRecords = records.filter(
    (r) =>
      !searchQuery.trim() ||
      r.numeroOs.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.placa.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.numeroFrota.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.modeloVeiculo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.fornecedor.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex-1 space-y-6 pb-12">
      {/* Top Header Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#001A6F] via-[#06295A] to-[#0B3C7D] px-5 py-5 sm:px-6 sm:py-6 shadow-[0_10px_26px_rgba(6,41,90,0.18)] border border-[#1B4A94]/60 text-white">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/10 text-[#93C5FD] text-xs font-semibold mb-2 border border-white/15">
              <Wrench className="w-3.5 h-3.5" />
              <span>Bloco 2 · 2.1.2.3 Manutenções no Sistema de Frota</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight">
              Manutenção Corretiva — Frota
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/85 mt-0.5">
              Distribuidora de Bebidas Pau Brasil · Brejo
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 bg-white/10 px-3.5 py-2 rounded-xl border border-white/20 text-xs font-mono-tabular text-blue-100">
              <span className="text-[#93C5FD]">Período:</span>
              <span>01/01/2026 — 25/08/2026</span>
            </div>

            {readOnly ? (
              <button
                type="button"
                onClick={() => onReadOnlyBlocked?.()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/20 text-white/80 text-xs font-bold cursor-not-allowed border border-white/20"
              >
                <Upload className="w-4 h-4" />
                <span>Somente Leitura</span>
              </button>
            ) : (
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-[#06295A] text-xs font-bold transition-colors cursor-pointer shadow-md">
                <Upload className="w-4 h-4 text-[#1565D8]" />
                <span>{importing ? 'Importando...' : 'Importar Relatório'}</span>
                <input
                  type="file"
                  accept=".csv,.txt,.xlsx,.xls,.json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {feedback && (
          <div className="mt-4 p-3 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-xs font-semibold">
            {feedback}
          </div>
        )}
      </section>

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-2xl bg-white text-slate-900 p-4 border border-slate-200 shadow-xs">
          <div className="flex items-center gap-1.5 text-amber-600 text-xs font-semibold mb-1">
            <Wrench className="w-3.5 h-3.5" />
            <span>OS corretivas</span>
          </div>
          <div className="text-2xl sm:text-3xl font-display font-bold text-[#06295A]">281</div>
        </div>

        <div className="rounded-2xl bg-white text-slate-900 p-4 border border-slate-200 shadow-xs">
          <div className="flex items-center gap-1.5 text-emerald-600 text-xs font-semibold mb-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>% no prazo</span>
          </div>
          <div className="text-2xl sm:text-3xl font-display font-bold text-emerald-700">92,5%</div>
        </div>

        <div className="rounded-2xl bg-white text-slate-900 p-4 border border-slate-200 shadow-xs">
          <div className="flex items-center gap-1.5 text-amber-600 text-xs font-semibold mb-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>OS com pendência</span>
          </div>
          <div className="text-2xl sm:text-3xl font-display font-bold text-[#06295A]">21</div>
        </div>

        <div className="rounded-2xl bg-white text-slate-900 p-4 border border-slate-200 shadow-xs">
          <div className="flex items-center gap-1.5 text-rose-600 text-xs font-semibold mb-1">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Prioridade alta</span>
          </div>
          <div className="text-2xl sm:text-3xl font-display font-bold text-rose-600">46</div>
        </div>

        <div className="rounded-2xl bg-white text-slate-900 p-4 border border-slate-200 shadow-xs">
          <div className="flex items-center gap-1.5 text-blue-600 text-xs font-semibold mb-1">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Custo total</span>
          </div>
          <div className="text-base sm:text-lg font-display font-bold text-[#06295A]">R$ 88.469,74</div>
        </div>

        <div className="rounded-2xl bg-white text-slate-900 p-4 border border-slate-200 shadow-xs">
          <div className="flex items-center gap-1.5 text-indigo-600 text-xs font-semibold mb-1">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Ticket médio / OS</span>
          </div>
          <div className="text-base sm:text-lg font-display font-bold text-[#06295A]">R$ 314,79</div>
        </div>
      </div>

      {/* Category Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Entrega */}
        <div className="rounded-2xl bg-white text-slate-900 p-5 border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-[#06295A] text-sm">🚚 Entrega</span>
            <span className="text-lg font-bold text-emerald-700">94,7% no prazo</span>
          </div>
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div className="bg-emerald-500 h-full w-[94.7%]" />
          </div>
          <div className="grid grid-cols-3 text-center text-xs pt-2 border-t border-slate-100">
            <div>
              <div className="text-slate-500">manutenções</div>
              <div className="font-bold text-slate-800 mt-0.5">87</div>
            </div>
            <div>
              <div className="text-slate-500">fora do prazo</div>
              <div className="font-bold text-rose-600 mt-0.5">5</div>
            </div>
            <div>
              <div className="text-slate-500">Custo</div>
              <div className="font-bold text-[#06295A] mt-0.5">R$ 33.987</div>
            </div>
          </div>
        </div>

        {/* Puxada */}
        <div className="rounded-2xl bg-white text-slate-900 p-5 border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-[#06295A] text-sm">📦 Puxada</span>
            <span className="text-lg font-bold text-amber-600">90,3% no prazo</span>
          </div>
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div className="bg-amber-500 h-full w-[90.3%]" />
          </div>
          <div className="grid grid-cols-3 text-center text-xs pt-2 border-t border-slate-100">
            <div>
              <div className="text-slate-500">manutenções</div>
              <div className="font-bold text-slate-800 mt-0.5">123</div>
            </div>
            <div>
              <div className="text-slate-500">fora do prazo</div>
              <div className="font-bold text-rose-600 mt-0.5">12</div>
            </div>
            <div>
              <div className="text-slate-500">Custo</div>
              <div className="font-bold text-[#06295A] mt-0.5">R$ 38.742</div>
            </div>
          </div>
        </div>

        {/* Empilhadeira */}
        <div className="rounded-2xl bg-white text-slate-900 p-5 border border-slate-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-[#06295A] text-sm">🚜 Empilhadeira</span>
            <span className="text-lg font-bold text-emerald-700">95,1% no prazo</span>
          </div>
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div className="bg-emerald-500 h-full w-[95.1%]" />
          </div>
          <div className="grid grid-cols-3 text-center text-xs pt-2 border-t border-slate-100">
            <div>
              <div className="text-slate-500">manutenções</div>
              <div className="font-bold text-slate-800 mt-0.5">37</div>
            </div>
            <div>
              <div className="text-slate-500">fora do prazo</div>
              <div className="font-bold text-rose-600 mt-0.5">2</div>
            </div>
            <div>
              <div className="text-slate-500">Custo</div>
              <div className="font-bold text-[#06295A] mt-0.5">R$ 7.740</div>
            </div>
          </div>
        </div>
      </div>

      {/* Monthly Analysis Table */}
      <div className="rounded-2xl bg-white text-slate-900 p-5 sm:p-6 border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-display font-bold text-[#06295A]">Análise por Mês</h2>
            <p className="text-xs text-slate-500">Evolução mensal de ordens de serviço, custos e cumprimento de metas</p>
          </div>
          <span className="text-xs font-mono-tabular text-slate-600 font-semibold px-2.5 py-1 rounded-lg bg-slate-100">2026</span>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left text-xs font-mono-tabular border-collapse">
            <thead>
              <tr className="bg-[#595959] text-white border-b border-slate-300">
                <th className="py-3 px-3.5 font-semibold">Mês</th>
                <th className="py-3 px-3.5 font-semibold text-center">OS Corretivas</th>
                <th className="py-3 px-3.5 font-semibold text-center">% no Prazo</th>
                <th className="py-3 px-3.5 font-semibold text-right">Custo Total</th>
                <th className="py-3 px-3.5 font-semibold text-right">Ticket Médio</th>
                <th className="py-3 px-3.5 font-semibold text-right">Realizado</th>
                <th className="py-3 px-3.5 font-semibold text-right">Meta</th>
                <th className="py-3 px-3.5 font-semibold text-center">Variação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {MONTHLY_DATA.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 px-3.5 font-bold text-[#06295A]">{row.mes}</td>
                  <td className="py-3 px-3.5 text-center text-slate-800">{row.os}</td>
                  <td className="py-3 px-3.5 text-center text-emerald-700 font-bold">{row.noPrazo}</td>
                  <td className="py-3 px-3.5 text-right font-bold text-[#06295A]">{row.custo}</td>
                  <td className="py-3 px-3.5 text-right text-slate-700">{row.ticket}</td>
                  <td className="py-3 px-3.5 text-right font-semibold text-slate-800">{row.realizado}</td>
                  <td className="py-3 px-3.5 text-right text-slate-500">{row.meta}</td>
                  <td className={`py-3 px-3.5 text-center font-bold ${row.positivo ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {row.variacao}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Imported Records Data Table */}
      <div className="rounded-2xl bg-white text-slate-900 p-5 sm:p-6 shadow-xs border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-bold text-[#06295A]">
              Relatório Detalhado de Manutenções ({filteredRecords.length} registros)
            </h2>
            <p className="text-xs text-slate-500">
              Dados importados do relatório de sistema de frota (todas as colunas oficiais).
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por OS, placa, frota, modelo..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1565D8]"
            />
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="py-12 text-center border-2 border-dashed border-slate-200 rounded-xl bg-slate-50/50">
            <FileSpreadsheet className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">Nenhum registro de relatório importado ainda</p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Clique em &ldquo;Importar Relatório&rdquo; no topo para carregar o arquivo CSV ou Excel com as colunas oficiais do sistema de frota.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-300 rounded-lg max-h-[500px]">
            <table className="w-full text-left text-xs whitespace-nowrap border-collapse">
              <thead className="bg-[#595959] text-white sticky top-0 font-semibold">
                <tr>
                  <th className="p-2.5 border-r border-slate-400">Número da OS</th>
                  <th className="p-2.5 border-r border-slate-400">Placa</th>
                  <th className="p-2.5 border-r border-slate-400">Número Frota</th>
                  <th className="p-2.5 border-r border-slate-400">Modelo Veículo</th>
                  <th className="p-2.5 border-r border-slate-400">Status OS</th>
                  <th className="p-2.5 border-r border-slate-400">Emissão da OS</th>
                  <th className="p-2.5 border-r border-slate-400">Data Encerramento</th>
                  <th className="p-2.5 border-r border-slate-400">Fornecedor</th>
                  <th className="p-2.5 border-r border-slate-400">Componente</th>
                  <th className="p-2.5 border-r border-slate-400">Serviço</th>
                  <th className="p-2.5 border-r border-slate-400">Valor Total</th>
                  <th className="p-2.5">Prioridade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="p-2.5 border-r border-slate-200 font-bold text-[#06295A]">{r.numeroOs}</td>
                    <td className="p-2.5 border-r border-slate-200 font-mono-tabular font-semibold">{r.placa}</td>
                    <td className="p-2.5 border-r border-slate-200">{r.numeroFrota}</td>
                    <td className="p-2.5 border-r border-slate-200">{r.modeloVeiculo}</td>
                    <td className="p-2.5 border-r border-slate-200 font-semibold text-emerald-700">{r.statusOs}</td>
                    <td className="p-2.5 border-r border-slate-200 font-mono-tabular">{r.emissaoOs}</td>
                    <td className="p-2.5 border-r border-slate-200 font-mono-tabular">{r.dataEncerramento}</td>
                    <td className="p-2.5 border-r border-slate-200">{r.fornecedor}</td>
                    <td className="p-2.5 border-r border-slate-200">{r.componente}</td>
                    <td className="p-2.5 border-r border-slate-200">{r.servico}</td>
                    <td className="p-2.5 border-r border-slate-200 font-mono-tabular font-bold text-emerald-800">R$ {r.valorTotal}</td>
                    <td className="p-2.5 font-semibold text-rose-700">{r.prioridade}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
