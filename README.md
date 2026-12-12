# Nodiagranm

> **Licença:** [Licença Proprietária de Consulta (LPC) 1.0](LICENSE). Quer usar, adaptar ou integrar esta ferramenta? Envie uma breve descrição para [PHnsilva1@gmail.com](mailto:PHnsilva1@gmail.com) e aguarde autorização expressa por escrito antes de começar. Consulte [LICENSE](LICENSE) para os termos completos.
CLI local que transforma uma descrição JSON concisa em **PNG de C4 de implantação**, com grupos aninhados, cartões, setas ortogonais rotuladas e status opcional. Versão de desenvolvimento **0.1.0**, sem release publicada.

O agente fornece os elementos e confere os fatos; o Nodiagranm calcula o layout e gera a imagem. A renderização funciona **offline depois da instalação**, sem conta, servidor, navegador ou integração com os sistemas ilustrados.

<img src="examples/implantacao.png" width="720" alt="Exemplo sintético: implantação da Biblioteca Aurora" />

## Instalar no Windows

Pré-requisitos gratuitos: [Git](https://git-scm.com/downloads/win) e [Node.js 24 LTS ou superior com npm](https://nodejs.org/en/download). Este MVP foi validado no Windows x64 com Node 24.22.3. O instalador do Node deve disponibilizar `node` e `npm.cmd` no PowerShell; reabra o terminal após instalar.

```powershell
git clone https://github.com/PHnsilva/nodiagranm.git
Set-Location .\nodiagranm
node --version
npm.cmd --version
npm.cmd ci --ignore-scripts
node .\bin\nodiagranm.js --version
node .\bin\nodiagranm.js .\examples\implantacao.json -o .\examples\implantacao.png
node --test tests/*.test.js
```

Para testar alterações de um PR antes do merge, selecione a branch correspondente após clonar e antes dos comandos de instalação.

`npm.cmd ci --ignore-scripts` usa o arquivo de versões fixadas, instala só as dependências necessárias à plataforma e não executa scripts de instalação. A primeira instalação precisa de internet; rodar a CLI depois não precisa. Não é necessário instalar Graphviz, Python, compilador, editor de diagramas ou executar instalação global. As dependências e seus avisos estão em [third_party/NOTICE.md](third_party/NOTICE.md).

## Usar no checkout

```powershell
node .\bin\nodiagranm.js .\examples\simples.json
node .\bin\nodiagranm.js .\examples\implantacao.json --check
node .\bin\nodiagranm.js "C:\projeto com espaços\implantação.json" -o "C:\projeto com espaços\implantação.png"
node .\bin\nodiagranm.js --help
```

Sem `-o`, a saída fica junto da entrada, com extensão `.png`. A pasta de saída precisa existir. Sucesso informa `PNG: caminho`; o PNG anterior é substituído somente depois que o novo estiver pronto. Entrada inválida não cria nem altera a saída.

O nome do comando declarado no pacote é `nodiagranm`; a forma recomendada neste MVP é `node .\bin\nodiagranm.js`, diretamente no checkout. Para chamar a ferramenta a partir de outro repositório, use o caminho completo desse arquivo com `node`.

Opcionalmente, depois de instalar as dependências no checkout, disponibilize o comando em uma pasta do usuário, sem publicação no npm nem acesso à rede:

```powershell
$nodiagranmPrefix = Join-Path $env:LOCALAPPDATA 'Programs\Nodiagranm\bin'
npm.cmd install --global --prefix $nodiagranmPrefix --ignore-scripts --offline .
& (Join-Path $nodiagranmPrefix 'nodiagranm.cmd') --version
```

Esse comando cria um vínculo com o checkout; mantenha a pasta do repositório disponível. Adicione a pasta `bin` criada ao PATH do usuário para chamar `nodiagranm.cmd` em qualquer diretório. O Node também deve estar no PATH. A extensão `.cmd` permite executar no PowerShell sem alterar a política de scripts.

### Entrada mínima

JSON em UTF-8, sem BOM. Não envie coordenadas, cores, SVG, fontes ou caminhos de imagens:

```json
{
  "version": 1,
  "title": "Agenda de bairro",
  "environment": "Computador pessoal",
  "nodes": [{ "id": "pc", "name": "Estação de trabalho" }],
  "instances": [{
    "id": "agenda", "parent": "pc", "kind": "system",
    "name": "Agenda", "responsibility": "Organiza os eventos do bairro."
  }],
  "relationships": []
}
```

| Campo | Conteúdo |
| --- | --- |
| `version`, `title`, `environment` | Versão do contrato (`1`), título e um ambiente por imagem. |
| `nodes` | Nós de implantação: `id`, `name`; `parent` opcional referencia outro nó. |
| `instances` | Instâncias: `id`, `name`, `parent`, `kind` (`system` ou `container`) e `responsibility`. |
| `externals` | Array opcional de dependências fora do ambiente: `id`, `name`, `responsibility`. |
| `relationships` | Array de relações dirigidas com `from`, `to`, `label`. Referenciam instâncias ou externos. |
| `technology` | Texto opcional em nós, instâncias, externos e relações. |
| `description` | Texto opcional em nós de implantação. |
| `details` | Detalhe opcional em instâncias e externos. |
| `status` | Opcional: `publicado`, `pendente` ou `proposto`; não é inferido nem herdado. |

IDs são únicos em todas as categorias e começam por letra, seguidos de letras ASCII, números, `_` ou `-` (até 64 caracteres). Campos desconhecidos são rejeitados para detectar erros de digitação. Aninhamento deve ser acíclico; relações podem formar ciclos, mas não ligar um elemento a ele mesmo ou ligar grupos. Setas mostram a direção `from → to`, sem afirmar ordem de execução.

Limites: arquivo até 1 MiB, até 80 elementos no total, 40 nós, 80 instâncias, 40 externos e 160 relações; até 12 nós na cadeia de aninhamento. Título até 100 caracteres; ambiente e nomes até 80; responsabilidades até 240; detalhes até 360; rótulos de relações até 100. Textos longos são quebrados automaticamente. Consulte os demais limites e regras em [docs/escopo.md](docs/escopo.md).

### Erros

| Saída | Significado | Exemplo de ação |
| --- | --- | --- |
| `0` | PNG gerado ou validação/ajuda concluída. | Conferir o PNG e os fatos. |
| `2` | JSON, modelo, argumento ou tamanho inválido. | Corrigir o campo indicado; usar `--help`. |
| `1` | Falha de leitura, gravação, dependência ou renderização. | Conferir os caminhos, acesso e instalação. |

Exemplo: `Erro: relationships[0].to: referência "api" ausente.` Se `node` ou `npm.cmd` não for encontrado, instale o Node com npm e reabra o terminal. Se faltar o binário do resvg, execute novamente `npm.cmd ci --ignore-scripts` **sem** `--omit=optional`; esse pacote contém o renderizador da plataforma. PNG aberto/bloqueado: feche o visualizador e tente novamente. Entradas criadas com Windows PowerShell 5.1 devem ser salvas em UTF-8 sem BOM por um editor.

## Testar e medir

```powershell
node --test tests/*.test.js
node scripts/benchmark.js
node scripts/benchmark.js cenarios/comercio cenarios/fila cenarios/sincronizacao cenarios/contingencia
```

O primeiro comando testa também a CLI real. O benchmark executa cinco processos novos por exemplo, bloqueando as APIs de rede do Node, e grava amostras e hashes em `work/benchmark/results.json`. Sem argumentos usa os exemplos simples, principal e denso; com argumentos usa os modelos indicados de `examples/`. Use `node scripts/create-dense-example.js` apenas para recriar o modelo denso sintético. A inspeção e os resultados estão em [docs/validacao.md](docs/validacao.md), com [validação de contextos arquiteturais](docs/validacao-contextos.md).

## Escopo e continuidade

Implementado nesta branch: **C4 de implantação** ([issue #1](https://github.com/PHnsilva/nodiagranm/issues/1)), com um tema padrão, fonte local, ícones genéricos e layout automático. Diagramas grandes podem exigir separar o conteúdo por escopo para leitura na largura de um PR; o agente deve inspecionar cada PNG. Não há garantia de ausência de cruzamentos em grafos arbitrários nem suporte validado a emojis e a todos os alfabetos.

Planejado, sem implementação neste MVP: [UML de atividades #2](https://github.com/PHnsilva/nodiagranm/issues/2), depois [casos de uso #3](https://github.com/PHnsilva/nodiagranm/issues/3), demais notações nas próprias issues e [documentos longos em PDF com Markdown editável #28](https://github.com/PHnsilva/nodiagranm/issues/28). PNG permanece o artefato padrão dos diagramas.

O pacote continua marcado `private: true`. O código e os exemplos originais seguem a [Licença Proprietária de Consulta (LPC) 1.0](LICENSE). Quer usar, adaptar ou integrar a ferramenta? Envie uma breve descrição para [PHnsilva1@gmail.com](mailto:PHnsilva1@gmail.com) e aguarde autorização expressa por escrito antes de começar. Como este repositório é público, também se aplicam as permissões limitadas concedidas pelos termos do GitHub. Fonte, dependências e avisos de terceiros mantêm suas licenças próprias. Merge e publicação de versões ficam a cargo de Pedro.

Leia [escopo e critérios](docs/escopo.md), [decisões arquiteturais](docs/arquitetura.md) e [validação](docs/validacao.md). A sequência de novas notações está no backlog de issues.
