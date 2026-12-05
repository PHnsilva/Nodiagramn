// Test-only guard: deny network through Node APIs without changing OS settings.
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import dgram from 'node:dgram';
const denied = () => { throw new Error('Rede bloqueada durante a validação offline.'); };
http.request = http.get = https.request = https.get = denied;
net.connect = net.createConnection = tls.connect = dgram.createSocket = denied;
net.Socket.prototype.connect = denied;
globalThis.fetch = denied;
