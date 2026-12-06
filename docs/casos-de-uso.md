# UML de casos de uso

Implementa a [issue #3](https://github.com/PHnsilva/Nodiagranm/issues/3), como subconjunto de [UML 2.5.1 da OMG](https://www.omg.org/spec/UML/2.5.1). Mostra atores externos, um limite do sistema, casos em elipses, associações e dependências include/extend. Não implementa generalização, pontos de extensão nomeados, narrativas textuais de UC ou ordem de execução.

```json
{
  "version": 1,
  "diagram": "usecase",
  "title": "Acesso ao portal",
  "system": "Portal de acesso",
  "actors": [{ "id": "person", "name": "Solicitante" }],
  "useCases": [{ "id": "request", "name": "Solicitar acesso" }],
  "relationships": [{ "from": "person", "to": "request", "type": "association" }]
}
```

| Campo | Regra |
| --- | --- |
| `version`, `diagram`, `title` | `1`, `usecase`, título até 100 caracteres. |
| `system` | Nome de um único sistema, até 100 caracteres; os atores ficam fora da borda. |
| `summary`, `direction` | Resumo opcional até 300; horizontal padrão ou vertical. |
| `actors` | De 1 a 20 objetos `{id, name}`; nomes até 100. Um ator representa um papel, inclusive sistema externo. |
| `useCases` | De 1 a 60 objetos `{id, name}`; nomes até 100. |
| `relationships` | De 1 a 160 objetos `{from, to, type, condition?}`. |
| `association` | Liga ator e caso de uso, em qualquer ordem na entrada; sem direção, seta ou condição. |
| `include` | `from` é o caso que inclui; `to`, o comportamento incluído obrigatório. Tracejado com seta aberta para `to` e `«include»`. |
| `extend` | `from` é o comportamento que estende; `to`, o caso base. Tracejado com seta aberta para `to` e `«extend»`. |
| `condition` | Somente em extend, opcional, até 100 caracteres sem colchetes. Exibida como `[condição]`; não avaliada. |

IDs únicos entre atores e casos, letra inicial, até 64 caracteres alfanuméricos, `_` ou `-`. Todo elemento deve participar de alguma relação. Referências ausentes, autorrelações, ciclos de include e duplicatas são rejeitados. Associações invertidas contam como duplicatas. Include/extend só aceitam casos de uso nas duas extremidades. Campos extras, SVG, caminhos ou coordenadas não são aceitos.

A CLI não infere include/extend de verbos nem converte alternativas de aprovação/recusa em dependências: no [exemplo](../examples/casos-de-uso.json), ambas são objetivos associados ao Revisor e incluem notificação. Informar justificativa estende Solicitar acesso sob condição declarada. A ordem das etapas pertence ao [diagrama de atividades](../examples/atividades.json).

A escolha e a correção semântica das relações permanecem com o autor. Não há interpretação de condições ou prova de cobertura de requisitos. O modelo pode representar recortes independentes do mesmo sistema; a validação exige participação em relações, sem impor um único componente conectado. Limites de arquivo/imagem, saída PNG atômica e códigos de erro seguem o README. Nenhuma dependência, serviço ou custo adicional.
