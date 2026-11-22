/**
 * Standalone Demo Data Seeder for Smart Career Application Tracker
 * 
 * Usage:
 *   node scripts/seed-demo.js
 * 
 * Configurable via environment variables:
 *   AUTH_URL=http://localhost:8081
 *   TRACKER_URL=http://localhost:8082
 *   DEMO_EMAIL=demo@smarttracker.com
 *   DEMO_PASSWORD=Demo@12345
 */

const AUTH_URL = process.env.AUTH_URL || 'http://localhost:8081';
const TRACKER_URL = process.env.TRACKER_URL || 'http://localhost:8082';
const DEMO_EMAIL = process.env.DEMO_EMAIL || 'demo@smarttracker.com';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'Demo@12345';
const DEMO_NAME = 'Alex Demo Student';

async function fetchJson(url, options = {}) {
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
}

async function main() {
  console.log('===============================================================');
  console.log('🚀 Smart Career Application Tracker — Demo Seeder');
  console.log('===============================================================');
  console.log(`Auth Service:    ${AUTH_URL}`);
  console.log(`Tracker Service: ${TRACKER_URL}`);
  console.log(`Demo Account:    ${DEMO_EMAIL}\n`);

  // Step 1: Register or Login
  let token = null;
  console.log('1. Authenticating demo account...');

  const regRes = await fetchJson(`${AUTH_URL}/api/auth/register`, {
    method: 'POST',
    body: JSON.stringify({
      name: DEMO_NAME,
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
    }),
  });

  if (regRes.ok && regRes.data?.token) {
    token = regRes.data.token;
    console.log('   ✓ Registered fresh demo account successfully.');
  } else {
    // Attempt login if user already exists
    const loginRes = await fetchJson(`${AUTH_URL}/api/auth/login`, {
      method: 'POST',
      body: JSON.stringify({
        email: DEMO_EMAIL,
        password: DEMO_PASSWORD,
      }),
    });

    if (loginRes.ok && loginRes.data?.token) {
      token = loginRes.data.token;
      console.log('   ✓ Logged into existing demo account.');
    } else {
      console.error('   ✗ Failed to authenticate:', loginRes.data || regRes.data);
      process.exit(1);
    }
  }

  const authHeaders = { Authorization: `Bearer ${token}` };

  // Step 2: Seed Portfolio
  console.log('\n2. Populating realistic application pipeline...');

  const applications = [
    {
      companyName: 'Google',
      jobRole: 'Software Engineer Intern',
      jobType: 'INTERNSHIP',
      location: 'Mountain View, CA (Hybrid)',
      jobUrl: 'https://careers.google.com/jobs/results/12345',
      appliedDate: '2026-11-01',
      deadline: '2026-12-15',
      notes: 'Strong match with distributed systems coursework. Recruiter reached out on LinkedIn.',
      initialStatus: 'APPLIED',
      transitions: [
        { status: 'ONLINE_ASSESSMENT', notes: 'Completed 90-minute Snapshot OA on HackerRank.' },
        { status: 'INTERVIEW', notes: 'Passed OA! Scheduled for technical coding round on Graphs & Trees.' },
      ],
      reminder: {
        title: 'Google Technical Interview Round 2',
        type: 'INTERVIEW',
        daysOffset: 3,
      },
    },
    {
      companyName: 'Amazon',
      jobRole: 'Software Development Engineer I (AWS)',
      jobType: 'FULL_TIME',
      location: 'Seattle, WA',
      jobUrl: 'https://amazon.jobs/en/jobs/23456',
      appliedDate: '2026-11-10',
      deadline: '2026-11-28',
      notes: 'Applied with referral. Focus on Leadership Principles and high-throughput systems.',
      initialStatus: 'APPLIED',
      transitions: [
        { status: 'ONLINE_ASSESSMENT', notes: 'Received OA Part 1 & 2 links. Coding + Work Simulation.' },
      ],
      reminder: {
        title: 'Amazon Online Assessment Part 2 Due',
        type: 'ASSESSMENT',
        daysOffset: 2,
      },
    },
    {
      companyName: 'Stripe',
      jobRole: 'Backend Engineering Intern',
      jobType: 'INTERNSHIP',
      location: 'San Francisco, CA (Remote)',
      jobUrl: 'https://stripe.com/jobs/backend-intern',
      appliedDate: '2026-10-15',
      deadline: '2026-11-30',
      notes: 'Exceptional team and culture. Competitive compensation ($58/hr + relocation stipend).',
      initialStatus: 'APPLIED',
      transitions: [
        { status: 'ONLINE_ASSESSMENT', notes: 'Debugging OA passed with full test suite green.' },
        { status: 'INTERVIEW', notes: 'Completed 4-part virtual onsite loop with API design.' },
        { status: 'OFFER', notes: 'Official offer letter received! Base $58/hr + housing stipend.' },
      ],
      reminder: {
        title: 'Stripe Offer Decision Deadline',
        type: 'DEADLINE',
        daysOffset: 5,
      },
    },
    {
      companyName: 'Microsoft',
      jobRole: 'Software Engineer (Azure Core)',
      jobType: 'FULL_TIME',
      location: 'Redmond, WA',
      appliedDate: '2026-11-14',
      deadline: '2026-12-20',
      notes: 'Applied through college placement cell. Role focuses on Azure virtualization.',
      initialStatus: 'APPLIED',
    },
    {
      companyName: 'Zoho Corporation',
      jobRole: 'Product Developer',
      jobType: 'FULL_TIME',
      location: 'Chennai, India',
      appliedDate: '2026-11-20',
      deadline: '2026-12-10',
      notes: 'Targeting core SaaS engineering team. Preparing Java OOP and DBMS fundamentals.',
      initialStatus: 'SAVED',
    },
    {
      companyName: 'Infosys',
      jobRole: 'Specialist Programmer',
      jobType: 'FULL_TIME',
      location: 'Bangalore, India',
      appliedDate: '2026-11-05',
      deadline: '2026-12-05',
      notes: 'Qualified through HackWithInfy grand challenge. High tier package.',
      initialStatus: 'APPLIED',
      transitions: [
        { status: 'INTERVIEW', notes: 'Cleared algorithmic interview round. Final technical panel.' },
      ],
      reminder: {
        title: 'Infosys Specialist Programmer Panel Discussion',
        type: 'INTERVIEW',
        daysOffset: 4,
      },
    },
    {
      companyName: 'Freshworks',
      jobRole: 'Frontend Engineering Intern',
      jobType: 'INTERNSHIP',
      location: 'Chennai, India',
      appliedDate: '2026-10-20',
      notes: 'Completed OA and culture interview. Headcount was filled internally.',
      initialStatus: 'APPLIED',
      transitions: [
        { status: 'REJECTED', notes: 'Received courteous notice stating intern positions are full.' },
      ],
    },
    {
      companyName: 'Atlassian',
      jobRole: 'Site Reliability Engineering Intern',
      jobType: 'INTERNSHIP',
      location: 'Mountain View, CA (Remote)',
      appliedDate: '2026-11-18',
      deadline: '2026-12-02',
      notes: 'Applied for Jira & Confluence platform reliability. Emphasized Docker and Go.',
      initialStatus: 'APPLIED',
    },
  ];

  let appSuccess = 0;
  let remSuccess = 0;

  for (const item of applications) {
    const createRes = await fetchJson(`${TRACKER_URL}/api/applications`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        companyName: item.companyName,
        jobRole: item.jobRole,
        jobType: item.jobType,
        location: item.location,
        jobUrl: item.jobUrl,
        appliedDate: item.appliedDate,
        deadline: item.deadline,
        notes: item.notes,
        status: item.initialStatus,
      }),
    });

    if (!createRes.ok || !createRes.data?.id) {
      console.warn(`   ✗ Could not create ${item.companyName}:`, createRes.data);
      continue;
    }

    const appId = createRes.data.id;
    appSuccess++;
    process.stdout.write(`   ✓ Created ${item.companyName} (${item.jobRole})`);

    // Status transitions
    if (item.transitions && item.transitions.length > 0) {
      for (const t of item.transitions) {
        await fetchJson(`${TRACKER_URL}/api/applications/${appId}/status`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({
            status: t.status,
            notes: t.notes,
          }),
        });
      }
      process.stdout.write(` -> Transitioned to ${item.transitions[item.transitions.length - 1].status}`);
    }
    console.log();

    // Reminders
    if (item.reminder) {
      const targetDate = new Date();
      targetDate.setDate(targetDate.getDate() + item.reminder.daysOffset);
      targetDate.setHours(14, 0, 0, 0);

      const remRes = await fetchJson(`${TRACKER_URL}/api/reminders`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          applicationId: appId,
          title: item.reminder.title,
          reminderType: item.reminder.type,
          reminderDate: targetDate.toISOString(),
        }),
      });

      if (remRes.ok) {
        remSuccess++;
      }
    }
  }

  console.log('\n===============================================================');
  console.log(`🎉 Demo Seeding Completed!`);
  console.log(`   - Applications Created: ${appSuccess}`);
  console.log(`   - Reminders Scheduled:  ${remSuccess}`);
  console.log(`   - Account: ${DEMO_EMAIL} | Password: ${DEMO_PASSWORD}`);
  console.log('===============================================================\n');
}

main().catch((err) => {
  console.error('Fatal error during seeding:', err);
  process.exit(1);
});
