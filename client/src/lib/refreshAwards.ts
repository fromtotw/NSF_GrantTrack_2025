import type { QueryClient } from '@tanstack/react-query';
import { grantsApi } from './api';

export async function refreshAwards(client: QueryClient, signedIn: boolean) {
  if (!signedIn) return 'login-required';
  try {
    await grantsApi.refreshData();
  } catch (error) {
    if (!(error instanceof Error && error.message.startsWith('401:'))) throw error;
    client.setQueryData(['/api/auth/user'], null);
    return 'login-required';
  }

  await Promise.all(['/api/grants', '/api/stats', '/api/fund-programs'].map(key =>
    client.invalidateQueries({ queryKey: [key] }, { throwOnError: true })
  ));
  // The AI pages also use the header, but don't mount the dashboard queries.
  await client.fetchQuery({ queryKey: ['/api/stats'], queryFn: grantsApi.getStats });

  return 'synced';
}
