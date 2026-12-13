# Escopo sintético: reservas do Ateliê Comunitário

O Ateliê empresta ferramentas para associados. Um associado consulta disponibilidade, solicita ou cancela uma reserva. Uma pessoa coordenadora aprova ou recusa solicitações. O sistema guarda reservas e decisões; envia avisos por SMTP.

O MVP é um monólito modular de baixo volume: frontend Vue e API Node.js no mesmo contêiner, em uma única VM Linux. PostgreSQL roda na mesma VM. Não há fila, processamento assíncrono, serviço gerenciado, aplicativo mobile ou integração de identidade externa. O acesso usa conta local. A implantação é proposta; o sistema ainda não foi publicado.

Diagramas pedidos: implantação C4 para mostrar a VM, o monólito, o banco, o SMTP e as pessoas; casos de uso para os objetivos de associado e coordenador. Não acrescente componentes que não estão no escopo.
