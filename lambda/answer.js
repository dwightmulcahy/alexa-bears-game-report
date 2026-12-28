// Builds the handler for a feature: runs speak() and reads the result out.
// Every lambda/feature-*.js file exports one, and index.js loads them all.
const Alexa = require('ask-sdk-core');

const answer = (intentName, speak) => ({
  canHandle: (h) => Alexa.getRequestType(h.requestEnvelope) === 'IntentRequest'
    && Alexa.getIntentName(h.requestEnvelope) === intentName,
  async handle(h) {
    let speech;
    try {
      speech = await speak(h.requestEnvelope);
    } catch (err) {
      console.error(`${intentName} failed:`, err);
      speech = 'I could not reach ESPN. Try again in a minute.';
    }
    return h.responseBuilder.speak(speech).withShouldEndSession(true).getResponse();
  },
});

module.exports = { answer };
