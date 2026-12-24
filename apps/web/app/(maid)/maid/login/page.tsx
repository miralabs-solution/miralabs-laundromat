import { redirect } from 'next/navigation';
import { resolveAuthenticatedUser } from '@/lib/session';
import { MaidPinLoginForm } from './login-form';

export default async function MaidLoginPage() {
  const authUser = await resolveAuthenticatedUser().catch(() => null);
  if (authUser?.tenant) {
    redirect('/maid');
  }

  return <MaidPinLoginForm />;
}
