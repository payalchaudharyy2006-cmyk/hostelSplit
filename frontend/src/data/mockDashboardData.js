export const DEFAULT_USER = {
  fullName: 'Aarav Sharma',
  email: 'aarav.sharma@hostel.edu',
  roomLabel: 'Block B · Room 204',
};

export const SUMMARY_STATS = [
  {
    id: 'total-balance',
    label: 'Total Balance',
    value: '+₹1,450',
    meta: 'Overall net balance across 3 groups',
    tone: 'success',
    icon: 'wallet',
  },
  {
    id: 'you-owe',
    label: 'You Owe',
    value: '₹820',
    meta: 'Pending share in 2 expenses',
    tone: 'error',
    icon: 'owe',
  },
  {
    id: 'you-are-owed',
    label: 'You Are Owed',
    value: '₹2,270',
    meta: 'To collect from 4 roommates',
    tone: 'primary',
    icon: 'owed',
  },
];

export const RECENT_ACTIVITY = [
  {
    id: 'exp-1',
    title: 'Monthly Wi-Fi Bill',
    paidBy: 'Paid by you',
    groupName: 'Room 204',
    date: '22 Dec 2026',
    amount: '₹1,200',
    shareLabel: 'You get ₹900',
    shareTone: 'owed',
  },
  {
    id: 'exp-2',
    title: 'Groceries & Milk',
    paidBy: 'Paid by Rohan',
    groupName: 'Block B Flat',
    date: '20 Dec 2026',
    amount: '₹960',
    shareLabel: 'You owe ₹320',
    shareTone: 'owe',
  },
  {
    id: 'exp-3',
    title: 'Electricity Bill',
    paidBy: 'Paid by you',
    groupName: 'Weekend Mess',
    date: '18 Dec 2026',
    amount: '₹1,025',
    shareLabel: 'You get ₹820',
    shareTone: 'owed',
  },
  {
    id: 'exp-4',
    title: 'Drinking Water Cans',
    paidBy: 'Paid by Kabir',
    groupName: 'Room 204',
    date: '15 Dec 2026',
    amount: '₹2,000',
    shareLabel: 'You owe ₹500',
    shareTone: 'owe',
  },
  {
    id: 'exp-5',
    title: 'Cleaning Supplies',
    paidBy: 'Paid by you',
    groupName: 'Room 204',
    date: '12 Dec 2026',
    amount: '₹730',
    shareLabel: 'You get ₹550',
    shareTone: 'owed',
  },
];

export const GROUP_CATEGORIES = ['Hostel', 'Trip', 'Roommates', 'Other'];

export const MOCK_GROUPS = [
  {
    id: 'grp-room-204',
    name: 'Room 204',
    initials: 'R2',
    category: 'Hostel',
    description: 'Shared Wi-Fi, water cans, and monthly room supplies.',
    members: [
      { id: 'u-aarav', name: 'Aarav Sharma', email: 'aarav.sharma@hostel.edu' },
      { id: 'u-kabir', name: 'Kabir Mehta', email: 'kabir.mehta@hostel.edu' },
      { id: 'u-rohan', name: 'Rohan Verma', email: 'rohan.verma@hostel.edu' },
      { id: 'u-vikram', name: 'Vikram Nair', email: 'vikram.nair@hostel.edu' },
    ],
    membersCount: 4,
    netBalance: '+₹950',
    balanceTone: 'positive',
  },
  {
    id: 'grp-block-b',
    name: 'Block B Flat',
    initials: 'BB',
    category: 'Roommates',
    description: 'Daily groceries, milk, and shared kitchen items.',
    members: [
      { id: 'u-aarav', name: 'Aarav Sharma', email: 'aarav.sharma@hostel.edu' },
      { id: 'u-rohan', name: 'Rohan Verma', email: 'rohan.verma@hostel.edu' },
      { id: 'u-ananya', name: 'Ananya Iyer', email: 'ananya.iyer@hostel.edu' },
    ],
    membersCount: 3,
    netBalance: '-₹320',
    balanceTone: 'negative',
  },
  {
    id: 'grp-weekend-mess',
    name: 'Weekend Mess',
    initials: 'WM',
    category: 'Other',
    description: 'Weekend dinners and shared hostel utilities.',
    members: [
      { id: 'u-aarav', name: 'Aarav Sharma', email: 'aarav.sharma@hostel.edu' },
      { id: 'u-priya', name: 'Priya Patel', email: 'priya.patel@hostel.edu' },
      { id: 'u-kabir', name: 'Kabir Mehta', email: 'kabir.mehta@hostel.edu' },
      { id: 'u-neha', name: 'Neha Singh', email: 'neha.singh@hostel.edu' },
      { id: 'u-dev', name: 'Dev Kapoor', email: 'dev.kapoor@hostel.edu' },
    ],
    membersCount: 5,
    netBalance: '+₹820',
    balanceTone: 'positive',
  },
];

export const MOCK_BALANCES = [
  {
    id: 'bal-1',
    memberName: 'Vikram Nair',
    groupId: 'grp-room-204',
    groupName: 'Room 204',
    amount: 750,
    status: 'owes-you',
  },
  {
    id: 'bal-2',
    memberName: 'Rohan Verma',
    groupId: 'grp-room-204',
    groupName: 'Room 204',
    amount: 700,
    status: 'owes-you',
  },
  {
    id: 'bal-3',
    memberName: 'Kabir Mehta',
    groupId: 'grp-room-204',
    groupName: 'Room 204',
    amount: 500,
    status: 'you-owe',
  },
  {
    id: 'bal-4',
    memberName: 'Priya Patel',
    groupId: 'grp-weekend-mess',
    groupName: 'Weekend Mess',
    amount: 420,
    status: 'owes-you',
  },
  {
    id: 'bal-5',
    memberName: 'Dev Kapoor',
    groupId: 'grp-weekend-mess',
    groupName: 'Weekend Mess',
    amount: 400,
    status: 'owes-you',
  },
  {
    id: 'bal-6',
    memberName: 'Rohan Verma',
    groupId: 'grp-block-b',
    groupName: 'Block B Flat',
    amount: 320,
    status: 'you-owe',
  },
];

export const MOCK_SETTLEMENTS = [
  {
    id: 'set-1',
    fromName: 'Vikram Nair',
    toName: 'Aarav Sharma',
    groupId: 'grp-room-204',
    groupName: 'Room 204',
    amount: 750,
    status: 'pending',
    date: '22 Dec 2026',
    settledDate: null,
    method: 'Pending',
    note: 'Share for Monthly Wi-Fi Bill and Cleaning Supplies.',
  },
  {
    id: 'set-2',
    fromName: 'Rohan Verma',
    toName: 'Aarav Sharma',
    groupId: 'grp-room-204',
    groupName: 'Room 204',
    amount: 700,
    status: 'pending',
    date: '22 Dec 2026',
    settledDate: null,
    method: 'Pending',
    note: 'Room 204 shared utilities settlement.',
  },
  {
    id: 'set-3',
    fromName: 'Aarav Sharma',
    toName: 'Kabir Mehta',
    groupId: 'grp-room-204',
    groupName: 'Room 204',
    amount: 500,
    status: 'pending',
    date: '15 Dec 2026',
    settledDate: null,
    method: 'Pending',
    note: 'Your share for Drinking Water Cans.',
  },
  {
    id: 'set-4',
    fromName: 'Priya Patel',
    toName: 'Aarav Sharma',
    groupId: 'grp-weekend-mess',
    groupName: 'Weekend Mess',
    amount: 420,
    status: 'pending',
    date: '18 Dec 2026',
    settledDate: null,
    method: 'Pending',
    note: 'Weekend Mess electricity bill share.',
  },
  {
    id: 'set-5',
    fromName: 'Dev Kapoor',
    toName: 'Aarav Sharma',
    groupId: 'grp-weekend-mess',
    groupName: 'Weekend Mess',
    amount: 400,
    status: 'pending',
    date: '18 Dec 2026',
    settledDate: null,
    method: 'Pending',
    note: 'Weekend Mess electricity bill share.',
  },
  {
    id: 'set-6',
    fromName: 'Aarav Sharma',
    toName: 'Rohan Verma',
    groupId: 'grp-block-b',
    groupName: 'Block B Flat',
    amount: 320,
    status: 'pending',
    date: '20 Dec 2026',
    settledDate: null,
    method: 'Pending',
    note: 'Your share for Groceries & Milk.',
  },
  {
    id: 'set-7',
    fromName: 'Ananya Iyer',
    toName: 'Aarav Sharma',
    groupId: 'grp-block-b',
    groupName: 'Block B Flat',
    amount: 450,
    status: 'completed',
    date: '10 Dec 2026',
    settledDate: '14 Dec 2026',
    method: 'UPI',
    note: 'Kitchen essentials reimbursed via UPI.',
  },
  {
    id: 'set-8',
    fromName: 'Aarav Sharma',
    toName: 'Priya Patel',
    groupId: 'grp-weekend-mess',
    groupName: 'Weekend Mess',
    amount: 600,
    status: 'completed',
    date: '02 Dec 2026',
    settledDate: '05 Dec 2026',
    method: 'Bank Transfer',
    note: 'November weekend dinner pool settled.',
  },
];

export const MOCK_NOTIFICATIONS = [
  {
    id: 'n-1',
    text: 'Rohan added "Groceries & Milk" (₹960) in Block B Flat.',
    time: '2 hours ago',
  },
  {
    id: 'n-2',
    text: 'Priya viewed your settlement reminder for Weekend Mess.',
    time: 'Yesterday',
  },
  {
    id: 'n-3',
    text: 'Monthly Wi-Fi Bill split evenly across 4 members in Room 204.',
    time: '22 Dec 2026',
  },
];

export function getInitials(name) {
  if (!name) return 'HS';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatCurrency(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '₹0';
  const hasDecimals = Math.round(num * 100) % 100 !== 0;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDisplayDate(isoDate) {
  if (!isoDate) return '';
  const [year, month, day] = isoDate.split('-').map(Number);
  if (!year || !month || !day) return isoDate;
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
