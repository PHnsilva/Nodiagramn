# Validação do catálogo tecnológico

Implementação da [issue #45](https://github.com/PHnsilva/Nodiagramn/issues/45), na branch `feat/catalog-cloud-roles-45`. Este relatório descreve a revisão local; não significa merge, release ou decisão de licença para o código próprio.

## Cobertura e peso

- 206 fichas de orientação em 15 famílias; 158 associam um ícone e 48 ficam sem marca específica para evitar associação imprecisa.
- 2.125 IDs visuais: 640 Devicon, 763 AWS Architecture Icons, 721 Azure V25 e 1 Microsoft Entra ID. O checkout mantém 2.126 SVGs, aproximadamente 6,97 MB.
- A issue acrescenta 31 fichas: 8 AWS, 7 Azure, 8 Google Cloud e 8 Cloudflare. Não adiciona arquivos SVG, pacote visual ou dependência de runtime. O papel `cache` não classifica mais Redis como banco; `storage` diferencia armazenamento de objetos de banco e hospedagem.
- `npm pack --dry-run --json` mediu 2.294 entradas, aproximadamente 8,13 MB compactados e 15,87 MB descompactados. A medição inclui os exemplos PNG do checkout; os quatro cenários novos acrescentam imagens de demonstração. O pacote está `private: true` e não foi publicado.

As formas dedicadas representam banco, fila, cache em memória e armazenamento de objetos. Instâncias e dependências externas aceitam `cache` e `storage`; nós de implantação mantêm seu contrato anterior. Serviços de rede, segurança, DNS, data grid e armazenamento de arquivos compartilhados usam forma genérica até existir uma silhueta que comunique seu significado sem confundir com outro papel.

## Testes e links

Ambiente: Windows x64 10.0.26300, Node v24.22.3. Comando executado conforme o README e as instruções locais:

```powershell
npm.cmd test
```

Resultado: **171 testes aprovados, zero falhas** na suíte completa, mais as regressões focadas de busca detalhada e papéis corretos do exemplo. Os testes cobrem mínimo de fichas e famílias, IDs e arquivos dos ícones, papéis de banco/fila/cache/armazenamento, busca compacta versus `--details`, custos/links, modelos sem inferência de ícone e renderização offline dos exemplos. A biblioteca visual preserva suas fontes e avisos; nenhum ativo original foi alterado.

Em 2026-12-13, verifiquei por HTTP HEAD as 31 páginas de documentação oficial das fichas novas; todas responderam 200. A auditoria apontou uma URL antiga de Google Cloud Armor e uma URL de preços desativada para Memorystore; ambas foram substituídas. Essa checagem foi pontual: não prova o conteúdo completo das páginas nem monitora alterações futuras de documentação, preços, termos ou disponibilidade regional.

## Inspeção visual e desempenho

Os 26 modelos JSON em `examples/` foram renderizados com `--no-config`, sem falhas. Inspecionei em resolução original os exemplos simples, denso e de catálogo, além dos quatro cenários novos:

| Cenário | Conteúdo revisado | PNG | Mediana | Pico RSS |
| --- | --- | ---: | ---: | ---: |
| [Cache-Aside com Redis](../examples/cenarios/cache-aside-redis.png) | Redis como cache; PostgreSQL como fonte de verdade; leitura em hit, miss e preenchimento com TTL | 2.675 × 1.410 · 224.183 B | 1.059 ms | 157,2 MiB |
| [Cassandra e eventos](../examples/cenarios/cassandra-streaming.png) | Kinesis desacopla ingestão e consumo; Cassandra autogerenciado em compute AWS, sem alegação de oferta gerenciada | 3.183 × 1.265 · 231.943 B | 1.354 ms | 184,7 MiB |
| [Azure Blob Storage](../examples/cenarios/azure-blob-storage.png) | Armazenamento de objetos separado do banco relacional de metadados; símbolo declarado como família Azure Storage | 2.546 × 1.566 · 245.482 B | 1.074 ms | 189,0 MiB |
| [Cloudflare e AWS](../examples/cenarios/cloudflare-aws-edge.png) | DNS fora do caminho HTTP; borda Cloudflare e serviços AWS exibidos em ambientes distintos | 5.504 × 1.437 · 381.357 B | 1.192 ms | 190,3 MiB |

Os quatro exemplos não exibiram texto cortado, logo cobrindo conteúdo ou forma que contradissesse o papel declarado. Os cinco hashes PNG de cada cenário foram iguais. O benchmark executou cinco processos novos por modelo, com guarda de rede das APIs do Node; tempos incluem importação, layout, rasterização e gravação. Hardware e métricas detalhadas estão no resultado local em `work/benchmark/results.json`, que não é publicado.

Limitação observada: o exemplo misto Cloudflare/AWS tem 5.504 px de largura. A miniatura de um PR reduz bastante a legibilidade; para revisão detalhada é preciso abrir o PNG original. O layout continua automático e a CLI avisa sobre diagramas amplos, mas ainda não garante que qualquer grafo seja legível em uma miniatura de PR.

## Limitações identificadas e próximos incrementos

1. **Logos incompletos por fornecedor:** o índice atual tem logos oficiais de AWS e Azure, mas não um pacote de ícones de produto Google Cloud nem Cloudflare. Para essas fichas, a marca genérica do fornecedor é indicada como tal; não deve ser apresentada como logo de serviço. Blob Storage usa ícone Azure da família Storage.
2. **Formas semânticas ainda parciais:** faltam silhuetas específicas para data grid, filesystem compartilhado, rede/balanceador, DNS e segurança. O trabalho desta issue reduz a confusão entre cache, banco e object storage, mas não tenta representar todos os serviços como formas especializadas.
3. **Busca não é recomendação:** a busca é local, determinística e lexical, limita resultados a 8 por padrão/20 no máximo e não reconhece equivalências de arquitetura, adequação ao escopo, compatibilidade ou versões. A pessoa/agente precisa consultar fontes e declarar a tecnologia e o papel no modelo.
4. **Cobertura curada, não exaustiva:** as 206 fichas abrangem famílias comuns, mas não há uma medição independente de popularidade empresarial nem promessa de catálogo completo. Esta ampliação prioriza serviços relacionados aos cenários pedidos e quatro provedores; novas famílias devem ter seleção e evidência específicas.
5. **Dados de custo/licença envelhecem:** cada ficha guarda fatores e links, não valores, cotação, elegibilidade de tier ou estado de licença em tempo real. Confirmar termos, preço, região, quota e compatibilidade nas páginas atuais antes de decidir.
6. **Links só têm verificação pontual:** esta rodada verificou as páginas de documentação das 31 fichas novas, não monitorou o universo de links das 206 fichas. Falta um verificador periódico opcional que seja explicitamente separado da CLI offline.
7. **Escala visual:** diagramas com muitos elementos ou fornecedores podem ultrapassar a largura confortável de revisão no PR. O renderer não deve esconder detalhes nem reduzir tipografia automaticamente; agrupamento, recorte ou orientação podem exigir outra revisão do escopo.

A base de ícones permanece modular e local; ampliar orientação arquitetural não exige baixar milhares de logos nem carregar o índice visual inteiro no prompt. As próximas ampliações devem primeiro fechar lacunas demonstradas nos escopos e manter a busca compacta, os papéis explícitos, a proveniência e o funcionamento offline.
