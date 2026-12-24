import { createDbClient, createScopedRepo, type DbClient } from '@laundro/db';
import { ExternalProviderError, ValidationError } from '@laundro/kernel';
import { createAssetModule, type AssetModule } from '@laundro/mod-asset';
import { createDocsModule, type DocsModule } from '@laundro/mod-docs';
import { createFinanceModule, type FinanceModule } from '@laundro/mod-finance';
import { createOpsModule, type OpsModule } from '@laundro/mod-ops';
import { createOrgModule, type OrgModule } from '@laundro/mod-org';
import {
  createTenantScopedStorage,
  type AuthPort,
  type EventBusPort,
  type NotifyPort,
  type StoragePort,
} from '@laundro/ports';
import { SupabaseAuthAdapter } from '@laundro/adapter-auth-supabase';
import {
  DEFAULT_MEDIA_BUCKET,
  SupabaseStorageAdapter,
} from '@laundro/adapter-storage-supabase';
import { TelegramNotifyAdapter } from '@laundro/adapter-notify-telegram';
import { InMemoryEventBus } from '@laundro/adapter-eventbus-memory';
import { registerTicketCreatedAlertListener } from './ticket-alerts';

export interface ContainerEnv {
  DATABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  NEXT_PUBLIC_APP_URL?: string;
  SESSION_SECRET?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_DEFAULT_CHAT_ID?: string;
  [key: string]: string | undefined;
}

export interface ApplicationContainer {
  readonly db: DbClient;
  readonly auth: AuthPort;
  readonly storage: StoragePort;
  readonly scopedStorage: (orgId: string) => StoragePort;
  readonly notify: NotifyPort;
  readonly eventBus: EventBusPort;
  readonly org: OrgModule;
  readonly asset: AssetModule;
  readonly ops: OpsModule;
  readonly finance: FinanceModule;
  readonly docs: DocsModule;
  readonly sessionSecret: string;
  readonly scopedRepo: (orgId: string) => ReturnType<typeof createScopedRepo>;
}

function requireEnv(env: ContainerEnv, key: keyof ContainerEnv): string {
  const value = env[key]?.trim();
  if (!value) {
    throw new ValidationError(`Missing required environment variable: ${key}`);
  }
  return value;
}

export function createContainer(env: ContainerEnv = process.env): ApplicationContainer {
  const databaseUrl = requireEnv(env, 'DATABASE_URL');
  const supabaseUrl = requireEnv(env, 'NEXT_PUBLIC_SUPABASE_URL');
  const supabaseServiceRoleKey = requireEnv(env, 'SUPABASE_SERVICE_ROLE_KEY');
  const sessionSecret = env.SESSION_SECRET?.trim() || supabaseServiceRoleKey;
  const telegramBotToken = env.TELEGRAM_BOT_TOKEN?.trim();
  const appBaseUrl = env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000';

  const db = createDbClient(databaseUrl);
  const eventBus: EventBusPort = new InMemoryEventBus();

  const auth: AuthPort = new SupabaseAuthAdapter({
    supabaseUrl,
    serviceRoleKey: supabaseServiceRoleKey,
  });

  const storage: StoragePort = new SupabaseStorageAdapter({
    supabaseUrl,
    serviceRoleKey: supabaseServiceRoleKey,
    defaultBucket: DEFAULT_MEDIA_BUCKET,
  });

  const notify: NotifyPort = telegramBotToken
    ? new TelegramNotifyAdapter({
        botToken: telegramBotToken,
        defaultChatId: env.TELEGRAM_DEFAULT_CHAT_ID,
      })
    : {
        async sendAlert() {
          throw new ExternalProviderError(
            'TELEGRAM_BOT_TOKEN is not configured in environment.'
          );
        },
      };

  registerTicketCreatedAlertListener({
    eventBus,
    storage,
    notify,
    appBaseUrl,
    onDeliveryError(error) {
      console.error('[ticket.created] Failed to dispatch alert:', error);
    },
  });

  const org = createOrgModule({ db, auth, inviteSecret: sessionSecret });
  const asset = createAssetModule({ db, eventBus, storage });
  const ops = createOpsModule({ db, storage });
  const finance = createFinanceModule({ db, storage });
  const docs = createDocsModule({ db, storage });

  return {
    db,
    auth,
    storage,
    scopedStorage: (orgId: string) => createTenantScopedStorage(storage, orgId),
    notify,
    eventBus,
    org,
    asset,
    ops,
    finance,
    docs,
    sessionSecret,
    scopedRepo: (orgId: string) => createScopedRepo(db, orgId),
  };
}

const globalForContainer = globalThis as unknown as {
  appContainer?: ApplicationContainer;
};

export function getContainer(): ApplicationContainer {
  if (!globalForContainer.appContainer) {
    globalForContainer.appContainer = createContainer();
  }
  return globalForContainer.appContainer;
}

export const container: ApplicationContainer = new Proxy({} as ApplicationContainer, {
  get(_target, prop, receiver) {
    return Reflect.get(getContainer(), prop, receiver);
  },
});
