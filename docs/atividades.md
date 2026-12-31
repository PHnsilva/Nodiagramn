# UML de atividades

Implementa a [issue #2](https://github.com/PHnsilva/Nodiagramn/issues/2), como subconjunto de [UML 2.5.1 da OMG](https://www.omg.org/spec/UML/2.5.1): ações e fluxo de controle, partições, decisões/merge, fork/join, início e fim da atividade. Não implementa object flows, pins, sinais, regiões de exceção, subatividades ou execução de tokens.

```json
{
  "version": 1,
  "diagram": "activity",
  "title": "Registrar solicitação",
  "nodes": [
    { "id": "start", "type": "initial" },
    { "id": "register", "type": "action", "name": "Registrar pedido" },
    { "id": "end", "type": "final" }
  ],
  "flows": [
    { "from": "start", "to": "register" },
    { "from": "register", "to": "end" }
  ]
}
```

| Campo | Regra |
| --- | --- |
| `version`, `diagram`, `title` | `1`, `activity`, título até 100 caracteres. |
| `summary`, `direction` | Resumo opcional até 300; vertical padrão ou horizontal. |
| `lanes` | Opcional, até 12 objetos `{id, name}`. Cada raia deve conter pelo menos um nó. Se fornecidas, todos os nós devem indicar `lane`. |
| `nodes` | De 3 a 80 objetos `{id, type, name?, lane?, icon?}`; ID único também entre raias. |
| `type` | `initial`, `final`, `action`, `decision`, `merge`, `fork`, `join`. |
| `name` | Obrigatório para ação e decisão, até 100; demais controles não recebem nome. Use `label` no fluxo para explicações. |
| `flows` | De 2 a 160 objetos `{from, to, guard?, label?}`; referências somente a nós. Textos opcionais até 100. |
| `guard` | Texto sem colchetes, exibido como `[texto]`. Cada saída de decisão exige guarda distinta. Não interpreta expressões. |

Um único início e ao menos um fim. Inicial tem zero entradas/uma saída; final tem uma ou mais entradas/zero saídas; ação tem uma ou mais entradas/uma saída; decisão tem uma entrada/duas ou mais saídas; merge e join têm duas ou mais entradas/uma saída; fork tem uma entrada/duas ou mais saídas, sem guardas. Use merge para alternativas e join para sincronizar caminhos paralelos.

Todos os nós precisam ser alcançáveis do início e ter caminho até um fim. Ciclos de retrabalho são permitidos; autorreferências e fluxos duplicados são rejeitados. Essa análise é estrutural: não prova exclusividade/completude de guardas, terminação de ciclos, ausência de deadlock nem correspondência entre fork e join. Um final encerra a atividade inteira, não apenas um ramo.

As raias são partições retangulares de responsabilidade, com cabeçalho e agrupamento automático; podem ter dimensões diferentes. Não há alinhamento manual ou grade de raias de largura uniforme. Exceções de negócio são caminhos explícitos com guardas, como a recusa do [exemplo de aprovação](../examples/atividades.json); não são exception handlers UML.

IDs usam letra inicial e até 64 caracteres alfanuméricos, `_` ou `-`. Campos desconhecidos, nomes vazios, controles e referências ausentes geram código 2. Limites de arquivo e imagem, códigos de saída e preservação do PNG são os mesmos do README. Fonte local seminegrita/negrita; cores suaves e símbolos UML sem logos de infraestrutura. Nenhuma dependência ou custo de serviço foi acrescentado.

## Apresentação configurável

```json
"presentation": { "theme": "expressive", "icons": true }
```

`expressive` é o padrão: cores por função e partição, com ícones locais. `classic` usa a apresentação UML sóbria, sem ícones por padrão. `icons: true/false` pode ser escolhido em qualquer tema. O campo opcional `icon` da ação escolhe `action`, `request`, `access`, `review`, `approve`, `reject`, `notify`, `audit`, `provision` ou `data`. Não há inferência a partir dos nomes; as cores decorativas acompanham o significado declarado do ícone. Texto, tipos e guardas continuam definindo a semântica. A região do ícone é reservada antes da quebra de texto. Os vetores são originais e incluídos no código, sem novas dependências.

Sem `direction`, atividades usa vertical. `direction: "horizontal"` continua disponível explicitamente, independentemente do tema. As opções de apresentação pertencem somente às notações UML; C4 mantém seu contrato e visual anteriores.

A tipografia UML usa Inter SemiBold, peso 600, com nomes em 18 unidades e rótulos em 14. As larguras são medidas no arquivo Inter real, com reserva para ícones; C4 preserva os pesos anteriores. `access` representa entrada/permissão, `request` um requerimento em documento e `review` uma inspeção genérica com lupa. Marcas de provedores não são inferidas de pedidos genéricos.

## Sistemas responsáveis e tecnologias explícitas

`systems` declara até 20 sistemas `{id, name, icon?, mark?, external?}`. `icon` aceita uma chave do catálogo local, descoberta com `nodiagranm catalog icons search TERMOS`; as seis chaves antigas continuam funcionando. `mark` usa 1–3 letras/números para uma marca textual própria, sem SVG arbitrário. Escolha um ou outro. A ação referencia `system` por ID; o nome e o logo/marca ficam em uma faixa reservada abaixo da ação. A ausência de sistema ou ícone não gera símbolo genérico automaticamente. `icon` na ação continua opcional para resultados como recusa. `presentation.icons: false` oculta as marcas, mas mantém os nomes dos sistemas. Microsoft Entra ID exige identificação por nome junto ao logo e seus termos específicos em third_party/. Os exemplos são sintéticos, sem inferir a tecnologia de sistemas reais.
