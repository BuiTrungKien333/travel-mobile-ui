export const navigationQueryKeys = {
  session: (identity: string | null) => ["navigation", identity] as const,
  search: (identity: string | null, text: string) => ["navigation", identity, "search", text] as const,
};
