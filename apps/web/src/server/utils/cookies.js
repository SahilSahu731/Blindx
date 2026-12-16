const secure = () => process.env.COOKIE_SECURE === "true" || process.env.NODE_ENV === "production";

export const cookieOptions = (maxAge) => ({ httpOnly: true, secure: secure(), sameSite: "strict", path: "/", ...(maxAge ? { maxAge } : {}) });
