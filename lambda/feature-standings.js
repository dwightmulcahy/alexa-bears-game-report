// "What place are the Bears in?"
const { answer } = require('./answer');
const { TEAM_ID, getJson } = require('./espn');
const { pick } = require('./picker');

// level=3 groups teams by division.
const URL = 'https://site.api.espn.com/apis/v2/sports/football/nfl/standings?level=3';
const PLACES = ['first', 'second', 'third', 'last'];
const PLAYOFF_SEEDS = 7;
const FIRST_LINES = [
  'Somebody has to be first. It is still a surprise.',
  'Take a screenshot.',
  'Even Ditka checked it twice.',
  'It says more about the rest of the division, honestly.',
];
const MIDDLE_LINES = [
  'Not good, not terrible. Just the Bears.',
  'Close enough to hope, which is the cruel part.',
  'They suck at a very average level.',
];
const LAST_LINES = [
  'They are holding up the whole division, like a foundation.',
  'The good news is, they cannot go any lower.',
  'They suck, and now there is a chart to prove it.',
];

const findDivision = (group) => {
  if (group.standings) return group.standings.entries.some((e) => String(e.team.id) === TEAM_ID) && group;
  return group.children.map(findDivision).find(Boolean);
};

function toTeam({ team, stats }) {
  const stat = Object.fromEntries(stats.map((s) => [s.name, s]));
  const { wins, losses, ties } = stat;
  return {
    isBears: String(team.id) === TEAM_ID,
    name: team.displayName,
    seed: stat.playoffSeed.value,
    record: `${wins.value} and ${losses.value}${ties.value ? ` and ${ties.value}` : ''}`,
    clinched: stat.clincher && stat.clincher.displayValue,
  };
}

function playoffSpeech({ seed, clinched }) {
  if (clinched === 'e') return 'They are out of the playoffs. The couch is ready.';
  if (clinched) return `They have clinched a playoff spot, and they are the number ${seed} seed.`;
  if (seed <= PLAYOFF_SEEDS) return `Right now, they are the number ${seed} seed in the playoffs.`;
  return `Right now, they are number ${seed} in the conference, and only ${PLAYOFF_SEEDS} teams make the playoffs.`;
}

module.exports = answer('StandingsIntent', async () => {
  const division = findDivision(await getJson(URL));
  // ESPN ranks the whole conference, tie-breakers included, so seed order is also division order.
  const teams = division.standings.entries.map(toTeam).sort((a, b) => a.seed - b.seed);
  const place = teams.findIndex((t) => t.isBears);
  const bears = teams[place];
  const others = teams.filter((t) => !t.isBears).map((t) => `The ${t.name} are ${t.record}.`);
  const lines = [FIRST_LINES, MIDDLE_LINES, MIDDLE_LINES, LAST_LINES][place];
  return [
    `The Bears are ${PLACES[place]} in the NFC North, at ${bears.record}.`,
    pick(lines),
    ...others,
    playoffSpeech(bears),
  ].join(' ');
});
