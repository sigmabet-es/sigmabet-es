const registry = require('../../api/registro.js');

exports.handler = async (event) => {
  if (event.httpMethod !== 'GET') {
    return { statusCode: 405, headers: { Allow: 'GET' }, body: '' };
  }

  const headers = {};
  let statusCode = 500;
  let body = '';
  await registry(event, {
    set statusCode(code) { statusCode = code; },
    setHeader(name, value) { headers[name] = value; },
    end(payload) { body = payload; },
  });
  return { statusCode, headers, body };
};
