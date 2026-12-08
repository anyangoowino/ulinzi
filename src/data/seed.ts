import type { Advocate, AuditEvent, Complaint } from '../types'

// Every person below is FICTIONAL demo data.

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString()

let counter = 0
const event = (days: number, actor: string, action: string, isPublic = false): AuditEvent => ({
  id: `seed-ev-${++counter}`,
  at: daysAgo(days),
  actor,
  action,
  public: isPublic,
})

export const seedAdvocates: Advocate[] = [
  { id: 'adv-amina', name: 'Amina K. (fictional)', firm: 'K & Partners' },
  { id: 'adv-david', name: 'David M. (fictional)', firm: 'Mwangi Law' },
  { id: 'adv-grace', name: 'Grace N. (fictional)' },
]

export const seedComplaints: Complaint[] = [
  {
    id: 'c-1042',
    reference: 'ULZ-1042',
    trackingCode: 'K7Q-4M2',
    title: 'Delay in remitting client funds',
    narrative:
      'In October 2026 the advocate received KES 450,000 on my behalf from a land buyer. Despite repeated requests the money has not been paid over to me.',
    category: 'Withholding client funds',
    advocateId: 'adv-amina',
    complainant: { displayName: 'Wanjiru M. (fictional)', email: 'demo1@example.org' },
    amountInvolved: 450_000,
    status: 'Under investigation',
    owner: 'Officer Kamau',
    createdAt: daysAgo(24),
    clock: { stage: 'Preliminary inquiry', stageStartedAt: daysAgo(22), pausedDays: 0 },
    evidence: [{ id: 'f-1', fileName: 'Client letter.pdf', uploadedAt: daysAgo(24) }],
    notes: [
      { id: 'n-1', at: daysAgo(20), author: 'Officer Kamau', kind: 'note', text: 'Requested the advocate’s client account statement.' },
    ],
    audit: [
      event(24, 'System', 'Complaint received', true),
      event(23, 'Officer Kamau', 'Assigned to Officer Kamau'),
      event(22, 'Officer Kamau', 'Status changed to Under investigation', true),
    ],
    ai: {
      category: 'Withholding client funds',
      summary: 'In October 2026 the advocate received KES 450,000 on my behalf from a land buyer.',
      missingInfo: [],
      confidence: 0.86,
      source: 'rules',
      status: 'approved',
      reviewedBy: 'Officer Kamau',
    },
  },
  {
    id: 'c-1043',
    reference: 'ULZ-1043',
    trackingCode: 'P3X-9TD',
    title: 'Request for a statement of fees',
    narrative: 'I was charged fees but never given an itemised statement.',
    category: 'Overcharging fees',
    advocateId: 'adv-david',
    complainant: { displayName: 'Otieno B. (fictional)', email: 'demo2@example.org' },
    status: 'Received',
    owner: null,
    createdAt: daysAgo(2),
    clock: { stage: 'Opening', stageStartedAt: daysAgo(2), pausedDays: 0 },
    evidence: [],
    notes: [],
    audit: [event(2, 'System', 'Complaint received', true)],
    ai: {
      category: 'Overcharging fees',
      summary: 'I was charged fees but never given an itemised statement.',
      missingInfo: [
        'No supporting documents attached',
        'No date or period mentioned',
        'Description is very short',
        'No mention of a fee agreement or receipt',
      ],
      confidence: 0.71,
      source: 'rules',
      status: 'pending',
    },
  },
  {
    id: 'c-1044',
    reference: 'ULZ-1044',
    trackingCode: 'M8R-2VB',
    title: 'Unreturned client documents',
    narrative:
      'My title documents are still with the advocate after the matter ended in August. I have asked for them several times and no one replies.',
    category: 'Refusal to release documents',
    advocateId: 'adv-amina',
    complainant: { displayName: 'Achieng O. (fictional)', email: 'demo3@example.org' },
    status: 'Awaiting information',
    owner: 'Officer Achieng',
    createdAt: daysAgo(9),
    clock: { stage: 'Opening', stageStartedAt: daysAgo(9), pausedDays: 0 },
    evidence: [],
    notes: [],
    audit: [
      event(9, 'System', 'Complaint received', true),
      event(6, 'Officer Achieng', 'Additional information requested', true),
    ],
  },
  {
    id: 'c-1045',
    reference: 'ULZ-1045',
    trackingCode: 'Z5H-7LC',
    title: 'Disputed professional charges',
    narrative: 'The final bill in May was far higher than the fee agreement we signed.',
    category: 'Overcharging fees',
    advocateId: 'adv-grace',
    complainant: { displayName: 'Kiprop S. (fictional)', email: 'demo4@example.org' },
    amountInvolved: 180_000,
    amountRecovered: 60_000,
    status: 'Referred for dispute resolution',
    owner: 'Officer Kamau',
    createdAt: daysAgo(70),
    clock: { stage: 'Referral', stageStartedAt: daysAgo(64), pausedDays: 0 },
    evidence: [{ id: 'f-2', fileName: 'Fee statement.pdf', uploadedAt: daysAgo(68) }],
    notes: [],
    audit: [
      event(70, 'System', 'Complaint received', true),
      event(64, 'Officer Kamau', 'Status changed to Referred for dispute resolution', true),
    ],
  },
  {
    id: 'c-1046',
    reference: 'ULZ-1046',
    trackingCode: 'B2N-6QW',
    title: 'Failure to account for sale proceeds',
    narrative:
      'After my plot was sold in September I was never given an account of the proceeds, which were about KES 1,200,000.',
    category: 'Failure to account',
    advocateId: 'adv-amina',
    complainant: { displayName: 'Mutua L. (fictional)', email: 'demo5@example.org' },
    amountInvolved: 1_200_000,
    status: 'Under review',
    owner: 'Officer Achieng',
    createdAt: daysAgo(5),
    clock: { stage: 'Preliminary inquiry', stageStartedAt: daysAgo(5), pausedDays: 0 },
    evidence: [],
    notes: [],
    audit: [
      event(5, 'System', 'Complaint received', true),
      event(4, 'Officer Achieng', 'Assigned to Officer Achieng'),
    ],
  },
]