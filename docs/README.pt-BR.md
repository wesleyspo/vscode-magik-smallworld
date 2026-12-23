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
5. A visão Sessions e a barra de status mostram a sessão ativa. Use `Ctrl+Alt+G` para focar o terminal Magik.

### 2. Compilar métodos em tempo real (`Ctrl+Alt+Enter`, `Ctrl+Alt+R`, `Ctrl+Alt+L`)

1. Inicie ou selecione uma sessão.
2. Posicione o cursor em um método e pressione **`Ctrl+Alt+Enter`**, `Ctrl+Shift+M` ou `Ctrl+Alt+B`. A extensão envia o `_pragma` + `_method` / exemplar / `_block` e acrescenta `$` quando necessário.
3. Selecione um trecho e pressione **`Ctrl+Alt+R`** para transmitir só a região.
4. Pressione **`Ctrl+Alt+L`** para enviar `load_file("<caminho>")$`.
5. Use o comando **Magik: Transmit Buffer** para enviar o buffer inteiro.
6. Pressione **`Ctrl+Alt+U`** para recarregar o módulo mais próximo com `sw_module_manager.load_module(:nome)$`.

Acompanhe as mensagens do compilador no terminal Magik.

### 3. Buscar métodos no Class Browser / Method Finder (`Ctrl+Alt+M`) e pular para o código (`F12` / `Ctrl+Alt+J`)

1. Pressione **`Ctrl+Alt+M`**. O Class Browser abre e o Method Finder pede a consulta.
2. Digite o nome do método, `exemplar.metodo` ou flags como `asset.display *b *loc`.
3. Selecione um resultado para abrir o arquivo fonte.
4. Pressione **`F12`** ou **`Ctrl+Alt+J`** para ir à definição sob o cursor ou voltar ao último resultado do Method Finder.

Quem preferir o Emacs pode ativar `F3 F3` e `F2 j` com `magik.emacsKeybindings.enabled`.

### 4. Debugar na sessão ativa

1. Abra **Run and Debug** e escolha **Attach to Active Magik Session**, ou lance um perfil.
2. Marque breakpoints em um arquivo `.magik`.
3. Pressione **`Ctrl+Alt+D`** para enviar `!traceback!$`.
4. Use o Debug Console para avaliar Magik na sessão ao vivo.
5. Pressione **`Ctrl+Alt+T`** para ligar ou desligar o trace do método no cursor.
6. Use **Magik: Session Command Presets** para `system.gc()`, módulos carregados, `show_slots` e outros comandos de um clique.

### 5. Formatar código, navegar por referências e explorar hierarquia

1. Formate o arquivo com o formatador Magik (`Shift+Alt+F`).
2. Use **Go to Definition**, **Find All References** e o hover para ver pragma, módulo e pais.
3. Abra **Type Hierarchy** ou a árvore Class Browser para percorrer Produtos → Módulos → Exemplares → Métodos entre pastas.
4. O CodeLens acima de `_method`, `def_slotted_exemplar` e `def_mixin` oferece **Compile**, **References**, **Hierarchy** e **Trace**.
5. O autocomplete reconhece o receptor (`_self.`, `_super.`, `rope.`, locais de `rope.new()`), inclui métodos herdados e slots, e o Signature Help aparece ao digitar chamadas. O hover mostra assinatura, herança, pragma, módulo e comentários `##`.
6. O Quick Fix (`Ctrl+.`) insere `_pragma` ausente, acrescenta `$` ou fecha `_endmethod` / `_endif` / `_endloop` / `_endblock`.
7. Enter autoindenta os blocos. Palavras como `method` viram `_method` quando o auto-underscore está ligado. Use **Indent File** para diffs só de indentação, ou **Format Document** para também normalizar operadores.
8. Há snippets (`method`, `pragma`, `exemplar`, `header`, …), folding, rename local, compilação da linha atual e CodeLens em `gis_aliases`. O linter extra cobre pragma basic em método privado, `##` ausente, `_local` não usado e local que sombreia exemplar.
9. Posicione o cursor em um método ou chamada e pressione **`Shift+Alt+H`** para a hierarquia de chamadas. Use **Magik: Show Call Graph** para o grafo multi-hop de chamadores e chamados, ou **Magik: Find Call Path Between Two Methods** para o menor caminho. **Magik: Query Live Session for Method Senders & Hierarchy** consulta a imagem ativa (e o `method_finder`, quando existir), inclusive métodos que só existem em imagem closed.
10. Arquivos `.msg` aparecem no Outline (`Ctrl+Shift+O`). Hover ou `F12` em `message(:key)`, `_self.message(:key)` ou `message_handler.human_string(:key)` mostra o texto do catálogo e pula para a entrada `:key`.

---

## Seção 2 — Referência Detalhada de Todas as Funções

### Comandos

| Comando | Função |
| --- | --- |
| `magik.startSession` | Inicia um perfil de sessão |
| `magik.stopSession` / `magik.restartSession` | Para ou reinicia a sessão |
| `magik.selectActiveSession` | Escolhe a sessão ativa |
| `magik.focusSession` | Foca o terminal Magik (`Ctrl+Alt+G`) |
| `magik.transmitMethod` / `magik.transmitMethodOrBlock` | Transmite método, exemplar ou bloco (`Ctrl+Alt+Enter`) |
| `magik.transmitBuffer` | Transmite o buffer |
| `magik.transmitRegion` | Transmite a seleção (`Ctrl+Alt+R`) |
| `magik.loadFile` | Executa `load_file` (`Ctrl+Alt+L`) |
| `magik.loadModule` | Recarrega o módulo (`Ctrl+Alt+U`) |
| `magik.jumpToDefinition` | Pula para o fonte (`F12` / `Ctrl+Alt+J`) |
| `magik.openClassBrowser` | Abre Class Browser / Method Finder (`Ctrl+Alt+M`) |
| `magik.methodFinder` | Method Finder em QuickPick |
| `magik.openMethodFinderPanel` | Painel web do Method Finder |
| `magik.showTraceback` | Envia `!traceback!$` (`Ctrl+Alt+D`) |
| `magik.toggleTrace` | Trace / untrace do método (`Ctrl+Alt+T`) |
| `magik.insertPragma` | Insere ou atualiza `_pragma` (`Ctrl+Alt+P`) |
| `magik.apropos` | Busca apropos na sessão (`Ctrl+Alt+A`) |
| `magik.inspectSymbol` | Avalia o símbolo no cursor |
| `magik.interruptSession` | Interrompe a sessão |
| `magik.commandPresets` | Comandos Magik de um clique |
| `magik.reloadModifiedModules` | Recarrega módulos alterados |
| `magik.scaffoldExemplar` | Gera `def_slotted_exemplar` |
| `magik.scaffoldMethod` | Gera `_method` + `_pragma` + `##` |
| `magik.reindexWorkspace` | Reindexa o workspace |
| `magik.nextMethod` / `magik.previousMethod` | Navega entre métodos |
| `magik.showCallHierarchy` | Abre a hierarquia de chamadas (`Shift+Alt+H`) |
| `magik.showCallGraph` | Mostra o grafo de chamadas (entrada e saída) |
| `magik.findCallPath` | Encontra o menor caminho de chamadas entre dois métodos |
| `magik.queryLiveRuntimeCalls` | Consulta senders e herança na sessão ao vivo |

### Atalhos padrão do VS Code

| Atalho | Comando |
| --- | --- |
| `Ctrl+Alt+M` | Abrir Class Browser / Method Finder |
| `Ctrl+Alt+Enter` / `Ctrl+Shift+M` / `Ctrl+Alt+B` | Transmitir método ou bloco |
| `Ctrl+Alt+R` | Transmitir região |
| `Ctrl+Alt+L` | Carregar arquivo |
| `Ctrl+Alt+J` / `F12` | Ir para a definição |
| `Ctrl+Alt+G` | Focar o terminal Magik |
| `Ctrl+Alt+D` | Mostrar traceback |
| `Ctrl+Alt+T` | Trace / untrace do método |
| `Ctrl+Alt+P` | Inserir ou atualizar `_pragma` |
| `Ctrl+Alt+A` | Apropos |
| `Ctrl+Alt+U` | Carregar / recarregar módulo |
| `Shift+Alt+H` | Hierarquia de chamadas |

### Atalhos Emacs opcionais

Defina `"magik.emacsKeybindings.enabled": true` para restaurar `F3 F3`, `F2 b`, `F2 j`, `F2 r`, `F2 l`, `F2 g`, `F2 d`, `F2 t`, `F2 p`, `F2 a` e `F2 m`.

### CodeLens, Quick Fixes, diagnósticos e snippets

- **CodeLens** aparece em `_method`, `def_slotted_exemplar`, `def_mixin` e estrofes de `gis_aliases`.
- **Quick Fixes** tratam `missing-pragma`, `missing-dollar` e `unclosed-block`.
- **Diagnósticos** apontam blocos abertos, `$` ausente, `_pragma` ausente, pragma basic em método privado, `##` ausente, `_local` não usado e local que sombreia exemplar.
- **Snippets**: `abstract`, `block`, `catch`, `mixin`, `property`, `exemplar`/`object`, `operator`, `condition`, `raise`, `slot`, `constant`, `var`, `for`, `if`, `ifelse`, `iter`, `lock`, `loop`, `method`, `over`, `package`, `pragma`, `private`, `proc`, `protect`, `test`, `encoding`, `try`, `header`.
- **Folding** cobre blocos Magik, definições de exemplar e comentários consecutivos.
- **Rename** vale só para locais e parâmetros dentro do `_method` ou `_proc`.

### Configurações (`settings.json`)

| Opção | Função |
| --- | --- |
| `magik.smallworldGis` | Raiz do produto GIS (`SMALLWORLD_GIS`) |
| `magik.productPaths` | Árvores extras para indexar |
| `magik.sessionProfiles` | Perfis de inicialização |
| `magik.defaultSessionProfile` | Perfil padrão |
| `magik.emacsKeybindings.enabled` | Acordes Emacs `F2` / `F3` opcionais (padrão `false`) |
| `magik.formatting.*` | Indentação, format, auto-`_` |
| `magik.format.*` | Apelidos antigos do formatador |
| `magik.diagnostics.*` | `$` e `_pragma` ausentes |
| `magik.methodFinder.*` | Busca local, live ou combinada |
| `magik.session.promptPattern` | Regex do prompt |
| `magik.index.exclude` | Exclusões do indexador |
| `magik.callGraph.depth` | Profundidade padrão do grafo de chamadas (1–6, padrão 3) |
| `magik.codegraphy.enabled` / `cliPath` / `graphFile` | Ponte opcional com CodeGraphy (`auto` por padrão). A extensão funciona sem CodeGraphy. |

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
