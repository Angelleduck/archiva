# archiva

An Electron application with React and TypeScript

## Local account

On first launch, choose a document storage folder and create one local account.
Later launches require the account's username and password. Logging out locks
the app, but PDFs are **not encrypted**: someone with access to the files on
this computer can still open them outside Archiva. There is no online account
or password-recovery service.

## Recommended IDE Setup

- [VSCode](https://code.visualstudio.com/) + [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint) + [Prettier](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode)

## Project Setup

### Install

```bash
$ npm install
```

### Development

```bash
$ npm run dev
```

### Build

```bash
# For windows
$ npm run build:win

# For macOS
$ npm run build:mac

# For Linux
$ npm run build:linux
```
