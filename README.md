# Archiva

Archiva is a desktop app for organizing and viewing PDF documents locally.
It is built with Electron, React, and TypeScript.

## Features

- Import and preview PDFs, then view them in the app.
- Organize documents in folders and subfolders.
- Search documents and folders by name.
- Rename and delete documents, and choose where your documents are stored.
- See recent documents and library statistics on the home screen.
- Choose light, dark, or system appearance in Settings.

## Getting started

On first launch, choose a folder for document storage and create a local account.
On later launches, sign in with that account's username and password. You can
change the document storage location in Settings.

The account locks access to the app when you log out, but PDFs are **not
encrypted**. Anyone with access to the files on your computer can open them
outside Archiva. There is no online account or password-recovery service.

## Development

Install dependencies and launch the app:

```bash
npm install
npm run dev
```

Run the checks:

```bash
npm run typecheck
npm test
npm run lint
npm run test:pdf-memory
npm run test:import-flow
```

The PDF test launches an isolated, hidden Electron window and checks large PDF
rendering and resource cleanup. Tests use temporary files and an isolated database.
The import-flow test also uses a hidden Electron window, with simulated file
operations, to check navigation, progress, retries, and logout during imports.

## Code organization

- `src/main`: Electron startup, IPC handlers, database access, and services that
  manage local documents, folders, authentication, and storage.
- `src/preload`: the narrow `window.api` bridge exposed to the interface.
- `src/shared`: API and data types, IPC channel names, pagination sizes, and form
  validation. Keep this code independent of Electron, React, and the database.
- `src/renderer/src/pages`: screens and their user interactions.
- `src/renderer/src/components`: reusable interface elements and dialogs.
- `src/renderer/src/hooks`: data loading and React state. Folder routes reset
  their state when the folder ID changes.
- `src/renderer/src/lib`: formatting and the PDF viewer, including bounded reads
  and resource cleanup.
- `tests`: service and IPC regression tests; `tests/pdf-viewer` exercises PDF.js
  in Electron.

For API changes, update `src/shared/api.ts`, the preload bridge, and the matching
main-process handler together. Channel names live in `src/shared/ipc-channels.ts`.
Keep persisted database fields and IPC payloads compatible with existing libraries.

## Build

Build a distributable for your platform:

```bash
npm run build:win    # Windows
npm run build:mac    # macOS
npm run build:linux  # Linux
```
