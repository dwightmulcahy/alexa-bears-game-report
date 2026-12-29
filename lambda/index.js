const fs = require('fs');
const Alexa = require('ask-sdk-core');
const { getLatest, getStats } = require('./espn');
const { liveSpeech } = require('./live');
const { log, timer } = require('./log');
const { pick, pickSome } = require('./picker');
const lines = require('./sayings');

// Public HTTPS copy of sounds/, pinned to a commit. Change the commit after replacing a sound.
const SOUNDS = 'https://cdn.jsdelivr.net/gh/dwightmulcahy/alexa-bears-game-report@aad6b535c3aa251271722c85ebef5950ea421b2f/sounds';
const TZ = 'America/Chicago';

const soundTag = (file) => `<audio src="${SOUNDS}/${file}"/>`;
// The worse the score, the worse the sound.
function losingSound({ us, them }) {
  if (them - us >= lines.BLOWOUT) return soundTag('boo.mp3');
  return them - us >= 10 ? soundTag('groan.mp3') : soundTag('sad-trombone.mp3');
}
const isPlayoff = (g) => g.seasonType === 3;
const isHalftime = (g) => g.status.name === 'STATUS_HALFTIME';
const roundName = (g) => (lines.ROUNDS[g.week] || { name: 'the playoffs' }).name;

// Each report gets exactly one insult, from one randomly picked kind. Kinds that do not apply are undefined.
function oneInsult(...kinds) {
  const usable = kinds.filter(Boolean);
  return usable[Math.floor(Math.random() * usable.length)]();
}
const from = (list) => () => pick(list);

// A roast from the box score, if anything in it was bad enough.
function statRoast(stats, half = false) {
  const bad = stats ? lines.STAT_LINES.filter((l) => l.when(stats, half)) : [];
  return bad.length ? () => pickSome(bad, 1, lines.STAT_LINES)[0].say(stats) : undefined;
}

function rivalry({ opponentId, us, them }) {
  const rival = lines.RIVALS[opponentId];
  return rival && from(us > them ? rival.win : rival.loss);
}

function halftimeSpeech(game, stats) {
  const { us, them, opponent } = game;
  const start = `It is halftime${isPlayoff(game) ? ` in ${roundName(game)}` : ''}, and the Bears are`;
  if (us < them) {
    const insults = isPlayoff(game) ? lines.PLAYOFF_HALFTIME_LOSING_LINES : lines.HALFTIME_LOSING_LINES;
    return [
      `${start} losing to the ${opponent}, ${them} to ${us}.`,
      losingSound(game),
      oneInsult(from(insults), statRoast(stats, true)),
    ];
  }
  const state = us > them ? 'somehow beating' : 'tied with';
  return [
    `${start} ${state} the ${opponent}, ${us} to ${them}.`,
    oneInsult(from(lines.HALFTIME_LINES), statRoast(stats, true)),
  ];
}

function playoffSpeech(start, game, record, stats) {
  const { us, them, opponent, week } = game;
  const superBowl = week === lines.SUPER_BOWL;
  const played = `${record.wins} and ${record.losses} in the playoffs.`;
  if (us > them) {
    const round = lines.ROUNDS[week];
    return [
      `${start} beat the ${opponent}, ${us} to ${them}.`,
      ...Array(superBowl ? 2 : 1).fill(soundTag('cheer.mp3')),
      ...(round ? [round.next] : []),
      `They are ${played}`,
      oneInsult(from(superBowl ? lines.SUPER_BOWL_WIN_LINES : lines.PLAYOFF_WIN_LINES), rivalry(game), statRoast(stats)),
    ];
  }
  return [
    `${start} lost to the ${opponent}, ${them} to ${us}.`,
    soundTag('sad-trombone.mp3'),
    `Their season is over. They finished ${played}`,
    oneInsult(from(superBowl ? lines.SUPER_BOWL_LOSS_LINES : lines.PLAYOFF_LOSS_LINES), rivalry(game), statRoast(stats)),
  ];
}

function finalSpeech(game, record, stats) {
  const { us, them, opponent } = game;
  const day = game.date.toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone: TZ,
  });
  if (isPlayoff(game)) return playoffSpeech(`On ${day}, in ${roundName(game)}, the Bears`, game, record, stats);
  const { wins, losses, ties } = record;
  const recordSpeech = `Their regular season record is ${wins} and ${losses}${ties ? ` and ${ties}` : ''}.`;
  const compliment = wins > losses ? from(lines.WINNING_RECORD_LINES) : undefined;
  const start = `On ${day}, the Bears`;
  if (us > them) {
    return [
      `${start} beat the ${opponent}, ${us} to ${them}.`,
      soundTag('cheer.mp3'),
      recordSpeech,
      oneInsult(from(lines.WIN_LINES), compliment, rivalry(game), statRoast(stats)),
    ];
  }
  if (us < them) {
    const insults = them - us >= lines.BLOWOUT ? lines.BLOWOUT_LINES : lines.LOSS_LINES;
    return [
      `${start} lost to the ${opponent}, ${them} to ${us}.`,
      losingSound(game),
      recordSpeech,
      oneInsult(from(insults), compliment, rivalry(game), statRoast(stats)),
    ];
  }
  return [
    `${start} tied the ${opponent}, ${us} to ${them}.`,
    soundTag('crickets.mp3'),
    recordSpeech,
    oneInsult(from(lines.TIE_LINES), statRoast(stats)),
  ];
}

async function report() {
  const { live, last, record } = await getLatest();
  const game = live || last;
  if (game) {
    log.info('Game', {
      id: game.id, status: game.status.name, bears: game.us, opponent: game.opponent, them: game.them,
    });
  }
  if (live && isHalftime(live)) return halftimeSpeech(live, await getStats(live.id)).join(' ');
  if (live) return liveSpeech(live);
  if (!last) return 'I could not find a finished Bears game.';
  return finalSpeech(last, record, await getStats(last.id)).join(' ');
}

const isIntent = (h, ...names) => Alexa.getRequestType(h.requestEnvelope) === 'IntentRequest'
  && names.includes(Alexa.getIntentName(h.requestEnvelope));

const ResultHandler = {
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'LaunchRequest'
    || isIntent(h, 'GetResultIntent'),
  async handle(h) {
    let speech;
    try {
      speech = await report();
    } catch (err) {
      log.error('Score lookup failed', { error: err, stack: err.stack });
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
    const { reason, error } = h.requestEnvelope.request;
    // Alexa reports problems with a reply here, such as a sound it could not play.
    if (error) log.error('Alexa rejected a reply', { type: error.type, error: error.message });
    else log.info('Session ended', { reason });
    return h.responseBuilder.getResponse();
  },
};
const ErrorHandler = {
  canHandle: () => true,
  handle(h, err) {
    log.error('Request failed', { error: err, stack: err.stack });
    return h.responseBuilder.speak('Sorry, I fumbled that one.').withShouldEndSession(true).getResponse();
  },
};

const LogRequest = {
  process(h) {
    const { request, session } = h.requestEnvelope;
    h.attributesManager.getRequestAttributes().ms = timer();
    log.info('Alexa request', {
      type: request.type,
      intent: request.intent && request.intent.name,
      locale: request.locale,
      new: session && session.new,
    });
  },
};
const LogReply = {
  process(h, response) {
    const { ssml = '' } = (response && response.outputSpeech) || {};
    const text = ssml.replace(/<audio src="[^"]*\/([^"/]+)"\/>/g, '[$1]').replace(/<\/?speak>/g, '');
    log.info('Reply', { ms: h.attributesManager.getRequestAttributes().ms(), text });
  },
};

const features = fs.readdirSync(__dirname)
  .filter((file) => file.startsWith('feature-'))
  .map((file) => require(`./${file}`));

const builder = Alexa.SkillBuilders.custom()
  .addRequestHandlers(ResultHandler, ...features, HelpHandler, StopHandler, SessionEndedHandler)
  .addErrorHandlers(ErrorHandler)
  .addRequestInterceptors(LogRequest)
  .addResponseInterceptors(LogReply)
  // Rejects other skills' requests when set. On Lambda, the trigger checks this instead.
  .withSkillId(process.env.SKILL_ID);

exports.handler = builder.lambda(); // AWS Lambda
exports.skill = builder.create(); // server/index.js
exports.SOUNDS = SOUNDS; // scripts/check-feed.js
