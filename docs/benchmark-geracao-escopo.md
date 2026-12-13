# Geração de diagramas por escopo — issue #41

## Resultado

Foram comparadas três arquiteturas sintéticas e oito PNGs, usando os mesmos escopos:

| Contexto | Diagramas |
| --- | --- |
| Monólito pequeno | Implantação C4, casos de uso |
| Processamento assíncrono | Implantação C4, atividades, casos de uso |
| Identidade e provisionamento | Implantação C4, atividades, casos de uso |

A Nodiagranm recebeu o JSON compacto e gerou os PNGs pela CLI. A rota sem a ferramenta exigiu que o agente escrevesse SVG completo, com formas, coordenadas, textos, atores e relações, e depois o rasterizasse localmente.

| Medida | Nodiagranm | SVG manual | Comparação |
| --- | ---: | ---: | --- |
| Uma passada com os artefatos corrigidos | 5.339 tokens | 17.855 tokens | Nodiagranm usa **70,10% menos** que SVG manual |
| Totais após uma rodada conservadora de correção dos oito PNGs | 9.787 tokens | 26.317 tokens | Nodiagranm usa **62,81% menos**; SVG manual usa 16.530 tokens a mais |
| Custo projetado de mais uma rodada integral | 4.687 tokens adicionais | 17.176 tokens adicionais | SVG manual custa 12.489 tokens a mais por rodada |

O teste registra uma rodada de retrabalho, sem considerar os caminhos visualmente equivalentes. O custo foi calculado como **reemissão integral** dos oito modelos ou SVGs, mais uma instrução de revisão por escopo e uma nova renderização por diagrama. Esse limite conservador cobra a mesma rodada nos dois caminhos e inclui a nova exportação. A rota direta continuou visualmente inferior após a rodada; não foi prolongada até igualar o acabamento da ferramenta.

As contagens são tokens do texto observável com `gpt-tokenizer` 4.1.2 (`o200k_base`), não uso faturado do Codex. A execução registrada usou Node 24.22.3, Nodiagranm 0.2.0 e Resvg 2.6.2; as versões aparecem também no JSON de resultados. A sessão não expõe o raciocínio interno nem o histórico integral das correções da primeira passada; por isso, a correção é apresentada como limite superior reproduzível, e não como contagem exata dos patches que o Codex teria emitido. PNGs e contabilização multimodal ficam fora.

## Evidência visual e rework observado

Foram renderizados e inspecionados 16 PNGs: oito por caminho. A ferramenta manteve melhor consistência visual entre notações, hierarquia de grupos, ícones reais do catálogo, proporções específicas para web/mobile/fila/banco, roteamento automático e legibilidade dos rótulos. O SVG manual ficou legível em uma rodada, mas continuou com menos acabamento e sem as marcas de tecnologia do catálogo.

| Caminho | Diagramas que precisaram de mudança | Evidências da revisão |
| --- | ---: | --- |
| JSON + Nodiagranm | 3 de 8 modelos, mais uma correção única do renderer | O caso de uso de mídia tinha conteúdo sem suporte no escopo; os fluxos de atividade precisaram refletir as decisões e a retentativa corretamente; o ciclo de retorno precisou de roteamento próprio para preservar a leitura vertical. |
| SVG manual + Resvg | 8 de 8 SVGs | Foram corrigidos falta/erro de associações, dependências e atores; um caso de uso que não existia no escopo; legendas cortadas; relações atravessando texto; rotas cruzadas e estilos inconsistentes. Depois dessa rodada a diferença de acabamento ainda era visível. |

A correção do renderer é manutenção única da implementação e não foi cobrada como custo recorrente de geração. O script de reprodução verifica também se as entradas SVG são fechadas e não carregam arquivos ou imagens externas.

## Renderização e tempo

Mediana de um processo novo por PNG, incluindo inicialização local e escrita do arquivo:

| Caminho | Mediana por PNG |
| --- | ---: |
| Nodiagranm (layout ELK, símbolos e PNG) | 670,71 ms |
| SVG manual (rasterização Resvg) | 385,22 ms |

A rasterização do SVG é mais rápida porque ela não calcula o layout. Esse número não inclui o tempo de autoria das formas, ajuste das coordenadas, inspeção ou correções do SVG; o benchmark não tem acesso ao tempo interno do modelo. Portanto, ele não mede o tempo total de trabalho. A contagem de fontes e a inspeção visual mostram o custo adicional da rota manual, mas não permitem atribuir segundos exatos ao raciocínio do Codex.

## Criação versus edição

O teste de criação inicial não mistura alterações incrementais. A edição tem um relatório próprio em [benchmark-tokens.md](benchmark-tokens.md), com alterações em hospedagem, agrupamento módulo/processo, atividade e casos de uso. Os quatro fluxos recomendados economizaram 65,37% em conjunto, e cada um superou 50%. Um cenário de estresse reproduziu `query --id lending --json` sem `--self` num grupo sintético ampliado a 13 membros, embora só alterasse seu status; nesse caso, a edição incremental custou 39,23% a mais que reconstruir o modelo. Esse resultado não estima o uso típico. `--self` é suficiente quando a alteração é apenas no grupo; a consulta contextual continua adequada quando a tarefa exige examinar membros ou relações.

Essa amostra não prova economia universal para qualquer diagrama, contexto, solicitação, revisão ou modelo. O método recomendado é usar `--self` em mudanças locais e medir o contexto ampliado quando uma alteração realmente envolver relações e dependências.

## Reproduzir

Com Node.js 24 e dependências já instaladas:

```powershell
npm.cmd run benchmark:generation
npm.cmd run benchmark:tokens
node --test tests/*.test.js
```

`benchmark:generation` escreve a contagem, hashes e dimensões dos PNGs em [benchmark-geracao-escopo.json](benchmark-geracao-escopo.json) e as imagens de trabalho em `work/benchmark-scope-generation/`. `benchmark:tokens` escreve [benchmark-tokens.json](benchmark-tokens.json). Ambos funcionam localmente; não chamam APIs.

## Falhas verificadas

O teste automatizado cobre falhas representativas das duas rotas. Um JSON inválido encerra a CLI Nodiagranm com código 2 e mensagem legível, sem criar PNG. Um SVG que tenta carregar uma imagem remota é recusado pelo rasterizador direto com código 1, antes de escrever o arquivo. Nenhuma tentativa de rede é feita.

```text
Nodiagranm: Erro: JSON inválido; confira aspas, vírgulas e codificação UTF-8 sem BOM.
SVG direto: Erro: SVG de benchmark não pode carregar recursos externos.
```
