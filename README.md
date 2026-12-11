# Remix of Vn Fighter Game

Crie um jogo chamado ARCADE FIGHTERS, um jogo de luta 2D arcade original, com visual profissional e jogabilidade inspirada nos clássicos dos fliperamas.

REQUISITOS:

- HTML5, CSS e JavaScript.
- Canvas 2D como motor gráfico principal.
- Compatibilidade com Chromium 69 e Samsung Tizen 5.5.
- Resolução de referência 1920x1080, adaptável a outras telas.
- Não utilizar WebGL 2.0, bibliotecas pesadas ou APIs modernas incompatíveis.

JOGABILIDADE:

- Dois personagens lutando na mesma arena.
- Movimentação lateral, pulo, agachamento e defesa.
- Socos, chutes, golpes especiais e combos.
- Sistema de colisão, alcance e dano.
- Barras de vida e cronômetro.
- Animações de idle, caminhada, salto, ataque, defesa, dano e vitória.
- Física consistente e detecção de colisão.

VISUAL:

- Arte 2D detalhada, com identidade arcade.
- Personagens originais, não utilizar sprites protegidos de outros jogos.
- Cenários com profundidade visual, animações e efeitos.
- Interface elegante, legível em uma TV de 43 polegadas.

Comece com dois personagens jogáveis e uma arena funcional. Não faça apenas uma demonstração visual: implemente um combate realmente jogável.

Organize o código em módulos para facilitar futuras expansões.


Agora implemente o sistema completo de controles do ARCADE FIGHTERS.

CONTROLES:

1. Gamepad API para controles físicos conectados à TV.
2. Mouse para menus, seleção e botões virtuais.
3. Suporte a dois gamepads simultâneos.
4. Interface de controle virtual para celulares Android.

MAPEAMENTO PADRÃO:

- Direcional/analógico: movimentação.
- A: soco.
- B: chute.
- X: especial.
- Y: defesa.
- Start: pausa.

CONTROLE PELO CELULAR:

- Criar uma interface independente e responsiva.
- Layout horizontal com direcional e botões grandes.
- Pareamento por QR Code.
- Comunicação em tempo real por WebSocket.
- Permitir conectar dois celulares.
- Mostrar estado da conexão e jogador correspondente.
- Implementar reconexão e tratamento de desconexões.

Não simule conexões: os comandos devem chegar efetivamente ao motor do jogo.

Separe a camada de entrada do sistema de combate para permitir trocar os dispositivos sem alterar as mecânicas.

Expanda o ARCADE FIGHTERS com modos de jogo completos.

MODOS:

- Arcade: enfrentar uma sequência de adversários.
- Versus local: dois jogadores humanos.
- Treinamento: praticar movimentos e combos.
- Combate contra CPU: adversário controlado pela inteligência artificial.

REQUISITOS:

- Seleção independente de personagens.
- Dois jogadores com controles separados.
- Suporte a gamepads e celulares.
- Configuração de dificuldade da CPU.
- Melhor de três rounds.
- Tela de vitória e revanche.
- Histórico de resultados e recordes.

A CPU deve ter comportamento variado e reagir ao posicionamento e às ações do jogador, sem simplesmente executar ataques aleatórios.

Garanta que os modos funcionem de verdade, não apenas como botões de menu.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://vn-fighter-game1.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/ab8588a6-760c-4952-afe0-788436482806).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
