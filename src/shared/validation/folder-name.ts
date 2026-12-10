export function validateFolderName(value: string): { name: string; error?: string } {
  const name = value.trim()
  if (name.length < 2) return { name, error: 'Nom trop court' }
  if (name.length > 100) return { name, error: 'Nom trop long' }
  return { name }
}
