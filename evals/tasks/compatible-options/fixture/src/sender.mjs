const DEFAULT_TIMEOUT = 1000;

/**
 * @param {(message: string, options: { timeout: number }) => Promise<unknown>} transport rejects when delivery fails
 */
export function createSender(transport) {
  return async function send(message, timeout = DEFAULT_TIMEOUT) {
    return transport(message, { timeout });
  };
}
