import { io, type Socket } from "socket.io-client";
import { SOCKET_URL, SOCKET_URL_PATH } from "@/config/env";

export const socket: Socket = io(SOCKET_URL, {
  path: SOCKET_URL_PATH,
  withCredentials: true,
  autoConnect: false,
});
