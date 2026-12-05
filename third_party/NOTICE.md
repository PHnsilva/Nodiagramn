# Componentes de terceiros

Nenhuma biblioteca de terceiros foi modificada. O pacote próprio permanece UNLICENSED; isso não altera os direitos e avisos dos componentes abaixo. O lockfile fixa as versões e integridades dos pacotes npm. O uso local não exige serviço pago, chave de API ou cota remota. Não foi criado pipeline, deploy ou infraestrutura.

| Componente | Uso e justificativa | Licença/avisos e código-fonte |
| --- | --- | --- |
| elkjs 0.12.2 | Layout em camadas, hierarquia e rotas ortogonais; evita implementar um motor de grafos. Não precisa do Graphviz. | [EPL-2.0 com alternativa secundária GPL conforme o aviso original](ELK-LICENSE.md); [fontes](https://github.com/kieler/elkjs). Aviso original: Copyright (c) 2017 Kiel University and others. |
| @resvg/resvg-js 2.6.2 e binário opcional da plataforma, mesma versão | Converte SVG interno em PNG localmente, com binário pré-compilado; dispensa navegador e compilador. | [MPL-2.0](RESVG-LICENSE.txt); [fontes da versão](https://github.com/thx/resvg-js/tree/v2.6.2). Preserve também os avisos que acompanham o pacote instalado. |
| Noto Sans Mono Regular | Fonte local com largura fixa e acentos; mantém medidas de texto sem consultar fontes do sistema. | [SIL OFL 1.1 e copyright integral](../assets/OFL.txt); [arquivo original](https://github.com/notofonts/noto-fonts/blob/main/hinted/ttf/NotoSansMono/NotoSansMono-Regular.ttf). Copyright 2018 The Noto Project Authors (github.com/googlei18n/noto-fonts). |

Os arquivos de licença em third_party/ e assets/ foram preservados integralmente. O SVG é produzido internamente com texto escapado, não recebe imagens externas e não é um formato de saída público deste MVP. O PNG pode incorporar o desenho da fonte conforme a OFL; a fonte em si continua sob OFL.

Fontes oficiais consultadas para instalação e comportamento: [Node LTS](https://nodejs.org/en/about/previous-releases), [Node e npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm/), [ELK Layered](https://eclipse.dev/elk/reference/algorithms/org-eclipse-elk-layered.html), [elkjs](https://github.com/kieler/elkjs), [resvg-js](https://github.com/thx/resvg-js). A instalação usa pacotes públicos gratuitos e a execução é inteiramente local; sem cobrança por diagrama.
