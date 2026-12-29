// One line per event: time, level, message, then key=value details.
// LOG_LEVEL is debug, info, warn or error. The default is info.
const LEVELS = ['debug', 'info', 'warn', 'error'];

function format(value) {
  const text = value instanceof Error ? value.message || value.code || value.name : String(value);
  // Quoting also keeps line breaks from a request from faking a log line.
  return /^[\w.:/?&=@+-]+$/.test(text) ? text : JSON.stringify(text);
}

function write(level, message, details = {}) {
  const least = LEVELS.indexOf(process.env.LOG_LEVEL);
  if (LEVELS.indexOf(level) < (least < 0 ? 1 : least)) return;
  const pairs = Object.entries(details).filter(([, value]) => value !== undefined)
    .map(([key, value]) => ` ${key}=${format(value)}`);
  const line = `${new Date().toISOString()} ${level.toUpperCase().padEnd(5)} ${message}${pairs.join('')}`;
  if (level === 'warn' || level === 'error') console.error(line);
  else console.log(line);
}

const log = Object.fromEntries(LEVELS.map((level) => [level, (...args) => write(level, ...args)]));
// Starts a stopwatch. Call the result for the milliseconds since.
const timer = () => {
  const start = performance.now();
  return () => Math.round(performance.now() - start);
};

module.exports = { log, timer };
