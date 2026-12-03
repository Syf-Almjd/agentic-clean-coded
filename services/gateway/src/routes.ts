// prefix → env var holding the upstream URL. Migrators add a line per adopted slice.
export const routes: Record<string, string> = {
  identity: "IDENTITY_URL",
  notification: "NOTIFICATION_URL",
};
