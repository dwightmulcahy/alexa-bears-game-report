// Everything Alexa says about the Bears. Edit freely. Each report uses one of these.

const WIN_LINES = [
  'Bear down! Somebody finally read the playbook.',
  'Victory! Enjoy it, and act like you have been here before.',
  'That is how you play football! Now do it again next week.',
  'The Bears won! Please check outside for flying pigs.',
  'A win! Quick, frame the scoreboard.',
  'They won. The other team should be ashamed of themselves.',
  'A win for the Bears. Somewhere, a statistician is double checking.',
  'They remembered which end zone was theirs. Real progress.',
  'Congratulations to the Bears, who were slightly less terrible than somebody else.',
  'They won, and nobody is more confused than they are.',
  'Even a stopped clock wins a football game sometimes.',
  'They still suck, but today somebody sucked more.',
  'Ditka almost smiled. Almost.',
  'The Bears won. Please remain calm and wait for next week.',
  'Winning ugly still counts, and nobody does ugly like the Bears.',
  'They finally played like they had met each other before.',
  'Good win. Now watch them ruin it next week.',
  'The other team must have left the game plan on the bus.',
  'Do not plan the parade. It was one game.',
  'They won, which proves that anything can happen.',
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
const TIE_LINES = [
  'A tie. They could not even lose properly.',
  'All that running around, and nobody won. How very Bears of them.',
  'A tie. It is like kissing your sister, but with more punting.',
  'They had extra time and still could not figure it out.',
  'Nobody won, but the fans definitely lost.',
  'A tie is what happens when two teams both suck equally.',
  'Even the scoreboard gave up.',
];

// Backhanded compliments, used after a final when they have a winning record.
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
  1: { name: 'the Wild Card round', next: 'Two more wins and they are in the Super Bowl.' },
  2: { name: 'the Divisional round', next: 'One more win and they are in the Super Bowl.' },
  3: { name: 'the NFC Championship game', next: 'They are going to the Super Bowl.' },
  [SUPER_BOWL]: { name: 'the Super Bowl', next: 'The Bears are the champions.' },
};
const PLAYOFF_WIN_LINES = [
  'A playoff win! Even Ditka is checking the replay.',
  'They still suck, but they suck deep into January.',
  'The other team must have thought the game was tomorrow.',
  'Take a picture. Your grandchildren will never believe you.',
  'Not bad for a team that usually spends January on the couch.',
  'They won when it mattered. Check them for a pulse, and then check yours.',
  'The couch will have to wait another week.',
  'Nobody had this on their bingo card, including the Bears.',
  'They cancelled their tee times. They were not refundable.',
  'Somebody forgot to tell them they were supposed to choke.',
  'A real playoff win. Even the trophy case looked surprised.',
  'They are still playing in January, and it is not a clerical error.',
];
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
  'It only took them since nineteen eighty five. No rush.',
  'Hell has frozen over, and it is still warmer than Soldier Field.',
  'Please check on your elderly relatives. They have waited a long time for this.',
  'Congratulations. Now they have no excuse for sucking next year.',
  'Print the shirts fast, before somebody asks for a recount.',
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

// Halftime while leading or tied.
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
// Halftime while losing.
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

// Losses by BLOWOUT points or more use these instead of LOSS_LINES.
const BLOWOUT = 21;
const BLOWOUT_LINES = [
  'That was not a game. That was a crime scene.',
  'The mercy rule called. It wants to know why nobody invited it.',
  'The scoreboard ran out of sympathy in the second quarter.',
  'Fans left so early, they beat the traffic and the team.',
  'The other team stopped celebrating, out of embarrassment for the Bears.',
  'They did not lose that game. They donated it.',
];

// Lines for division rivals, by ESPN team ID.
const RIVALS = {
  9: { // Green Bay Packers
    win: [
      'Beating Green Bay is the only thing that keeps this city warm.',
      'Somewhere in Wisconsin, a man is crying into his cheese.',
      'They still suck, but Green Bay sucks more. That is all that matters.',
      'They beat people who wear cheese as a hat. Keep the celebration in proportion.',
      'Green Bay lost to the Bears. Imagine explaining that at work.',
    ],
    loss: [
      'To Green Bay. They lost to people who wear cheese on their heads.',
      'Losing is bad. Losing to Green Bay should come with a fine.',
      'Somewhere in Wisconsin, they are laughing at you through a mouth full of cheese.',
      'At this point, Green Bay should be charging them rent.',
      'Do not answer the phone if you know anybody in Wisconsin.',
      'Ditka would make them walk home from that one.',
    ],
  },
  16: { // Minnesota Vikings
    win: [
      'They beat Minnesota, a team with a horn and still no trophy.',
      'The Vikings came to pillage and left with nothing. Do not let it go to your head.',
      'Beating Minnesota is nice, but Minnesota usually beats itself.',
    ],
    loss: [
      'They were pillaged by people from Minnesota, who probably apologized afterward.',
      'They lost to a team whose trophy case is used for storage.',
      'Minnesota blew that silly horn all day, and the Bears had it coming.',
    ],
  },
  8: { // Detroit Lions
    win: [
      'They beat Detroit. For most of history, that did not count as an achievement.',
      'The Lions got tamed by the Bears. The zoo is as confused as you are.',
      'A win over Detroit. Try not to break anything while celebrating.',
    ],
    loss: [
      'They lost to Detroit. There was a time when that took real effort.',
      'In a fight between a lion and a bear, the bear is supposed to do something.',
      'Detroit used to be the punch line. Congratulations on taking the job.',
    ],
  },
};

// Roasts from the real box score. s holds the Bears' numbers, and half is true at halftime.
const STAT_LINES = [
  { when: (s) => s.turnovers >= 2, say: (s) => `${s.turnovers} turnovers. They were more generous than Santa.` },
  { when: (s) => s.turnovers >= 2, say: (s) => `${s.turnovers} turnovers. A bakery does not have that many.` },
  { when: (s) => s.turnovers >= 2, say: (s) => `They gave the ball away ${s.turnovers} times. The other team sent a thank you card.` },
  { when: (s, half) => s.sacks >= (half ? 2 : 4), say: (s) => `The quarterback was sacked ${s.sacks} times. He should be sending the offensive line his hospital bill.` },
  { when: (s, half) => s.sacks >= (half ? 2 : 4), say: (s) => `${s.sacks} sacks allowed. The offensive line was more of an offensive suggestion.` },
  { when: (s, half) => s.penalties >= (half ? 4 : 8), say: (s) => `${s.penalties} penalties for ${s.penaltyYards} yards. The referee has them on speed dial.` },
  { when: (s, half) => s.penalties >= (half ? 4 : 8), say: (s) => `${s.penalties} penalties. Somebody should read them the rules, slowly.` },
  { when: (s, half) => s.rushingYards < (half ? 35 : 75), say: (s) => `${s.rushingYards} rushing yards. I have seen people cover more ground looking for the remote.` },
  { when: (s, half) => s.rushingYards < (half ? 35 : 75), say: (s) => `They ran for ${s.rushingYards} yards. Glaciers have complained about the pace.` },
  { when: (s, half) => s.passingYards < (half ? 60 : 150), say: (s) => `${s.passingYards} passing yards. A paper airplane would have done better.` },
  { when: (s, half) => s.passingYards < (half ? 60 : 150), say: (s) => `They passed for ${s.passingYards} yards. The forward pass was legalized in 1906. Somebody let them know.` },
  { when: (s, half) => s.totalYards < (half ? 110 : 250), say: (s) => `${s.totalYards} total yards. The parking lot shuttle went farther.` },
  { when: (s, half) => s.thirdDownTries >= (half ? 4 : 8) && s.thirdDowns / s.thirdDownTries < 0.3, say: (s) => `They converted ${s.thirdDowns} of ${s.thirdDownTries} third downs. The punter is asking for overtime pay.` },
  { when: (s, half) => s.yardsAllowed >= (half ? 220 : 400), say: (s) => `The defense gave up ${s.yardsAllowed} yards. That is not a defense, that is a guided tour.` },
  { when: (s, half) => s.yardsAllowed >= (half ? 220 : 400), say: (s) => `${s.yardsAllowed} yards allowed. The defense was just there for the parking.` },
];

module.exports = {
  WIN_LINES,
  LOSS_LINES,
  TIE_LINES,
  WINNING_RECORD_LINES,
  SUPER_BOWL,
  ROUNDS,
  PLAYOFF_WIN_LINES,
  PLAYOFF_LOSS_LINES,
  SUPER_BOWL_WIN_LINES,
  SUPER_BOWL_LOSS_LINES,
  PLAYOFF_HALFTIME_LOSING_LINES,
  HALFTIME_LINES,
  HALFTIME_LOSING_LINES,
  BLOWOUT,
  BLOWOUT_LINES,
  RIVALS,
  STAT_LINES,
};
