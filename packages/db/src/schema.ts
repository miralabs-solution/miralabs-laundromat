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
export const branches = pgTable(
  'branches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orgId: uuid('org_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    description: text('description'),
    photoKey: varchar('photo_key', { length: 500 }),
    address: text('address'),
    lat: numeric('lat', { precision: 10, scale: 7 }).notNull(),
    lng: numeric('lng', { precision: 10, scale: 7 }).notNull(),
    checkinRadiusMeters: integer('checkin_radius_meters').default(100).notNull(),
    checkinQrToken: varchar('checkin_qr_token', { length: 128 }).notNull().unique(),
    telegramChatId: varchar('telegram_chat_id', { length: 100 }),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('branches_org_idx').on(t.orgId),
    uniqueIndex('branches_qr_token_idx').on(t.checkinQrToken),
  ]
);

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
export const userIdentities = pgTable(
  'user_identities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    provider: varchar('provider', { length: 50 }).notNull(),
    providerUserId: varchar('provider_user_id', { length: 255 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('provider_identity_idx').on(t.provider, t.providerUserId)]
);

// ---------------------------------------------------------------------------
// 5. Org Memberships
// ---------------------------------------------------------------------------
export const orgMemberships = pgTable(
  'org_memberships',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orgId: uuid('org_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    role: orgRoleEnum('role').default('maid').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('org_membership_unique_idx').on(t.orgId, t.userId)]
);

// ---------------------------------------------------------------------------
// 6. Branch Assignments
// ---------------------------------------------------------------------------
export const branchAssignments = pgTable(
  'branch_assignments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orgId: uuid('org_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    branchId: uuid('branch_id')
      .references(() => branches.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('branch_assignments_unique_idx').on(t.branchId, t.userId)]
);

// ---------------------------------------------------------------------------
// 7. Attendance Logs
// ---------------------------------------------------------------------------
export const attendanceLogs = pgTable(
  'attendance_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orgId: uuid('org_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    branchId: uuid('branch_id')
      .references(() => branches.id, { onDelete: 'cascade' })
      .notNull(),
    userId: uuid('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    checkInAt: timestamp('check_in_at', { withTimezone: true }).defaultNow().notNull(),
    checkOutAt: timestamp('check_out_at', { withTimezone: true }),
    checkInLat: numeric('check_in_lat', { precision: 10, scale: 7 }).notNull(),
    checkInLng: numeric('check_in_lng', { precision: 10, scale: 7 }).notNull(),
    distanceMeters: integer('distance_meters').notNull(),
    checkInPhotoKey: text('check_in_photo_key').notNull(),
    checkOutPhotoKey: text('check_out_photo_key'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('attendance_logs_org_idx').on(t.orgId, t.branchId)]
);

// ---------------------------------------------------------------------------
// 8. Checklist Templates
// ---------------------------------------------------------------------------
export const checklistTemplates = pgTable('checklist_templates', {
  id: uuid('id').defaultRandom().primaryKey(),
  orgId: uuid('org_id')
    .references(() => organizations.id, { onDelete: 'cascade' })
    .notNull(),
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
  orgId: uuid('org_id')
    .references(() => organizations.id, { onDelete: 'cascade' })
    .notNull(),
  branchId: uuid('branch_id')
    .references(() => branches.id, { onDelete: 'cascade' })
    .notNull(),
  attendanceLogId: uuid('attendance_log_id')
    .references(() => attendanceLogs.id, { onDelete: 'cascade' })
    .notNull(),
  submittedBy: uuid('submitted_by')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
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
  orgId: uuid('org_id')
    .references(() => organizations.id, { onDelete: 'cascade' })
    .notNull(),
  shiftReportId: uuid('shift_report_id')
    .references(() => shiftReports.id, { onDelete: 'cascade' })
    .notNull(),
  templateId: uuid('template_id')
    .references(() => checklistTemplates.id, { onDelete: 'cascade' })
    .notNull(),
  isChecked: boolean('is_checked').default(false).notNull(),
  photoKey: text('photo_key'),
  note: text('note'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 11. Assets
// ---------------------------------------------------------------------------
export const assets = pgTable(
  'assets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orgId: uuid('org_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    branchId: uuid('branch_id')
      .references(() => branches.id, { onDelete: 'cascade' })
      .notNull(),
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
  },
  (t) => [
    index('assets_org_branch_idx').on(t.orgId, t.branchId),
    uniqueIndex('assets_code_branch_idx').on(t.branchId, t.code),
  ]
);

// ---------------------------------------------------------------------------
// 12. Tickets
// ---------------------------------------------------------------------------
export const tickets = pgTable(
  'tickets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orgId: uuid('org_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    branchId: uuid('branch_id')
      .references(() => branches.id, { onDelete: 'cascade' })
      .notNull(),
    assetId: uuid('asset_id').references(() => assets.id, { onDelete: 'set null' }),
    reportedBy: uuid('reported_by')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    description: text('description').notNull(),
    severity: ticketSeverityEnum('severity').default('medium').notNull(),
    status: ticketStatusEnum('status').default('open').notNull(),
    photoKeys: jsonb('photo_keys').$type<string[]>().default([]).notNull(),
    repairCostSatang: bigint('repair_cost_satang', { mode: 'number' }).default(0).notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('tickets_org_status_idx').on(t.orgId, t.status)]
);

// ---------------------------------------------------------------------------
// 13. Transactions
// ---------------------------------------------------------------------------
export const transactions = pgTable(
  'transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orgId: uuid('org_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    branchId: uuid('branch_id')
      .references(() => branches.id, { onDelete: 'cascade' })
      .notNull(),
    type: txTypeEnum('type').notNull(),
    category: varchar('category', { length: 100 }).notNull(),
    amountSatang: bigint('amount_satang', { mode: 'number' }).notNull(),
    paymentMethod: varchar('payment_method', { length: 50 }).notNull(),
    relatedTicketId: uuid('related_ticket_id').references(() => tickets.id, {
      onDelete: 'set null',
    }),
    receiptPhotoKey: text('receipt_photo_key'),
    note: text('note'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).defaultNow().notNull(),
    createdBy: uuid('created_by')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('tx_org_branch_date_idx').on(t.orgId, t.branchId, t.occurredAt)]
);

// ---------------------------------------------------------------------------
// 14. Documents
// ---------------------------------------------------------------------------
export const documents = pgTable(
  'documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orgId: uuid('org_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    branchId: uuid('branch_id')
      .references(() => branches.id, { onDelete: 'cascade' })
      .notNull(),
    assetId: uuid('asset_id').references(() => assets.id, { onDelete: 'set null' }),
    docType: docTypeEnum('doc_type').notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    fileKey: text('file_key').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    uploadedBy: uuid('uploaded_by')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('documents_org_expiry_idx').on(t.orgId, t.expiresAt)]
);
