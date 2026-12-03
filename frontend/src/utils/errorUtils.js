/**
 * Recursively extracts readable error text from DRF/Axios error responses.
 */
export const extractApiErrorMessage = (err, fallback = 'An unexpected error occurred.') => {
  if (!err) return fallback;
  if (typeof err === 'string') return err;

  const data = err?.response?.data;
  if (!data) {
    return err?.message || fallback;
  }

  if (typeof data === 'string') return data;

  const flattenValues = (val) => {
    if (!val) return [];
    if (typeof val === 'string') return [val];
    if (Array.isArray(val)) return val.flatMap(flattenValues);
    if (typeof val === 'object') {
      return Object.entries(val).flatMap(([k, v]) => {
        const nested = flattenValues(v);
        // Include field context only for named fields (not numeric list indices)
        if (/^\d+$/.test(k)) return nested;
        return nested;
      });
    }
    return [String(val)];
  };

  const priority =
    data.detail ||
    data.error ||
    data.message ||
    data.non_field_errors ||
    data.selected_message_ids ||
    data.conflicts ||
    data;

  const messages = flattenValues(priority);
  if (messages.length > 0) {
    return Array.from(new Set(messages)).join(' ');
  }

  return err?.message || fallback;
};
