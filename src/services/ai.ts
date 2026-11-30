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

  const acoes: Acao5W2H[] = obj.acoes.slice(0, 1).map((rawItem, idx) => {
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
function resolvePlanoAcaoEndpoint(): string {
  const rawBase =
    typeof import.meta !== 'undefined' &&
    import.meta.env &&
    typeof import.meta.env.VITE_AI_API_URL === 'string'
      ? import.meta.env.VITE_AI_API_URL.trim()
      : '';
  if (!rawBase) return '/api/plano-acao/gerar';
  return `${rawBase.replace(/\/+$/, '')}/api/plano-acao/gerar`;
}

export async function gerarPlanoAcaoComIA(
  input: GerarPlanoAcaoInput
): Promise<PlanoAcaoGenerated> {
  const endpoint = resolvePlanoAcaoEndpoint();
  const payload = JSON.stringify({
    veiculo: input.veiculo.trim(),
    tipoManutencao: input.tipoManutencao,
    dataInicio: input.dataInicio,
    dataTermino: input.dataTermino,
    descricao: input.descricao.trim(),
  });

  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 45000);

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: payload,
        signal: controller.signal,
      });
    } catch (err) {
      window.clearTimeout(timeoutId);
      if (attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        continue;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error(
          'A geração do plano demorou mais que o esperado. Tente novamente em instantes.'
        );
      }
      throw new Error(
        'Falha de conexão ao tentar comunicar com o servidor de IA. Verifique sua rede e tente novamente.'
      );
    } finally {
      window.clearTimeout(timeoutId);
    }

    const rawBody = await response.text();
    let data: { plano?: unknown; error?: string } | null = null;
    try {
      data = rawBody ? (JSON.parse(rawBody) as { plano?: unknown; error?: string }) : null;
    } catch {
      if (response.status === 405) {
        throw new Error(
          'A geração automática com IA não está disponível neste endereço (erro HTTP 405 — prévia/hospedagem estática sem servidor de API). Use o link de desenvolvimento do aplicativo ou clique em "Preencher manualmente".'
        );
      }
      const isTransientGateway =
        response.status === 502 ||
        response.status === 503 ||
        response.status === 504 ||
        rawBody.trim().startsWith('<');
      if (attempt < maxAttempts && isTransientGateway) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        continue;
      }
      throw new Error(
        response.ok
          ? 'O servidor retornou uma resposta inesperada ao gerar o plano. Tente novamente.'
          : `O servidor de IA retornou erro HTTP ${response.status}. Aguarde alguns segundos e tente novamente.`
      );
    }

    if (!response.ok) {
      if (response.status === 405) {
        throw new Error(
          'A geração automática com IA não está disponível neste endereço (erro HTTP 405 — prévia/hospedagem estática sem servidor de API). Use o link de desenvolvimento do aplicativo ou clique em "Preencher manualmente".'
        );
      }
      const shouldRetry =
        attempt < maxAttempts &&
        (response.status === 502 || response.status === 503 || response.status === 504);
      if (shouldRetry) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        continue;
      }
      throw new Error(
        data?.error ||
          `Não foi possível gerar o plano de ação com a IA (HTTP ${response.status}). Verifique os dados e tente novamente.`
      );
    }

    return validatePlanoAcaoJson(data?.plano, input);
  }

  throw new Error('Não foi possível gerar o plano de ação. Tente novamente.');
}
