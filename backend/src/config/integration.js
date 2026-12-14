// Partner apps (ThoughtFlows academy portal) that link their students to Codivia and read their
// scores server to server. The partner sends `x-api-key: INTEGRATION_API_KEY` on every call.
const INTEGRATION = Object.freeze({
  source: 'thoughtflows', // User.externalSource for linked students
  apiKeyHeader: 'x-api-key',
  ssoTicketSeconds: 60, // one-click sign-in link from the partner portal, single use
  // Students with no email (or an email already used by another Codivia account) get this address.
  placeholderEmail: (externalId) => `tf-${String(externalId).toLowerCase().replace(/[^a-z0-9]/g, '')}@students.thoughtflows.in`,
  recentResults: 25, // chart results returned with a student's progress
  batchMax: 500, // students per batch progress call
});

module.exports = { INTEGRATION };
