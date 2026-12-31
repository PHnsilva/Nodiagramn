# Catálogo offline de tecnologias

O catálogo serve a dois usos: consulta técnica durante a definição de uma arquitetura e seleção explícita de símbolos nos diagramas. Ele não escolhe uma arquitetura nem deduz tecnologias de um texto. A análise de contexto, requisitos, evidências, compatibilidade e riscos continua com a pessoa ou agente responsável.

## O que contém

Esta revisão contém 225 fichas em 16 famílias e 2.134 IDs visuais indexados. 168 fichas associam um logo, 9 fichas de jogos usam símbolo funcional e 48 mantêm `iconKey: null` por falta de correspondência suficientemente precisa. O checkout inclui 2.135 arquivos SVG e aproximadamente 6,97 MB de vetores. A consulta e a renderização são locais, sem SLM, API, busca remota ou nova dependência de execução. A [issue #45](https://github.com/PHnsilva/Nodiagramn/issues/45) inclui serviços AWS, Azure, Google Cloud e Cloudflare, além de armazenamento em arquivos e bloco.

As fichas fornecem descrição, quando considerar a tecnologia, encaixe geral da família, limitações, fatores que afetam custo e links para documentação, preço ou termos. Os encaixes são orientações amplas: por exemplo, a ficha de banco relacional descreve características da família, sem provar que uma tecnologia é adequada a um sistema específico. Os fatores de custo não são estimativas nem preços. Confirme recursos, versões, regiões, contratos, licenças, quotas e preços atuais nos sites oficiais.

As famílias de decisão são:

- Bancos relacionais; documentos, colunas e chave-valor; cache e coordenação em memória.
- Busca e analytics; séries temporais, grafos e vetores.
- Filas, eventos e streaming; nuvem, computação e armazenamento.
- Frontend web e mobile; backend, linguagens e frameworks.
- Identidade, segurança e segredos; API, rede, gateway e service mesh.
- Containers, infraestrutura como código e CI/CD; dados, ETL, BI e integração.
- Observabilidade e monitoramento; IA, ML, modelos e plataformas.

A biblioteca de ícones é independente das fichas. Um ícone pode existir sem orientação técnica revisada; nesses casos, ele identifica visualmente apenas um produto ou marca. A presença de Cassandra, Redis, Kafka, Ignite, Hazelcast ou outro componente distribuído não basta para afirmar que o sistema usa arquitetura space-based. Verifique o padrão de processamento, a distribuição do estado, o particionamento, a replicação, a consistência, a escala e o comportamento de falha.

## Consulta

PowerShell, a partir do checkout:

```powershell
node .\bin\nodiagranm.js catalog search "banco distribuído" --kind decisions --json
node .\bin\nodiagranm.js catalog show cassandra --json
node .\bin\nodiagranm.js catalog icons search "Azure Service Bus" --json
node .\bin\nodiagranm.js catalog icons show azure-service-azure-service-bus --json
node .\bin\nodiagranm.js catalog categories --json
node .\bin\nodiagranm.js catalog icons categories --json
```

`catalog search` procura fichas de decisão; `--kind icons` procura símbolos; `--kind all` combina as duas classes. `catalog icons search` limita a busca à biblioteca visual. `show` apresenta uma ficha ou a origem e os termos de um ícone. `categories` lista contagens. Todas as buscas são determinísticas, retornam no máximo 8 itens por padrão e aceitam `--limit` de 1 a 20. `--category` filtra pela chave devolvida por `categories` e `--json` facilita consumo por agentes. O modo padrão de decisão é compacto; `--details` acrescenta critérios de uso, limitações, custos e links oficiais sem aumentar o limite de resultados. `show` continua sendo a forma de obter uma ficha individual completa. O comando não serializa o catálogo inteiro em uma busca normal.

Na busca por decisão, `iconKey` é a chave selecionável pelo diagrama, `iconScope` informa se é marca do produto, do fornecedor ou de uma família tecnológica, ou identifica um símbolo funcional, e `diagramRole` descreve a forma semântica sugerida quando aplicável. Os papéis de implantação incluem `cache` e `storage`; fichas com `diagramRole: null` usam forma genérica. A escolha deve ser comparada com o modelo real e declarada explicitamente. Para PNG C4, use a chave em `icons` e informe a tecnologia em texto; para UML, use `systems[].icon` e mantenha nome do sistema. Não inferir logo de `technology`, `name`, finalidade ou relações. As seis chaves antigas `azure`, `vue`, `rabbitmq`, `postgresql`, `ionic` e `capacitor` permanecem válidas.

## Conteúdo visual e proveniência

Os arquivos originais são copiados sem alteração e acompanhados pelo manifesto [data/icon-sources.json](../data/icon-sources.json) e por [assets/icons/SOURCE.txt](../assets/icons/SOURCE.txt). O teste automatizado confere os arquivos, referências, quantidades e limite de tamanho do conjunto SVG.

| Fonte | Revisão e cobertura | Termos aplicáveis |
| --- | --- | --- |
| Devicon | Commit fixo `32fe1d3b3f36ad11f90ab94f7db59738139c2bf6`; mais de 600 marcas de ferramentas e linguagens. | MIT e copyright em [DEVICON-LICENSE.txt](../third_party/DEVICON-LICENSE.txt). Também siga a política de marcas descrita na [fonte](https://github.com/devicons/devicon#license). |
| AWS Architecture Icons | Pacote oficial datado de 2026-07-31 com serviços, categorias e recursos. | Não se declara MIT para este pacote. Use segundo os [termos oficiais de ícones de arquitetura](https://aws.amazon.com/architecture/icons/), preserve os logos e não implique endosso. URL e revisão estão no manifesto. |
| Azure Public Service Icons | Pacote oficial V25 de serviços Azure. | Termos e FAQ originais em [AZURE-ICON-TERMS.pdf](../third_party/AZURE-ICON-TERMS.pdf) e [AZURE-ICON-FAQ.pdf](../third_party/AZURE-ICON-FAQ.pdf). Preserve proporções, não altere as marcas e mantenha o nome do produto conforme a documentação oficial. |
| Microsoft Entra ID | Ícone oficial pré-existente, versão indicada como 2023-10. | Não está sob MIT do Devicon. Preserve [MICROSOFT-ICON-TERMS.docx](../third_party/MICROSOFT-ICON-TERMS.docx) e a [proveniência e hashes](../assets/icons/ENTRA-SOURCE.json); mantenha “Microsoft Entra ID” junto à marca. |

O catálogo não redistribui os pacotes oficiais de serviços Google Cloud ou Cloudflare. As fichas usam a marca genérica do fornecedor, marcada com `iconScope: "vendor"`. O símbolo Azure de Blob Storage representa a família Storage. Formas próprias distinguem EFS e arquivos compartilhados, rede, segurança, grades de dados, fluxos e distribuição de eventos. Marcas e ícones identificam tecnologias declaradas sem indicar parceria ou endosso.

Os papéis visuais são mais restritos que as categorias do catálogo. Aerospike usa a forma de banco. Hazelcast e Apache Ignite sugerem `data-grid` quando o componente exerce essa função. EFS, FSx, Azure Files e Filestore sugerem `filesystem`. EBS, discos gerenciados Azure e Persistent Disk sugerem `block-storage`. DNS e balanceadores sugerem `network`, e WAF sugere `security`. Kafka, Kinesis e Event Hubs sugerem `event-stream`, enquanto SNS, Pub/Sub e EventBridge sugerem `pubsub`. Descreva a função real no diagrama, especialmente para serviços que oferecem mais de uma modalidade. Durable Objects e Workers KV permanecem genéricos. 48 fichas anteriores não têm ícone associado e 9 fichas de jogos usam símbolos funcionais.

## Ícones locais autorizados

O pacote oficial de [ícones Google Cloud](https://cloud.google.com/icons) é disponibilizado para diagramas, com orientações adicionais na [política de marcas Google](https://about.google/brand-resource-center/guidance/). A [política Cloudflare](https://www.cloudflare.com/trademark/) exige autorização escrita para os logos fora das exceções descritas. Confira a permissão aplicável antes de usar ou redistribuir qualquer marca. O manifesto registra a procedência declarada pelo usuário e não concede direitos.

Crie uma pasta local com o manifesto e os SVGs autorizados. Exemplo de manifesto para um ícone obtido da fonte indicada

```json
{
  "version": 1,
  "icons": [{
    "id": "local-cloud-sql",
    "name": "Cloud SQL",
    "file": "cloud-sql.svg",
    "cardId": "cloud-sql",
    "scope": "product",
    "sourceUrl": "https://cloud.google.com/icons",
    "termsUrl": "https://about.google/brand-resource-center/guidance/",
    "notice": "Registre aqui os avisos e a autorização aplicáveis."
  }]
}
```

`cardId` e `scope` são opcionais e devem aparecer juntos. A ficha vinculada passa a apresentar o ícone local nesta execução. `scope` aceita `product`, `family` ou `vendor`. Use o ID retornado em `icons` ou `systems[].icon` e passe o mesmo manifesto em cada execução, inclusive na edição incremental.

```powershell
node .\bin\nodiagranm.js --icon-pack .\meus-icones\manifesto.json catalog show cloud-sql --json
node .\bin\nodiagranm.js --icon-pack .\meus-icones\manifesto.json .\entrada.json -o .\saida.png
```

O manifesto aceita até 100 ícones e 256 KiB. Cada SVG deve ficar dentro da pasta do manifesto, ter até 128 KiB, conter `viewBox` e usar formas vetoriais, gradientes e referências internas. Classes CSS simples de pintura são convertidas em atributos na memória. Scripts, seletores CSS complexos, imagens externas, entidades XML e caminhos fora da pasta são rejeitados. SVGs com recursos não suportados exigem preparação local conforme os termos da marca. Os arquivos não são copiados, enviados ou alterados pela CLI.

## Auditoria de links

```powershell
node .\scripts\audit-catalog-links.mjs
node .\scripts\audit-catalog-links.mjs --online
```

O primeiro comando verifica a estrutura local. O segundo é uma ferramenta de manutenção optativa que consulta os endereços públicos e grava o resultado em `work/catalog-link-audit.json`. Respostas 401, 403, 429 e falhas de rede são inconclusivas. A resposta HTTP não valida conteúdo, preços, licenças ou disponibilidade regional. A CLI de diagramas continua offline.

## Manutenção

Antes de acrescentar uma ficha, leia fontes oficiais do produto e registre descrição, critérios de uso, limites, fatores de custo e termos corretos. Não publique preços estáticos. Diferencie software, serviço gerenciado e marca; termos e licenças podem variar por edição e versão. Se não houver marca específica com permissão clara, mantenha a ausência de logo ou use um símbolo funcional identificado como tal. Não atribua ao fornecedor um símbolo genérico. Não classifique um ícone visual como orientação arquitetural.

Os arquivos de importação ficam no checkout de desenvolvimento em `work/catalog-source/`, fora do conteúdo público. A reprodução do índice usa `node scripts/import-icon-catalog.mjs` quando as mesmas fontes fixadas estão staged nesse diretório. O script remove e recria somente as subpastas geradas do catálogo e copia os originais. Não execute sem as fontes completas disponíveis.

## Revisão de arquitetura de referência

O contrato usa a base adaptável do [Triangulum](https://github.com/PHnsilva/Triangulum), consultada em README, AGENTS.md e documentos de arquitetura/diagramas para orientar entradas declarativas, exemplos genéricos, proveniência e decisões verificáveis. O Nodiagranm mantém sua CLI offline, os contratos e os limites de uso de marca; não copia o catálogo como substituto de análise específica.

## Engenharia de jogos

As 13 fichas de jogos distinguem carregadores, APIs, plugins de build, bibliotecas de animação, editores, motores e formatos. Blockbench e glTF usam marcas do Simple Icons; Blender e Godot usam o Devicon. Os demais usam símbolos funcionais próprios, identificados por `iconScope: "semantic"`. A presença do símbolo não indica uma marca oficial. As versões, licenças de ativos e compatibilidade entre ferramentas precisam de validação independente. Consulte [a validação](validacao-catalogo-jogos.md).
