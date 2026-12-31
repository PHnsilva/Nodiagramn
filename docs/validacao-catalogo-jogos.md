# Validação do catálogo de engenharia de jogos

Foram adicionadas 13 fichas locais. Elas diferenciam carregadores, APIs, plugins de build, bibliotecas de animação, ferramentas de autoria, motores e formatos de dados. As fichas contêm links de documentação e termos, limites e orientações de compatibilidade.

Blockbench e glTF usam SVGs do Simple Icons na revisão registrada em data/icon-sources.json. Blender e Godot reutilizam o Devicon. Para os demais itens, o catálogo usa símbolos funcionais próprios com iconScope semântico. Esses símbolos não representam marcas oficiais. Os avisos de terceiros ficam em third_party/.

## Verificação

- Execute npm test no checkout com Node 24 ou posterior.
- Execute node bin/nodiagranm.js catalog show geckolib --json para consultar a ficha e a procedência visual.
- Execute node bin/nodiagranm.js examples/engenharia-jogos.json -o work/engenharia-jogos.png --no-config para gerar o exemplo sintético.
- Os testes verificam tipos, referências, resolução dos ícones e rasterização local das fichas de jogos. O exemplo PNG foi aberto para inspeção visual de nomes, símbolos e conexões.

## Limites

A seleção de versões, compatibilidade efetiva, direitos dos ativos e custos de operação dependem do projeto. O catálogo não instala nem executa as tecnologias. Não foi feita medição de tokens. O exemplo não comprova compatibilidade de uma pilha específica.

## Integração da passagem

O cenário sintético inclui passagem, plano de consulta e contextos explícitos para as três notações. A consulta `model advise-passage` verifica tipos, alternativas e ausência de evidência. Com `MYTOOLS_ROOT` apontando para o MyTools na revisão `3da5e05`, `tests/mytools-game-flow.test.js` registra os diagramas e verifica a alteração de um PNG. Planejamento e protótipo nesse teste usam substitutos sintéticos, sem executar Draftus ou Prototypa.

A pilha com o adaptador MyTools 3da5e05 passou em `npm test` com 212 testes, sem falhas ou testes ignorados. O teste integrado usa a CLI real do MyTools em uma pasta temporária.
