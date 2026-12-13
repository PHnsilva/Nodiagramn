# Validação do catálogo tecnológico

Implementação associada à [issue #43](https://github.com/PHnsilva/Nodiagramn/issues/43). Este relatório registra apenas verificações realizadas na branch de trabalho; não representa merge ou release.

## Conteúdo verificado

- 175 fichas de orientação em 15 categorias. 126 fichas têm associação explícita a um logo; 49 permanecem sem marca específica para evitar associações imprecisas.
- 2.125 IDs no índice visual: 640 Devicon (639 originais mais a chave de compatibilidade `vue`), 763 AWS Architecture Icons, 721 Azure V25 e 1 Microsoft Entra ID.
- 2.126 arquivos SVG no checkout, total de 6.968.408 bytes. Busca e renderização não carregam todos os SVGs; a renderização lê apenas os IDs declarados.
- `npm pack --dry-run --json`: 2.261 arquivos, 7.140.409 bytes empacotados e 14.593.856 bytes descompactados. O pacote segue `private: true` e não foi publicado. Nenhuma dependência de runtime foi adicionada.
- O escopo visual é deliberadamente separado das fichas. O ícone não associado não gera descrição nem recomendação. A marca Google Cloud disponível é genérica do Devicon; não foi incluído pacote de logos de produtos Google Cloud.

## Testes automatizados

Ambiente: Windows 10.0.26300 x64, Node v24.22.3.

```powershell
node --test tests/*.test.js
```

Resultado: **160 testes aprovados, zero falhas**. A suíte verifica quantidade/categorias, referências para chaves e arquivos, limite de tamanho, consultas determinísticas limitadas a 8 por padrão e no máximo 20, filtros e erros. Também confirma que detalhes de ficha e ícone são distintos, que as seis chaves antigas mantêm seus nomes e que logos Devicon, Azure e AWS são incorporados à renderização a partir de arquivos locais. A guarda bloqueia APIs de rede do Node durante os cenários cobertos; ela não substitui um firewall do sistema.

Os 22 modelos JSON de exemplo foram renderizados novamente com `--no-config`, incluindo as imagens C4, UML e o novo exemplo do catálogo. A suíte também renderiza exemplos e confere geometria, limites, relações e repetibilidade dos PNGs.

## Inspeção visual

Foram examinados em resolução original os exemplos [simples](../examples/simples.png), [denso](../examples/denso.png) e [catalogo-tecnologias](../examples/catalogo-tecnologias.png). Não observei logos cobrindo textos, corte de conteúdo ou falha de proporção entre web, fila, banco e componentes de hospedagem. O exemplo novo mostra Vue.js, .NET, Azure, Azure Service Bus, Azure SQL Database e Redis com seus nomes; sua fila e banco mantêm formas semânticas próprias.

O PNG do catálogo mede 3.699 × 1.182 px (237.979 B), o denso 2.766 × 1.832 px (304.345 B) e o simples 558 × 809 px (43.526 B). A imagem do catálogo é ampla e a CLI avisa para abrir PNGs acima de 1.350 unidades na resolução original; a miniatura de um PR não permite ler todos os detalhes. Essa limitação deve ser considerada ao escolher a quantidade de elementos.

## Desempenho de renderização

Comando executado: `node scripts/benchmark.js simples denso catalogo-tecnologias`. Cinco processos novos por modelo, incluindo importação, layout, rasterização e gravação; APIs de rede do Node bloqueadas. Windows 10.0.26300, Node v24.22.3, Intel Core i3-10100F, 8 processadores lógicos e 15,86 GiB de RAM.

| Exemplo | Entrada | Mediana | Pico RSS | PNG |
| --- | ---: | ---: | ---: | ---: |
| Simples | 348 B | 450 ms | 119,4 MiB | 43.526 B · 558 × 809 |
| Denso | 5.144 B | 791 ms | 166,0 MiB | 304.345 B · 2.766 × 1.832 |
| Catálogo | 2.852 B | 702 ms | 159,6 MiB | 237.979 B · 3.699 × 1.182 |

Os cinco PNGs de cada caso tiveram hashes iguais. O resultado mede esta máquina e estes três exemplos; não é SLA nem demonstra economia universal de tokens. O índice de busca usa correspondência textual determinística, não busca semântica nem modelo SLM.

## Limites

As fichas são orientação editorial por família, não recomendação feita com base em um sistema específico. Não há benchmark comparativo dos produtos, cálculo de preço ou verificação automática de links. Confirmar versão, licença, termos, quotas e preços nas fontes oficiais antes de uma decisão.

A coleção é extensa, mas não contém todas as tecnologias existentes nem um logo correto para cada uma. Atualizações devem preservar os SVGs e termos originais, substituir apenas fontes fixadas após nova revisão e manter marcas sem associação precisa como visuais não recomendados. Em particular, uma fila, banco, cache ou data grid isolados não provam o uso de arquitetura space-based; validar o fluxo, o processamento, a distribuição do estado, a consistência e o comportamento de falha.
