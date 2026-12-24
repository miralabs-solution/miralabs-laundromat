# **MiraLabs Architecture Standard — Laundromat Management Platform**

## **1. ภาพรวมและหลักการออกแบบ (Architecture Philosophy)**

เอกสารฉบับนี้กำหนดมาตรฐานทางวิศวกรรมซอฟต์แวร์สำหรับแพลตฟอร์มบริหารจัดการร้านสะดวกซัก (Laundromat Management Platform) ภายใต้ทีมวิศวกรรม MiraLabs เพื่อรองรับการขยายตัวทางธุรกิจตั้งแต่ระดับร้านเดี่ยวไปจนถึง Multi-Tenant SaaS เต็มรูปแบบ

* **Core Principle: "Own your core, isolate what you don't control"**  
    ระบบธุรกิจหลัก (Business Logic, Domain Models, Workflows) ต้องเป็นกรรมสิทธิ์อิสระของแพลตฟอร์ม ไม่ผูกติดกับ SDK, Cloud Provider หรือ Third-party Service ใดๆ ภายนอก โดยระบบภายนอกทั้งหมดจะต้องถูกจำกัดขอบเขตผ่าน Adapter Layer เท่านั้น  
* **Pattern: Modular Monolith \+ Hexagonal Architecture (Ports & Adapters)**  
    รวม Source Code ทั้งหมดไว้ใน Monorepo เดียวเพื่อความคล่องตัวในการพัฒนาและ Deploy แต่แยก Boundary ของโมดูลอย่างเข้มงวดตามหลัก Hexagonal Architecture โดย Domain Logic จะติดต่อกับโลกภายนอกผ่าน Interface (Ports) เสมอ  
* **Rollout Strategy:**  
    1. *Dogfooding:* ใช้งานจริงบนสาขาของบริษัทเองเพื่อทดสอบ Workflows และ Edge cases ภายใต้บริบทหน้างานจริง  
    2. *Closed Beta:* เปิดให้ร้านพันธมิตรและคนรู้จักทดลองใช้งาน เพื่อเก็บข้อมูล Preset การตั้งค่าระบบ และรับ Feedback ปรับแต่ง Use Cases  
    3. *Multi-Tenant Subscription SaaS:* ขยายสู่บริการเชิงพาณิชย์เต็มรูปแบบ คิดค่าบริการตามจำนวนสาขา (Per-branch subscription model) พร้อมระบบแยก Tenant ที่ปลอดภัย  
* **Interface Strategy:**  
    เลือกใช้ Mobile-First Web Application (PWA) เป็นหน้าต่างการใช้งานหลักในเฟสแรก เพื่อตัดความเสี่ยงด้าน Vendor Lock-in (เช่น นโยบายค่าบริการและข้อจำกัดของ LINE API) และเตรียมพร้อมขยายสู่ LINE LIFF ในรูปแบบ Swappable Adapter เมื่อระบบเติบโตในเฟสถัดไป

![MiraLabs Architecture](./assets/architecture.png)  
*แผนภาพสถาปัตยกรรม MiraLabs Modular Monolith \+ Ports & Adapters*

## **2. โครงสร้าง Monorepo (`pnpm` \+ `Turborepo`)**

ระบบจัดโครงสร้างเป็น Monorepo จัดการ Workspace ด้วย `pnpm` ร่วมกับ `Turborepo` เพื่อควบคุม Dependency Graph และลดระยะเวลาการ Buildt  
miralabs-laundromat/  
├── apps/  
│   └── web/                                # Next.js (App Router)  
│       ├── app/  
│       │   ├── (maid)/                     # PWA Flow สำหรับแม่บ้านและพนักงานหน้างาน  
│       │   ├── (admin)/                    # Management Dashboard สำหรับเจ้าของร้าน  
│       │   └── api/                        # Route Handlers (Edge / Node runtime)  
│       └── lib/  
│           └── container.ts                # Composition Root (Dependency Injection)  
├── packages/  
│   ├── kernel/                             # รากฐานระบบ (Pure TS, Zero platform dependencies)  
│   │   ├── src/  
│   │   │   ├── errors/                     # AppError, DomainError  
│   │   │   ├── fp/                         # Result\<T, E\>, Option  
│   │   │   ├── context/                    # TenantContext, UserContext  
│   │   │   └── types/                      # Common branding types, Pagination  
│   ├── db/                                 # Data Access Core  
│   │   ├── src/  
│   │   │   ├── schema/                     # Drizzle ORM schema definitions  
│   │   │   ├── migrations/                 # Migration files  
│   │   │   └── client.ts                   # Scoped Client (createScopedRepo)  
│   ├── ports/                              # Port Definitions (Pure Interfaces)  
│   │   ├── src/  
│   │   │   ├── auth.port.ts                # AuthPort  
│   │   │   ├── storage.port.ts             # StoragePort  
│   │   │   ├── notify.port.ts              # NotifyPort  
│   │   │   ├── event-bus.port.ts           # EventBusPort  
│   │   │   └── device.port.ts              # DevicePort (Client-side)  
│   ├── adapters/                           # Concrete Implementations of Ports  
│   │   ├── auth-supabase/                  # Supabase Auth Provider  
│   │   ├── auth-liff/                      # LINE LIFF Authentication  
│   │   ├── storage-supabase/               # Supabase Storage Adapter  
│   │   ├── storage-r2/                     # Cloudflare R2 / S3-compatible Adapter  
│   │   ├── notify-telegram/                # Telegram Bot Notification  
│   │   ├── notify-line/                    # LINE Messaging API Notification  
│   │   └── eventbus-memory/                # In-memory Local Event Bus  
│   └── modules/                            # Domain Modules (Modular Monolith Boundaries)  
│       ├── mod-org/                        # Organization, Branch, Subscription, Staff  
│       ├── mod-ops/                        # Daily Operations, Tasks, Maid Checklists  
│       ├── mod-asset/                      # Washers, Dryers, IoT Telemetry, Maintenance  
│       ├── mod-finance/                    # Shift settlements, Income, Expense tracking  
│       └── mod-docs/                       # Inspection reports, Receipts, Attachments

````

## 3. โครงสร้างภายในแต่ละ Module (Pragmatic Clean Architecture)

ทุก Module ภายใต้ `packages/modules/mod-*` ยึดหลัก Pragmatic Clean Architecture 4 เลเยอร์อย่างสม่ำเสมอ:

```text
packages/modules/mod-[name]/
├── src/
│   ├── domain/         # 1. Pure Business Logic & Entities
│   ├── application/    # 2. Use-Cases & Orchestration
│   ├── infrastructure/ # 3. Scoped Persistence
│   └── index.ts        # 4. Public API Entry Point
````

* **1. `domain/` (Pure Business Rules):**  
    * บรรจุ Domain Entities, Value Objects และ Zod Schemas  
    * กฎเหล็ก: ปราศจากการ Import Third-party SDK หรือ Framework ภายนอก (Zero external SDK imports)  
    * ใช้ TypeScript types ร่วมกับ Pure Functions ในการตรวจสอบ Business Invariants  
* **2. `application/` (Use-Cases):**  
    * ฟังก์ชันการทำงานหลัก (Workflow Logic) รับ Input DTO และ `TenantContext` เสมอ  
    * การเชื่อมต่อระบบภายนอกทำผ่าน Injected Ports เท่านั้น (Dependency Injection)  
    * ส่งคืนข้อมูลในรูปแบบ `Result<T, AppError>` เพื่อให้การจัดการ Error ชัดเจนและคาดเดาได้  
* **3. `infrastructure/` (Persistence):**  
    * ทำหน้าที่ Implement Repository Pattern โดยใช้ Drizzle ORM  
    * บังคับใช้ `orgId` Scoping เสมอ เพื่อป้องกันไม่ให้ข้อมูลรั่วไหลข้าม Tenant  
* **4. `index.ts` (Public Module API):**  
    * จุด Export เดียวของโมดูล (Single Entry Point) โดยจะเปิดเผยเฉพาะ Use-cases, Input/Output DTOs และ Types  
    * ห้าม Export internal models หรือ database schemas ข้ามโมดูลโดยตรง

# **4. ตารางสรุป Ports & Swappable Adapters (Phase 1 vs Phase 2\)**

| Port | Phase 1 Adapter (MVP) | Phase 2 / Swappable Adapter | เหตุผลที่ต้องครอบด้วย Adapter |
| ----- | ----- | ----- | ----- |
| `AuthPort` | Supabase Auth (+ Invite/PIN) | LINE LIFF Auth | แยก `user_id` ภายในออกจาก Identity Provider เพื่อรองรับพนักงานแม่บ้านที่ไม่ใช้ Email |
| `StoragePort` | Supabase Storage (Private Bucket \+ Signed URL) | Cloudflare R2 / S3 | ควบคุมต้นทุน Storage และค่า Data Egress เมื่อรูปภาพตรวจสอบหน้างานสะสมมากขึ้น |
| `NotifyPort` | Telegram Bot (ฟรี, ส่งเร็ว) | LINE Messaging API / Resend Email | หลีกเลี่ยงข้อจำกัดโควตาข้อความและอัตราค่าบริการของ LINE Push Notification ในช่วงเริ่มต้น |
| `EventBusPort` | In-Memory Event Bus | Cloudflare Queues / Redis / BullMQ | แยก Decoupling การทำงานระหว่างโมดูล พร้อมปรับไปใช้ Asynchronous Worker ได้โดยไม่แก้ Core Logic |
| `Database (Drizzle ORM)` | Supabase PostgreSQL \+ RLS | Self-Hosted Postgres / GCP Cloud SQL | ป้องกัน Vendor Lock-in ของฐานข้อมูล สามารถย้าย Cloud Provider ได้เพียงสลับ `DATABASE_URL` |
| `DevicePort (Client)` | Standard Web API (Camera, HTML5 QR, Geolocation) | LINE LIFF SDK (`scanCodeV2`) | รองรับการสลับ Runtime อัตโนมัติเมื่อผู้ใช้เปิดใช้งานผ่านแอปพลิเคชัน LINE โดยไม่ต้องเขียน UI ซ้ำซ้อน |

# **5. มาตรฐาน Error Handling & Multi-Tenant Defense**

## **Unified Error Handling via `AppError`**

ทุกข้อผิดพลาดภายในระบบจะถูกจัดการผ่านคลาสมาตรฐาน `AppError` ภายใต้ `@miralabs/kernel` ซึ่งประกอบด้วย Error Code ดังนี้:

* `UNAUTHORIZED`: ผู้ใช้ไม่มี Session หรือ Token หมดอายุ  
* `FORBIDDEN`: ผู้ใช้ไม่มีสิทธิ์เข้าถึง Tenant หรือ Resource ที่ร้องขอ  
* `NOT_FOUND`: ไม่พบ Resource ในระบบหรือภายใต้ Tenant นั้นๆ  
* `VALIDATION_ERROR`: ข้อมูล Input ไม่ผ่านเงื่อนไขของ Schema / Domain Invariant  
* `CONFLICT`: สถานะข้อมูลขัดแย้ง (เช่น เครื่องซักผ้าถูกจองหรือเปิดใช้งานซ้ำ)  
* `QUOTA_EXCEEDED`: ใช้งานเกินขีดจำกัดของแพ็กเกจ Subscription ประจำสาขา  
* `EXTERNAL_PROVIDER_ERROR`: ข้อผิดพลาดจากระบบภายนอก (เช่น Network timeout, Provider ขัดข้อง)

```
// packages/kernel/src/errors/app-error.ts
export type ErrorCode = 
  | 'UNAUTHORIZED' 
  | 'FORBIDDEN' 
  | 'NOT_FOUND' 
  | 'VALIDATION_ERROR' 
  | 'CONFLICT' 
  | 'QUOTA_EXCEEDED' 
  | 'EXTERNAL_PROVIDER_ERROR';

export class AppError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
    public readonly cause?: unknown,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
  }
}
```

**Boundary Translation Rule:** ทุก Adapter ต้องดักจับ Error เฉพาะของผู้ให้บริการ (เช่น `PostgrestError`, `StorageApiError`, LINE API Error) แล้วแปลงให้เป็น `AppError` ก่อนส่งกลับเข้ามายัง Application Layer ห้ามปล่อยให้ Third-party Error หลุดรอดเข้าสู่ Core Domain

## **Multi-Tenant Defense-in-Depth**

ระบบรักษาความปลอดภัยของข้อมูลแยกตาม Tenant ด้วยการป้องกัน 2 ชั้น (Two-Layer Defense):

1. **Application-Level Defense (`createScopedRepo`):**  
    Use-case ทุกตัวต้องรับ `TenantContext` ซึ่งประกอบด้วย `orgId` ที่ผ่านการยืนยันตัวตนแล้ว การเรียกค้นหรือบันทึกข้อมูลทุกคำสั่งต้องกระทำผ่าน Scoped Repository เท่านั้น:

```
export const createScopedRepo = <T extends { orgId: unknown }>(
  db: DrizzleClient,
  orgId: string
) => ({
  findMany: (query) => db.select().from(table).where(and(eq(table.orgId, orgId), query)),
  insert: (data) => db.insert(table).values({ ...data, orgId }),
});
```

2. **Database-Level Defense (PostgreSQL RLS):**  
    บนฐานข้อมูล PostgreSQL มีการเปิดใช้งาน Row-Level Security (RLS) โดยใช้ค่า `app.current_org_id` จาก Session Context เพื่อบล็อกการเข้าถึงระดับ Database Engine แม้เกิดข้อผิดพลาดในการเขียน Query ในระดับ Application ข้อมูลก็จะไม่รั่วไหลข้ามองค์กร

# **6. การคุมคุณภาพระยะยาว (Guardrails)**

เพื่อให้ระบบรักษาความสะอาดและคงทนตามสถาปัตยกรรมเมื่อทีมขยายตัว จึงกำหนด Guardrails เชิงเทคนิค 3 ประการ:

## **1. Architectural Boundary Linting**

ใช้ `eslint-plugin-boundaries` หรือ ESLint `no-restricted-imports` เพื่อป้องกันการละเมิดสถาปัตยกรรมระดับ Compile-time:

* ห้าม `packages/modules/*/src/domain/` ทำการ Import โมดูลจาก `@supabase/*`, `drizzle-orm`, หรือ Framework ภายนอกใดๆ  
* ห้ามโมดูล Import โค้ดจาก `packages/modules/mod-a/src/infrastructure/` ของโมดูลอื่นโดยเด็ดขาด การสื่อสารข้ามโมดูลต้องผ่าน Public Interface ใน `index.ts` หรือ Event Bus เท่านั้น

## **2. Shared Adapter Contract Tests**

ทุก Adapter ที่ถูกพัฒนาขึ้นมาเพื่อ Implement Port เดียวกัน จะต้องผ่านชุดการทดสอบแบบเดียวกัน (Contract Testing Suite) เพื่อยืนยันพฤติกรรมก่อนนำไปใช้งานจริง:

```
// packages/ports/src/__tests__/storage-port.contract.ts
export function runStoragePortContractTests(createAdapter: () => Promise<StoragePort>) {
  describe('StoragePort Contract Requirements', () => {
    it('should upload a file and return accessible signed URL', async () => {
      const adapter = await createAdapter();
      const uploadResult = await adapter.upload({ /* ... */ });
      expect(uploadResult.isOk()).toBe(true);
      
      const url = await adapter.getSignedUrl(uploadResult.value.path);
      expect(url.isOk()).toBe(true);
    });

    it('should translate missing file error into AppError NOT_FOUND', async () => {
      const adapter = await createAdapter();
      const result = await adapter.getSignedUrl('invalid-path.jpg');
      expect(result.isErr()).toBe(true);
      expect(result.error.code).toBe('NOT_FOUND');
    });
  });
}
```

## **3. Centralized Composition Root**

การผูก Dependency Injection ทั้งหมดจะถูกจำกัดไว้ที่ตำแหน่งเดียวใน `apps/web/lib/container.ts` เท่านั้น การตรวจสอบ Environment Variables และการเลือก Adapter ที่จะใช้งานจริง (เช่น สลับระหว่าง Supabase Storage หรือ Cloudflare R2) จะกระทำ ณ จุดนี้ เพื่อให้ส่วนอื่นๆ ของระบบคงความเป็นอิสระและทดสอบได้ง่าย (High Testability)
