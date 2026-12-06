# Agrupamentos explícitos — issue #34

O autor escolhe a dimensão da visão; a ferramenta não deduz arquitetura pelo número de serviços.

A [configuração global por finalidade](finalidades.md) recomenda estratégias, mantém alternativas e permite selecionar recortes declarados no modelo. O contrato `groups` abaixo permanece válido para uma divisão fixa.

| Pergunta | Escolha recomendada |
| --- | --- |
| Quais objetivos o sistema oferece? | Casos de uso por processo de negócio ou capacidade. |
| Como um monólito está organizado funcionalmente? | Casos de uso por módulo. Estrutura interna detalhada pede uma visão de componentes. |
| Quem executa cada ação e em que etapa? | Atividades com grupos de processo/etapa e raias independentes de responsabilidade. |
| Onde as aplicações rodam? | Implantação com nós reais e agrupamentos lógicos complementares. |
| Como serviços colaboram para um resultado? | Processo de negócio como recorte, preservando os serviços e relações reais. |

A escolha depende da pergunta e do público. Processo de negócio não é processo em execução. Front-end/back-end são camadas. Não há regra universal baseada na quantidade de serviços, nem quantidade obrigatória de diagramas.

Fontes: [C4 implantação](https://c4model.com/diagrams/deployment), [componentes](https://c4model.com/diagrams/component), [visão dinâmica](https://c4model.com/diagrams/dynamic), [UML 2.5.1](https://www.omg.org/spec/UML/2.5.1) e [partições de atividades](https://sparxsystems.com/enterprise_architect_user_guide/17.1/modeling_languages/activitypartition.html). A decisão de projeto é oferecer flexibilidade com significado explícito, sem ambiguidade de limites físicos.

## Contrato

`groups` é opcional, com até 12 objetos `{id, name, kind, label?, description?, status?}`. Elementos referenciam `group` por ID. IDs são únicos entre grupos e demais elementos. Grupos vazios, referências ausentes e coordenadas são rejeitados.

Tipos: `business-process`, `runtime-process`, `module`, `capability`, `layer`, `system`, `stage` e `custom`. O tipo aparece no PNG. Custom exige `label` explícito até 40 caracteres. Nome até 80; descrição opcional até 120. Status opcional: `publicado`, `pendente` ou `proposto`, sempre em texto.

Uma associação primária por elemento; itens sem grupo são permitidos. Não há grupos sobrepostos ou hierarquia de grupos nesta entrega. Elementos compartilhados não devem ser duplicados silenciosamente: escolha grupo comum ou outro recorte.

- Casos de uso: `useCases[].group`. Blocos dentro do sistema, com título/tipo e cor suave. Atores permanecem fora; a coluna não representa execução.
- Atividades: `nodes[].group`. Blocos externos agrupam etapas/processos; raias internas identificam responsáveis. Raias que cruzam grupos aparecem por segmento, com o mesmo nome. Controles e fluxo são preservados.
- Implantação: `instances[].group`. Borda tracejada e texto identificam agrupamento lógico. Se atravessa hosts, seu nome se repete dentro de cada host; o parent físico não muda. Módulos de um monólito não viram containers executáveis fictícios; esta notação não decompõe o código interno de uma instância.

## Execução

```powershell
node bin/nodiagranm.js examples/casos-de-uso-modulos.json
node bin/nodiagranm.js examples/casos-de-uso-processos.json
node bin/nodiagranm.js examples/atividades-agrupadas.json
node bin/nodiagranm.js examples/implantacao-agrupada.json
node --test tests/*.test.js
node scripts/benchmark.js atividades-agrupadas casos-de-uso-modulos casos-de-uso-processos implantacao-agrupada
```

Os exemplos são sintéticos. A referência visual corporativa não foi copiada. Sistemas responsáveis e logos são declarações separadas dos grupos: um processo pode passar por vários sistemas. Validação estrutural não prova fatos; o autor confere evidências e legibilidade. Grafos extensos ainda podem exigir divisão por escopo.
