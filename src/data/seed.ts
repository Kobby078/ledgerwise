import {
  type Business,
  type Client,
  type Doc,
  type Preset,
  type State,
  addCredit,
  addExpense,
  addPayment,
  blankDoc,
  changeDoc,
  id,
  saveDoc,
  saveRecurring,
  today,
  totals,
  validateAndMigrateState,
} from '../domain'

export const PRESET_META: Record<
  Preset,
  {
    business: Business
    summary: string
    services: { description: string; rate: number }[]
    expenseVendors: { vendor: string; category: string }[]
  }
> = {
  'Creative studio': {
    business: {
      name: 'Forma Creative',
      email: 'accounts@forma.example',
      address: '14 Oxford Street, Osu, Accra, Ghana',
      phone: '+233 30 278 0140',
      tagline: 'Brand Systems & Digital Product Studio',
      paymentInstructions:
        'Demo bank settlement: Forma Creative · Bank transfer or Mobile Money (demo bookkeeping only).',
      defaultTemplate: 'executive',
    },
    summary: 'Brand design, digital web builds, photography & monthly creative retainers.',
    services: [
      { description: 'Brand identity system & guidelines', rate: 420000 },
      { description: 'Responsive website design & prototype', rate: 285000 },
      { description: 'Editorial product photography sprint', rate: 160000 },
      { description: 'Campaign creative direction', rate: 350000 },
      { description: 'Monthly design systems retainer', rate: 240000 },
    ],
    expenseVendors: [
      { vendor: 'Figma & Adobe Suite', category: 'Software' },
      { vendor: 'Osu Fiber Broadband', category: 'Utilities' },
      { vendor: 'Print House Accra', category: 'Production' },
      { vendor: 'Studio Logistics & Transit', category: 'Travel' },
    ],
  },
  'Consulting firm': {
    business: {
      name: 'Meridian Advisory',
      email: 'billing@meridian.example',
      address: '8 Liberation Link, Airport City, Accra, Ghana',
      phone: '+233 30 291 4420',
      tagline: 'Operations & Commercial Strategy Partners',
      paymentInstructions:
        'Settlement due within 14 days via corporate bank transfer (demo bookkeeping reference only).',
      defaultTemplate: 'editorial',
    },
    summary: 'Executive workshops, operational audits, market research & advisory retainers.',
    services: [
      { description: 'Executive strategy workshop (2 days)', rate: 520000 },
      { description: 'Commercial process & pricing review', rate: 340000 },
      { description: 'West Africa market entry research', rate: 290000 },
      { description: 'Board advisory & financial modelling', rate: 410000 },
      { description: 'Monthly strategic advisory retainer', rate: 300000 },
    ],
    expenseVendors: [
      { vendor: 'Research Database License', category: 'Software' },
      { vendor: 'Airport City Workspace', category: 'Facilities' },
      { vendor: 'Regional Flight & Transfers', category: 'Travel' },
      { vendor: 'Client Briefing Materials', category: 'Supplies' },
    ],
  },
  'Field services': {
    business: {
      name: 'Atlas Field Services',
      email: 'billing@atlas.example',
      address: 'Plot 22 Industrial Area, Tema, Greater Accra, Ghana',
      phone: '+233 30 321 8810',
      tagline: 'Commercial Maintenance & Technical Engineering',
      paymentInstructions:
        'Please quote the invoice number on bank transfer or MoMo settlement (demo only).',
      defaultTemplate: 'minimal',
    },
    summary: 'Preventive maintenance, site inspections, installations & recurring SLA support.',
    services: [
      { description: 'Commercial site inspection & audit', rate: 310000 },
      { description: 'HVAC & generator preventive service', rate: 265000 },
      { description: 'Electrical switchgear installation', rate: 460000 },
      { description: 'Emergency technical field callout', rate: 175000 },
      { description: 'Monthly facility maintenance SLA', rate: 250000 },
    ],
    expenseVendors: [
      { vendor: 'Tema Technical Parts Depot', category: 'Parts & Materials' },
      { vendor: 'Fleet Fuel & Maintenance', category: 'Travel' },
      { vendor: 'Safety & Calibration Gear', category: 'Supplies' },
      { vendor: 'Dispatch & Telemetry Tools', category: 'Software' },
    ],
  },
}

export function seed(preset: Preset = 'Creative studio'): State {
  const meta = PRESET_META[preset]
  const clients: Client[] = [
    {
      id: 'client-1',
      name: 'Northstar Market',
      contact: 'Ama Mensah',
      email: 'ama@northstar.example',
      address: '21 Boundary Road, East Legon, Accra',
    },
    {
      id: 'client-2',
      name: 'Kora Collective',
      contact: 'Kwame Osei',
      email: 'kwame@kora.example',
      address: '10 Cantonments Road, Osu, Accra',
    },
    {
      id: 'client-3',
      name: 'Harbour Supply Co.',
      contact: 'Nadia Owusu',
      email: 'nadia@harboursupply.example',
      address: 'Community 11, Tema, Ghana',
    },
    {
      id: 'client-4',
      name: 'Juniper Hospitality',
      contact: 'Abena Boateng',
      email: 'abena@juniper.example',
      address: 'Nhyiaeso, Kumasi, Ghana',
    },
  ]

  let s: State = {
    version: 2,
    preset,
    business: { ...meta.business },
    clients,
    docs: [],
    payments: [],
    credits: [],
    expenses: [],
    recurring: [],
    sequence: 1000,
  }

  // Spread 10 invoices across current, recently overdue, and aged windows for rich real analytics
  const issueOffsets = [-2, -8, -15, -24, -33, -44, -56, -68, -79, -92]
  const dueWindows = [14, 14, 14, 14, 14, 14, 14, 14, 14, 14]

  for (let i = 0; i < 10; i++) {
    const c = clients[i % 4]
    const svc = meta.services[i % meta.services.length]
    const issue = today(issueOffsets[i])
    const due = today(issueOffsets[i] + dueWindows[i])
    const d: Doc = {
      ...blankDoc(s, 'Invoice'),
      template: meta.business.defaultTemplate || 'executive',
      clientId: c.id,
      issued: issue,
      due,
      items: [
        { id: id(), description: svc.description, quantity: 1, rate: svc.rate },
        { id: id(), description: 'Project coordination & QA', quantity: 2, rate: 35000 },
      ],
      discount: i === 2 ? 500 : 0,
      tax: i === 4 ? 1500 : 0,
    }
    // Index 0 stays as a Draft; 1..9 are Issued
    s = saveDoc(s, d, i !== 0)
    const inv = s.docs[0]
    const invTotal = totals(inv).total

    if (i === 3 || i === 6 || i === 9) {
      // Paid in full
      s = addPayment(s, inv.id, {
        amount: invTotal,
        date: today(issueOffsets[i] + 5),
        method: i === 6 ? 'Mobile money' : 'Bank transfer',
        reference: `FT-${2400 + i}`,
      })
    } else if (i === 1 || i === 4 || i === 7) {
      // Partial payment
      s = addPayment(s, inv.id, {
        amount: Math.round(invTotal * 0.55),
        date: today(issueOffsets[i] + 4),
        method: i === 4 ? 'Card' : 'Mobile money',
        reference: `MM-${3100 + i}`,
      })
    }
    if (i === 5) {
      // Issued with a credit note adjustment
      s = addCredit(s, inv.id, {
        amount: 45000,
        date: today(issueOffsets[i] + 6),
        reason: 'Scope adjustment agreed with client',
      })
    }
  }

  // 3 Quotes: 1 Issued, 1 Accepted (ready to convert), 1 Draft
  for (let i = 0; i < 3; i++) {
    const svc = meta.services[i]
    const d: Doc = {
      ...blankDoc(s, 'Quote'),
      template: meta.business.defaultTemplate || 'executive',
      clientId: clients[i].id,
      issued: today(-i * 3 - 1),
      due: today(18 - i * 2),
      items: [
        { id: id(), description: svc.description, quantity: 1, rate: svc.rate + i * 65000 },
        { id: id(), description: 'Discovery & handover documentation', quantity: 1, rate: 45000 },
      ],
    }
    s = saveDoc(s, d, i !== 2)
    if (i === 1) {
      s = changeDoc(s, s.docs[0].id, 'Accepted')
    }
  }

  // 7 Realistic Expenses spread across the last 50 days
  const expOffsets = [-2, -6, -11, -18, -25, -34, -46]
  for (let i = 0; i < 7; i++) {
    const v = meta.expenseVendors[i % meta.expenseVendors.length]
    s = addExpense(s, {
      id: id(),
      date: today(expOffsets[i]),
      vendor: v.vendor,
      category: v.category,
      amount: (i + 2) * 28500,
      note: 'Recorded operating expense (demo)',
    })
  }

  // 1 Recurring schedule ready to generate today
  const source = s.docs.find((d) => d.kind === 'Invoice' && d.state === 'Issued')!
  s = saveRecurring(s, {
    id: id(),
    templateId: source.id,
    next: today(),
    interval: 'Monthly',
    active: true,
    anchorDay: Number(today().split('-')[2]),
  })

  return s
}

export const KEY = 'ledgerwise-v2'
export const LEGACY_KEY = 'ledgerwise-v1'

export function load(): State {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY)
    if (raw) {
      return validateAndMigrateState(JSON.parse(raw))
    }
  } catch {
    // Fall back cleanly to seeded demo state when localStorage is empty or corrupted
  }
  return seed()
}

export function persist(s: State): void {
  localStorage.setItem(KEY, JSON.stringify(s))
}
