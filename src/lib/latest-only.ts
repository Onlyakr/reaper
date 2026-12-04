/**
 * Lets only the newest load land. A list is loaded on mount, on focus, on a timer and after each
 * end, so an older load can resolve after a newer one; its result is dropped, not shown. Each
 * returned promise still settles, so a caller waiting on its refresh is never left hanging.
 */
export function latestOnly() {
  let latest = 0;
  return <T>(
    load: Promise<T>,
    onValue: (value: T) => void,
    onError: (reason: unknown) => void,
  ): Promise<void> => {
    const request = ++latest;
    return load.then(
      (value) => {
        if (request === latest) onValue(value);
      },
      (reason: unknown) => {
        if (request === latest) onError(reason);
      },
    );
  };
}
