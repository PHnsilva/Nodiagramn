# Escopo sintético: provisionamento de acessos

Funcionários solicitam acesso a grupos Microsoft 365. Microsoft Entra ID autentica as pessoas. Uma gestora aprova ou recusa cada pedido. O serviço de políticas verifica se o grupo solicitado está permitido; um grupo fora da política não é provisionado. Após aprovação de um grupo permitido, um worker assíncrono provisiona o acesso pela Microsoft Graph. PostgreSQL guarda pedidos e trilha de auditoria, incluindo decisão e resultado do provisionamento. RabbitMQ transporta comandos de provisionamento. O portal envia o resultado por SMTP. O operador de identidade pode reenviar tarefas que falharam.

O portal Vue, a API Node.js, o serviço de políticas e o worker são processos separados hospedados em Azure. Entra ID, Microsoft Graph e SMTP são dependências externas. PostgreSQL e RabbitMQ são serviços autogerenciados no ambiente Azure; nenhuma oferta gerenciada foi escolhida. O desenho é proposto, não publicado. Não infira sucesso de provisionamento a partir da aprovação: o worker confirma o resultado antes de notificar.

Diagramas pedidos: implantação C4; atividade desde a autenticação até a aprovação, recusa, provisionamento e auditoria; casos de uso de funcionário, gestora e operador. Não invente integrações nem etapas.
