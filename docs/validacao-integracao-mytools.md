# Validação da integração MyTools

O adaptador é opcional. A CLI aceita modelos nativos e executa consultas de tecnologias sem passagem. A passagem v1 e o contexto documental fornecem fatos e decisões explícitos. A revisão semântica permanece com o responsável.

## Contratos e teste

O teste de integração usa o [MyTools 3da5e05](https://github.com/PHnsilva/MyTools/commit/3da5e0544e6916d1cf84cc21e5e960d4bb66b991). Ele gera implantação, casos de uso e atividades, registra JSON, PNG e rastreio com `record`, executa `check` e confirma a detecção de alteração de um PNG. A implantação usa `--document-context`. Os testes locais cobrem também `model advise`, `model advise-passage`, decisões aprovadas, evidências ausentes e entradas inválidas.

Para repetir, disponibilize uma cópia autorizada do MyTools na revisão indicada e defina `MYTOOLS_ROOT` para a pasta que contém `fluxo-cli.cjs`. Execute `npm test` no checkout do Nodiagramn. Sem a variável, o teste de integração externa é ignorado e os demais continuam ativos.

## Limites

O teste verifica contratos e arquivos locais. A fidelidade dos fatos, a adequação arquitetural e os preços dependem de evidência do projeto. Não há chamadas a serviços de IA ou execução de tecnologias catalogadas. O resultado não mede consumo de tokens.
