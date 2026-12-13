# Escopo sintético: processamento de mídia

Fotógrafos enviam imagens grandes pelo portal web ou aplicativo mobile e acompanham o processamento. Uma API Node.js autentica usuários com Microsoft Entra ID, salva os arquivos originais em Azure Blob Storage e publica tarefas em RabbitMQ. Workers Node.js geram miniaturas e verificam formato e tamanho. PostgreSQL guarda metadados; Redis guarda o estado temporário das tarefas. Falha de validação encerra o processamento com aviso. Falha transitória do worker permite até três tentativas; ao esgotar tentativas, o operador pode reenviar a tarefa. Avisos são enviados por SMTP.

O ambiente proposto usa serviços separados em Azure. O portal Vue e o app Ionic com Capacitor chamam a API por HTTPS. A API e os workers são processos distintos. RabbitMQ é autogerenciado em Azure; não assuma que seja um serviço gerenciado. Redis e PostgreSQL são serviços de dados separados. O escopo não inclui cobrança nem moderação humana.

Diagramas pedidos: implantação C4, atividade de upload/processamento/retentativa e casos de uso de fotógrafo e operador. Use somente as tecnologias e relações declaradas.
