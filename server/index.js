// Runs the skill as a web service, for hosting without AWS Lambda.
const express = require('express');
const { ExpressAdapter } = require('ask-sdk-express-adapter');

// verify checks Amazon's request signature and timestamp. Only tests turn it off.
function createApp(skill, { verify = true } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.get('/health', (req, res) => res.send('ok'));
  app.post('/', new ExpressAdapter(skill, verify, verify).getRequestHandlers());
  return app;
}

function main() {
  const { SKILL_ID, PORT = 3000 } = process.env;
  if (!/^amzn1\.ask\.skill\.[0-9a-f-]{36}$/.test(SKILL_ID)) {
    console.error('Set SKILL_ID to your Alexa skill ID (amzn1.ask.skill....).');
    process.exitCode = 1;
    return;
  }
  const { skill } = require('../lambda/index.js');
  const server = createApp(skill).listen(PORT, () => {
    console.log(`Listening on port ${server.address().port}`);
  });
  process.on('SIGTERM', () => server.close());
}

if (require.main === module) main();

module.exports = { createApp };
