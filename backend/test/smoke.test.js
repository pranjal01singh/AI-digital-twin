const assert = require('node:assert/strict');
const http = require('node:http');
const test = require('node:test');
process.env.SKIP_DB_CONNECT = '1';
const app = require('../server');

function request(path) {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);

    server.listen(0, () => {
      const { port } = server.address();
      const req = http.get(`http://127.0.0.1:${port}${path}`, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          server.close(() => resolve({ statusCode: res.statusCode, body }));
        });
      });

      req.on('error', (err) => {
        server.close(() => reject(err));
      });
    });
  });
}

test('root endpoint responds', async () => {
  const res = await request('/');

  assert.equal(res.statusCode, 200);
  assert.equal(res.body, 'AI Digital Twin backend is running');
});

test('google callback validates missing code', async () => {
  const res = await request('/auth/google/callback');

  assert.equal(res.statusCode, 400);
  assert.equal(res.body, 'Missing Google OAuth code');
});
