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
  'The scoreboard operator asked if he could stop early, out of pity.',
  'I have seen shopping carts with better direction than that offense.',
  'The quarterback threw to the wrong team so often, they offered him a jersey.',
  'Their playbook is one page long, and it is a coloring page.',
  'They suck. That is not an insult, it is a statistic.',
  'The offensive line had all the stopping power of a wet paper towel.',
  'Somebody tell them the ball is the brown pointy thing.',
  'They put the fun in fundamentals, and then they fumbled it.',
  'The punter should get the game ball. He was the only one who got enough practice.',
  'Bears are supposed to hibernate after the season, not during the game.',
  'The mascot asked to wear a different costume.',
  'I would say they played like children, but children try.',
  'Their best play of the day was the coin toss.',
  'A traffic cone would have made more tackles.',
  'Even the Gatorade wanted to be dumped on the other coach.',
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
  'That record is like a clean gas station bathroom. Nice, but do not ask questions.',
  'They are the best bad team in football.',
  'Even a blind squirrel finds a nut, and this one found several.',
  'Statistically, this had to happen eventually.',
  'Ditka asked for a recount.',
  'Good for them. Participation trophies are getting very competitive.',
  'They still suck. The other teams are just being polite.',
];

// ESPN's playoff week numbers. Week 4 is the Pro Bowl.
const SUPER_BOWL = 5;
const ROUNDS = {
  1: { name: 'the Wild Card round', next: 'Two more wins and they are in the Super Bowl. Do not hold your breath.' },
  2: { name: 'the Divisional round', next: 'One more win and they are in the Super Bowl. Something will go wrong.' },
  3: { name: 'the NFC Championship game', next: 'They are going to the Super Bowl. Check the temperature in hell.' },
  [SUPER_BOWL]: { name: 'the Super Bowl', next: 'The Bears are the champions. No, this is not a malfunction.' },
};
const PLAYOFF_WIN_LINES = [
  'A playoff win! Even Ditka is checking the replay.',
  'They still suck, but they suck deep into January.',
  'The other team must have thought the game was tomorrow.',
  'Take a picture. Your grandchildren will never believe you.',
  'Not bad for a team that usually spends January on the couch.',
];
// After a playoff loss: PLAYOFF_LOSS_COUNT insults in a row.
const PLAYOFF_LOSS_COUNT = 3;
const PLAYOFF_LOSS_LINES = [
  'They got all dressed up for the playoffs and forgot to bring a football team.',
  'All that work, just to be embarrassed on national television.',
  'The good news is, they cannot lose again until next season.',
  'Their tee times are already booked.',
  'They need to learn how to play football. They now have eight months.',
  'The bus is running, and it is the only thing that ran well today.',
  'They made the playoffs, and the playoffs would like an apology.',
  'The locker room is being cleaned out faster than their pass protection fell apart.',
  'They suck, and now they have the whole off season to think about it.',
  'There is always next year. There has been always next year for a long time.',
  'Hibernation starts now. Do not wake them until August.',
  'The season is over, and so is the pretending.',
];
const SUPER_BOWL_WIN_LINES = [
  'I have checked the score four times. It is still true.',
  'Somebody wake up Ditka. He is not going to believe it.',
  'They do not suck. I will deny saying that tomorrow.',
];
const SUPER_BOWL_LOSS_LINES = [
  'The whole planet was watching, and that is what they came up with.',
  'The commercials had a better game plan.',
  'The halftime show put up more of a fight.',
  'They came all that way to prove everyone right. They suck.',
  'The confetti is the wrong color, and it is all their fault.',
  'They finally got to the big stage, and they fell off it.',
  'Second place is just the best team that sucks.',
  'Even the coin toss was embarrassed for them.',
  'Somewhere, Ditka just threw his television out the window.',
];
const PLAYOFF_HALFTIME_LOSING_LINES = [
  'They are thirty minutes from the couch.',
  'Somebody start the bus.',
  'This is the playoffs. Nobody appears to have told the Bears.',
  'The equipment manager is already packing.',
  'They waited all year for this, and this is what they brought.',
  'Their season is on life support, and the offense is standing on the hose.',
  'The golf course just called to confirm for tomorrow.',
  'Win or go home, and they have already looked up directions.',
  'The playoffs are for good teams. There seems to have been a mix up.',
  'They suck at the worst possible time, which at least takes planning.',
  'Ditka has left the room, and he took the remote with him.',
];

// Halftime while leading or tied: one insult.
const HALFTIME_LINES = [
  'Do not get excited. They still have a whole half to ruin this.',
  'Even a broken clock is right twice a day.',
  'The marching band is about to show them what teamwork looks like.',
  'They are celebrating already, because nobody told them there are two halves.',
  'I have seen this movie. The Bears do not make it to the end.',
  'They are playing well. Somebody check that those are really the Bears.',
  'Enjoy the score now, because this is the part where they remember who they are.',
  'Half a game of good football. That is a new season high.',
  'Please do not wake them. They think they are a good team.',
  'There is plenty of time left to disappoint everyone.',
  'Even Ditka is nervous, and he has seen this team before.',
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
  'If they need a pep talk, tell them the bus leaves early if they give up.',
  'The offense went three and out so fast, the punter pulled a muscle.',
  'They are not running a hurry up offense. They are running a give up offense.',
  'The defense is missing. If found, please return it to the locker room.',
  'They suck, and there is a whole half of it left.',
  'The peewee team playing at halftime is favored by ten.',
  'The locker room whiteboard just says, sorry.',
  'At this point, the best strategy is to hide the ball and go home.',
  'The water boy has asked to be traded.',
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
    week: event.week && event.week.number,
    date: new Date(event.date),
    status: (comp.status || event.status || {}).type || {},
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
  return { live, last, record: last && getRecord(games, last) };
}

const isPlayoff = (g) => g.seasonType === 3;
const roundName = (g) => (ROUNDS[g.week] || { name: 'the playoffs' }).name;

// Regular season record, or the playoff record once the last game is a playoff game.
function getRecord(games, last) {
  const counted = games.filter((g) => g.seasonType === last.seasonType);
  const wins = counted.filter((g) => g.us > g.them).length;
  const losses = counted.filter((g) => g.us < g.them).length;
  return { wins, losses, ties: counted.length - wins - losses };
}

function recordSpeech({ wins, losses, ties }) {
  const record = `${wins} and ${losses}${ties ? ` and ${ties}` : ''}`;
  return ` Their regular season record is ${record}.${wins > losses ? ` ${pick(WINNING_RECORD_LINES)}` : ''}`;
}

function playoffSpeech(day, { us, them, opponent, week }, { wins, losses }) {
  const round = ROUNDS[week];
  const start = `On ${day}, in ${roundName({ week })}, the Bears`;
  const record = `${wins} and ${losses} in the playoffs.`;
  if (us > them) {
    const superBowl = week === SUPER_BOWL;
    const cheer = soundTag('cheer.mp3');
    return `${start} beat the ${opponent}, ${us} to ${them}. ${superBowl ? cheer + cheer : cheer} `
      + `${round ? `${round.next} ` : ''}${pick(superBowl ? SUPER_BOWL_WIN_LINES : PLAYOFF_WIN_LINES)} They are ${record}`;
  }
  const lines = week === SUPER_BOWL ? SUPER_BOWL_LOSS_LINES : PLAYOFF_LOSS_LINES;
  return `${start} lost to the ${opponent}, ${them} to ${us}. ${soundTag('sad-trombone.mp3')} `
    + `Their season is over. ${pickSome(lines, PLAYOFF_LOSS_COUNT).join(' ')} They finished ${record}`;
}

function halftimeSpeech(game) {
  const { us, them, opponent } = game;
  const start = `It is halftime${isPlayoff(game) ? ` in ${roundName(game)}` : ''}, and the Bears are`;
  if (us < them) {
    const lines = isPlayoff(game) ? PLAYOFF_HALFTIME_LOSING_LINES : HALFTIME_LOSING_LINES;
    return `${start} losing to the ${opponent}, ${them} to ${us}. `
      + `${soundTag('sad-trombone.mp3')} ${pickSome(lines, HALFTIME_LOSING_COUNT).join(' ')}`;
  }
  const state = us > them ? 'somehow beating' : 'tied with';
  return `${start} ${state} the ${opponent}, ${us} to ${them}. ${pick(HALFTIME_LINES)}`;
}

function buildSpeech({ live, last, record }) {
  if (live && live.status.name === 'STATUS_HALFTIME') return halftimeSpeech(live);
  const intro = live ? 'The Bears are playing right now, so here is their last final score. ' : '';
  if (!last) return `${intro}I could not find a finished Bears game.`;

  const { us, them, opponent } = last;
  const day = last.date.toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: TZ,
  });

  if (isPlayoff(last)) return intro + playoffSpeech(day, last, record);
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
