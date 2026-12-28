const Alexa = require('ask-sdk-core');
const https = require('https');

const TEAM_ID = '3'; // Chicago Bears on ESPN
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';
// Public HTTPS copy of sounds/, pinned to a commit. Change the commit after replacing a sound.
const SOUNDS = 'https://cdn.jsdelivr.net/gh/dwightmulcahy/alexa-bears-game-report@3c4aeff9f866b91133446394e590885411a96093/sounds';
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

// Backhanded compliments, added after the season record when it is a winning one.
const WINNING_RECORD_LINES = [
  'Even Ditka would not believe it.',
  'They still suck, but now they suck with a winning record.',
  'That is almost impressive, for the Bears.',
  'Nobody is more surprised than the Bears.',
  'Amazing what happens when the other teams show up even worse.',
  'They suck a lot less than usual. Somebody write that down.',
  'Clearly, the schedule maker felt sorry for them.',
  'Enjoy it now. They are still the Bears.',
];

// Halftime while leading or tied: one insult.
const HALFTIME_LINES = [
  'Do not get excited. They still have a whole half to ruin this.',
  'Even a broken clock is right twice a day.',
  'The marching band is about to show them what teamwork looks like.',
  'They are celebrating already, because nobody told them there are two halves.',
  'I have seen this movie. The Bears do not make it to the end.',
];
// Halftime while losing: HALFTIME_LOSING_COUNT insults in a row.
const HALFTIME_LOSING_COUNT = 3;
const HALFTIME_LOSING_LINES = [
  'They need to learn how to play football, and they have about twelve minutes to do it.',
  'The best thing the Bears did in that half was leave the field.',
  'The marching band just gained more yards than the offense.',
  'The coach is drawing up a new play. It is called, catch the ball.',
  'The hot dog vendor has made more completions than the quarterback.',
  'Fans are asking for a refund, and so is the scoreboard.',
  'Their game plan appears to have been written in crayon.',
  'Even the goalposts are trying to leave early.',
];

function pickSome(list, count) {
  const left = [...list];
  return Array.from({ length: count }, () => left.splice(Math.floor(Math.random() * left.length), 1)[0]);
}
const pick = (list) => pickSome(list, 1)[0];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const soundTag = (file) => `<audio src="${SOUNDS}/${file}"/>`;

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

// The schedule gives scores as { value: 7 }, the scoreboard as '7'. No score yet gives NaN.
const points = ({ score }) => Number(score && typeof score === 'object' ? score.value : score);

function toGame(event, seasonType) {
  const comp = event.competitions[0];
  const isBears = (c) => String(c.id) === TEAM_ID;
  const bears = comp.competitors.find(isBears);
  const opponent = comp.competitors.find((c) => !isBears(c));
  return {
    id: event.id,
    seasonType,
    date: new Date(event.date),
    status: (comp.status && comp.status.type) || {},
    us: points(bears),
    them: points(opponent),
    opponent: esc(opponent.team.displayName),
  };
}

// Regular season (2) and playoffs (3) for one season; preseason is ignored.
async function getGames(season) {
  const pages = await Promise.all([2, 3].map((t) => getJson(
    `${ESPN}/teams/${TEAM_ID}/schedule?season=${season}&seasontype=${t}`,
  )));
  return pages.flatMap(({ events = [] }, i) => events.map((e) => toGame(e, [2, 3][i])));
}

// This week's Bears games. The scoreboard shows a new final before the schedule does.
async function getScoreboardGames() {
  try {
    const { events = [] } = await getJson(`${ESPN}/scoreboard`);
    return events
      .filter((e) => e.season.type !== 1
        && e.competitions[0].competitors.some((c) => String(c.id) === TEAM_ID))
      .map((e) => toGame(e, e.season.type));
  } catch (err) {
    console.error('Live scoreboard failed:', err);
    return [];
  }
}

const isFinal = (g) => g.status.completed === true && Number.isFinite(g.us) && Number.isFinite(g.them);

async function getLatest(now = new Date()) {
  // An NFL season is named for the year it starts in; January games belong to the year before.
  const season = now.getUTCMonth() >= 7 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const [board, schedule] = await Promise.all([getScoreboardGames(), getGames(season)]);
  const live = board.find((g) => g.status.state === 'in');
  // When both have the same game, keep only the scoreboard's final so the record counts it once.
  const finals = board.filter(isFinal);
  const seen = new Set(finals.map((g) => g.id));
  let games = [...finals, ...schedule.filter((g) => isFinal(g) && !seen.has(g.id))];
  if (!games.length) games = (await getGames(season - 1)).filter(isFinal);
  const last = games.sort((a, b) => b.date - a.date)[0];
  return { live, last, record: getRecord(games) };
}

// Regular season only, like the official standings.
function getRecord(games) {
  const regular = games.filter((g) => g.seasonType === 2);
  const wins = regular.filter((g) => g.us > g.them).length;
  const losses = regular.filter((g) => g.us < g.them).length;
  return { wins, losses, ties: regular.length - wins - losses };
}

function recordSpeech({ wins, losses, ties }) {
  if (!wins && !losses && !ties) return '';
  const record = `${wins} and ${losses}${ties ? ` and ${ties}` : ''}`;
  return ` Their regular season record is ${record}.${wins > losses ? ` ${pick(WINNING_RECORD_LINES)}` : ''}`;
}

function halftimeSpeech({ us, them, opponent }) {
  if (us < them) {
    return `It is halftime, and the Bears are losing to the ${opponent}, ${them} to ${us}. `
      + `${soundTag('sad-trombone.mp3')} ${pickSome(HALFTIME_LOSING_LINES, HALFTIME_LOSING_COUNT).join(' ')}`;
  }
  const state = us > them ? 'somehow beating' : 'tied with';
  return `It is halftime, and the Bears are ${state} the ${opponent}, ${us} to ${them}. ${pick(HALFTIME_LINES)}`;
}

function buildSpeech({ live, last, record }) {
  if (live && live.status.name === 'STATUS_HALFTIME') return halftimeSpeech(live);
  const intro = live ? 'The Bears are playing right now, so here is their last final score. ' : '';
  if (!last) return `${intro}I could not find a finished Bears game.`;

  const { us, them, opponent } = last;
  const day = last.date.toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: TZ,
  });

  if (us > them) {
    return `${intro}On ${day}, the Bears beat the ${opponent}, ${us} to ${them}. `
      + `${soundTag('cheer.mp3')} ${pick(WIN_LINES)}${recordSpeech(record)}`;
  }
  if (us < them) {
    return `${intro}On ${day}, the Bears lost to the ${opponent}, ${them} to ${us}. `
      + `${soundTag('sad-trombone.mp3')} ${pick(LOSS_LINES)}${recordSpeech(record)}`;
  }
  return `${intro}On ${day}, the Bears tied the ${opponent}, ${us} to ${them}. ${pick(TIE_LINES)}${recordSpeech(record)}`;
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

const builder = Alexa.SkillBuilders.custom()
  .addRequestHandlers(ResultHandler, HelpHandler, StopHandler, SessionEndedHandler)
  .addErrorHandlers(ErrorHandler)
  // Rejects other skills' requests when set. On Lambda, the trigger checks this instead.
  .withSkillId(process.env.SKILL_ID);

exports.handler = builder.lambda(); // AWS Lambda
exports.skill = builder.create(); // server/index.js
