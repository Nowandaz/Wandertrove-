const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** True for text shaped like a database id. Anything else can be treated as "not found" without asking the server. */
export function isUuid(value: string): boolean {
  return UUID.test(value)
}
