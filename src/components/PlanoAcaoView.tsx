import React, { useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { gerarPlanoAcaoComIA } from '../services/ai';
import {
  PLANO_AREA_FIXA,
  PLANO_ONDE_FIXO,
  PLANO_REUNIAO_FIXA,
  buildRpsFrotaSpreadsheetRow,
  computeAtrasoAcao,
  computeFarolAcao,
  computePlanoStatus,
  computePrazoAcao,
  deletePlanoAcaoInFirestore,
  formatIsoDateToBr,
  getTodayIsoDate,
  savePlanoAcaoInFirestore,
  updatePlanoAcaoInFirestore,
} from '../services/planosAcaoFirestore';
import {
  PlanoAcaoDraft,
  PlanoAcaoRecord,
  StatusPlanoGeral,
  TipoManutencaoPlano,
  Vehicle,
} from '../types/fleet';
import { Indicadores } from './planoAcao/Indicadores';
import { FormularioPlano } from './planoAcao/FormularioPlano';
import { CardPlano } from './planoAcao/CardPlano';
import { Filtros } from './planoAcao/Filtros';
import { TabelaPlanos } from './planoAcao/TabelaPlanos';

interface PlanoAcaoViewProps {
  planos: PlanoAcaoRecord[];
  vehicles: Vehicle[];
  firestoreError?: string | null;
}

export const PlanoAcaoView: React.FC<PlanoAcaoViewProps> = ({
  planos,
  vehicles,
  firestoreError = null,
}) => {
  // Estado do formulário
  const [veiculo, setVeiculo] = useState('');
  const [tipoManutencao, setTipoManutencao] =
    useState<TipoManutencaoPlano>('Corretiva');
  const [dataInicio, setDataInicio] = useState<string>(() => getTodayIsoDate());
  const [dataTermino, setDataTermino] = useState<string>('');
  const [descricao, setDescricao] = useState('');
  const [fotoEvidencia, setFotoEvidencia] = useState('');
  const [fotoNome, setFotoNome] = useState('');

  // Estado de geração IA & rascunho
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [draft, setDraft] = useState<PlanoAcaoDraft | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);

  // Estado de feedback e erro de persistência
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Estado dos filtros da lista salva
  const [veiculoSearch, setVeiculoSearch] = useState('');
  const [tipoFilter, setTipoFilter] = useState<'Todos' | TipoManutencaoPlano>('Todos');
  const [statusFilter, setStatusFilter] = useState<'Todos' | StatusPlanoGeral>('Todos');
  const [savedViewMode, setSavedViewMode] = useState<'planilha' | 'planos'>('planilha');

  // Estado do modal de detalhe/edição
  const [selectedPlano, setSelectedPlano] = useState<PlanoAcaoRecord | null>(null);
  const [editingDetail, setEditingDetail] = useState<PlanoAcaoDraft | null>(null);
  const [savingDetail, setSavingDetail] = useState(false);
  const [deletingDetail, setDeletingDetail] = useState(false);

  // Estado de impressão individual
  const [printingPlan, setPrintingPlan] = useState<PlanoAcaoDraft | null>(null);

  useEffect(() => {
    if (!feedbackMessage) return;
    const timer = window.setTimeout(() => setFeedbackMessage(null), 5000);
    return () => window.clearTimeout(timer);
  }, [feedbackMessage]);

  useEffect(() => {
    const handleAfterPrint = () => {
      setPrintingPlan(null);
    };
    window.addEventListener('afterprint', handleAfterPrint);
    return () => window.removeEventListener('afterprint', handleAfterPrint);
  }, []);

  const triggerPrint = (plano: PlanoAcaoDraft) => {
    setPrintingPlan(plano);
    window.setTimeout(() => {
      window.print();
    }, 100);
  };

  const indicators = useMemo(() => {
    let emAndamento = 0;
    let concluidos = 0;
    let atrasados = 0;

    for (const plano of planos) {
      const st = computePlanoStatus(plano);
      if (st === 'Atrasado') atrasados += 1;
      else if (st === 'Concluído') concluidos += 1;
      else emAndamento += 1;
    }

    return {
      total: planos.length,
      emAndamento,
      concluidos,
      atrasados,
    };
  }, [planos]);

  const filteredPlanos = useMemo(() => {
    const query = veiculoSearch.trim().toLowerCase();
    return planos.filter((plano) => {
      if (query) {
        const matchesVehicle =
          plano.veiculo.toLowerCase().includes(query) ||
          plano.titulo.toLowerCase().includes(query);
        if (!matchesVehicle) return false;
      }
      if (tipoFilter !== 'Todos' && plano.tipoManutencao !== tipoFilter) {
        return false;
      }
      if (statusFilter !== 'Todos' && computePlanoStatus(plano) !== statusFilter) {
        return false;
      }
      return true;
    });
  }, [planos, veiculoSearch, tipoFilter, statusFilter]);

  const handleGenerateWithAi = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiError(null);
    setActionError(null);
    setFeedbackMessage(null);

    if (!veiculo.trim()) {
      setAiError('Informe o veículo ou equipamento antes de gerar o plano.');
      return;
    }
    if (!dataInicio) {
      setAiError('Informe a data de início do serviço.');
      return;
    }
    if (dataTermino && dataTermino < dataInicio) {
      setAiError('A data de término não pode ser anterior à data de início.');
      return;
    }
    if (descricao.trim().length < 5) {
      setAiError('Descreva o serviço realizado com um pouco mais de detalhe.');
      return;
    }
    if (!fotoEvidencia || !fotoEvidencia.trim().startsWith('data:image/')) {
      setAiError('Anexe uma foto de evidência obrigatória para gerar o plano de ação.');
      return;
    }

    setGenerating(true);
    try {
      const generated = await gerarPlanoAcaoComIA({
        veiculo: veiculo.trim(),
        tipoManutencao,
        dataInicio,
        dataTermino,
        descricao: descricao.trim(),
      });

      setDraft({
        ...generated,
        veiculo: veiculo.trim(),
        tipoManutencao,
        dataInicio,
        dataTermino,
        descricaoServico: descricao.trim(),
        fotoEvidencia,
        fotoNome,
      });
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar o plano de ação com a IA.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleStartManualPlan = () => {
    setAiError(null);
    setActionError(null);
    setFeedbackMessage(null);

    if (!veiculo.trim()) {
      setAiError('Informe o veículo ou equipamento antes de iniciar o plano.');
      return;
    }
    if (!dataInicio) {
      setAiError('Informe a data de início do serviço.');
      return;
    }
    if (dataTermino && dataTermino < dataInicio) {
      setAiError('A data de término não pode ser anterior à data de início.');
      return;
    }
    if (descricao.trim().length < 5) {
      setAiError('Descreva o serviço realizado com um pouco mais de detalhe.');
      return;
    }
    if (!fotoEvidencia || !fotoEvidencia.trim().startsWith('data:image/')) {
      setAiError('Anexe uma foto de evidência obrigatória para iniciar o plano de ação.');
      return;
    }

    setDraft({
      veiculo: veiculo.trim(),
      tipoManutencao,
      dataInicio,
      dataTermino,
      descricaoServico: descricao.trim(),
      titulo: `Plano de Ação (${tipoManutencao}) - ${veiculo.trim()}`,
      problema: descricao.trim(),
      causa_raiz: 'A preencher',
      acoes: [
        {
          o_que: `${descricao.trim()} (${veiculo.trim()})`,
          por_que: 'Disponibilidade de Frota / MTTR',
          como: 'Execução registrada na RPS FROTA em Guarabira.',
          responsavel: 'Mecânico de Frota',
          onde: PLANO_ONDE_FIXO,
          inicio: dataInicio,
          termino: dataTermino,
          custo: 'a definir',
          status: dataTermino ? 'Concluída' : 'Em andamento',
        },
      ],
      acao_preventiva: 'A preencher',
      indicador_acompanhamento: 'Disponibilidade de Frota / MTTR',
      resultado_esperado: 'Garantir disponibilidade e confiabilidade do ativo.',
      fotoEvidencia,
      fotoNome,
    });
  };

  const handleSaveDraft = async () => {
    if (!draft) return;
    if (!draft.fotoEvidencia || !draft.fotoEvidencia.trim().startsWith('data:image/')) {
      setActionError('A foto de evidência é obrigatória para salvar o plano de ação.');
      return;
    }
    setActionError(null);
    setSavingDraft(true);
    try {
      await savePlanoAcaoInFirestore(draft);
      setDraft(null);
      setVeiculo('');
      setDataTermino('');
      setDescricao('');
      setFotoEvidencia('');
      setFotoNome('');
      setFeedbackMessage('Plano de ação salvo com sucesso no banco de dados.');
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Erro ao salvar o plano de ação no Firestore.'
      );
    } finally {
      setSavingDraft(false);
    }
  };

  const handleOpenDetail = (plano: PlanoAcaoRecord) => {
    setActionError(null);
    setSelectedPlano(plano);
    setEditingDetail({
      veiculo: plano.veiculo,
      tipoManutencao: plano.tipoManutencao,
      dataInicio: plano.dataInicio,
      dataTermino: plano.dataTermino,
      descricaoServico: plano.descricaoServico,
      titulo: plano.titulo,
      problema: plano.problema,
      causa_raiz: plano.causa_raiz,
      acoes: plano.acoes.map((a) => ({ ...a })),
      acao_preventiva: plano.acao_preventiva,
      indicador_acompanhamento: plano.indicador_acompanhamento,
      resultado_esperado: plano.resultado_esperado,
      fotoEvidencia: plano.fotoEvidencia ?? '',
      fotoNome: plano.fotoNome ?? '',
    });
  };

  const handleSaveDetail = async () => {
    if (!selectedPlano || !editingDetail) return;
    if (
      !editingDetail.fotoEvidencia ||
      !editingDetail.fotoEvidencia.trim().startsWith('data:image/')
    ) {
      setActionError(
        'A foto de evidência é obrigatória. Anexe uma foto antes de salvar as alterações.'
      );
      return;
    }
    setActionError(null);
    setSavingDetail(true);
    try {
      await updatePlanoAcaoInFirestore(
        selectedPlano.id,
        editingDetail,
        selectedPlano.ownerId
      );
      setSelectedPlano(null);
      setEditingDetail(null);
      setFeedbackMessage('Alterações do plano de ação salvas com sucesso.');
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Erro ao atualizar o plano de ação no Firestore.'
      );
    } finally {
      setSavingDetail(false);
    }
  };

  const handleDeleteDetail = async () => {
    if (!selectedPlano) return;
    setActionError(null);
    setDeletingDetail(true);
    try {
      await deletePlanoAcaoInFirestore(selectedPlano.id);
      setSelectedPlano(null);
      setEditingDetail(null);
      setFeedbackMessage('Plano de ação excluído.');
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Erro ao excluir o plano de ação no Firestore.'
      );
    } finally {
      setDeletingDetail(false);
    }
  };

  const handleExportExcel = () => {
    const rows: Record<string, string>[] = [];
    const todayIso = getTodayIsoDate();

    for (const plano of filteredPlanos) {
      for (const acao of plano.acoes) {
        rows.push(buildRpsFrotaSpreadsheetRow(acao, todayIso));
      }
    }

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'RPS Frota');
    XLSX.writeFile(wb, `plano_acao_rps_frota_${todayIso}.xlsx`);
  };

  return (
    <>
      <div className="space-y-4 pb-6 no-print">
        {/* Indicadores do topo */}
        <Indicadores
          total={indicators.total}
          emAndamento={indicators.emAndamento}
          concluidos={indicators.concluidos}
          atrasados={indicators.atrasados}
          activeStatusFilter={statusFilter}
          onSelectStatusFilter={setStatusFilter}
        />

        {(firestoreError || (actionError && !selectedPlano)) && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{(!selectedPlano ? actionError : null) || firestoreError}</span>
          </div>
        )}

        {feedbackMessage && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{feedbackMessage}</span>
          </div>
        )}

        {/* Formulário de geração */}
        <FormularioPlano
          veiculo={veiculo}
          tipoManutencao={tipoManutencao}
          dataInicio={dataInicio}
          dataTermino={dataTermino}
          descricao={descricao}
          fotoEvidencia={fotoEvidencia}
          fotoNome={fotoNome}
          vehicles={vehicles}
          generating={generating}
          errorMessage={aiError}
          onChangeVeiculo={setVeiculo}
          onChangeTipo={setTipoManutencao}
          onChangeDataInicio={setDataInicio}
          onChangeDataTermino={setDataTermino}
          onChangeDescricao={setDescricao}
          onChangeFoto={(dataUrl, name) => {
            setFotoEvidencia(dataUrl);
            setFotoNome(name);
            if (dataUrl) setAiError(null);
          }}
          onSubmit={handleGenerateWithAi}
          onManualCreate={handleStartManualPlan}
        />

        {/* Resultado editável antes de salvar */}
        {draft && (
          <CardPlano
            plano={draft}
            mode="draft"
            saving={savingDraft}
            onChange={(next) => {
              setDraft(next);
              if (next.fotoEvidencia) setActionError(null);
            }}
            onSave={handleSaveDraft}
            onPrint={() => triggerPrint(draft)}
            onDiscardOrClose={() => {
              setDraft(null);
              setActionError(null);
            }}
          />
        )}

        {/* Lista de planos salvos */}
        <section
          aria-labelledby="lista-planos-heading"
          className="rounded-xl bg-white border border-slate-200 shadow-xs p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div>
              <h2
                id="lista-planos-heading"
                className="font-display text-[1.02rem] font-bold text-[#06295A]"
              >
                Planos de Ação Salvos
              </h2>
              <p className="text-xs text-slate-500">
                Clique em qualquer linha para editar campos, concluir ações, excluir ou imprimir em PDF.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div
                role="tablist"
                aria-label="Formato de visualização dos planos salvos"
                className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={savedViewMode === 'planilha'}
                  onClick={() => setSavedViewMode('planilha')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    savedViewMode === 'planilha'
                      ? 'bg-white text-[#0B3C7D] shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Planilha RPS Frota
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={savedViewMode === 'planos'}
                  onClick={() => setSavedViewMode('planos')}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    savedViewMode === 'planos'
                      ? 'bg-white text-[#0B3C7D] shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Por Plano
                </button>
              </div>
              <span className="text-xs font-mono-tabular font-semibold text-slate-500">
                {filteredPlanos.length} de {planos.length} exibidos
              </span>
            </div>
          </div>

          <Filtros
            veiculoSearch={veiculoSearch}
            tipoFilter={tipoFilter}
            statusFilter={statusFilter}
            totalFiltered={filteredPlanos.length}
            hasAnyPlans={planos.length > 0}
            onChangeVeiculoSearch={setVeiculoSearch}
            onChangeTipoFilter={setTipoFilter}
            onChangeStatusFilter={setStatusFilter}
            onClearFilters={() => {
              setVeiculoSearch('');
              setTipoFilter('Todos');
              setStatusFilter('Todos');
            }}
            onExportExcel={handleExportExcel}
          />

          <TabelaPlanos
            planos={filteredPlanos}
            selectedPlanoId={selectedPlano?.id ?? null}
            viewMode={savedViewMode}
            onSelectPlano={handleOpenDetail}
          />
        </section>
      </div>

      {/* Modal de Detalhes / Edição do Plano Salvo */}
      {selectedPlano && editingDetail && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/60 backdrop-blur-[1px] p-3 sm:p-6 no-print"
          role="dialog"
          aria-modal="true"
          aria-label={`Detalhes do plano ${editingDetail.titulo}`}
        >
          <div className="w-full max-w-6xl my-auto space-y-3">
            {actionError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 shadow-lg"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{actionError}</span>
              </div>
            )}
            <CardPlano
              plano={editingDetail}
              mode="detail"
              saving={savingDetail}
              deleting={deletingDetail}
              onChange={(next) => {
                setEditingDetail(next);
                if (next.fotoEvidencia) setActionError(null);
              }}
              onSave={handleSaveDetail}
              onPrint={() => triggerPrint(editingDetail)}
              onDelete={handleDeleteDetail}
              onDiscardOrClose={() => {
                setSelectedPlano(null);
                setEditingDetail(null);
                setActionError(null);
              }}
            />
          </div>
        </div>
      )}

      {/* Área dedicada para Impressão / PDF do plano individual */}
      {printingPlan && (
        <div className="hidden print:block p-6 bg-white text-slate-900">
          <div className="border-b-2 border-[#06295A] pb-3 mb-4 flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#0B3C7D]">
                Pau Brasil Distribuidora Ambev · DPO Pilar Frota
              </div>
              <h1 className="text-xl font-bold text-[#06295A] mt-1">
                {printingPlan.titulo}
              </h1>
            </div>
            <div className="text-right text-xs text-slate-600 font-mono-tabular">
              <div>Emissão: {formatIsoDateToBr(getTodayIsoDate())}</div>
              <div>Status: {computePlanoStatus(printingPlan)}</div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 text-xs border border-slate-300 rounded-lg p-3 mb-4">
            <div>
              <span className="font-bold text-slate-500 block">Veículo / Equipamento</span>
              <span className="font-semibold text-slate-900">{printingPlan.veiculo}</span>
            </div>
            <div>
              <span className="font-bold text-slate-500 block">Tipo de Manutenção</span>
              <span className="font-semibold text-slate-900">{printingPlan.tipoManutencao}</span>
            </div>
            <div>
              <span className="font-bold text-slate-500 block">Data de Início</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {formatIsoDateToBr(printingPlan.dataInicio)}
              </span>
            </div>
            <div>
              <span className="font-bold text-slate-500 block">Data de Término</span>
              <span className="font-mono-tabular font-semibold text-slate-900">
                {printingPlan.dataTermino
                  ? formatIsoDateToBr(printingPlan.dataTermino)
                  : 'Em andamento'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 mb-4 text-xs">
            <div className="border border-slate-300 rounded-lg p-3">
              <div className="font-bold text-[#06295A] mb-1">Problema</div>
              <p className="text-slate-800 whitespace-pre-wrap">{printingPlan.problema}</p>
            </div>
            <div className="border border-slate-300 rounded-lg p-3">
              <div className="font-bold text-[#06295A] mb-1">Causa Raiz</div>
              <p className="text-slate-800 whitespace-pre-wrap">{printingPlan.causa_raiz}</p>
            </div>
          </div>

          <div className="mb-4">
            <div className="text-xs font-bold text-[#06295A] mb-1.5 uppercase tracking-wider">
              Plano de Ação · Padrão RPS Frota
            </div>
            <table className="w-full border-collapse border border-slate-400 text-[9px]">
              <thead>
                <tr className="bg-[#595959] text-white">
                  <th className="border border-slate-400 p-1 text-center">Área</th>
                  <th className="border border-slate-400 p-1 text-center">Reunião</th>
                  <th className="border border-slate-400 p-1 text-center">Responsável</th>
                  <th className="border border-slate-400 p-1 text-center">Indicador</th>
                  <th className="border border-slate-400 p-1 text-center">O que fazer</th>
                  <th className="border border-slate-400 p-1 text-center">Onde</th>
                  <th className="border border-slate-400 p-1 text-center">Início</th>
                  <th className="border border-slate-400 p-1 text-center">Final</th>
                  <th className="border border-slate-400 p-1 text-center">Prazo</th>
                  <th className="border border-slate-400 p-1 text-center">Atraso</th>
                  <th className="border border-slate-400 p-1 text-center">Status</th>
                  <th className="border border-slate-400 p-1 text-center">Farol</th>
                  <th className="border border-slate-400 p-1 text-center">Obs do Responsável:</th>
                </tr>
              </thead>
              <tbody>
                {printingPlan.acoes.map((a, idx) => {
                  const prazo = computePrazoAcao(a);
                  const atraso = computeAtrasoAcao(a);
                  const farol = computeFarolAcao(a);
                  return (
                    <tr key={idx}>
                      <td className="border border-slate-300 p-1 align-middle text-center font-semibold">
                        {PLANO_AREA_FIXA}
                      </td>
                      <td className="border border-slate-300 p-1 align-middle text-center font-semibold">
                        {PLANO_REUNIAO_FIXA}
                      </td>
                      <td className="border border-slate-300 p-1 align-middle text-center">{a.responsavel}</td>
                      <td className="border border-slate-300 p-1 align-middle text-center">{a.por_que}</td>
                      <td className="border border-slate-300 p-1 align-middle">{a.o_que}</td>
                      <td className="border border-slate-300 p-1 align-middle text-center font-semibold">
                        {PLANO_ONDE_FIXO}
                      </td>
                      <td className="border border-slate-300 p-1 align-middle text-center font-mono-tabular whitespace-nowrap">
                        {formatIsoDateToBr(a.inicio)}
                      </td>
                      <td className="border border-slate-300 p-1 align-middle text-center font-mono-tabular whitespace-nowrap">
                        {a.termino ? formatIsoDateToBr(a.termino) : 'Em aberto'}
                      </td>
                      <td className="border border-slate-300 p-1 align-middle text-center font-mono-tabular font-bold whitespace-nowrap">
                        {prazo}
                      </td>
                      <td className="border border-slate-300 p-1 align-middle text-center font-mono-tabular font-bold whitespace-nowrap">
                        {atraso.label}
                      </td>
                      <td className="border border-slate-300 p-1 align-middle text-center font-semibold">
                        {a.status}
                      </td>
                      <td className="border border-slate-300 p-1 align-middle text-center font-semibold">
                        {farol.label}
                      </td>
                      <td className="border border-slate-300 p-1 align-middle bg-[#FEF9C3]">{a.como}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="border border-slate-300 rounded-lg p-3">
              <div className="font-bold text-[#06295A] mb-1">Ação Preventiva</div>
              <p className="text-slate-800 whitespace-pre-wrap">{printingPlan.acao_preventiva}</p>
            </div>
            <div className="border border-slate-300 rounded-lg p-3">
              <div className="font-bold text-[#06295A] mb-1">Indicador</div>
              <p className="text-slate-800 whitespace-pre-wrap">
                {printingPlan.indicador_acompanhamento}
              </p>
            </div>
            <div className="border border-slate-300 rounded-lg p-3">
              <div className="font-bold text-[#06295A] mb-1">Resultado Esperado</div>
              <p className="text-slate-800 whitespace-pre-wrap">
                {printingPlan.resultado_esperado}
              </p>
            </div>
          </div>

          {printingPlan.fotoEvidencia && (
            <div className="mt-4 border border-slate-300 rounded-lg p-3 break-inside-avoid">
              <div className="text-xs font-bold text-[#06295A] mb-2 uppercase tracking-wider">
                Evidência Fotográfica {printingPlan.fotoNome ? `· ${printingPlan.fotoNome}` : ''}
              </div>
              <img
                src={printingPlan.fotoEvidencia}
                alt={printingPlan.fotoNome || 'Evidência fotográfica'}
                className="max-h-72 w-auto object-contain rounded border border-slate-200"
              />
            </div>
          )}
        </div>
      )}
    </>
  );
};
