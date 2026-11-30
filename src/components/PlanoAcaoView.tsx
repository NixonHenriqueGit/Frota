import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { gerarPlanoAcaoComIA } from '../services/ai';
import {
  PLANO_AREA_FIXA,
  PLANO_ONDE_FIXO,
  PLANO_REUNIAO_FIXA,
  computeAtrasoAcao,
  computeFarolAcao,
  computePlanoStatus,
  computePrazoAcao,
  formatIsoDateToBr,
  getTodayIsoDate,
  savePlanoAcaoInFirestore,
} from '../services/planosAcaoFirestore';
import {
  PlanoAcaoDraft,
  PlanoAcaoRecord,
  TipoManutencaoPlano,
  Vehicle,
} from '../types/fleet';
import { Indicadores } from './planoAcao/Indicadores';
import { FormularioPlano } from './planoAcao/FormularioPlano';
import { CardPlano } from './planoAcao/CardPlano';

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
  const [rowEvidences, setRowEvidences] = useState<
    Record<number, { dataUrl: string; fileName: string }>
  >({});
  const [savingDraft, setSavingDraft] = useState(false);

  // Estado de feedback e erro de persistência
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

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

    if (draft && draft.acoes.length >= 25) {
      setAiError(
        'Limite de 25 ações na lista atual atingido. Salve este plano antes de adicionar novas ações.'
      );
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

      const novaAcao = generated.acoes[0];
      if (draft && novaAcao) {
        const nextIdx = draft.acoes.length;
        setDraft({
          ...draft,
          acoes: [...draft.acoes, novaAcao],
          fotoEvidencia,
          fotoNome,
        });
        setRowEvidences((prev) => ({
          ...prev,
          [nextIdx]: { dataUrl: fotoEvidencia, fileName: fotoNome },
        }));
        setFeedbackMessage(
          `Nova ação adicionada abaixo da lista (${nextIdx + 1} ações no total).`
        );
      } else {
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
        setRowEvidences({ 0: { dataUrl: fotoEvidencia, fileName: fotoNome } });
        setFeedbackMessage('Ação gerada na planilha RPS Frota.');
      }
      setDescricao('');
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

    if (draft && draft.acoes.length >= 25) {
      setAiError(
        'Limite de 25 ações na lista atual atingido. Salve este plano antes de adicionar novas ações.'
      );
      return;
    }

    const novaAcao = {
      o_que: `${descricao.trim()} (${veiculo.trim()})`,
      por_que: 'Disponibilidade de Frota / MTTR',
      como: 'Execução registrada na RPS FROTA em Guarabira.',
      responsavel: 'Mecânico de Frota',
      onde: PLANO_ONDE_FIXO,
      inicio: dataInicio,
      termino: dataTermino,
      custo: 'a definir',
      status: (dataTermino ? 'Concluída' : 'Em andamento') as 'Concluída' | 'Em andamento',
    };

    if (draft) {
      const nextIdx = draft.acoes.length;
      setDraft({
        ...draft,
        acoes: [...draft.acoes, novaAcao],
        fotoEvidencia,
        fotoNome,
      });
      setRowEvidences((prev) => ({
        ...prev,
        [nextIdx]: { dataUrl: fotoEvidencia, fileName: fotoNome },
      }));
      setFeedbackMessage(
        `Nova ação adicionada abaixo da lista (${nextIdx + 1} ações no total).`
      );
    } else {
      setDraft({
        veiculo: veiculo.trim(),
        tipoManutencao,
        dataInicio,
        dataTermino,
        descricaoServico: descricao.trim(),
        titulo: `Plano de Ação (${tipoManutencao}) - ${veiculo.trim()}`,
        problema: descricao.trim(),
        causa_raiz: 'A preencher',
        acoes: [novaAcao],
        acao_preventiva: 'A preencher',
        indicador_acompanhamento: 'Disponibilidade de Frota / MTTR',
        resultado_esperado: 'Garantir disponibilidade e confiabilidade do ativo.',
        fotoEvidencia,
        fotoNome,
      });
      setRowEvidences({ 0: { dataUrl: fotoEvidencia, fileName: fotoNome } });
      setFeedbackMessage('Ação adicionada à planilha RPS Frota.');
    }
    setDescricao('');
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
      setRowEvidences({});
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

  return (
    <>
      <div className="space-y-4 pb-6 no-print">
        {/* Indicadores do topo */}
        <Indicadores
          total={indicators.total}
          emAndamento={indicators.emAndamento}
          concluidos={indicators.concluidos}
          atrasados={indicators.atrasados}
          activeStatusFilter="Todos"
          onSelectStatusFilter={() => {}}
        />

        {(firestoreError || actionError) && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{actionError || firestoreError}</span>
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
            rowEvidences={rowEvidences}
            onRowEvidenceChange={(idx, dataUrl, fileName) =>
              setRowEvidences((prev) => ({
                ...prev,
                [idx]: { dataUrl, fileName },
              }))
            }
            onRemoveActionRow={(removedIdx) => {
              setRowEvidences((prev) => {
                const next: Record<number, { dataUrl: string; fileName: string }> = {};
                Object.entries(prev).forEach(([key, val]) => {
                  const num = Number(key);
                  if (num < removedIdx) next[num] = val;
                  else if (num > removedIdx) next[num - 1] = val;
                });
                return next;
              });
            }}
            onChange={(next) => {
              setDraft(next);
              if (next.fotoEvidencia) setActionError(null);
            }}
            onSave={handleSaveDraft}
            onPrint={() => triggerPrint(draft)}
            onDiscardOrClose={() => {
              setDraft(null);
              setRowEvidences({});
              setActionError(null);
            }}
          />
        )}

      </div>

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
