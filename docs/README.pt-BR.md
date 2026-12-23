# Magik Smallworld — Guia em Português (BR)

Este guia foi escrito para analistas Smallworld e desenvolvedores Magik. A Seção 1 cobre as tarefas do dia a dia. A Seção 2 é a referência completa de comandos, configurações e empacotamento.

English version: [README.en.md](README.en.md)  
Site de apresentação: [index.html](index.html)

---

## Seção 1 — Itens Mais Utilizados no Dia a Dia

### 1. Abrir imagem (open/closed) ou sessão via `.bat` / `gis_aliases`

1. Instale a extensão e abra uma pasta com arquivos `.magik`.
2. Configure `magik.smallworldGis` com a raiz do produto GIS.
3. Cadastre um perfil em `magik.sessionProfiles`.

Imagem closed via `gis_aliases`:

```json
{
  "name": "gis-closed",
  "kind": "alias",
  "imageType": "closed",
  "aliasName": "gis_image",
  "aliasFile": "C:/gis/config/gis_aliases",
  "envScript": "C:/gis/config/environment.bat",
  "executable": "runalias",
  "cli": true
}
```

Imagem open: use `"imageType": "open"`. Se o alias ainda não contiver `open`, a extensão acrescenta `_open`.

Launcher `.bat` corporativo:

```json
{
  "name": "app-dev",
  "kind": "custom",
  "launcher": "C:/gis/launchers/start_app_dev.bat",
  "envScript": "C:/gis/config/environment.bat",
  "cwd": "C:/gis/launchers"
}
```

O `envScript` roda na mesma sessão `cmd.exe` / PowerShell / shell **antes** do launcher, para herdar variáveis como `APPLICATION_ENVIRONMENT`, datastore e `SMALLWORLD_GIS`.

4. Abra a Activity Bar **Magik** e clique em **Start Session**.
5. A visão Sessions e a barra de status mostram a sessão ativa. Use `F2 g` para focar o terminal Magik.

### 2. Compilar métodos em tempo real (`F2 b`, `F2 r`, `F2 l`)

1. Inicie ou selecione uma sessão.
2. Posicione o cursor em um método e pressione **`F2 b`** ou `Ctrl+Enter`. A extensão envia o `_pragma` + `_method` / exemplar / `_block` e acrescenta `$` quando necessário.
3. Selecione um trecho e pressione **`F2 r`** para transmitir só a região.
4. Pressione **`F2 l`** para enviar `load_file("<caminho>")$`.
5. Pressione **`F2 F2`** ou **`F2 Shift+B`** para transmitir o buffer inteiro.
6. Pressione **`F2 m`** para recarregar o módulo mais próximo com `sw_module_manager.load_module(:nome)$`.

Acompanhe as mensagens do compilador no terminal Magik.

### 3. Buscar métodos no Class Browser / Method Finder (`F3 F3`) e pular para o código (`F2 j`)

1. Pressione **`F3 F3`**. O Class Browser abre e o Method Finder pede a consulta.
2. Digite o nome do método, `exemplar.metodo` ou flags como `asset.display *b *loc`.
3. Selecione um resultado para abrir o arquivo fonte.
4. Pressione **`F2 j`** para ir à definição sob o cursor ou voltar ao último resultado do Method Finder.

`F2 z` continua disponível como atalho secundário do Method Finder.

### 4. Debugar na sessão ativa

1. Abra **Run and Debug** e escolha **Attach to Active Magik Session**, ou lance um perfil.
2. Marque breakpoints em um arquivo `.magik`.
3. Pressione **`F2 d`** para enviar `!traceback!$`.
4. Use o Debug Console para avaliar Magik na sessão ao vivo.
5. Pressione **`F2 t`** para ligar ou desligar o trace do método no cursor.
6. Use **Magik: Session Command Presets** para `system.gc()`, módulos carregados, `show_slots` e outros comandos de um clique.

### 5. Formatar código, navegar por referências e explorar hierarquia

1. Formate o arquivo com o formatador Magik (`Shift+Alt+F`).
2. Use **Go to Definition**, **Find All References** e o hover para ver pragma, módulo e pais.
3. Abra **Type Hierarchy** ou a árvore Class Browser para percorrer Produtos → Módulos → Exemplares → Métodos entre pastas.
4. O CodeLens acima de `_method`, `def_slotted_exemplar` e `def_mixin` oferece **Compile (F2 b)**, **References**, **Hierarchy** e **Trace**.
5. O Quick Fix (`Ctrl+.`) insere `_pragma` ausente, acrescenta `$` ou fecha `_endmethod` / `_endif` / `_endloop` / `_endblock`.

---

## Seção 2 — Referência Detalhada de Todas as Funções

### Comandos

| Comando | Função |
| --- | --- |
| `magik.startSession` | Inicia um perfil de sessão |
| `magik.stopSession` / `magik.restartSession` | Para ou reinicia a sessão |
| `magik.selectActiveSession` | Escolhe a sessão ativa |
| `magik.focusSession` | Foca o terminal Magik (`F2 g`) |
| `magik.transmitMethod` / `magik.transmitMethodOrBlock` | Transmite método, exemplar ou bloco (`F2 b`) |
| `magik.transmitBuffer` | Transmite o buffer (`F2 F2`) |
| `magik.transmitRegion` | Transmite a seleção (`F2 r`) |
| `magik.loadFile` | Executa `load_file` (`F2 l`) |
| `magik.loadModule` | Recarrega o módulo (`F2 m`) |
| `magik.jumpToDefinition` | Pula para o fonte (`F2 j`) |
| `magik.openClassBrowser` | Abre Class Browser / Method Finder (`F3 F3`) |
| `magik.methodFinder` | Method Finder em QuickPick (`F2 z`) |
| `magik.openMethodFinderPanel` | Painel web do Method Finder |
| `magik.showTraceback` | Envia `!traceback!$` (`F2 d`) |
| `magik.toggleTrace` | Trace / untrace do método (`F2 t`) |
| `magik.insertPragma` | Insere ou atualiza `_pragma` (`F2 p`) |
| `magik.apropos` | Busca apropos na sessão (`F2 a`) |
| `magik.inspectSymbol` | Avalia o símbolo no cursor |
| `magik.interruptSession` | Interrompe a sessão (`F2 i`) |
| `magik.commandPresets` | Comandos Magik de um clique |
| `magik.reloadModifiedModules` | Recarrega módulos alterados |
| `magik.scaffoldExemplar` | Gera `def_slotted_exemplar` |
| `magik.scaffoldMethod` | Gera `_method` + `_pragma` + `##` |
| `magik.reindexWorkspace` | Reindexa o workspace |
| `magik.nextMethod` / `magik.previousMethod` | Navega entre métodos |

### Atalhos — Emacs Smallworld vs VS Code

| Acorde | Comando no VS Code |
| --- | --- |
| `F3 F3` | Abrir Class Browser / Method Finder |
| `F2 b` | Transmitir método ou bloco |
| `F2 F2` / `F2 Shift+B` | Transmitir buffer |
| `F2 r` | Transmitir região |
| `F2 l` | Carregar arquivo |
| `F2 j` | Ir para a definição |
| `F2 g` | Focar o terminal Magik |
| `F2 d` | Mostrar traceback |
| `F2 t` | Trace / untrace do método |
| `F2 p` | Inserir ou atualizar `_pragma` |
| `F2 a` | Apropos |
| `F2 m` | Carregar / recarregar módulo |
| `F2 z` | Atalho secundário do Method Finder |
| `Ctrl+Enter` | Transmitir método ou bloco |

Desligue os acordes com `"magik.emacsKeybindings.enabled": false`.

### CodeLens, Quick Fixes, diagnósticos e snippets

- **CodeLens** aparece em `_method`, `def_slotted_exemplar` e `def_mixin`.
- **Quick Fixes** tratam `missing-pragma`, `missing-dollar` e `unclosed-block`.
- **Diagnósticos** apontam blocos abertos, `$` ausente e métodos sem `_pragma`.
- **Snippets**: `method`, `pmethod`, `imethod`, `exemplar`, `mixin`, `if`, `loop`, `block`, `proc`, `try`, `protect`.

### Configurações (`settings.json`)

| Opção | Função |
| --- | --- |
| `magik.smallworldGis` | Raiz do produto GIS (`SMALLWORLD_GIS`) |
| `magik.productPaths` | Árvores extras para indexar |
| `magik.sessionProfiles` | Perfis de inicialização |
| `magik.defaultSessionProfile` | Perfil padrão |
| `magik.emacsKeybindings.enabled` | Liga/desliga acordes `F2` / `F3` |
| `magik.format.*` | Indentação e `$` |
| `magik.diagnostics.*` | `$` e `_pragma` ausentes |
| `magik.methodFinder.*` | Busca local, live ou combinada |
| `magik.session.promptPattern` | Regex do prompt |
| `magik.index.exclude` | Exclusões do indexador |

### Schema do perfil de sessão

| Campo | Função |
| --- | --- |
| `name` | Nome de exibição |
| `kind` | `alias`, `executable` ou `custom` |
| `imageType` | `open` ou `closed` |
| `aliasName` / `aliasFile` | Entrada de `gis_aliases` |
| `executable` | `runalias`, `gis`, `sw_magik_win32`, `sw_magik_motif` |
| `environmentBat` | Enviado ao `runalias` com `-e` |
| `envScript` | Carregado no mesmo shell antes do launcher |
| `launcher` / `command` / `args` | `.bat` `.cmd` `.ps1` `.sh` ou executável |
| `cwd` / `env` | Diretório e variáveis extras |
| `cli` | Passa `-cli` para o console Magik |

### `launch.json`

```json
{
  "type": "magik",
  "request": "launch",
  "name": "Launch Magik Session",
  "profile": "gis-closed"
}
```

```json
{
  "type": "magik",
  "request": "attach",
  "name": "Attach to Active Magik Session"
}
```

### Protocolo live do `method_finder`

Com `magik.methodFinder.port` maior que 0, a extensão conecta em `host:port`, envia uma linha JSON `{ "type": "query", "query": { ... } }` e lê uma linha JSON de resultados. Se o socket falhar, o índice do workspace continua sendo a fonte principal. No modo `auto`, resultados da sessão ao vivo são mesclados com o índice.

### Empacotar e publicar

```bash
npm ci
npm run compile
npm run lint
npm test
npm run package
```

Veja [PUBLISHING.md](PUBLISHING.md) para Marketplace e Open VSX.
