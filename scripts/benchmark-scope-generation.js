import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { dirname, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { countTokens } from 'gpt-tokenizer/model/gpt-4o';

const root = resolve('.');
const cli = resolve('bin/nodiagranm.js');
const rasterizer = resolve('scripts/rasterize-svg.js');
const guard = pathToFileURL(resolve('scripts/offline-guard.js')).href;
const fixtureRoot = resolve('benchmarks/scope-generation');
const outputRoot = resolve('work/benchmark-scope-generation');
const reportPath = resolve('docs/benchmark-geracao-escopo.json');
const packageInfo = JSON.parse(await readFile(resolve('package.json'), 'utf8'));
const resvgInfo = JSON.parse(await readFile(resolve('node_modules/@resvg/resvg-js/package.json'), 'utf8'));
const editTokenReport = JSON.parse(await readFile(resolve('docs/benchmark-tokens.json'), 'utf8'));
const commonTask = 'Com base no mesmo escopo, crie apenas os diagramas explicitamente pedidos. Preserve fatos, responsabilidades e relações; não invente decisões.';
const toolDirective = 'Use Nodiagranm: emita JSON válido do contrato, sem coordenadas, e gere PNG pela CLI.';
const directDirective = 'Sem Nodiagranm: emita SVG completo com formas, posições, rótulos e relações; gere PNG por rasterização local.';
const auditPrompt = 'Confira cada PNG contra o mesmo escopo: fidelidade semântica, relações, rótulos, legibilidade, ícones e ausência de sobreposição ou corte. Corrija os defeitos encontrados, gere novamente o PNG e confira o resultado final.';
const toolCorrection = 'Corrija o JSON do diagrama sem coordenadas manuais e renderize novamente pela CLI.';
const directCorrection = 'Corrija o SVG completo do diagrama e rasterize novamente o PNG.';
const groups = [
  { id: 'booking', title: 'Monólito pequeno', diagrams: ['booking-deployment', 'booking-usecase'] },
  { id: 'media', title: 'Processamento assíncrono', diagrams: ['media-deployment', 'media-activity', 'media-usecase'] },
  { id: 'access', title: 'Identidade e provisionamento', diagrams: ['access-deployment', 'access-activity', 'access-usecase'] }
];

// Preserved from the first pass before visual/semantic repair. This is historical input,
// while the current source files below are the corrected full-replacement upper bound.
const historicalFirstPass = {
  measuredAt: '2026-12-13T01:03:15.904Z',
  qualityAccepted: false,
  groups: {
    booking: { toolTokens: 889, directTokens: 2005 },
    media: { toolTokens: 2040, directTokens: 3382 },
    access: { toolTokens: 2171, directTokens: 3754 }
  },
  aggregate: { toolTokens: 5100, directTokens: 9141, savingsPercent: 44.21 }
};

function run(args, label, outputPath) {
  const started = process.hrtime.bigint();
  const result = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', timeout: 60000 });
  const durationMs = Number(process.hrtime.bigint() - started) / 1e6;
  if (result.status !== 0) throw new Error(`${label} falhou: ${result.stderr || result.stdout}`);
  return { text: (result.stdout || '').trim().split(outputPath).join('<png>'), durationMs: Number(durationMs.toFixed(2)) };
}

function runCli(modelPath, outputPath) {
  return run(['--import', guard, cli, modelPath, '--no-config', '-o', outputPath], relative(root, modelPath), outputPath);
}

function runRasterizer(svgPath, outputPath) {
  return run([rasterizer, svgPath, '-o', outputPath], relative(root, svgPath), outputPath);
}

function pngStats(buffer) {
  if (buffer.length < 24 || buffer.subarray(1, 4).toString('ascii') !== 'PNG') throw new Error('Saída não é PNG.');
  return {
    bytes: buffer.length,
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    sha256: createHash('sha256').update(buffer).digest('hex')
  };
}

function ratio(saved, baseline) {
  return Number((baseline ? saved / baseline * 100 : 0).toFixed(2));
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return Number((sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2).toFixed(2));
}

const commonPromptTokens = countTokens(commonTask);
const toolDirectiveTokens = countTokens(toolDirective);
const directDirectiveTokens = countTokens(directDirective);
const reports = [];
for (const group of groups) {
  const scopePath = resolve(fixtureRoot, 'scopes', `${group.id}.md`);
  const scopeText = await readFile(scopePath, 'utf8');
  const scopeTokens = countTokens(scopeText);
  const scopeOutput = { id: group.id, title: group.title, scopeTokens, diagrams: [] };

  for (const diagramId of group.diagrams) {
    const modelPath = resolve(fixtureRoot, 'models', `${diagramId}.json`);
    const svgPath = resolve(fixtureRoot, 'direct-svg', `${diagramId}.svg`);
    const model = JSON.parse(await readFile(modelPath, 'utf8'));
    const modelText = JSON.stringify(model);
    const svgText = await readFile(svgPath, 'utf8');
    if (!svgText.startsWith('<svg ') || !svgText.includes('</svg>')) throw new Error(`${diagramId}: SVG incompleto.`);
    if (/<image\b|\bhref\s*=/iu.test(svgText)) throw new Error(`${diagramId}: SVG tentou carregar um recurso externo.`);

    const modelName = `${diagramId}.json`;
    const svgName = `${diagramId}.svg`;
    const pngName = `${diagramId}.png`;
    const toolOutputPath = resolve(outputRoot, 'nodiagranm', pngName);
    const directOutputPath = resolve(outputRoot, 'direct-svg', pngName);
    await mkdir(dirname(toolOutputPath), { recursive: true });
    await mkdir(dirname(directOutputPath), { recursive: true });

    const toolCommand = `node bin/nodiagranm.js <${modelName}> --no-config -o <${pngName}>`;
    const toolRun = runCli(modelPath, toolOutputPath);
    const directCommand = `node scripts/rasterize-svg.js <${svgName}> -o <${pngName}>`;
    const directRun = runRasterizer(svgPath, directOutputPath);
    const toolPng = await readFile(toolOutputPath);
    const directPng = await readFile(directOutputPath);
    const kind = model.diagram || 'deployment';

    scopeOutput.diagrams.push({
      id: diagramId,
      notation: kind,
      modelTokens: countTokens(modelText),
      directSvgTokens: countTokens(svgText),
      toolCommandTokens: countTokens(toolCommand),
      toolResponseTokens: countTokens(toolRun.text),
      toolRenderMs: toolRun.durationMs,
      directCommandTokens: countTokens(directCommand),
      directResponseTokens: countTokens(directRun.text),
      directRenderMs: directRun.durationMs,
      toolPng: pngStats(toolPng),
      directPng: pngStats(directPng)
    });
  }

  const toolArtifactTokens = scopeOutput.diagrams.reduce((sum, item) => sum + item.modelTokens + item.toolCommandTokens + item.toolResponseTokens, 0);
  const directArtifactTokens = scopeOutput.diagrams.reduce((sum, item) => sum + item.directSvgTokens + item.directCommandTokens + item.directResponseTokens, 0);
  scopeOutput.currentCorrectedSourceTotals = {
    toolArtifactAndRenderTokens: toolArtifactTokens,
    directArtifactAndRenderTokens: directArtifactTokens,
    toolCompleteObservedTextTokens: scopeTokens + commonPromptTokens + toolDirectiveTokens + toolArtifactTokens,
    directCompleteObservedTextTokens: scopeTokens + commonPromptTokens + directDirectiveTokens + directArtifactTokens,
    savingsPercent: ratio(scopeTokens + commonPromptTokens + directDirectiveTokens + directArtifactTokens
      - (scopeTokens + commonPromptTokens + toolDirectiveTokens + toolArtifactTokens),
    scopeTokens + commonPromptTokens + directDirectiveTokens + directArtifactTokens)
  };
  reports.push(scopeOutput);
}

const currentToolArtifacts = reports.reduce((sum, item) => sum + item.currentCorrectedSourceTotals.toolArtifactAndRenderTokens, 0);
const currentDirectArtifacts = reports.reduce((sum, item) => sum + item.currentCorrectedSourceTotals.directArtifactAndRenderTokens, 0);
const currentToolObserved = reports.reduce((sum, item) => sum + item.currentCorrectedSourceTotals.toolCompleteObservedTextTokens, 0);
const currentDirectObserved = reports.reduce((sum, item) => sum + item.currentCorrectedSourceTotals.directCompleteObservedTextTokens, 0);
const correctionPromptToolTokens = countTokens(auditPrompt) + countTokens(toolCorrection);
const correctionPromptDirectTokens = countTokens(auditPrompt) + countTokens(directCorrection);
const correctionAwareGroups = reports.map(group => {
  const historical = historicalFirstPass.groups[group.id];
  const replacementToolTokens = group.diagrams.reduce((sum, item) => sum + item.modelTokens, 0);
  const replacementDirectTokens = group.diagrams.reduce((sum, item) => sum + item.directSvgTokens, 0);
  const rerenderToolTokens = group.diagrams.reduce((sum, item) => sum + item.toolCommandTokens + item.toolResponseTokens, 0);
  const rerenderDirectTokens = group.diagrams.reduce((sum, item) => sum + item.directCommandTokens + item.directResponseTokens, 0);
  const toolCorrectionCost = correctionPromptToolTokens + replacementToolTokens + rerenderToolTokens;
  const directCorrectionCost = correctionPromptDirectTokens + replacementDirectTokens + rerenderDirectTokens;
  return {
    id: group.id,
    title: group.title,
    correctionCycles: 1,
    fullArtifactReplacementsPerRoute: group.diagrams.length,
    repeatedRendersPerRoute: group.diagrams.length,
    tool: { initialObservedTokens: historical.toolTokens, correctionUpperBoundTokens: toolCorrectionCost, afterReworkTokens: historical.toolTokens + toolCorrectionCost },
    direct: { initialObservedTokens: historical.directTokens, correctionUpperBoundTokens: directCorrectionCost, afterReworkTokens: historical.directTokens + directCorrectionCost },
    savingsAfterReworkPercent: ratio((historical.directTokens + directCorrectionCost) - (historical.toolTokens + toolCorrectionCost), historical.directTokens + directCorrectionCost)
  };
});
const afterReworkTool = correctionAwareGroups.reduce((sum, item) => sum + item.tool.afterReworkTokens, 0);
const afterReworkDirect = correctionAwareGroups.reduce((sum, item) => sum + item.direct.afterReworkTokens, 0);
const replacementToolTokens = reports.reduce((sum, item) => sum + item.diagrams.reduce((subtotal, diagram) => subtotal + diagram.modelTokens, 0), 0);
const replacementDirectTokens = reports.reduce((sum, item) => sum + item.diagrams.reduce((subtotal, diagram) => subtotal + diagram.directSvgTokens, 0), 0);
const rerenderToolTokens = reports.reduce((sum, item) => sum + item.diagrams.reduce((subtotal, diagram) => subtotal + diagram.toolCommandTokens + diagram.toolResponseTokens, 0), 0);
const rerenderDirectTokens = reports.reduce((sum, item) => sum + item.diagrams.reduce((subtotal, diagram) => subtotal + diagram.directCommandTokens + diagram.directResponseTokens, 0), 0);
const correctionAware = {
  interpretation: 'Uma rodada de retrabalho é cobrada como reemissão integral de cada artefato dos oito diagramas, mais uma instrução de revisão/correção por escopo e uma nova renderização por artefato. É um limite superior reproduzível, não uma contagem dos patches exatos usados na sessão.',
  correctedDiagrams: 8,
  correctionsRequiredObserved: { toolModels: 3, directSvgFiles: 8, note: 'A revisão também exigiu uma alteração única no roteamento do renderer Nodiagranm; código de manutenção da ferramenta não é debitado a cada uso.' },
  correctionPromptTokensPerScope: { tool: correctionPromptToolTokens, direct: correctionPromptDirectTokens },
  replacementArtifactTokens: { tool: replacementToolTokens, direct: replacementDirectTokens },
  repeatedRenderCallAndResponseTokens: { tool: rerenderToolTokens, direct: rerenderDirectTokens },
  groups: correctionAwareGroups,
  aggregate: {
    toolTokens: afterReworkTool,
    directTokens: afterReworkDirect,
    savingsPercent: ratio(afterReworkDirect - afterReworkTool, afterReworkDirect),
    additionalDirectTokensOverTool: afterReworkDirect - afterReworkTool
  },
  oneAdditionalFullCorrectionRoundProjection: {
    toolTokens: replacementToolTokens + rerenderToolTokens + correctionPromptToolTokens * groups.length,
    directTokens: replacementDirectTokens + rerenderDirectTokens + correctionPromptDirectTokens * groups.length,
    additionalDirectTokensOverTool: replacementDirectTokens + rerenderDirectTokens + correctionPromptDirectTokens * groups.length
      - (replacementToolTokens + rerenderToolTokens + correctionPromptToolTokens * groups.length),
    note: 'Projeção linear de mais uma reemissão integral dos oito artefatos; correções locais normalmente podem custar menos. Não prevê quantas rodadas seriam necessárias para igualar acabamento visual.'
  }
};

const allDiagrams = reports.flatMap(item => item.diagrams);
const report = {
  schemaVersion: 2,
  measuredAt: new Date().toISOString(),
  comparison: 'Criação inicial por escopo com três contextos (monólito, processamento assíncrono e identidade), oito diagramas e PNGs locais; edições incrementais ficam em benchmark-tokens.json.',
  runtimes: { node: process.version, nodiagranmPackage: packageInfo.version, directRasterizer: { package: '@resvg/resvg-js', version: resvgInfo.version } },
  tokenizer: { package: 'gpt-tokenizer', version: '4.1.2', encoding: 'o200k_base', referenceModel: 'gpt-4o', apiUsed: false },
  accounting: {
    counted: ['escopo uma vez por projeto', 'pedido comum', 'instrução de rota', 'JSON ou SVG completo de cada diagrama', 'comando e resposta textual por renderização', 'na rodada de retrabalho: reemissão integral dos artefatos, instrução de revisão/correção e segunda renderização'],
    excluded: ['raciocínio interno e tokens de sistema/conversa omitidos', 'protocolo oculto de chamadas de ferramenta', 'pixels e bytes PNG e tokens multimodais das imagens', 'tempo de autoria/revisão humana não exposto pelo Codex'],
    note: 'Contagem reproduzível de texto visível para gpt-tokenizer 4.1.2; não mede uso faturado ou tempo interno do Codex. No caminho direto, o agente precisa compor SVG com formas, posições, rótulos e relações. Ambos rasterizam offline, com Resvg.'
  },
  historicalFirstPass: {
    ...historicalFirstPass,
    status: 'Não aceito como comparação final: a auditoria encontrou defeitos visuais/semânticos e a contagem não incluía retrabalho.'
  },
  scopes: reports,
  currentCorrectedSourcesSinglePass: {
    diagramCount: allDiagrams.length,
    toolArtifactAndRenderTokens: currentToolArtifacts,
    directArtifactAndRenderTokens: currentDirectArtifacts,
    toolCompleteObservedTextTokens: currentToolObserved,
    directCompleteObservedTextTokens: currentDirectObserved,
    savingsPercent: ratio(currentDirectObserved - currentToolObserved, currentDirectObserved),
    medianCliRenderMs: { tool: median(allDiagrams.map(item => item.toolRenderMs)), directRasterizer: median(allDiagrams.map(item => item.directRenderMs)) },
    note: 'Mede a diferença entre os atuais artefatos corrigidos se cada rota os emitisse numa única passada; a fase seguinte inclui o custo conservador de retrabalho.'
  },
  correctionAware,
  visualAudit: {
    reviewedPngs: allDiagrams.length * 2,
    result: 'A Nodiagranm mantém hierarquia visual, ícones do catálogo, formas orientadas à tecnologia e rotas do layout automático. Os SVGs manuais ficaram legíveis após uma correção, mas ainda mostram menos consistência, não usam as marcas do catálogo e pediram revisão individual de todos os oito PNGs.',
    directIssuesFoundBeforeCorrection: ['caso de uso sem suporte no escopo', 'associações e dependências ausentes ou ambíguas', 'rótulo cortado', 'conexões sobre texto e cruzamentos', 'diferença de apresentação entre os três contextos'],
    toolIssuesFoundBeforeCorrection: ['duas entradas de UML exigiram ajuste semântico', 'o ciclo de retentativa em atividade exigiu roteamento de retorno fora do layout acíclico'],
    limitations: ['A comparação visual é uma revisão humana descritiva, sem nota formal de qualidade.', 'Não foi possível recuperar o conteúdo integral de cada prompt/resposta da primeira passada; o retrabalho usa reemissão integral como limite superior.', 'O tempo reportado é só o tempo local de renderização, não o tempo de autoria ou raciocínio do modelo.']
  },
  editBenchmark: {
    report: 'docs/benchmark-tokens.json',
    latestRun: {
      fullTokens: editTokenReport.aggregate.fullTokens,
      incrementalTokens: editTokenReport.aggregate.incrementalTokens,
      allCasesSave: editTokenReport.aggregate.allCasesSave,
      primaryFourContextTokens: {
        full: editTokenReport.aggregate.recommendedContexts.fullTokens,
        incremental: editTokenReport.aggregate.recommendedContexts.incrementalTokens,
        savingsPercent: editTokenReport.aggregate.recommendedContexts.savingsPercent
      },
      savingsPercent: editTokenReport.aggregate.savingsPercent
    },
    interpretation: 'Os quatro fluxos recomendados de edição reduziram tokens. O diagnóstico separado reproduz query --id lending --json sem --self num grupo sintético ampliado a 13 membros, alterando apenas seu status; o custo maior é um cenário de estresse, não estimativa do uso típico. Use --self para mudança local; o contexto completo é pertinente quando a alteração envolve membros ou relações.'
  }
};

await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({
  correctedSinglePass: report.currentCorrectedSourcesSinglePass,
  afterOneCorrectionCycle: correctionAware.aggregate,
  oneMoreFullCorrectionRound: correctionAware.oneAdditionalFullCorrectionRoundProjection
}, null, 2));
console.log(`Relatório: ${relative(root, reportPath)}`);
console.log(`PNGs: ${relative(root, outputRoot)}`);
