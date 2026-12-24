import { redirect } from 'next/navigation';

export default async function MaidCheckinRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  if (token) {
    redirect(`/maid?token=${encodeURIComponent(token)}`);
  }
  redirect('/maid');
}
