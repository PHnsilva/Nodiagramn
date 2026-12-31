# Referências locais de tecnologias

O arquivo catalog/technology-references.json é uma exportação do catálogo nativo. Não escolhe tecnologias nem modifica documentos de projetos.

Cada tecnologia contém ID, nome, ambiente quando identificável, categoria, referências relacionadas e URL de documentação. relatedIds indica associações ilustrativas conhecidas, sem garantir dependência ou compatibilidade. Uma lista vazia não afirma ausência de integrações.

O campo icon pode ser nulo. Quando presente, file é relativo à raiz do checkout Nodiagramn, e source aponta para attribution. Preserve os avisos e consulte os termos da origem antes de incorporar ou redistribuir um ícone. scope distingue produto, fornecedor, família e símbolo funcional. Nenhum arquivo de marca é copiado pela exportação.

A revisão é o SHA-256 do conteúdo estruturado, sem o próprio campo revision. Para atualizar ou verificar a exportação a partir da raiz do checkout

    node scripts/export-technology-references.mjs
    node scripts/export-technology-references.mjs --check

O consumidor pode usar os dados locais sem rede. A revisão identifica o conteúdo exportado e não representa aprovação arquitetural.