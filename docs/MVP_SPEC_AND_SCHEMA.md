# **Laundromat Management Platform — MVP Spec, Ports & Drizzle Schema (Phase 1\)**

ระบบบริหารจัดการร้านสะดวกซักครบวงจร: สถาปัตยกรรมระบบ, Port Interfaces และฐานข้อมูล PostgreSQL

## **1. Phase 1 MVP Vertical Slice (Core Flows & Acceptance Criteria)**

### **Flow 1: Branch, Asset & QR Setup (`/(admin)`)**

ระบบส่วนงานผู้ดูแลระบบสำหรับตั้งค่าโครงสร้างองค์กร สาขา เครื่องจักร และสร้างรหัส QR ประจำจุด

* **Business Logic & Steps:**  
    * เจ้าของร้านสร้าง `Organization` และกำหนดสาขา `Branch` โดยระบุพิกัด Geofence (`lat`, `lng`) พร้อมกำหนดรัศมีเช็กอิน (ค่าเริ่มต้น 100 เมตร) และ Telegram Chat ID ประจำสาขา  
    * บันทึกรายการเครื่องจักรและอุปกรณ์ลงตาราง `assets` แยกตามหมวดหมู่ (`washer`, `dryer`, `coin_changer`, `vending`, `cctv`, `other`) ระบุยี่ห้อ, รุ่น, วันที่ติดตั้ง, วันหมดประกัน และเบอร์ติดต่อช่าง  
    * ระบบทำการ Generate UUIDv4 Token ประจำสาขา (`checkinQrToken`) สำหรับเช็กอิน และประจำเครื่องจักร (`qrToken`) สำหรับสแกนแจ้งปัญหา  
    * หน้า Admin Console มีฟังก์ชัน Print Sheet รวมสติกเกอร์ QR Code พร้อมหมายเลขเครื่อง สำหรับนำไปพิมพ์และติดหน้าตู้  
* **Acceptance Criteria (AC):**  
    * `AC 1.1`: ค่าพิกัด `lat`, `lng` ต้องถูกจัดเก็บเป็นทศนิยมความละเอียดสูง (`numeric(10, 7)`) พร้อมตรวจสอบว่า `checkinRadiusMeters` ต้องมากกว่าหรือเท่ากับ 10 เมตร  
    * `AC 1.2`: รหัสเครื่องจักร (`code`) ต้องไม่ซ้ำกันภายในสาขาเดียวกัน (Unique per branch)  
    * `AC 1.3`: QR Token ต้องไม่เปิดเผยรหัสภายใน (`id`) ของ Record เพื่อความปลอดภัย สามารถหมุนเวียน Token ใหม่ (Regenerate) ได้โดยไม่กระทบข้อมูลเครื่อง  
    * `AC 1.4`: หน้าพิมพ์สติกเกอร์ต้องรองรับ Responsive Grid พร้อม CSS Print Media Query (`@media print`) ตัดขอบตามขนาดสติกเกอร์มาตรฐาน

### **Flow 2: Maid Onboarding, Check-in/out & Shift Checklist (`/(maid)` PWA)**

ระบบ Progressive Web App รองรับการทำงานของแม่บ้านแบบ Offline-First และประหยัด Bandwidth

* **Business Logic & Steps:**  
    * เจ้าของร้านสร้าง Invite Link จากระบบ ส่งให้แม่บ้านผ่าน SMS หรือแอปแชต  
    * แม่บ้านเปิดลิงก์ผ่าน Mobile Browser (Chrome/Safari) ลงทะเบียนด้วยเบอร์โทรศัพท์ ตั้งรหัส PIN 4–6 หลัก และได้รับคำแนะนำ Add to Home Screen (PWA)  
    * การเข้างาน (Check-in): แม่บ้านเปิดแอป กดเช็กอิน สแกน QR Code ประจำสาขา ระบบอ่านค่า GPS หาพิกัดปัจจุบันและคำนวณระยะห่าง (Haversine Formula) พร้อมถ่ายภาพหน้าร้าน (บีบอัด Client-side ด้วย WebP คุณภาพ 75% กว้างไม่เกิน 1280px)  
    * ตรวจสอบ Checklist ประจำรอบ: ทำความสะอาดขอบยาง, เคลียร์ถาดกรองฝุ่นเครื่องอบ, ตรวจสต็อกน้ำยา พร้อมแนบรูปถ่ายยืนยัน  
    * บันทึกมาตรวัดและสาธารณูปโภค: บันทึกเลขมิเตอร์น้ำ, เลขมิเตอร์ไฟ และระดับก๊าซหุงต้ม (`normal`, `low`, `empty`)  
    * การออกงาน (Check-out): กดส่งรายงานรอบงาน บันทึกเวลาเลิกงานพร้อมรูปถ่ายสรุปความเรียบร้อย  
* **Acceptance Criteria (AC):**  
    * `AC 2.1`: หากระยะห่าง `distanceMeters` เกินกว่ารัศมีที่กำหนดใน `branches.checkinRadiusMeters` ระบบต้องไม่อนุญาตให้เช็กอิน เว้นแต่จะระบุเหตุผลขอยกเว้น  
    * `AC 2.2`: ไฟล์รูปภาพต้องผ่านการบีบอัดฝั่งไคลเอนต์ให้มีขนาดไม่เกิน 300 KB ต่อภาพก่อนส่งผ่าน `StoragePort`  
    * `AC 2.3`: ฟอร์ม Checklist ต้องมีระบบ Local Draft (IndexDB/LocalStorage) ป้องกันข้อมูลสูญหายกรณีสัญญาณอินเทอร์เน็ตขาดหายขณะปฏิบัติงาน  
    * `AC 2.4`: การส่งรายงานรอบงาน (`shiftReports`) ถือเป็น Atomic Transaction บันทึกหัวบิลและรายการย่อย (`shiftReportItems`) ครบถ้วนพร้อมอัปเดต `attendanceLogs.checkOutAt`

### **Flow 3: Asset-Linked Issue Reporting & Instant Alert**

ระบบรับแจ้งเหตุฉุกเฉินและเครื่องจักรขัดข้อง พร้อมการเชื่อมต่อระบบแจ้งเตือนทันที

* **Business Logic & Steps:**  
    * แม่บ้านหรือผู้ดูแลสแกน QR Code บนตัวเครื่องจักร (หรือเลือกตัวเลือก "ปัญหาทั่วไปของสาขา" กรณีไม่มีเครื่องระบุ)  
    * ระบบดึงข้อมูลเครื่องจักรอัตโนมัติ ผู้แจ้งเลือกประเภทอาการ, ระบุความเร่งด่วน (`low`, `medium`, `high`, `critical`), ถ่ายภาพจุดชำรุด และกรอกรายละเอียด  
    * เมื่อสร้าง Ticket สำเร็จ Domain Event `ticket.created` จะถูกยิงเข้าสู่ `EventBusPort`  
    * `TelegramNotifyAdapter` ดึงข้อมูลแจ้งเตือนและส่ง Message ตรงเข้า Telegram Group ของสาขาตาม `telegramChatId` พร้อมรูปถ่ายและปุ่มกดเปิดดูรายละเอียด  
    * เจ้าของร้านหรือช่างเทคนิคอัปเดตสถานะงานซ่อม (`open` \-\> `in_progress` \-\> `resolved` \-\> `closed`) และบันทึกค่าใช้จ่ายงานซ่อม  
* **Acceptance Criteria (AC):**  
    * `AC 3.1`: การแจ้งเตือน Telegram ต้องถูกส่งออกภายในเวลาไม่เกิน 3 วินาทีหลังจาก Ticket ถูกสร้าง  
    * `AC 3.2`: Ticket ที่ผูกกับเครื่องจักรต้องส่งผลให้สถานะเครื่องจักรนั้นเปลี่ยนเป็น `maintenance` โดยอัตโนมัติหากระดับความรุนแรงเป็น `high` หรือ `critical`  
    * `AC 3.3`: เมื่อปิดงานซ่อม (`resolved`) หากมีค่าซ่อม (`repairCostSatang` \> 0\) ระบบต้องเสนอตัวเลือกสร้างบันทึกรายจ่ายลงในตาราง `transactions` ทันที

### **Flow 4: Basic Finance (Coin Runs) & Document Vault (`/(admin)`)**

ระบบบันทึกกระแสเงินสดประจำสาขาและการจัดเก็บเอกสารสำคัญทางนิติกรรมและสัญญา

* **Business Logic & Steps:**  
    * บันทึกรายรับ-รายจ่าย: รองรับหมวดเฉพาะทาง เช่น ยอดไขตู้เหรียญ (Coin Collection), ยอดเงินโอน QR Code, ค่าน้ำ, ค่าไฟ, ค่าแก๊ส, ค่าน้ำยาซัก/ปรับผ้านุ่ม, ค่าแรง และค่าซ่อม  
    * ตัวเลขการเงินทั้งหมดจัดเก็บในหน่วย "สตางค์" (`amountSatang` ชนิด `bigint`) เพื่อตัดปัญหา Floating Point Precision Error  
    * แนบหลักฐานสลิปโอนเงินหรือใบเสร็จรับเงินสำหรับทุกรายการ  
    * ระบบ Document Vault: อัปโหลดเอกสารสำคัญ (สัญญาเช่าสถานที่, ใบรับประกันเครื่องจักร, คู่มือซ่อมบำรุง, ใบแจ้งหนี้ค่าน้ำค่าไฟ) พร้อมระบบบันทึกวันหมดอายุ (`expiresAt`)  
* **Acceptance Criteria (AC):**  
    * `AC 4.1`: บันทึกทางการเงินต้องไม่มีการลบจริง (Soft Delete หรือห้ามลบ) เพื่อคงความถูกต้องของ Audit Trail  
    * `AC 4.2`: ฟิลด์ `amountSatang` ต้องเป็นจำนวนเต็มบวกเสมอ โดยแยกประเภทผ่านคอลัมน์ `type` (`income` หรือ `expense`)  
    * `AC 4.3`: เอกสารที่ใกล้หมดอายุภายใน 30 วัน ต้องแสดงผลแจ้งเตือนบนหน้า Dashboard ของเจ้าของร้าน

## **2. TypeScript Port Interfaces (`packages/ports/src/index.ts`)**

```
export interface TenantContext {
  readonly orgId: string;
  readonly userId: string;

  readonly role: 'owner' | 'manager' | 'maid' | 'technician';
  readonly branchId?: string;
}

export interface AuthPort {
  getSessionUser(token: string): Promise<TenantContext | null>;
  createMaidInvite(
    ctx: TenantContext,
    params: { phone: string; branchId: string; displayName: string }
  ): Promise<{ inviteToken: string; expiresAt: Date }>;
  verifyMaidPin(
    phone: string,
    pin: string
  ): Promise<{ sessionToken: string; context: TenantContext }>;
  linkIdentity(
    userId: string,
    provider: 'line' | 'google' | 'phone',
    providerUserId: string
  ): Promise<void>;
}

export interface StoragePort {
  upload(params: {
    bucket: string;
    path: string;
    buffer: Uint8Array;
    contentType: string;
  }): Promise<{ fileKey: string }>;
  getSignedUrl(
    bucket: string,
    fileKey: string,
    expiresInSeconds: number
  ): Promise<string>;
  deleteObject(bucket: string, fileKey: string): Promise<void>;
}

export interface NotifyAlertPayload {
  channelTarget: string;
  title: string;
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  imageUrl?: string;
  actionUrl?: string;
}

export interface NotifyPort {
  sendAlert(payload: NotifyAlertPayload): Promise<{ success: boolean; messageId?: string }>;
}

export interface AppDomainEvent<T = unknown> {
  eventId: string;
  eventType: string;
  occurredAt: Date;
  tenant: TenantContext;
  payload: T;
}

export interface EventBusPort {
  publish<T>(event: AppDomainEvent<T>): Promise<void>;
  subscribe<T>(
    eventType: string,
    handler: (event: AppDomainEvent<T>) => Promise<void>
  ): void;
}

export interface DevicePort {
  captureCompressedPhoto(options: {
    maxWidth?: number;
    quality?: number;
  }): Promise<{ blob: Blob; previewUrl: string; width: number; height: number }>;
  scanQrCode(): Promise<string>;
  getCurrentLocation(): Promise<{
    latitude: number;
    longitude: number;
    accuracyMeters: number;
  }>;
  getRuntimeMode(): 'web' | 'liff';
}
```

## **3. Drizzle ORM PostgreSQL Schema (`packages/db/src/schema.ts`)**

```
import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  integer,
  bigint,
  boolean,
  timestamp,
  uniqueIndex,
  index,
  jsonb,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------
export const orgRoleEnum = pgEnum('org_role', [
  'owner',
  'manager',
  'maid',
  'technician',
]);

export const assetCategoryEnum = pgEnum('asset_category', [
  'washer',
  'dryer',
  'coin_changer',
  'vending',
  'cctv',
  'other',
]);

export const assetStatusEnum = pgEnum('asset_status', [
  'active',
  'maintenance',
  'retired',
]);

export const ticketSeverityEnum = pgEnum('ticket_severity', [
  'low',
  'medium',
  'high',
  'critical',
]);

export const ticketStatusEnum = pgEnum('ticket_status', [
  'open',
  'in_progress',
  'resolved',
  'closed',
]);

export const txTypeEnum = pgEnum('transaction_type', ['income', 'expense']);

export const docTypeEnum = pgEnum('document_type', [
  'warranty',
  'manual',
  'lease',
  'receipt',
  'utility_bill',
  'other',
]);

// ---------------------------------------------------------------------------
// 1. Organizations
// ---------------------------------------------------------------------------
export const organizations = pgTable('organizations', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  planTier: varchar('plan_tier', { length: 50 }).default('basic').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 2. Branches
// ---------------------------------------------------------------------------
export const branches = pgTable('branches', {
  id: uuid('id').defaultRandom().primaryKey(),
  orgId: uuid('org_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  address: text('address'),
  lat: numeric('lat', { precision: 10, scale: 7 }).notNull(),
  lng: numeric('lng', { precision: 10, scale: 7 }).notNull(),
  checkinRadiusMeters: integer('checkin_radius_meters').default(100).notNull(),
  checkinQrToken: varchar('checkin_qr_token', { length: 128 }).notNull().unique(),
  telegramChatId: varchar('telegram_chat_id', { length: 100 }),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  orgIdx: index('branches_org_idx').on(t.orgId),
  tokenIdx: uniqueIndex('branches_qr_token_idx').on(t.checkinQrToken),
}));

// ---------------------------------------------------------------------------
// 3. Users
// ---------------------------------------------------------------------------
export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  displayName: varchar('display_name', { length: 150 }).notNull(),
  phone: varchar('phone', { length: 32 }).notNull().unique(),
  email: varchar('email', { length: 255 }).unique(),
  pinHash: varchar('pin_hash', { length: 255 }),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 4. User Identities
// ---------------------------------------------------------------------------
export const userIdentities = pgTable('user_identities', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  provider: varchar('provider', { length: 50 }).notNull(),
  providerUserId: varchar('provider_user_id', { length: 255 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  providerIdentityIdx: uniqueIndex('provider_identity_idx').on(t.provider, t.providerUserId),
}));

// ---------------------------------------------------------------------------
// 5. Org Memberships
// ---------------------------------------------------------------------------
export const orgMemberships = pgTable('org_memberships', {
  id: uuid('id').defaultRandom().primaryKey(),
  orgId: uuid('org_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  role: orgRoleEnum('role').default('maid').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  userOrgIdx: uniqueIndex('org_membership_unique_idx').on(t.orgId, t.userId),
}));

// ---------------------------------------------------------------------------
// 6. Branch Assignments
// ---------------------------------------------------------------------------
export const branchAssignments = pgTable('branch_assignments', {
  id: uuid('id').defaultRandom().primaryKey(),
  orgId: uuid('org_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  branchUserIdx: uniqueIndex('branch_assignments_unique_idx').on(t.branchId, t.userId),
}));

// ---------------------------------------------------------------------------
// 7. Attendance Logs
// ---------------------------------------------------------------------------
export const attendanceLogs = pgTable('attendance_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  orgId: uuid('org_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'cascade' }).notNull(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  checkInAt: timestamp('check_in_at', { withTimezone: true }).defaultNow().notNull(),
  checkOutAt: timestamp('check_out_at', { withTimezone: true }),
  checkInLat: numeric('check_in_lat', { precision: 10, scale: 7 }).notNull(),
  checkInLng: numeric('check_in_lng', { precision: 10, scale: 7 }).notNull(),
  distanceMeters: integer('distance_meters').notNull(),
  checkInPhotoKey: text('check_in_photo_key').notNull(),
  checkOutPhotoKey: text('check_out_photo_key'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  attendanceOrgIdx: index('attendance_logs_org_idx').on(t.orgId, t.branchId),
}));

// ---------------------------------------------------------------------------
// 8. Checklist Templates
// ---------------------------------------------------------------------------
export const checklistTemplates = pgTable('checklist_templates', {
  id: uuid('id').defaultRandom().primaryKey(),
  orgId: uuid('org_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 255 }).notNull(),
  requiresPhoto: boolean('requires_photo').default(false).notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 9. Shift Reports
// ---------------------------------------------------------------------------
export const shiftReports = pgTable('shift_reports', {
  id: uuid('id').defaultRandom().primaryKey(),
  orgId: uuid('org_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'cascade' }).notNull(),
  attendanceLogId: uuid('attendance_log_id').references(() => attendanceLogs.id, { onDelete: 'cascade' }).notNull(),
  submittedBy: uuid('submitted_by').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  waterMeter: numeric('water_meter', { precision: 12, scale: 2 }),
  electricMeter: numeric('electric_meter', { precision: 12, scale: 2 }),
  gasLevel: varchar('gas_level', { length: 32 }),
  detergentLevel: varchar('detergent_level', { length: 32 }),
  notes: text('notes'),
  submittedAt: timestamp('submitted_at', { withTimezone: true }).defaultNow().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 10. Shift Report Items
// ---------------------------------------------------------------------------
export const shiftReportItems = pgTable('shift_report_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  orgId: uuid('org_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  shiftReportId: uuid('shift_report_id').references(() => shiftReports.id, { onDelete: 'cascade' }).notNull(),
  templateId: uuid('template_id').references(() => checklistTemplates.id, { onDelete: 'cascade' }).notNull(),
  isChecked: boolean('is_checked').default(false).notNull(),
  photoKey: text('photo_key'),
  note: text('note'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 11. Assets
// ---------------------------------------------------------------------------
export const assets = pgTable('assets', {
  id: uuid('id').defaultRandom().primaryKey(),
  orgId: uuid('org_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'cascade' }).notNull(),
  code: varchar('code', { length: 64 }).notNull(),
  name: varchar('name', { length: 255 }).notNull(),
  category: assetCategoryEnum('category').notNull(),
  brand: varchar('brand', { length: 100 }),
  model: varchar('model', { length: 100 }),
  serialNo: varchar('serial_no', { length: 100 }),
  qrToken: varchar('qr_token', { length: 128 }).notNull().unique(),
  status: assetStatusEnum('status').default('active').notNull(),
  installedAt: timestamp('installed_at', { withTimezone: true }),
  warrantyUntil: timestamp('warranty_until', { withTimezone: true }),
  vendorContact: varchar('vendor_contact', { length: 255 }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  assetOrgBranchIdx: index('assets_org_branch_idx').on(t.orgId, t.branchId),
  assetCodeBranchIdx: uniqueIndex('assets_code_branch_idx').on(t.branchId, t.code),
}));

// ---------------------------------------------------------------------------
// 12. Tickets
// ---------------------------------------------------------------------------
export const tickets = pgTable('tickets', {
  id: uuid('id').defaultRandom().primaryKey(),
  orgId: uuid('org_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'cascade' }).notNull(),
  assetId: uuid('asset_id').references(() => assets.id, { onDelete: 'set null' }),
  reportedBy: uuid('reported_by').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description').notNull(),
  severity: ticketSeverityEnum('severity').default('medium').notNull(),
  status: ticketStatusEnum('status').default('open').notNull(),
  photoKeys: jsonb('photo_keys').$type<string[]>().default([]).notNull(),
  repairCostSatang: bigint('repair_cost_satang', { mode: 'number' }).default(0).notNull(),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  ticketsOrgStatusIdx: index('tickets_org_status_idx').on(t.orgId, t.status),
}));

// ---------------------------------------------------------------------------
// 13. Transactions
// ---------------------------------------------------------------------------
export const transactions = pgTable('transactions', {
  id: uuid('id').defaultRandom().primaryKey(),
  orgId: uuid('org_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'cascade' }).notNull(),
  type: txTypeEnum('type').notNull(),
  category: varchar('category', { length: 100 }).notNull(),
  amountSatang: bigint('amount_satang', { mode: 'number' }).notNull(),
  paymentMethod: varchar('payment_method', { length: 50 }).notNull(),
  relatedTicketId: uuid('related_ticket_id').references(() => tickets.id, { onDelete: 'set null' }),
  receiptPhotoKey: text('receipt_photo_key'),
  note: text('note'),
  occurredAt: timestamp('occurred_at', { withTimezone: true }).defaultNow().notNull(),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  txOrgBranchDateIdx: index('tx_org_branch_date_idx').on(t.orgId, t.branchId, t.occurredAt),
}));

// ---------------------------------------------------------------------------
// 14. Documents
// ---------------------------------------------------------------------------
export const documents = pgTable('documents', {
  id: uuid('id').defaultRandom().primaryKey(),
  orgId: uuid('org_id').references(() => organizations.id, { onDelete: 'cascade' }).notNull(),
  branchId: uuid('branch_id').references(() => branches.id, { onDelete: 'cascade' }).notNull(),
  assetId: uuid('asset_id').references(() => assets.id, { onDelete: 'set null' }),
  docType: docTypeEnum('doc_type').notNull(),
  title: varchar('title', { length: 255 }).notNull(),
  fileKey: text('file_key').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  uploadedBy: uuid('uploaded_by').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({
  docExpiryIdx: index('documents_org_expiry_idx').on(t.orgId, t.expiresAt),
}));
```

## **4. Supabase RLS Policy Matrix & Storage Retention Plan**

### **RLS Access Control Matrix**

| โมดูลงาน (Module) | Owner (เจ้าของร้าน) | Manager (ผู้จัดการ) | Maid (แม่บ้าน) | Technician (ช่าง) |
| ----- | ----- | ----- | ----- | ----- |
| **Org & Branch** | สิทธิ์สมบูรณ์ (CRUD ทุกสาขา) | อ่านทุกสาขา / แก้ไขเฉพาะสาขาที่สังกัด | อ่านเฉพาะสาขาที่ตนเองได้รับมอบหมาย | อ่านเฉพาะสาขาที่ตนเองได้รับมอบหมาย |
| **Attendance & Shift** | สิทธิ์สมบูรณ์ (ดูประวัติ ตรวจรายงาน) | ตรวจสอบและอนุมัติการเข้างานในสาขา | สร้างการเช็กอิน/เอาต์ และส่ง Checklist ของตนเอง | ไม่มีสิทธิ์เข้าถึง |
| **Assets & Tickets** | สิทธิ์สมบูรณ์ (จัดการสินทรัพย์/งบซ่อม) | สร้าง/อัปเดตสถานะ Asset และ Ticket | อ่านข้อมูลเครื่อง และสร้าง Ticket ร้องเรียน | ดู Ticket งานซ่อม และอัปเดตสถานะงานซ่อม |
| **Finance (Coin Runs)** | สิทธิ์สมบูรณ์ (เข้าถึงตัวเลขทั้งหมด) | บันทึกยอดเงินและค่าใช้จ่ายประจำวัน | ไม่มีสิทธิ์เข้าถึง (ยกเว้นเบิกค่าใช้จ่ายจำกัด) | ไม่มีสิทธิ์เข้าถึง |
| **Document Vault** | สิทธิ์สมบูรณ์ (จัดการเอกสารทุกประเภท) | อัปโหลดและดูเอกสารประจำสาขา | ไม่มีสิทธิ์เข้าถึง | ดูเฉพาะเอกสารคู่มือเครื่องจักร (Manual) |

### **สถาปัตยกรรมความปลอดภัย 2 ชั้น (Two-Layer Security Model)**

1. **Application Layer (Scoped Repository Pattern):**  
    * บังคับใช้ฟังก์ชัน `createScopedRepo(db, orgId)` ในระดับ Data Access Object ทุก Query จะถูก Append เงื่อนไข `eq(table.orgId, orgId)` โดยอัตโนมัติ เพื่อป้องกัน Data Leakage ข้าม Tenant  
2. **Database Engine Layer (Supabase PostgreSQL RLS):**  
    * ตารางทั้ง 14 ตารางเปิดใช้งาน `ALTER TABLE <table_name> ENABLE ROW LEVEL SECURITY;`  
    * การตรวจสอบสิทธิ์ทำผ่าน JWT Claim `auth.jwt() ->> 'org_id'` จับคู่กับตาราง `org_memberships` เพื่อป้องกันการ Bypass ผ่าน Supabase Client โดยตรง

### **นโยบายการจัดเก็บและลบไฟล์อัตโนมัติ (Storage Retention Plan)**

* **Check-in & Shift Verification Photos:**  
    * **Basic Tier:** บันทึกรูปภาพเช็กอินและ Checklist ประจำวันไว้เป็นเวลา 90 วัน จากนั้นระบบ Background Worker (pg_cron / Cloudflare Worker) จะทำ Soft Prune และ Purge ไฟล์ออกจาก Object Storage  
    * **Pro Tier:** ขยายระยะเวลาเก็บรูปภาพเป็นเวลา 1 ปี เพื่อรองรับการตรวจสอบย้อนหลังทางวินัยและการจ้างงาน  
* **Financial Receipts & Legal Documents:**  
    * รูปภาพใบเสร็จ, สลิปโอนเงิน และเอกสารใน Document Vault (สัญญา, เอกสารภาษี) ถูกจัดเก็บถาวรขั้นต่ำ 2–5 ปี ตามข้อกำหนดทางบัญชีและกฎหมาย โดยไม่มีการ Auto-prune ตามรอบระยะเวลาทั่วไป

