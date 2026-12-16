/** The addresses the site is served from. Pages from anywhere else can't write or connect. */
export const origins = () => new Set(
  [process.env.CLIENT_URL || "http://localhost:3000", ...(process.env.ADDITIONAL_CLIENT_ORIGINS || "").split(",")]
    .map((value) => value.trim().replace(/\/$/, "")).filter(Boolean),
);
