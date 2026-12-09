# Archiva

Archiva is a desktop app for organizing and viewing PDF documents locally.
It is built with Electron, React, and TypeScript.

## Features

- Import and preview PDFs, then view them in the app.
- Organize documents in folders and subfolders.
- Search documents and folders by name.
- Rename and delete documents, and choose where your documents are stored.
- See recent documents and library statistics on the home screen.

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
```

## Build

Build a distributable for your platform:

```bash
npm run build:win    # Windows
npm run build:mac    # macOS
npm run build:linux  # Linux
```
