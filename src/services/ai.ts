import {
  Acao5W2H,
  PlanoAcaoGenerated,
  StatusAcao5W2H,
  TipoManutencaoPlano,
} from '../types/fleet';

export interface GerarPlanoAcaoInput {
  veiculo: string;
  tipoManutencao: TipoManutencaoPlano;
  dataInicio: string; // AAAA-MM-DD
  dataTermino: string; // AAAA-MM-DD ou ''
  descricao: string;
}

const VALID_STATUSES = new Set<StatusAcao5W2H>([
  'Concluída',
  'Em andamento',
  'Planejada',
]);

function isNonEmptyString(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length > 0;
}

function validatePlanoAcaoJson(
  payload: unknown,
  input: GerarPlanoAcaoInput
): PlanoAcaoGenerated {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Resposta inválida recebida do serviço de IA.');
  }

  const obj = payload as Record<string, unknown>;
  if (
    !isNonEmptyString(obj.titulo) ||
    !isNonEmptyString(obj.problema) ||
    !isNonEmptyString(obj.causa_raiz) ||
    !Array.isArray(obj.acoes) ||
    obj.acoes.length === 0
  ) {
    throw new Error(
      'O JSON retornado pela IA não contém todos os campos obrigatórios do plano 5W2H.'
    );
  }

  const defaultIndicador = isNonEmptyString(obj.indicador_acompanhamento)
    ? obj.indicador_acompanhamento.trim()
    : 'Disponibilidade de Frota / MTTR';

  const acoes: Acao5W2H[] = obj.acoes.map((rawItem, idx) => {
    const item = (rawItem ?? {}) as Record<string, unknown>;
    const rawStatus = typeof item.status === 'string' ? item.status.trim() : '';
    const status: StatusAcao5W2H = VALID_STATUSES.has(rawStatus as StatusAcao5W2H)
      ? (rawStatus as StatusAcao5W2H)
      : idx === 0
        ? input.dataTermino
          ? 'Concluída'
          : 'Em andamento'
        : 'Planejada';

    const inicio =
      idx === 0
        ? input.dataInicio
        : typeof item.inicio === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.inicio.trim())
          ? item.inicio.trim()
          : input.dataTermino || input.dataInicio;

    const rawTermino =
      typeof item.termino === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.termino.trim())
        ? item.termino.trim()
        : input.dataTermino || input.dataInicio;

    return {
      o_que: isNonEmptyString(item.o_que) ? item.o_que.trim() : 'Ação corretiva/preventiva de frota',
      por_que: isNonEmptyString(item.por_que) ? item.por_que.trim() : defaultIndicador,
      como: isNonEmptyString(item.como)
        ? item.como.trim()
        : 'Acompanhar execução e registrar evidência na RPS Frota.',
      responsavel: isNonEmptyString(item.responsavel)
        ? item.responsavel.trim()
        : idx === 0
          ? 'Mecânico de Frota'
          : 'Coordenador de Frota',
      onde: 'GUARABIRA',
      inicio,
      termino: idx === 0 ? input.dataTermino : rawTermino >= inicio ? rawTermino : inicio,
      custo: isNonEmptyString(item.custo) ? item.custo.trim() : 'a definir',
      status:
        idx === 0
          ? input.dataTermino
            ? 'Concluída'
            : 'Em andamento'
          : status,
    };
  });

  return {
    titulo: obj.titulo.trim(),
    problema: obj.problema.trim(),
    causa_raiz: obj.causa_raiz.trim(),
    acoes,
    acao_preventiva: isNonEmptyString(obj.acao_preventiva)
      ? obj.acao_preventiva.trim()
      : 'a confirmar',
    indicador_acompanhamento: defaultIndicador,
    resultado_esperado: isNonEmptyString(obj.resultado_esperado)
      ? obj.resultado_esperado.trim()
      : 'a confirmar',
  };
}

/**
 * Chamada isolada ao serviço de geração de Plano de Ação 5W2H via IA.
 * Utiliza a rota de servidor (/api/plano-acao/gerar) para manter a GEMINI_API_KEY
 * protegida no backend; pode ser redirecionada facilmente para uma Cloud Function.
 */
export async function gerarPlanoAcaoComIA(
  input: GerarPlanoAcaoInput
): Promise<PlanoAcaoGenerated> {
  let response: Response;
  try {
    response = await fetch('/api/plano-acao/gerar', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        veiculo: input.veiculo.trim(),
        tipoManutencao: input.tipoManutencao,
        dataInicio: input.dataInicio,
        dataTermino: input.dataTermino,
        descricao: input.descricao.trim(),
      }),
    });
  } catch {
    throw new Error(
      'Falha de conexão ao tentar comunicar com o servidor de IA. Verifique sua rede e tente novamente.'
    );
  }

  let data: { plano?: unknown; error?: string } | null = null;
  try {
    data = (await response.json()) as { plano?: unknown; error?: string };
  } catch {
    throw new Error(
      'O servidor retornou uma resposta inesperada ao gerar o plano. Tente novamente.'
    );
  }

  if (!response.ok) {
    throw new Error(
      data?.error ||
        'Não foi possível gerar o plano de ação com a IA. Verifique os dados e tente novamente.'
    );
  }

  return validatePlanoAcaoJson(data?.plano, input);
}
