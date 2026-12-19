# Validação do catálogo tecnológico

Revisão da [issue #45](https://github.com/PHnsilva/Nodiagramn/issues/45) no [PR #46](https://github.com/PHnsilva/Nodiagramn/pull/46). O código e os exemplos originais seguem a [LPC 1.0](../LICENSE). Os exemplos são sintéticos.

## Cobertura

- 212 fichas em 15 famílias, com 164 associações visuais e 48 fichas sem marca específica.
- 2.125 IDs visuais, sendo 640 Devicon, 763 AWS Architecture Icons, 721 Azure V25 e 1 Microsoft Entra ID. O checkout contém 2.126 SVGs, aproximadamente 6,97 MB.
- Foram acrescentadas fichas para Amazon FSx e EBS, Azure Files e Managed Disks, Google Cloud Filestore e Persistent Disk. Os vínculos visuais distinguem marcas de produto, família e fornecedor.
- Os papéis explícitos distinguem grades, arquivos compartilhados, blocos, objetos, rede, segurança, fluxos e distribuição de eventos. A ficha sugere uma forma. A função efetiva precisa ser declarada no modelo.
- O catálogo continua local e não acrescenta dependências de execução. A busca é lexical e limitada. A escolha arquitetural exige análise do contexto, da versão, dos requisitos e dos custos.

## Marcas e fontes

Os termos e avisos dos ativos empacotados estão em [icon-sources.json](../data/icon-sources.json), [SOURCE.txt](../assets/icons/SOURCE.txt) e [third_party](../third_party/NOTICE.md). As marcas continuam sujeitas às regras de seus titulares.

A [biblioteca Google Cloud](https://cloud.google.com/icons) disponibiliza ícones para diagramas. A [orientação de marcas Google](https://about.google/brand-resource-center/guidance/) e a [política Cloudflare](https://www.cloudflare.com/trademark/) exigem atenção ao contexto de uso. A política Cloudflare exige autorização escrita para logos fora das exceções indicadas. O projeto não redistribui novos pacotes desses fornecedores. O recurso [de ícones locais](tecnologias.md#icones-locais-autorizados) permite associar um ativo autorizado a uma ficha e usá-lo em C4 ou UML.

Em 2026-12-17, foram testados 19 SVGs do [pacote oficial de produtos Google Cloud](https://services.google.com/fh/files/misc/core-products-icons.zip) em diretório de trabalho ignorado pelo Git. Todos foram aceitos. A comparação em 128 px apresentou os mesmos pixels antes e depois da expansão das classes de pintura. O pacote não foi incluído no repositório. A revisão e a permissão de uso continuam sob responsabilidade de quem fornece o manifesto.

## Auditoria de links

O comando local `node scripts/audit-catalog-links.mjs` verifica os campos e a estrutura HTTPS. Com `--online`, o script consulta apenas os endereços públicos e grava o relatório em `work/catalog-link-audit.json`.

Na primeira rodada, 23 endereços responderam 404. Foram corrigidos os caminhos de licenças e preços, com remoção de duas referências de preço sem página específica verificada. A rodada final encontrou 455 URLs únicas, 420 respostas bem-sucedidas e 35 resultados inconclusivos por bloqueio, limite ou tempo de resposta. Não houve erro estrutural. Uma resposta HTTP não confirma o conteúdo, o preço, o contrato ou a disponibilidade regional. A página de licenciamento Elastic e algumas páginas de preços Azure também foram consultadas na documentação oficial.

## Inspeção visual

Os exemplos [rede, arquivos e grade](../examples/cenarios/rede-arquivos-grade.png) e [bloco, arquivos e objetos](../examples/cenarios/armazenamento-tipos.png) demonstram as formas e os rótulos. A inspeção identificou uma linha do contorno de armazenamento próxima ao título. A linha foi movida para a faixa superior e há regressão automatizada.

O exemplo de rede, arquivos e grade também usa `direction: auto`, resultando em 1.031 × 2.511 px. A forma horizontal permanece disponível no modelo. O cenário [Cloudflare com AWS](../examples/cenarios/cloudflare-aws-edge.png) usa `direction: auto`. A imagem resultante tem 975 × 4.511 px. A orientação horizontal anterior tinha cerca de 5.500 px de largura. A alternativa melhora a leitura na largura do PR e produz uma imagem mais alta. A orientação horizontal continua sendo o padrão. Para grafos ainda extensos, a divisão por escopo pode ser necessária.

## Verificação e desempenho

Os testes e o benchmark da revisão estão registrados em [validacao.md](validacao.md). O benchmark executa processos novos, bloqueia as APIs de rede do Node e mede tempo, memória, tamanho e repetibilidade. As medições locais não representam garantia de desempenho ou de economia de tokens.
