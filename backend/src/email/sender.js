const { SESv2Client, SendEmailCommand } = require('@aws-sdk/client-sesv2');
const config = require('../config/config');

// Low level: one email through Amazon SES. Never throws, so an email can't undo the action that sent it.

let client;
const ses = () => {
  if (!client) {
    const { region, accessKeyId, secretAccessKey } = config.email;
    // Without keys the SDK uses its default chain (AWS profile, instance role…).
    client = new SESv2Client({ region, ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}) });
  }
  return client;
};

// Off while SES_FROM_EMAIL is empty, and always in tests.
const emailEnabled = () => Boolean(config.email.from) && !config.isTest;

const sendEmail = async ({ to, subject, html, text }) => {
  if (!emailEnabled()) return { skipped: 'off' };
  if (!to) return { skipped: 'no address' };
  const utf8 = (Data) => ({ Data, Charset: 'UTF-8' });
  try {
    const out = await ses().send(
      new SendEmailCommand({
        FromEmailAddress: config.email.from,
        Destination: { ToAddresses: [].concat(to) },
        ...(config.email.replyTo && { ReplyToAddresses: [config.email.replyTo] }),
        Content: { Simple: { Subject: utf8(subject), Body: { Html: utf8(html), Text: utf8(text) } } },
      })
    );
    return { sent: true, id: out.MessageId };
  } catch (e) {
    // In the SES sandbox this is usually an unverified recipient.
    console.warn(`[email] not sent to ${to}: ${e.name || 'Error'} – ${e.message}`);
    return { failed: e.message };
  }
};

module.exports = { sendEmail, emailEnabled };
