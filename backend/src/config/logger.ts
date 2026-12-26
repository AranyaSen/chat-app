import pino from "pino";
import { env } from "./env.js";

const usePrettyTransport =
  env.NODE_ENV === "development" && !process.env.VERCEL;

export const logger = pino({
  level: env.LOG_LEVEL,

  // transport: usePrettyTransport
  //   ? {
  //       target: "pino-pretty",
  //       options: {
  //         colorize: true,
  //         translateTime: "SYS:standard",
  //         ignore: "pid,hostname",
  //       },
  //     }
  //   : undefined,

  redact: {
    paths: [
      "password",
      "password_hash",
      "*.password",
      "*.password_hash",
      "token",
      "*.token",
      "req.query.token",
      "accessToken",
      "refreshToken",
      "req.headers.authorization",
      "req.headers.cookie",
    ],
    censor: "[REDACTED]",
  },
});
