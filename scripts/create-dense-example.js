// Regenerate only the synthetic stress example; never import project/company data.
import { writeFile } from 'node:fs/promises';
const model = {
  version: 1, title: 'Observatório de jardins', environment: 'Laboratório comunitário',
  nodes: [{ id: 'campus', name: 'Espaço comunitário', description: 'Instalação inteiramente fictícia.' }],
  instances: [], externals: [{ id: 'weather', name: 'Clima externo', responsibility: 'Fornece previsões sintéticas.', status: 'pendente' }], relationships: []
};
for (let zone = 1; zone <= 3; zone++) {
  model.nodes.push({ id: `zone${zone}`, parent: 'campus', name: `Estação ${zone}`, technology: 'Computador local' });
  for (let step = 1; step <= 4; step++) {
    const id = `service${zone}_${step}`;
    model.instances.push({ id, parent: `zone${zone}`, kind: 'container', name: ['Recepção', 'Análise', 'Histórico', 'Relatório'][step - 1], responsibility: ['Recebe medições dos jardins.', 'Calcula indicadores de irrigação.', 'Guarda leituras e decisões.', 'Produz a visão da estação.'][step - 1], ...(step === 2 ? { details: 'Umidade, pressão e variação diária.' } : {}), status: zone === 3 ? 'proposto' : 'publicado' });
    if (step > 1) model.relationships.push({ from: `service${zone}_${step - 1}`, to: id, label: ['Normaliza leituras', 'Registra análise', 'Consulta histórico'][step - 2], technology: 'JSON local', ...(zone === 3 ? { status: 'proposto' } : {}) });
  }
}
model.relationships.push({ from: 'service1_2', to: 'weather', label: 'Consulta previsão', technology: 'HTTPS' });
await writeFile(new URL('../examples/denso.json', import.meta.url), JSON.stringify(model, null, 2) + '\n');
