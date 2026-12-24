export const REQUESTED_TLV_MAX = 9999;
export const REQUESTED_TLV_MAX_ERROR = 'Requested TLV field can not be greater than 9999.';

export const validateRequestedTlv = (value: unknown): string | null => {
    if (value === null || value === undefined || String(value).trim() === '') return null;
    const n = Number(value);
    if (Number.isNaN(n)) return null;
    if (n > REQUESTED_TLV_MAX) return REQUESTED_TLV_MAX_ERROR;
    return null;
};

/** Allow digits and one decimal only (details screen). Does not alter values over the max. */
export const sanitizeRequestedTlvText = (raw: string): string => {
    return raw.replace(/[^0-9.]/g, '').replace(/(\..*)\..*/g, '$1');
};