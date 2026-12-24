import { randomBytes, scryptSync } from 'node:crypto';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from './schema.js';

const IDS = {
  // Org A (Demo Thai Laundromat)
  orgA: '10000000-0000-4000-8000-000000000001',
  branchA1: '20000000-0000-4000-8000-000000000001',
  ownerA: '30000000-0000-4000-8000-000000000001',
  maidA: '30000000-0000-4000-8000-000000000002',
  assets: {
    w01: '40000000-0000-4000-8000-000000000001',
    w02: '40000000-0000-4000-8000-000000000002',
    d01: '40000000-0000-4000-8000-000000000003',
    d02: '40000000-0000-4000-8000-000000000004',
    cc01: '40000000-0000-4000-8000-000000000005',
  },
  checklists: {
    c1: '50000000-0000-4000-8000-000000000001',
    c2: '50000000-0000-4000-8000-000000000002',
    c3: '50000000-0000-4000-8000-000000000003',
    c4: '50000000-0000-4000-8000-000000000004',
    c5: '50000000-0000-4000-8000-000000000005',
  },
  ticketA1: '60000000-0000-4000-8000-000000000001',
  txIncomeA1: '70000000-0000-4000-8000-000000000001',
  txExpenseA1: '70000000-0000-4000-8000-000000000002',
  docWarrantyA1: '80000000-0000-4000-8000-000000000001',

  // Org B (Cross-Tenant Isolation Verification)
  orgB: '10000000-0000-4000-8000-000000000002',
  branchB1: '20000000-0000-4000-8000-000000000002',
  ownerB: '30000000-0000-4000-8000-000000000003',
  assetB1: '40000000-0000-4000-8000-000000000099',
} as const;

function hashDemoPin(pin: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(pin, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

async function seed() {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error('DATABASE_URL is required to run db:seed.');
  }

  const client = postgres(connectionString, { prepare: false });
  const db = drizzle(client, { schema });

  try {
    console.log('Seeding MiraLabs Laundromat Ops demo data (idempotent)...');

    // 1. Organizations (Org A Demo + Org B Isolation)
    await db
      .insert(schema.organizations)
      .values([
        { id: IDS.orgA, name: 'MiraWash Laundromat (Demo)', planTier: 'pro' },
        { id: IDS.orgB, name: 'CleanSpin Express (Org B)', planTier: 'basic' },
      ])
      .onConflictDoNothing();

    // 2. Branches
    await db
      .insert(schema.branches)
      .values([
        {
          id: IDS.branchA1,
          orgId: IDS.orgA,
          name: 'สาขาสุขุมวิท 71 (Sukhumvit 71)',
          address: '123 ซอยปรีดี พนมยงค์ แขวงพระโขนงเหนือ เขตวัฒนา กรุงเทพฯ 10110',
          lat: '13.7135200',
          lng: '100.5948100',
          checkinRadiusMeters: 100,
          checkinQrToken: 'demo-branch-sukhumvit71-qr-token',
          isActive: true,
        },
        {
          id: IDS.branchB1,
          orgId: IDS.orgB,
          name: 'สาขารัชดา (Org B)',
          address: '99 ถนนรัชดาภิเษก ห้วยขวาง กรุงเทพฯ',
          lat: '13.7782000',
          lng: '100.5742000',
          checkinRadiusMeters: 100,
          checkinQrToken: 'demo-branch-orgb-ratchada-qr-token',
          isActive: true,
        },
      ])
      .onConflictDoNothing();

    // 3. Users (Demo Owner A, Demo Maid A with PIN 1234, Demo Owner B)
    await db
      .insert(schema.users)
      .values([
        {
          id: IDS.ownerA,
          displayName: 'คุณสมชาย (เจ้าของร้าน Demo)',
          phone: '0810000001',
          email: 'owner@mirawash.demo',
          isActive: true,
        },
        {
          id: IDS.maidA,
          displayName: 'คุณนก (แม่บ้าน Demo)',
          phone: '0890000001',
          pinHash: hashDemoPin('1234'),
          isActive: true,
        },
        {
          id: IDS.ownerB,
          displayName: 'เจ้าของร้าน Org B',
          phone: '0810000002',
          email: 'owner@cleanspin.demo',
          isActive: true,
        },
      ])
      .onConflictDoNothing();

    await db
      .insert(schema.userIdentities)
      .values([
        {
          userId: IDS.maidA,
          provider: 'phone',
          providerUserId: '0890000001',
        },
      ])
      .onConflictDoNothing();

    // 4. Org Memberships & Branch Assignments
    await db
      .insert(schema.orgMemberships)
      .values([
        { orgId: IDS.orgA, userId: IDS.ownerA, role: 'owner' },
        { orgId: IDS.orgA, userId: IDS.maidA, role: 'maid' },
        { orgId: IDS.orgB, userId: IDS.ownerB, role: 'owner' },
      ])
      .onConflictDoNothing();

    await db
      .insert(schema.branchAssignments)
      .values([
        { orgId: IDS.orgA, branchId: IDS.branchA1, userId: IDS.maidA },
      ])
      .onConflictDoNothing();

    // 5. Assets (5 in Org A + 1 in Org B)
    const now = new Date();
    const nextYear = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
    const inTwentyDays = new Date(now.getTime() + 20 * 24 * 60 * 60 * 1000);

    await db
      .insert(schema.assets)
      .values([
        {
          id: IDS.assets.w01,
          orgId: IDS.orgA,
          branchId: IDS.branchA1,
          code: 'W-01',
          name: 'เครื่องซักผ้า 14kg #1',
          category: 'washer',
          brand: 'Speed Queen',
          model: 'SFNNCASP115TW01',
          serialNo: 'SQ-W01-2025',
          qrToken: 'demo-asset-w01-qr-token',
          status: 'active',
          installedAt: now,
          warrantyUntil: inTwentyDays,
          vendorContact: 'ช่างตี๋ เซอร์วิส 089-111-2222',
        },
        {
          id: IDS.assets.w02,
          orgId: IDS.orgA,
          branchId: IDS.branchA1,
          code: 'W-02',
          name: 'เครื่องซักผ้า 18kg #2',
          category: 'washer',
          brand: 'Speed Queen',
          model: 'SFNNCASP185TW01',
          serialNo: 'SQ-W02-2025',
          qrToken: 'demo-asset-w02-qr-token',
          status: 'active',
          installedAt: now,
          warrantyUntil: nextYear,
          vendorContact: 'ช่างตี๋ เซอร์วิส 089-111-2222',
        },
        {
          id: IDS.assets.d01,
          orgId: IDS.orgA,
          branchId: IDS.branchA1,
          code: 'D-01',
          name: 'เครื่องอบผ้า 15kg #1',
          category: 'dryer',
          brand: 'Alliance',
          model: 'ST030N',
          serialNo: 'AL-D01-2025',
          qrToken: 'demo-asset-d01-qr-token',
          status: 'active',
          installedAt: now,
          warrantyUntil: nextYear,
          vendorContact: 'ช่างตี๋ เซอร์วิส 089-111-2222',
        },
        {
          id: IDS.assets.d02,
          orgId: IDS.orgA,
          branchId: IDS.branchA1,
          code: 'D-02',
          name: 'เครื่องอบผ้า 15kg #2',
          category: 'dryer',
          brand: 'Alliance',
          model: 'ST030N',
          serialNo: 'AL-D02-2025',
          qrToken: 'demo-asset-d02-qr-token',
          status: 'active',
          installedAt: now,
          warrantyUntil: nextYear,
          vendorContact: 'ช่างตี๋ เซอร์วิส 089-111-2222',
        },
        {
          id: IDS.assets.cc01,
          orgId: IDS.orgA,
          branchId: IDS.branchA1,
          code: 'CC-01',
          name: 'ตู้แลกเหรียญอัตโนมัติ #1',
          category: 'coin_changer',
          brand: 'ICT',
          model: 'CC-6100',
          serialNo: 'ICT-CC01-2025',
          qrToken: 'demo-asset-cc01-qr-token',
          status: 'active',
          installedAt: now,
          warrantyUntil: nextYear,
          vendorContact: 'บริษัท ตู้แลกเหรียญไทย 02-123-4567',
        },
        {
          id: IDS.assetB1,
          orgId: IDS.orgB,
          branchId: IDS.branchB1,
          code: 'W-99',
          name: 'เครื่องซักผ้า Org B (Isolation Test)',
          category: 'washer',
          brand: 'LG Commercial',
          model: 'Giant-C',
          qrToken: 'demo-orgb-asset-w99-qr-token',
          status: 'active',
        },
      ])
      .onConflictDoNothing();

    // 6. 5 Practical Thai Checklist Templates
    await db
      .insert(schema.checklistTemplates)
      .values([
        {
          id: IDS.checklists.c1,
          orgId: IDS.orgA,
          branchId: IDS.branchA1,
          title: 'เช็ดขอบยางเครื่องซัก',
          requiresPhoto: true,
          sortOrder: 1,
          isActive: true,
        },
        {
          id: IDS.checklists.c2,
          orgId: IDS.orgA,
          branchId: IDS.branchA1,
          title: 'เคลียร์กรองฝุ่นเครื่องอบ',
          requiresPhoto: true,
          sortOrder: 2,
          isActive: true,
        },
        {
          id: IDS.checklists.c3,
          orgId: IDS.orgA,
          branchId: IDS.branchA1,
          title: 'เช็กน้ำยาซัก/ปรับผ้านุ่ม',
          requiresPhoto: false,
          sortOrder: 3,
          isActive: true,
        },
        {
          id: IDS.checklists.c4,
          orgId: IDS.orgA,
          branchId: IDS.branchA1,
          title: 'กวาดถูพื้นร้าน',
          requiresPhoto: false,
          sortOrder: 4,
          isActive: true,
        },
        {
          id: IDS.checklists.c5,
          orgId: IDS.orgA,
          branchId: IDS.branchA1,
          title: 'ถ่ายรูปสภาพร้านรวม',
          requiresPhoto: true,
          sortOrder: 5,
          isActive: true,
        },
      ])
      .onConflictDoNothing();

    // 7. 1 Sample Open Ticket
    await db
      .insert(schema.tickets)
      .values([
        {
          id: IDS.ticketA1,
          orgId: IDS.orgA,
          branchId: IDS.branchA1,
          assetId: IDS.assets.w02,
          reportedBy: IDS.maidA,
          title: 'น้ำซึมบริเวณขอบประตูเครื่อง W-02',
          description: 'พบน้ำซึมเล็กน้อยด้านล่างฝาหน้าหลังจบรอบปั่นหมาด แนะนำให้ช่างตรวจซีลยาง',
          severity: 'medium',
          status: 'open',
          photoKeys: [],
          repairCostSatang: 0,
        },
      ])
      .onConflictDoNothing();

    // 8. 2 Sample Transactions (Integer Satang: 4,500.00 THB income + 1,850.50 THB electric)
    await db
      .insert(schema.transactions)
      .values([
        {
          id: IDS.txIncomeA1,
          orgId: IDS.orgA,
          branchId: IDS.branchA1,
          type: 'income',
          category: 'coin_collection',
          amountSatang: 450000,
          paymentMethod: 'cash',
          note: 'ยอดไขตู้เหรียญประจำสัปดาห์',
          occurredAt: now,
          createdBy: IDS.ownerA,
        },
        {
          id: IDS.txExpenseA1,
          orgId: IDS.orgA,
          branchId: IDS.branchA1,
          type: 'expense',
          category: 'electric',
          amountSatang: 185050,
          paymentMethod: 'bank_transfer',
          note: 'ค่าไฟฟ้าประจำเดือน การไฟฟ้านครหลวง',
          occurredAt: now,
          createdBy: IDS.ownerA,
        },
      ])
      .onConflictDoNothing();

    // 9. 1 Sample Warranty Document (Expiring in 20 days -> visible on Dashboard alert)
    const yyyyMm = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    await db
      .insert(schema.documents)
      .values([
        {
          id: IDS.docWarrantyA1,
          orgId: IDS.orgA,
          branchId: IDS.branchA1,
          assetId: IDS.assets.w01,
          docType: 'warranty',
          title: 'ใบรับประกันเครื่องซักผ้า Speed Queen W-01',
          fileKey: `${IDS.orgA}/${IDS.branchA1}/docs/${yyyyMm}/demo-warranty-w01.pdf`,
          expiresAt: inTwentyDays,
          uploadedBy: IDS.ownerA,
        },
      ])
      .onConflictDoNothing();

    console.log('Seed completed cleanly!');
    console.log('  Demo Org A:', IDS.orgA, '(MiraWash Laundromat)');
    console.log('  Demo Maid Login: phone=0890000001 | pin=1234');
    console.log('  Demo Branch QR Token: demo-branch-sukhumvit71-qr-token');
    console.log('  Isolation Org B:', IDS.orgB, '(CleanSpin Express)');
  } finally {
    await client.end();
  }
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
