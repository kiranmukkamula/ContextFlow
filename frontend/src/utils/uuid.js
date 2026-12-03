const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Checks whether a value is a canonical UUID string.
 */
export const isValidUuid = (value) => typeof value === 'string' && UUID_REGEX.test(value);
