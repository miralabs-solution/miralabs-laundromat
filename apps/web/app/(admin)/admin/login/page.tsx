import { redirect } from 'next/navigation';
import { resolveAuthenticatedUser } from '@/lib/session';
import { OwnerAuthForm } from './auth-form';

export default async function AdminLoginPage() {
  const authUser = await resolveAuthenticatedUser().catch(() => null);
  if (authUser) {
    redirect(authUser.tenant?.role === 'maid' ? '/maid' : '/admin');
  }

  return (
    <div className="py-8">
      <OwnerAuthForm />
    </div>
  );
}
