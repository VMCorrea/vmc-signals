# VMC Signals

Módulo em português para Foundry VTT v14. Adiciona dois botões à lista de jogadores, sem depender de um sistema de RPG.

- **Mão** indica que você quer falar. Só o mestre ouve o aviso. O botão com alto-falante permite testar o volume de interface.
- **Já volto** avisa que você está ausente, sem emitir som.

Clique novamente para remover o sinal ou escolha o outro para trocar. É possível baixar a mão imediatamente. Para levantar de novo, aguarde três segundos desde o último acionamento. Cada mestre recebe no máximo um aviso sonoro por jogador a cada dez segundos.

## Instalação manual

Copie a pasta `vmc-signals` para `Data/modules/` no diretório de dados do Foundry. Confira se o manifesto está em `Data/modules/vmc-signals/module.json`. Reinicie o servidor e habilite **VMC Signals** em **Manage Modules** no mundo desejado.

## Testes

Com Node.js 24 ou superior, execute `node tests/signals.test.mjs` na pasta do módulo. O teste simula a interface, os eventos e o áudio.

## Instalação por URL

Em **Add-on Modules → Install Module**, cole o endereço abaixo em **Manifest URL** e clique em **Install**.

```text
https://github.com/VMCorrea/vmc-signals/releases/latest/download/module.json
```

O servidor precisa conseguir baixar o manifesto e o ZIP sem autenticação. A URL funciona após a publicação da primeira release em um repositório público.

## Publicação

Para cada versão nova, atualize `version` e a tag em `download` no arquivo `module.json`. O envio dessa alteração para `main` dispara o GitHub Actions. O fluxo testa o módulo e publica os dois arquivos na release correspondente. A URL do manifesto permanece fixa.
