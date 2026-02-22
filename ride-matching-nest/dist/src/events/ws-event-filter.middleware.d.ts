import { Socket } from 'socket.io';
export declare function wsEventFilter(socket: Socket, packet: [string, ...any[]], next: (err?: Error) => void): void;
