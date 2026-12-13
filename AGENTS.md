# Nodiagranm — instruções do projeto

- Consulte README.md, docs/escopo.md, docs/arquitetura.md, os contratos/relatórios de cada notação em docs/ e a issue completa antes de implementar. A issue #1 cobre o MVP C4 de implantação; #30 amplia sua apresentação na versão de desenvolvimento 0.2.0.
- Trabalhe em uma branch e um PR por issue. Preserve alterações existentes. Nunca envie para main, faça merge ou publique versões sem autorização explícita de Pedro.
- A CLI é independente e funciona offline após a instalação. Não introduza servidor, infraestrutura, telemetria, API remota ou dependência dos sistemas ilustrados. Não gere cobranças.
- A entrada descreve fatos, grupos e relações. Mantenha o layout automático; não adicione coordenadas por projeto nem ajustes manuais para exemplos específicos.
- Valide estrutura com mensagens curtas e códigos de saída documentados. Preserve PNGs existentes quando uma entrada falhar. A conferência semântica e das evidências cabe ao agente/autor.
- Use esta implementação da branch para gerar os diagramas do próprio projeto. Inspecione PNGs simples e densos, inclusive na largura de um PR. Documente limitações observadas.
- Execute `node --test tests/*.test.js`. Mudanças em layout/renderização exigem regenerar os exemplos, inspeção visual e `node scripts/benchmark.js`. Registre método e resultados em docs/validacao.md; não afirme economia de tokens sem comparação reproduzível.
- Mantenha compatibilidade do contrato v1 ao ampliar o catálogo. UML de atividades (#2) e casos de uso (#3) têm PRs próprios; preserve o despacho explícito por notação e os modelos C4 sem seletor.
- Selecione os diagramas pelo valor e pelas perguntas do projeto, sem quantidade obrigatória. Use `role` e `icons` explicitamente; não infira stack ou hospedagem de texto. Pessoas são contexto complementar fora da implantação. Preserve o catálogo fechado e a execução offline.
- Todo conteúdo público deve ser genérico: código, modelos e exemplos sintéticos. Nunca copie dados, arquivos, diagramas ou código corporativos e nunca envie material privado a geradores externos.
- O código próprio permanece `UNLICENSED` até decisão de Pedro. Preserve licenças, fontes e avisos de terceiros em assets/ e third_party/. Não escolha licença para o código próprio nesta rodada.
- Registre decisões e instruções de retomada no repositório. Este AGENTS.md é local ao projeto; não altere o arquivo global do perfil.

- UML tem apresentação por modelo: `presentation.theme` (expressive/classic), `icons` e, em casos de uso, `actorStyle` (outline/avatar/stick). Atividades usa vertical por padrão, com horizontal explícito; casos de uso usa coluna vertical. Preserve independência entre conteúdo, tema e estilo do ator, além do C4 aprovado. Não use os ícones para inferir fatos.
- Finalidades e recomendações são globais às notações: reutilize `src/purpose.js` e o despacho de `src/diagram.js` em futuras implementações. Leia `docs/finalidades.md`. Prefira `--no-config` nos benchmarks e validações reproduzíveis; nunca grave preferências pessoais nos exemplos. Alternativas de agrupamento exigem membros explícitos, sem inferência arquitetural.
- Para atualizar um diagrama existente, leia `docs/evolucao-incremental.md`, consulte os IDs/revisão com `query`, revise `apply --dry-run` e aplique somente a revisão atual. Preserve o sidecar local; após interrupção use `recover`. PNG sem JSON exige reconstrução e revisão humana, sem inferência de imagem.
- Afirmações de economia de tokens exigem `npm run benchmark:tokens` e a metodologia de `docs/benchmark-tokens.md`. A amostra não implica economia universal nem mede o uso faturado do Codex.
