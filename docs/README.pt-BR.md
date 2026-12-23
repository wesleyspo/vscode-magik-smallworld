# Magik Smallworld para Visual Studio Code

Extensão completa para GE Smallworld Magik, pensada para equipes que hoje trabalham no Emacs (`magik-mode`, `gis-mode`, `cb-mode` / `method_finder`) e querem o mesmo fluxo no VS Code: sessões GIS ao vivo, compilação de métodos em tempo real, Method Finder, depuração, navegação e formatação.

## O que a extensão oferece

- Gerenciador de sessões Magik na Activity Bar, com imagens open/closed, `gis_aliases` e launchers `.bat` / `.cmd` / `.ps1` / `.sh`.
- Terminal Magik interativo com detecção de prompt `MagikSF>` / `Magik>`, histórico e status.
- Transmissão no estilo Emacs: método/bloco (`F2 b` ou `Ctrl+Enter`), região (`F2 r`), arquivo (`F2 l`), módulo, interrupção, inspeção, traceback e trace/untrace.
- Method Finder (`F2 z`) com índice do workspace e cliente opcional do `method_finder` ao vivo.
- Destaque de sintaxe, formatador, diagnósticos, definição, referências, hover, completion, hierarquia de tipos e Class Browser.
- Adaptador de depuração `magik` para launch e attach.

## Início rápido

1. Instale a extensão ou o arquivo `.vsix`.
2. Configure `magik.smallworldGis` e `magik.sessionProfiles`.
3. Abra a Activity Bar **Magik** e inicie uma sessão (`F2 g`).
4. Em um arquivo `.magik`, transmita o método atual com `F2 b`.

Exemplo de perfil com alias:

```json
{
  "magik.smallworldGis": "C:/Smallworld/core",
  "magik.sessionProfiles": [
    {
      "name": "cambridge-open",
      "kind": "alias",
      "imageType": "open",
      "aliasName": "cambridge_db_open",
      "aliasFile": "C:/Smallworld/cambridge_db/config/gis_aliases",
      "executable": "runalias",
      "cli": true
    }
  ]
}
```

Exemplo de launcher corporativo:

```json
{
  "name": "poweron-dev",
  "kind": "custom",
  "launcher": "D:/launchers/start_poweron_dev.bat",
  "cwd": "D:/launchers",
  "env": {
    "SW_GIS_ALIAS_FILE": "D:/launchers/gis_aliases"
  }
}
```

## Atalhos principais

| Atalho | Ação |
| --- | --- |
| `Ctrl+Enter` / `F2 b` | Transmitir método, exemplar ou bloco |
| `F2 r` | Transmitir seleção |
| `F2 l` | Carregar arquivo atual |
| `F2 z` | Method Finder |
| `F2 g` | Iniciar sessão Magik |
| `F2 m` | Recarregar módulo |

Os acordes `F2` podem ser desligados com `magik.emacsKeybindings.enabled`.

## Documentação complementar

- [Getting started](GETTING_STARTED.md)
- [Migração do Emacs](EMACS_MIGRATION.md)
- [Depuração](DEBUGGING.md)
- [Arquitetura](ARCHITECTURE.md)
- [Publicação](PUBLISHING.md)

## Licença

MIT.
