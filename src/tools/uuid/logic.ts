export const MAX_COUNT = 1000

export type UuidOptions = { uppercase: boolean; hyphens: boolean }

/** Undefined when the text is not a whole number from 1 to 1000. */
export function readCount(text: string): number | undefined {
  const count = /^\d+$/.test(text.trim()) ? Number(text) : 0
  return count >= 1 && count <= MAX_COUNT ? count : undefined
}

export function generateUuids(count: number): string[] {
  return Array.from({ length: count }, () => crypto.randomUUID())
}

export function formatUuid(uuid: string, { uppercase, hyphens }: UuidOptions): string {
  const text = hyphens ? uuid : uuid.replaceAll('-', '')
  return uppercase ? text.toUpperCase() : text
}
