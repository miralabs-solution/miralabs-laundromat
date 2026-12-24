import Link from 'next/link';
import { container } from '@/lib/container';
import { MaidJoinForm } from './join-form';

export default async function MaidJoinPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <div className="rounded-2xl border border-[#E6E5E0] bg-white p-6 text-center shadow-xs">
        <h1 className="text-lg font-semibold text-[#2D3136]">Invite Link Missing</h1>
        <p className="mt-2 text-sm text-[#646B73]">
          Please open the invite link sent by your shop owner, or sign in with your phone
          and PIN.
        </p>
        <Link
          href="/maid/login"
          className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-xl bg-[#3B6E6C] px-6 text-sm font-medium text-white"
        >
          Go to Staff Sign In
        </Link>
      </div>
    );
  }

  const inspected = await container.org.inspectMaidInvite(token);
  if (inspected.isErr()) {
    return (
      <div className="rounded-2xl border border-[#E8C5C5] bg-white p-6 text-center shadow-xs">
        <h1 className="text-lg font-semibold text-[#8F3B3B]">Invite Link Invalid</h1>
        <p className="mt-2 text-sm text-[#646B73]">{inspected.error.message}</p>
        <Link
          href="/maid/login"
          className="mt-5 inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#E6E5E0] bg-[#FAFAF8] px-6 text-sm font-medium text-[#2D3136]"
        >
          Staff Sign In
        </Link>
      </div>
    );
  }

  return (
    <MaidJoinForm
      inviteToken={token}
      branchName={inspected.value.branchName}
      defaultDisplayName={inspected.value.invite.displayName}
      defaultPhone={inspected.value.invite.phone}
    />
  );
}
