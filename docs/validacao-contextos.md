# Validação por contexto arquitetural

## Cobertura

Quatro cenários sintéticos ampliam a cobertura do MVP. Eles exercitam a mesma notação C4 de implantação e o contrato v1, sem introduzir UML de atividades ou casos de uso. A validação verifica a representação da arquitetura; não simula disponibilidade, consistência ou recuperação dos sistemas ilustrados.

| Modelo | Contexto e problema representado | Verificações |
| --- | --- | --- |
| [comercio](../examples/cenarios/comercio.png) | Três camadas com portal, API, dados em servidor separado e pagamento externo. | Relações internas e entre nós aninhados; externo fora do ambiente; responsabilidade e protocolo. |
| [fila](../examples/cenarios/fila.png) | Trabalho assíncrono, confirmação de tarefas e repetição após falha. | Produtor, fila e consumidor; integração externa pendente; processo e relações propostos explícitos. |
| [sincronizacao](../examples/cenarios/sincronizacao.png) | Coleta local durante falta de conexão e sincronização posterior com a central. | Armazenamentos separados; duas relações opostas com rótulos distintos; ciclo de comunicação permitido sem ciclo de aninhamento. |
| [contingencia](../examples/cenarios/contingencia.png) | Serviço ativo com réplica e acesso após promoção propostos. | Separação entre publicado e proposto; replicação e acesso condicional como rótulos; pontas e grupos legíveis. |

Os quatro PNGs foram gerados pela CLI e inspecionados. Não foram observados cartões sobrepostos, títulos cortados ou pontas com direção incorreta. Relações que cruzam a área textual de cabeçalhos continuam usando a máscara documentada no MVP. O layout vertical aumenta a altura dos PNGs; abrir a imagem inteira pode exigir rolagem. A leitura do conteúdo não foi obtida por redução de fontes.

## Testes automatizados

Suíte ampliada: **41 testes aprovados, zero falhas** com `node --test tests/*.test.js`. Os quatro novos modelos passam pelas mesmas verificações de contenção, separação entre irmãos, extremos das setas nas bordas, ortogonalidade, posições dos rótulos, coordenadas entre grupos e igualdade dos PNGs em duas renderizações. Permanecem os testes de falhas de entrada, referências, IDs, ciclos de aninhamento, XML, saída atômica e execução offline.

## Medições

Ambiente Windows x64, Node oficial 24.22.3 com npm 11.19.1. Instalação do Node proveniente de `nodejs.org`, ZIP conferido contra o SHA-256 oficial: `e612af99f626ab415ea225af6bce5c971feb448cb5cae250bb1c3fa50c5f7d9f`. O binário e suas licenças ficam na instalação do usuário, fora do repositório. Os demais componentes mantêm o lockfile e os avisos de terceiros do MVP.

Método igual ao relatório principal: cinco processos novos por modelo, tempo total de execução e gravação, pico RSS do processo filho, APIs de rede do Node bloqueadas. Cache de disco e carga do sistema não são controlados. Comando:

```powershell
node scripts/benchmark.js cenarios/comercio cenarios/fila cenarios/sincronizacao cenarios/contingencia
```

| Modelo | Entrada | Mediana | Mín.–máx. | Pico RSS | PNG |
| --- | ---: | ---: | --- | ---: | --- |
| comercio | 1.412 B | 463 ms | 450–469 ms | 95,4 MiB | 138.149 B · 804×2327 |
| fila | 1.494 B | 483 ms | 476–651 ms | 98,4 MiB | 150.456 B · 1086×2147 |
| sincronizacao | 1.500 B | 472 ms | 458–511 ms | 95,5 MiB | 139.841 B · 948×2061 |
| contingencia | 1.376 B | 576 ms | 481–892 ms | 91,4 MiB | 124.788 B · 780×1896 |

As cinco repetições de cada modelo produziram PNGs com o mesmo hash. Amostras e hashes completos: [benchmark-contextos.json](benchmark-contextos.json). Os tempos desta rodada não são usados para afirmar melhoria em relação à primeira, pois a carga do sistema não foi isolada.

## Instalação e execução fora do checkout

Verificada instalação por usuário do comando `nodiagranm.cmd`, com vínculo para o checkout, Node próprio e PATH do usuário. O comando informou versão 0.1.0 e gerou o PNG de contingência a partir de outro diretório, usando somente a instalação do usuário. Não depende do runtime interno do Codex. Dependências instaladas com scripts desativados; registro do comando feito com pacote local e modo offline, sem publicação no npm, release ou serviço remoto.

O README descreve a instalação opcional em um prefixo do usuário. A licença própria continua pendente (`UNLICENSED`); esta rodada não escolheu licença nem modificou permissões globais do computador.
