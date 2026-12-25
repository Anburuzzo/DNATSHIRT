/**
 * Small logging wrapper.
 *
 * - debug/info/warn only print in development builds (__DEV__).
 * - error always prints, so real failures stay visible in device logs.
 *
 * TODO(crash-reporting): forward `error` (and ErrorBoundary catches) to a
 * crash-reporting service once an account is chosen (e.g. Sentry). Do not
 * send secrets, tokens, or personal data in log messages.
 */
type LogArgs = unknown[];

function devOnly(method: "log" | "warn", args: LogArgs) {
  if (__DEV__) {
    // eslint-disable-next-line no-console
    console[method](...args);
  }
}

export const logger = {
  debug: (...args: LogArgs) => devOnly("log", args),
  info: (...args: LogArgs) => devOnly("log", args),
  warn: (...args: LogArgs) => devOnly("warn", args),
  error: (...args: LogArgs) => {
    // eslint-disable-next-line no-console
    console.error(...args);
    // TODO(crash-reporting): report to crash service here.
  },
};

export default logger;
