import Storage from "expo-sqlite/kv-store";

function attempt<Value>(action: () => Value): Value | null {
  try {
    return action();
  } catch {
    return null;
  }
}

/** Small preferences of this device. */
export const readPreference = (key: string) => attempt(() => Storage.getItemSync(key));
export const writePreference = (key: string, value: string) =>
  attempt(() => Storage.setItemSync(key, value));

/**
 * A phone closes the apps that are not in sight when it needs room, so what is half typed is
 * kept until it is sent or the person signs out.
 */
export const tabStore = {
  read: readPreference,
  write: writePreference,
  /** Removes everything whose name starts like this. */
  clear: (prefix: string) =>
    attempt(() => {
      for (const key of Storage.getAllKeysSync()) {
        if (key.startsWith(prefix)) Storage.removeItemSync(key);
      }
    }),
};
