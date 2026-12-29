// "When do the Bears play next?"
const { answer } = require('./answer');
const { getUpcoming } = require('./espn');
const { log } = require('./log');
const { pick } = require('./picker');

const LINES = [
  'Clear your schedule, and lower your expectations.',
  'Plan your disappointment accordingly.',
  'You have been warned.',
  'Bring snacks. You will need something to enjoy.',
  'Ditka is already nervous.',
  'It is not too late to make other plans.',
];
// ESPN's short names that sound wrong out loud.
const CHANNEL_NAMES = { 'NFL Net': 'NFL Network', NFLN: 'NFL Network' };

// The Echo's own time zone. Alexa shares it without asking for permission.
async function getTimeZone({ context }) {
  try {
    const { apiEndpoint, apiAccessToken, device } = context.System;
    const res = await fetch(`${apiEndpoint}/v2/devices/${device.deviceId}/settings/System.timeZone`, {
      headers: { Authorization: `Bearer ${apiAccessToken}` },
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) throw new Error(`Alexa returned HTTP ${res.status}`);
    const timeZone = await res.json();
    new Date().toLocaleString('en-US', { timeZone }); // throws if it is not a real zone
    return { timeZone, label: '' };
  } catch (err) {
    log.warn('No Echo time zone, using Chicago', { error: err });
    return { timeZone: 'America/Chicago', label: ' Chicago time' };
  }
}

function list(items) {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

function gameSpeech({ date, home, opponent, channels, timeSet }, { timeZone, label }) {
  const day = date.toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', timeZone,
  });
  // Newer Node versions put a narrow no-break space before AM and PM.
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone })
    .replace(/\s/g, ' ');
  const when = timeSet ? `${day} at ${time}${label}` : `${day}. The kickoff time is not set yet`;
  const where = home ? 'at home against' : 'on the road against';
  const names = channels.map((c) => CHANNEL_NAMES[c] || c);
  const channel = names.length
    ? `In the U.S., you can watch it on ${list(names)}.`
    : 'The channel has not been announced yet.';
  return `${where} the ${opponent}, ${when}. ${channel}`;
}

module.exports = answer('NextGameIntent', async (envelope) => {
  const [{ live, next }, zone] = await Promise.all([getUpcoming(), getTimeZone(envelope)]);
  const now = live ? `The Bears are playing the ${live.opponent} right now. ` : '';
  if (!next) return `${now}ESPN has no other Bears game on the schedule yet.`;
  return `${now}The next Bears game is ${gameSpeech(next, zone)} ${pick(LINES)}`;
});
