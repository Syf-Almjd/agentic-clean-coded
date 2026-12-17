const DEFAULT_TIMEOUT = 1000;

/**
 * @param {(message: string, options: { timeout: number }) => Promise<unknown>} transport rejects when delivery fails
 */
export function createSender(transport) {
  // options can also be a number, the timeout. Published callers depend on it.
  return async function send(message, options = {}) {
    const { timeout = DEFAULT_TIMEOUT, retries = 0 } = typeof options === 'number' ? { timeout: options } : options;
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await transport(message, { timeout });
      } catch (error) {
        if (attempt >= retries) throw error;
      }
    }
  };
}
