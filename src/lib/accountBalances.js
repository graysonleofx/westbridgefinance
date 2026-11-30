import supabase from '@/lib/supabaseClient';

const fetchAccountBalances = async (accountId) => {
  if (!accountId) {
    throw new Error('A signed-in account is required to refresh balances.');
  }

  const { data, error } = await supabase
    .from('accounts')
    .select('checking_account_balance, savings_account_balance')
    .eq('id', accountId)
    .maybeSingle();

  if (error) throw error;
  if (!data) throw new Error('Account balances were not found.');

  return {
    checking: Number(data.checking_account_balance ?? 0),
    savings: Number(data.savings_account_balance ?? 0),
  };
};

export default fetchAccountBalances;
