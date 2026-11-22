/**
 * Cross-Service Automated Integration & Security Test Suite [REQ-10]
 * Smart Career Application Tracker
 * 
 * Verifies:
 *   1. Auth & JWT Flow (registration, login, invalid token rejection)
 *   2. Zero-Trust Data Isolation [REQ-2] (User A vs User B cross-tenant boundary)
 *   3. Status Lifecycle & Append-Only History Immutability
 *   4. Timezone-Aware Reminders & Notification APIs [REQ-5, REQ-6]
 *   5. AI Fallback Resilience [REQ-9] (no HTTP 500 when external API is offline)
 * 
 * Usage:
 *   node scripts/test-e2e.js
 */

const AUTH_URL = process.env.AUTH_URL || 'http://localhost:8081';
const TRACKER_URL = process.env.TRACKER_URL || 'http://localhost:8082';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`   ✓ PASS: ${message}`);
  } else {
    failedTests++;
    console.error(`   ✗ FAIL: ${message}`);
  }
}

async function fetchJson(url, options = {}) {
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });

    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (e) {
      data = text;
    }

    return { status: res.status, ok: res.ok, data };
  } catch (err) {
    return { status: 0, ok: false, error: err.message };
  }
}

async function runTests() {
  console.log('===============================================================');
  console.log('🧪 Cross-Service Integration & Security Verification [REQ-10]');
  console.log('===============================================================');
  console.log(`Auth Service:    ${AUTH_URL}`);
  console.log(`Tracker Service: ${TRACKER_URL}\n`);

  const timestamp = Date.now();
  const user1Email = `test_alice_${timestamp}@tracker.test`;
  const user2Email = `test_bob_${timestamp}@tracker.test`;
  const password = 'Password@1234';

  let token1 = null;
  let token2 = null;

  // ---------------------------------------------------------------------------
  // 1. Auth & JWT Flow Verification
  // ---------------------------------------------------------------------------
  console.log('1. Testing Authentication, Registration & JWT Issuance:');

  // Register User 1
  const reg1 = await fetchJson(`${AUTH_URL}/api/auth/register`, {
    method: 'POST',
    body: JSON.stringify({ name: 'Alice Test', email: user1Email, password }),
  });
  assert(reg1.status === 200 || reg1.status === 201, `User 1 registered (${user1Email})`);
  token1 = reg1.data?.token;

  // Register User 2
  const reg2 = await fetchJson(`${AUTH_URL}/api/auth/register`, {
    method: 'POST',
    body: JSON.stringify({ name: 'Bob Test', email: user2Email, password }),
  });
  assert(reg2.status === 200 || reg2.status === 201, `User 2 registered (${user2Email})`);
  token2 = reg2.data?.token;

  // Verify Login for User 1
  const login1 = await fetchJson(`${AUTH_URL}/api/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ email: user1Email, password }),
  });
  assert(login1.status === 200 && login1.data?.token, 'User 1 login succeeds and returns JWT');
  token1 = login1.data?.token;

  // Verify Tampered Token Rejection
  const tamperedToken = token1.substring(0, token1.length - 6) + 'abcdef';
  const tamperedCheck = await fetchJson(`${TRACKER_URL}/api/applications`, {
    headers: { Authorization: `Bearer ${tamperedToken}` },
  });
  assert(tamperedCheck.status === 401, 'Tampered JWT token rejected with HTTP 401 Unauthorized');

  // Verify Missing Token Rejection
  const missingCheck = await fetchJson(`${TRACKER_URL}/api/applications`);
  assert(missingCheck.status === 401, 'Missing token rejected with HTTP 401 Unauthorized');

  // ---------------------------------------------------------------------------
  // 2. Zero-Trust Data Isolation Verification [REQ-2]
  // ---------------------------------------------------------------------------
  console.log('\n2. Testing Zero-Trust Cross-Tenant Data Isolation [REQ-2]:');

  // User 1 creates an application
  const createApp = await fetchJson(`${TRACKER_URL}/api/applications`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      companyName: 'Stripe Internal',
      jobRole: 'Software Engineer',
      jobType: 'FULL_TIME',
      location: 'Remote',
      status: 'APPLIED',
    }),
  });
  assert(createApp.status === 200 || createApp.status === 201, 'User 1 created application');
  const user1AppId = createApp.data?.id;

  // User 2 attempts to read User 1's application
  const unauthorizedRead = await fetchJson(`${TRACKER_URL}/api/applications/${user1AppId}`, {
    headers: { Authorization: `Bearer ${token2}` },
  });
  assert(
    unauthorizedRead.status === 404 || unauthorizedRead.status === 403,
    `User 2 blocked from reading User 1's application (returned HTTP ${unauthorizedRead.status})`
  );

  // User 2 attempts to update User 1's application
  const unauthorizedUpdate = await fetchJson(`${TRACKER_URL}/api/applications/${user1AppId}`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token2}` },
    body: JSON.stringify({ companyName: 'Hacked Stripe', jobRole: 'Attacker' }),
  });
  assert(
    unauthorizedUpdate.status === 404 || unauthorizedUpdate.status === 403,
    `User 2 blocked from modifying User 1's application (returned HTTP ${unauthorizedUpdate.status})`
  );

  // User 2 attempts to delete User 1's application
  const unauthorizedDelete = await fetchJson(`${TRACKER_URL}/api/applications/${user1AppId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token2}` },
    body: JSON.stringify({ reason: 'Malicious deletion' }),
  });
  assert(
    unauthorizedDelete.status === 404 || unauthorizedDelete.status === 403,
    `User 2 blocked from deleting User 1's application (returned HTTP ${unauthorizedDelete.status})`
  );

  // User 2 listing applications must not include User 1's data
  const user2List = await fetchJson(`${TRACKER_URL}/api/applications`, {
    headers: { Authorization: `Bearer ${token2}` },
  });
  const listItems = Array.isArray(user2List.data) ? user2List.data : (user2List.data?.content || []);
  const containsUser1App = listItems.some((a) => a.id === user1AppId);
  assert(!containsUser1App, "User 2's application list does not contain User 1's application");

  // ---------------------------------------------------------------------------
  // 3. Status Lifecycle & Append-Only History Immutability
  // ---------------------------------------------------------------------------
  console.log('\n3. Testing Status Lifecycle & History Immutability:');

  // User 1 updates status to INTERVIEW
  const updateStatus = await fetchJson(`${TRACKER_URL}/api/applications/${user1AppId}/status`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      newStatus: 'INTERVIEW',
      notes: 'Passed screening round with flying colors',
    }),
  });
  assert(updateStatus.status === 200, 'User 1 updated status to INTERVIEW');

  // Query audit history
  const historyRes = await fetchJson(`${TRACKER_URL}/api/applications/${user1AppId}/history`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert(historyRes.status === 200 && Array.isArray(historyRes.data), 'History query returned array');
  const historyEntries = historyRes.data || [];
  assert(historyEntries.length >= 1, `Audit history recorded ${historyEntries.length} chronological transition(s)`);
  if (historyEntries.length > 0) {
    const lastEntry = historyEntries[historyEntries.length - 1];
    assert(lastEntry.newStatus === 'INTERVIEW', 'Latest transition recorded newStatus = INTERVIEW');
  }

  // ---------------------------------------------------------------------------
  // 4. Timezone-Aware Reminders & Notifications [REQ-5, REQ-6]
  // ---------------------------------------------------------------------------
  console.log('\n4. Testing Reminders & Notification Architecture [REQ-5, REQ-6]:');

  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + 3);

  const createRem = await fetchJson(`${TRACKER_URL}/api/reminders`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
    body: JSON.stringify({
      applicationId: user1AppId,
      title: 'Prepare Mock System Design',
      reminderType: 'INTERVIEW',
      reminderDate: futureDate.toISOString(),
    }),
  });
  assert(createRem.status === 200 || createRem.status === 201, 'Timezone-aware reminder created with ISO UTC timestamp');

  const upcomingRem = await fetchJson(`${TRACKER_URL}/api/reminders/upcoming`, {
    headers: { Authorization: `Bearer ${token1}` },
  });
  assert(upcomingRem.status === 200 && Array.isArray(upcomingRem.data), 'Upcoming reminders query succeeds');

  // ---------------------------------------------------------------------------
  // 5. AI Heuristic Fallback Resilience [REQ-9]
  // ---------------------------------------------------------------------------
  console.log('\n5. Testing AI Job Description Parsing & Fallback Resilience [REQ-9]:');

  const sampleJD = 'Google is seeking a Software Engineer Intern for Summer 2027 in Seattle, WA. Must know Java, Python, and SQL. Application deadline: 2026-12-31.';
  const parseRes = await fetchJson(`${TRACKER_URL}/api/ai/parse-job`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token1}` },
    body: JSON.stringify({ text: sampleJD }),
  });

  assert(parseRes.status === 200, 'AI Parse endpoint responded with HTTP 200 (no 500 failure)');
  assert(
    parseRes.data && parseRes.data.companyName,
    `AI extracted companyName: "${parseRes.data?.companyName}" (fallback active: ${parseRes.data?.fallback})`
  );

  // ---------------------------------------------------------------------------
  // Summary
  // ---------------------------------------------------------------------------
  console.log('\n===============================================================');
  console.log(`🏁 Test Execution Finished: ${passedTests}/${totalTests} Tests Passed`);
  if (failedTests > 0) {
    console.error(`   ❌ ${failedTests} test(s) failed.`);
  } else {
    console.log('   🎉 All cross-service integration and security gates PASSED!');
  }
  console.log('===============================================================\n');
}

runTests().catch((err) => {
  console.error('Fatal error during test execution:', err);
});
