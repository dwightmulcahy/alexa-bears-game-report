// Runs the skill as a web service, for hosting without AWS Lambda.
const express = require('express');
const { ExpressAdapter } = require('ask-sdk-express-adapter');
const { log, timer } = require('../lambda/log');

// Logs every web request. Health checks and successes are only shown at debug level.
function logRequests(req, res, next) {
  const ms = timer();
  const send = res.send.bind(res);
  let reason;
  res.send = (body) => {
    if (res.statusCode >= 400) reason = String(body).slice(0, 300);
    return send(body);
  };
  res.on('finish', () => {
    const level = res.statusCode >= 400 ? 'warn' : 'debug';
    log[level]('Web request', {
      method: req.method, path: req.path.slice(0, 100), status: res.statusCode, ms: ms(), reason,
    });
  });
  next();
}

// verify checks Amazon's request signature and timestamp. Only tests turn it off.
function createApp(skill, { verify = true } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(logRequests);
  app.get('/health', (req, res) => res.send('ok'));
  app.post('/', new ExpressAdapter(skill, verify, verify).getRequestHandlers());
  return app;
}

function main() {
  const {
    SKILL_ID, VERSION = 'local', COMMIT, BUILT, PORT = 3000,
  } = process.env;
  if (!/^amzn1\.ask\.skill\.[0-9a-f-]{36}$/.test(SKILL_ID)) {
    log.error('Set SKILL_ID to your Alexa skill ID (amzn1.ask.skill....)', { SKILL_ID });
    process.exitCode = 1;
    return;
  }
  const { skill } = require('../lambda/index.js');
  const server = createApp(skill).listen(PORT, () => {
    log.info(`Listening on port ${server.address().port}`, {
      skill: VERSION, commit: COMMIT, built: BUILT, node: process.version, cpu: process.arch, id: SKILL_ID,
    });
  });
  process.on('SIGTERM', () => {
    log.info('Stopping');
    server.close();
  });
}

if (require.main === module) main();

module.exports = { createApp };
