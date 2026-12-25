/** Storage may be blocked or full, so failures are ignored: nothing here is essential. */
function attempt<Value>(action: () => Value): Value | null {
  try {
    return action();
  } catch {
    return null;
  }
}

/** Small preferences of this device. */
export const readPreference = (key: string) => attempt(() => localStorage.getItem(key));
export const writePreference = (key: string, value: string) =>
  attempt(() => localStorage.setItem(key, value));

/** Lives as long as the tab, reloads included. */
export const tabStore = {
  read: (key: string) => attempt(() => sessionStorage.getItem(key)),
  write: (key: string, value: string) => attempt(() => sessionStorage.setItem(key, value)),
  /** Removes everything whose name starts like this. */
  clear: (prefix: string) =>
    attempt(() => {
      for (const key of Object.keys(sessionStorage)) {
        if (key.startsWith(prefix)) sessionStorage.removeItem(key);
      }
    }),
};
