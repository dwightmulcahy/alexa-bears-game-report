const Alexa = require('ask-sdk-core');
const AWS = require('aws-sdk');
const https = require('https');

const TEAM_ID = '3'; // Chicago Bears on ESPN
const TZ = 'America/Chicago';

const WIN_LINES = [
  'Bear down! Somebody finally read the playbook.',
  'Victory! Enjoy it, and act like you have been here before.',
  'That is how you play football! Now do it again next week.',
  'The Bears won! Please check outside for flying pigs.',
  'A win! Quick, frame the scoreboard.',
];
const LOSS_LINES = [
  'They need to learn how to play football.',
  'Somebody buy that team a copy of Football for Dummies.',
  'Reminder to the Bears: the goal is to get the ball into the end zone. The other end zone.',
  'I have seen better tackling at a pillow fight.',
  'The peewee league called. They do not want them either.',
  'The offense was so offensive, it should come with an apology.',
  'Maybe next week they should try bringing a football team.',
  'That defense had more holes than Swiss cheese.',
  'Practice is at eight a.m. Attendance is clearly optional.',
  'I am only a speaker, and I could have covered that receiver.',
];
const TIE_LINES = ['A tie. They could not even lose properly.'];

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function soundTag(file) {
  const s3 = new AWS.S3({
    region: process.env.S3_PERSISTENCE_REGION,
    signatureVersion: 'v4',
  });
  const url = s3.getSignedUrl('getObject', {
    Bucket: process.env.S3_PERSISTENCE_BUCKET,
    Key: `Media/${file}`,
    Expires: 300,
  });
  return `<audio src="${esc(url)}"/>`;
}

function getJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': 'bears-game-report' } }, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        reject(new Error(`ESPN returned HTTP ${res.statusCode}`));
        return;
      }
      res.setEncoding('utf8');
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('error', reject);
      res.on('end', () => {
        try { resolve(JSON.parse(body)); } catch (e) { reject(e); }
      });
    });
    req.setTimeout(3000, () => req.destroy(new Error('ESPN timed out')));
    req.on('error', reject);
  });
}

// Regular season (2) and playoffs (3) for one season; preseason is ignored.
async function getGames(season) {
  const base = `https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/${TEAM_ID}/schedule`;
  const pages = await Promise.all([2, 3].map((t) => getJson(`${base}?season=${season}&seasontype=${t}`)));
  return pages.flatMap((p) => p.events || []).map((event) => {
    const comp = event.competitions[0];
    const isBears = (c) => String(c.id) === TEAM_ID;
    return {
      date: new Date(event.date),
      status: (comp.status && comp.status.type) || {},
      bears: comp.competitors.find(isBears),
      opponent: comp.competitors.find((c) => !isBears(c)),
    };
  });
}

const isFinal = (g) => g.status.completed === true && g.bears.score && g.opponent.score;

async function getLatest(now = new Date()) {
  // An NFL season is named for the year it starts in; January games belong to the year before.
  const season = now.getUTCMonth() >= 7 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  let games = await getGames(season);
  const live = games.some((g) => g.status.state === 'in');
  if (!games.some(isFinal)) games = await getGames(season - 1);
  const last = games.filter(isFinal).sort((a, b) => b.date - a.date)[0];
  return { live, last };
}

function buildSpeech({ live, last }) {
  const intro = live ? 'The Bears are playing right now, so here is their last final score. ' : '';
  if (!last) return `${intro}I could not find a finished Bears game.`;

  const us = Number(last.bears.score.value);
  const them = Number(last.opponent.score.value);
  const opponent = esc(last.opponent.team.displayName);
  const day = last.date.toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: TZ,
  });

  if (us > them) {
    return `${intro}On ${day}, the Bears beat the ${opponent}, ${us} to ${them}. `
      + `${soundTag('cheer.mp3')} ${pick(WIN_LINES)}`;
  }
  if (us < them) {
    return `${intro}On ${day}, the Bears lost to the ${opponent}, ${them} to ${us}. `
      + `${soundTag('sad-trombone.mp3')} ${pick(LOSS_LINES)}`;
  }
  return `${intro}On ${day}, the Bears tied the ${opponent}, ${us} to ${them}. ${pick(TIE_LINES)}`;
}

const isIntent = (h, ...names) => Alexa.getRequestType(h.requestEnvelope) === 'IntentRequest'
  && names.includes(Alexa.getIntentName(h.requestEnvelope));

const ResultHandler = {
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'LaunchRequest'
    || isIntent(h, 'GetResultIntent'),
  async handle(h) {
    let speech;
    try {
      speech = buildSpeech(await getLatest());
    } catch (err) {
      console.error('Score lookup failed:', err);
      speech = 'I could not reach the scoreboard. Try again in a minute.';
    }
    return h.responseBuilder.speak(speech).withShouldEndSession(true).getResponse();
  },
};
const HelpHandler = {
  canHandle: (h) => isIntent(h, 'AMAZON.HelpIntent', 'AMAZON.FallbackIntent'),
  handle: (h) => h.responseBuilder.speak('Ask me: did the Bears win?')
    .reprompt('Try saying: did the Bears win?').getResponse(),
};
const StopHandler = {
  canHandle: (h) => isIntent(h, 'AMAZON.StopIntent', 'AMAZON.CancelIntent', 'AMAZON.NavigateHomeIntent'),
  handle: (h) => h.responseBuilder.speak('Bear down!').withShouldEndSession(true).getResponse(),
};
const SessionEndedHandler = {
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'SessionEndedRequest',
  handle(h) {
    console.log('Session ended:', JSON.stringify(h.requestEnvelope.request));
    return h.responseBuilder.getResponse();
  },
};
const ErrorHandler = {
  canHandle: () => true,
  handle(h, err) {
    console.error(err);
    return h.responseBuilder.speak('Sorry, I fumbled that one.').withShouldEndSession(true).getResponse();
  },
};

exports.handler = Alexa.SkillBuilders.custom()
  .addRequestHandlers(ResultHandler, HelpHandler, StopHandler, SessionEndedHandler)
  .addErrorHandlers(ErrorHandler)
  .lambda();
