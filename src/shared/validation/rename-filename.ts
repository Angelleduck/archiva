export function validateRenameFilename(value: string): { filename: string; error?: string } {
  const baseName = value.trim().replace(/\.pdf$/i, '')
  const filename = `${baseName}.pdf`

  if (
    !baseName ||
    /[<>:"/\\|?*]/.test(filename) ||
    [...filename].some((character) => character.charCodeAt(0) < 32) ||
    /[. ]$/.test(filename) ||
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(filename)
  ) {
    return { filename, error: 'Choisissez un nom de fichier PDF valide.' }
  }
  if (new TextEncoder().encode(filename).length > 255) {
    return { filename, error: 'Le nom du fichier PDF ne doit pas dépasser 255 octets.' }
  }
  return { filename }
}
