# Revisão completa do ARCADE FIGHTERS

## Correções principais
- Substituir a geração assíncrona dos QR codes por desenho direto da matriz no Canvas, com margem e contraste adequados para TVs antigas.
- Corrigir a câmera: cenário e os dois lutadores usarão a mesma transformação; o adversário não ficará parado em relação ao cenário enquanto o outro se move.
- Revisar o laço do jogo, pausa ao perder foco, reconexão dos celulares, limites da arena e compatibilidade com Chromium 69.

## Combate e apresentação
- Tornar os golpes mais responsivos, alinhar hitboxes às poses e reduzir pausas excessivas sem remover combos, defesa ou especiais.
- Ampliar as animações procedurais e os detalhes visuais dos lutadores, mantendo Canvas 2D e bom desempenho.
- Ampliar o elenco e adicionar seleção de arenas com visuais distintos.

## Telas e navegação
- Conectar menu animado, seleção de lutadores e arenas, HUD, pausa, vitória, derrota, histórico, configurações e créditos às funções reais.
- Manter navegação por teclado/controle remoto, mouse, gamepad e celulares.
- Salvar configurações e recordes localmente; adicionar cache local para abertura offline após a primeira visita publicada.

## Verificação
- Criar testes de golpes, colisões, limites, rounds, configurações e QR codes.
- Executar lint e testes, abrir o jogo no navegador, percorrer os menus e simular uma luta e o controle remoto.
- Conferir o resultado visual em 16:9 e proporções diferentes; limitações de teste em uma TV física serão informadas.
