import { z } from "zod";

const envSchema = z.object({
  VITE_API_URL: z.url("Invalid url").optional().or(z.literal("")),
});

export const env = envSchema.parse(import.meta.env);

export const PROXY_BASE_PATH = "/chat-app";
export const PROXY_URL_PATH = `${PROXY_BASE_PATH}/api`;
const apiOrigin = env.VITE_API_URL?.replace(/\/+$/, "") ?? "";

if (import.meta.env.PROD && !apiOrigin) {
  throw new Error("VITE_API_URL must be set for production builds");
}

export const API_BASE_URL = apiOrigin
  ? `${apiOrigin}/api`
  : PROXY_URL_PATH;
export const SOCKET_URL = apiOrigin || undefined;
export const SOCKET_URL_PATH = apiOrigin
  ? "/socket.io"
  : `${PROXY_BASE_PATH}/socket.io`;
