// Curated references for game engineering. These entries do not imply a selected stack.
// Formats describe a contract, not an installed dependency or a license for assets.
export const gameTechnologies = [
  {
    id: 'fabric-loader', name: 'Fabric Loader', kind: 'loader',
    summary: 'Carregador de mods para Minecraft Java com mecanismos de carregamento e inicialização.',
    consider: 'Quando o mod precisa ser carregado no ecossistema Fabric em uma versão definida do jogo.',
    limits: 'Não substitui a API de hooks nem o plugin de build. Verifique versão do jogo, Java, loader, lado cliente/servidor e dependências de cada mod.',
    compatibility: 'Minecraft Java e mods Fabric. Consulte as versões publicadas e os requisitos do mod; não há garantia de compatibilidade entre versões.',
    license: 'Apache-2.0 no repositório do loader. Minecraft e os mods têm termos próprios.',
    docs: 'https://github.com/FabricMC/fabric-loader', terms: 'https://github.com/FabricMC/fabric-loader/blob/master/LICENSE',
    tags: ['minecraft','fabric','modding','loader','java','mods']
  },
  {
    id: 'fabric-api', name: 'Fabric API', kind: 'api-library',
    summary: 'Conjunto modular de APIs e hooks para mods no ecossistema Fabric.',
    consider: 'Quando um mod precisa de eventos e abstrações de integração oferecidos pelos módulos da API.',
    limits: 'Requer Fabric Loader. Módulos, mappings e versão do jogo precisam ser compatíveis; não fornece o ambiente de build.',
    compatibility: 'Minecraft Java com Fabric Loader. Confira a matriz e os módulos da versão escolhida.',
    license: 'Apache-2.0 no repositório da API. Dependências e conteúdo do jogo têm termos próprios.',
    docs: 'https://github.com/FabricMC/fabric-api', terms: 'https://github.com/FabricMC/fabric-api/blob/HEAD/LICENSE',
    tags: ['minecraft','fabric','modding','api','library','events','mods']
  },
  {
    id: 'fabric-loom', name: 'Fabric Loom', kind: 'build-plugin',
    summary: 'Plugin Gradle que prepara o ambiente de desenvolvimento e tarefas de build de mods Fabric.',
    consider: 'Quando o projeto usa Gradle e precisa configurar execução, mappings e empacotamento de mods.',
    limits: 'A versão do plugin deve acompanhar Gradle, Java e o fluxo de build do jogo. Não é carregador nem biblioteca de animação.',
    compatibility: 'Ecossistema Fabric para Minecraft Java. Confira a documentação da versão do jogo e do plugin.',
    license: 'MIT no repositório do Loom. Gradle, Minecraft e dependências mantêm seus próprios termos.',
    docs: 'https://docs.fabricmc.net/develop/loom/', terms: 'https://github.com/FabricMC/fabric-loom/blob/HEAD/LICENSE',
    tags: ['minecraft','fabric','modding','gradle','build','loom','mappings']
  },
  {
    id: 'geckolib', name: 'GeckoLib', kind: 'animation-library',
    summary: 'Biblioteca de animação e renderização de modelos para mods de Minecraft.',
    consider: 'Quando o mod precisa de animações por quadros-chave, controladores ou eventos em modelos suportados.',
    limits: 'A integração depende da versão da biblioteca, do jogo e do carregador. Formatos semelhantes não garantem compatibilidade com outros sistemas de poses.',
    compatibility: 'Há distribuições para diferentes loaders. Consulte a matriz da wiki e valide a combinação exata de versões.',
    license: 'MIT no repositório da biblioteca. Verifique separadamente os direitos dos modelos e animações.',
    docs: 'https://wiki.geckolib.com/', terms: 'https://github.com/bernie-g/geckolib/blob/main/LICENSE',
    tags: ['minecraft','modding','animation','animacao','keyframe','library','geckolib']
  },
  {
    id: 'blockbench', name: 'Blockbench', kind: 'authoring-tool',
    summary: 'Editor de modelos de poucos polígonos, texturas e animações por quadros-chave.',
    consider: 'Quando artistas precisam produzir modelos com cubos ou malhas e editar texturas e movimentos.',
    limits: 'Formatos e exportadores dependem do projeto e dos plugins. Verifique ossos, pivôs, canais e licença de cada plugin.',
    compatibility: 'Possui formatos de projeto e exportação específicos. Valide a exportação com o consumidor e a versão do plugin.',
    license: 'Código do editor GPL-3.0-or-later. A documentação do projeto distingue plugins e temas e declara que os ativos criados pertencem aos autores.',
    docs: 'https://blockbench.net/wiki/blockbench/formats/', terms: 'https://github.com/JannisX11/blockbench/blob/master/LICENSE.MD',
    tags: ['3d','modeling','texturing','animation','animacao','authoring','bedrock','editor'], icon: 'blockbench'
  },
  {
    id: 'blender', name: 'Blender', kind: 'authoring-tool',
    summary: 'Ferramenta de autoria 3D para modelagem, rigging, animação e exportação.',
    consider: 'Quando a produção precisa de malhas, esqueletos e animações em um fluxo 3D de uso geral.',
    limits: 'Formatos de troca podem perder recursos do arquivo nativo. Confira exportador, eixos, escala, ossos e clipes no destino.',
    compatibility: 'Exportação glTF disponível. A importação de .blend por alguns motores pode exigir Blender instalado.',
    license: 'GPL-2.0 ou posterior para o código padrão do Blender; módulos e extensões têm termos próprios. A saída artística é do autor.',
    docs: 'https://docs.blender.org/manual/en/latest/', terms: 'https://www.blender.org/about/license/',
    tags: ['3d','modeling','rigging','animation','animacao','authoring','gltf'], icon: 'blender'
  },
  {
    id: 'godot', name: 'Godot Engine', kind: 'game-engine',
    summary: 'Motor de jogos com cenas, nós, recursos 2D/3D e sistema de animação.',
    consider: 'Quando uma equipe precisa de um motor para construir e exportar um jogo próprio.',
    limits: 'Integrações, exportação para consoles e extensões podem exigir fornecedores ou termos adicionais. Não é um loader de mods de outro jogo.',
    compatibility: 'Importa cenas glTF; confira versão do motor, recursos de exportação e plataformas alvo.',
    license: 'MIT para o motor, sem royalties do motor. Preserve avisos na distribuição e confira licenças de terceiros.',
    docs: 'https://docs.godotengine.org/en/stable/', terms: 'https://godotengine.org/license/',
    tags: ['game engine','motor','2d','3d','animation','gltf'], icon: 'godot'
  },
  {
    id: 'bedrock-animation-json', name: 'Bedrock Animation JSON', kind: 'data-format',
    summary: 'Formato JSON de animação com canais e quadros-chave para recursos do ecossistema Bedrock.',
    consider: 'Quando o consumidor declara suporte ao formato de animação Bedrock e aos canais utilizados.',
    limits: 'A extensão JSON não garante compatibilidade. Identificadores de ossos, curvas, expressões e versão do formato precisam corresponder ao consumidor.',
    compatibility: 'A documentação Microsoft descreve animações e controladores. Outros consumidores podem implementar apenas um subconjunto.',
    license: 'Especificação de referência publicada pela Microsoft sob seus termos. Direitos de jogo, exemplos e ativos devem ser verificados separadamente.',
    docs: 'https://learn.microsoft.com/en-us/minecraft/creator/reference/content/animationsreference/examples/animationdefinitions/animation_document?view=minecraft-bedrock-stable', terms: 'https://www.microsoft.com/en-us/legal/terms-of-use',
    tags: ['format','json','bedrock','animation','animacao','keyframe','resource pack'], icon: null
  },
  {
    id: 'cobblemon-poser-json', name: 'Cobblemon Poser JSON', kind: 'data-format',
    summary: 'Configuração de poses que associa estados e animações no sistema de posers do mod.',
    consider: 'Quando um pacote de recursos precisa mapear poses para animações aceitas pelo consumidor.',
    limits: 'O poser referencia animações e ossos existentes. Não é o arquivo de geometria nem um formato universal de animação.',
    compatibility: 'Confira a documentação da versão do mod, identificadores e funções de consulta suportadas. Não presume uso de GeckoLib.',
    license: 'O repositório de ativos Cobblemon declara CC BY-NC 3.0; verifique a revisão e os termos de cada ativo. O código do mod e os direitos de terceiros têm termos próprios.',
    docs: 'https://wiki.cobblemon.com/index.php?title=Poser', terms: 'https://gitlab.com/cable-mc/cobblemon-assets/-/blob/master/LICENSE',
    tags: ['format','json','poser','animation','animacao','poses','resource pack'], icon: null
  },
  {
    "id": "gltf",
    "icon": "gltf",
    "name": "glTF / GLB",
    "kind": "data-format",
    "summary": "Especificação de intercâmbio de cenas e modelos 3D, com materiais, esqueletos e animações.",
    "consider": "Quando ferramentas de autoria e motores precisam trocar ativos 3D em um formato de entrega.",
    "limits": "Extensões, materiais e animações podem ter suporte desigual. Confira importadores e recursos utilizados.",
    "compatibility": "Verifique a versão da especificação e as extensões aceitas pelo importador. Não substitui o projeto de autoria.",
    "license": "A especificação glTF é disponibilizada sem royalties sob os termos do Khronos. Ativos, extensões e implementações têm termos próprios.",
    "docs": "https://www.khronos.org/gltf/",
    "terms": "https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html",
    "tags": [
      "gltf",
      "glb",
      "3d",
      "animation",
      "animacao",
      "interchange",
      "format"
    ]
  },
  {
    "id": "bedrock-geometry-json",
    "name": "Bedrock Geometry JSON",
    "kind": "data-format",
    "summary": "Formato de geometria com ossos e componentes para recursos do Minecraft Bedrock.",
    "consider": "Quando o consumidor declara suporte ao esquema de geometria Bedrock utilizado.",
    "limits": "O arquivo descreve geometria e ossos. Clipes e controladores ficam em arquivos próprios; confirme os recursos suportados.",
    "compatibility": "Confira format_version e os identificadores de ossos com os arquivos de animação e com o consumidor.",
    "license": "Documentação Microsoft sob seus termos. Direitos dos modelos, texturas e jogos são independentes.",
    "docs": "https://learn.microsoft.com/en-us/minecraft/creator/reference/content/schemasreference/schemas/minecraftschema_geometry_1.12.0",
    "terms": "https://www.microsoft.com/en-us/legal/terms-of-use",
    "tags": [
      "bedrock",
      "geometry",
      "geo.json",
      "bones",
      "format",
      "json",
      "model"
    ]
  },
  {
    "id": "blockbench-bbmodel",
    "name": "Blockbench .bbmodel",
    "kind": "data-format",
    "summary": "Formato de projeto editável do Blockbench, baseado em JSON.",
    "consider": "Quando é necessário preservar o projeto de autoria para futuras edições no Blockbench.",
    "limits": "O formato pode mudar de forma incompatível. O próprio projeto recomenda formatos próprios para integrações externas.",
    "compatibility": "Confira a versão do formato e os plugins utilizados. Exportações para runtime são contratos distintos.",
    "license": "Consulte a licença do editor e os direitos dos ativos. A extensão do arquivo não concede direitos de uso sobre conteúdo.",
    "docs": "https://blockbench.net/wiki/docs/bbmodel/",
    "terms": "https://github.com/JannisX11/blockbench/blob/master/LICENSE.MD",
    "tags": [
      "blockbench",
      "bbmodel",
      "format",
      "json",
      "authoring",
      "editable"
    ]
  },
  {
    "id": "geckolib-model-json",
    "name": "GeckoLib Model JSON",
    "kind": "data-format",
    "summary": "Exportação de modelo e animações produzida pelo fluxo de integração do GeckoLib com Blockbench.",
    "consider": "Quando a biblioteca do mod declara suporte à exportação produzida pelo plugin correspondente.",
    "limits": "Não basta renomear arquivos Bedrock. Confira o plugin, os caminhos de recursos e o esquema esperado pela versão da biblioteca.",
    "compatibility": "A documentação descreve exportação de modelos e animações. Valide a combinação de plugin, biblioteca e loader.",
    "license": "Biblioteca GeckoLib sob MIT. Plugins, editor e ativos têm termos próprios.",
    "docs": "https://wiki.geckolib.com/docs/geckolib5/making-models/exporting-the-files/",
    "terms": "https://github.com/bernie-g/geckolib/blob/main/LICENSE",
    "tags": [
      "geckolib",
      "format",
      "json",
      "model",
      "animation",
      "animacao"
    ]
  }
];
