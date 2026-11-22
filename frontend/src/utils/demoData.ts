import { trackerService } from '../services/trackerService';
import { ApplicationStatus, JobType } from '../types';

export interface DemoItem {
  companyName: string;
  jobRole: string;
  jobType: JobType;
  location: string;
  jobUrl?: string;
  appliedDate?: string;
  deadline?: string;
  notes?: string;
  initialStatus: ApplicationStatus;
  transitions?: {
    status: ApplicationStatus;
    notes: string;
  }[];
  reminder?: {
    title: string;
    type: 'DEADLINE' | 'INTERVIEW' | 'ASSESSMENT' | 'FOLLOW_UP';
    daysOffset: number;
  };
}

export const DEMO_PORTFOLIO: DemoItem[] = [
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
      { status: 'INTERVIEW', notes: 'Passed OA! Scheduled for 45-minute technical coding round on Graphs & Trees.' },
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
    notes: 'Applied with referral from college alumnus. Focus on Leadership Principles and high-throughput systems.',
    initialStatus: 'APPLIED',
    transitions: [
      { status: 'ONLINE_ASSESSMENT', notes: 'Received Part 1 & Part 2 OA links. 2 coding problems + Work Simulation.' },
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
    jobUrl: 'https://careers.microsoft.com/us/en/job/34567',
    appliedDate: '2026-11-14',
    deadline: '2026-12-20',
    notes: 'Applied through college placement cell. Role focuses on Azure virtualization and cloud kernels.',
    initialStatus: 'APPLIED',
  },
  {
    companyName: 'Zoho Corporation',
    jobRole: 'Product Developer',
    jobType: 'FULL_TIME',
    location: 'Chennai, India',
    jobUrl: 'https://zoho.com/careers/product-dev',
    appliedDate: '2026-11-20',
    deadline: '2026-12-10',
    notes: 'Targeting core SaaS engineering team. Preparing Java OOP design patterns and relational databases.',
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
      { status: 'INTERVIEW', notes: 'Cleared algorithmic interview round. Final technical panel remaining.' },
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
      { status: 'REJECTED', notes: 'Received courteous notice stating intern positions are full for this cycle.' },
    ],
  },
  {
    companyName: 'Atlassian',
    jobRole: 'Site Reliability Engineering Intern',
    jobType: 'INTERNSHIP',
    location: 'Mountain View, CA (Remote)',
    appliedDate: '2026-11-18',
    deadline: '2026-12-02',
    notes: 'Applied for Jira & Confluence platform reliability. Emphasized Docker, Kubernetes, and Golang.',
    initialStatus: 'APPLIED',
  },
];

/**
 * Injects the curated demo portfolio into the authenticated student account.
 */
export async function seedDemoPortfolio(): Promise<{ count: number; remindersCount: number }> {
  let createdCount = 0;
  let remindersCount = 0;

  for (const item of DEMO_PORTFOLIO) {
    try {
      // 1. Create base application
      const createdApp = await trackerService.createApplication({
        companyName: item.companyName,
        jobRole: item.jobRole,
        jobType: item.jobType,
        location: item.location,
        jobUrl: item.jobUrl,
        appliedDate: item.appliedDate,
        deadline: item.deadline,
        notes: item.notes,
        status: item.initialStatus,
      });

      createdCount++;

      // 2. Apply status transitions sequentially to produce audit history
      if (item.transitions && item.transitions.length > 0) {
        for (const trans of item.transitions) {
          await trackerService.updateStatus(createdApp.id, {
            newStatus: trans.status,
            notes: trans.notes,
          });
        }
      }

      // 3. Create contextual reminder if specified
      if (item.reminder) {
        const targetDate = new Date();
        targetDate.setDate(targetDate.getDate() + item.reminder.daysOffset);
        targetDate.setHours(14, 0, 0, 0);

        await trackerService.createReminder({
          applicationId: createdApp.id,
          title: item.reminder.title,
          reminderType: item.reminder.type,
          reminderDate: targetDate.toISOString(),
        });

        remindersCount++;
      }
    } catch (err) {
      console.warn(`Failed to seed application for ${item.companyName}:`, err);
    }
  }

  return { count: createdCount, remindersCount };
}
