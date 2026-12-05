import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import TransactionProgress from '@/components/TransactionProgress';
import PendingTransactionReceipt from '@/components/PenndingTransactionReceipt.jsx';
import TransactionReceipt from '@/components/TransactionReceipt.jsx';
import { ArrowDownToLine, ArrowLeft, CircleAlert, Clock3, RefreshCw, Send, ShieldAlert } from 'lucide-react';
import SecurityPinField from '@/components/SecurityPinField';
import  supabase from '@/lib/supabaseClient';
import fetchAccountBalances from '@/lib/accountBalances';
import { useToast } from '@/hooks/use-toast';
import { sendTransactionSuccessEmail } from '@/services/emailService';
import '@/components/BankPages.css';

const Transfer = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [showPinModal, setShowPinModal] = useState(false);
  const [showProgress, setShowProgress] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [transferPin, setTransferPin] = useState('');
  const [userSession, setUserSession] = useState(null);
  const [selectedAccount, setSelectedAccount] = useState('');
  const [userAccount, setUserAccount] = useState(null);
  const [accountStatusLoading, setAccountStatusLoading] = useState(true);
  const [accountStatusError, setAccountStatusError] = useState('');
  const [showPendingReceipt, setShowPendingReceipt] = useState(false);
  const [pendingTxId, setPendingTxId] = useState(null);
  const [pendingTxDate, setPendingTxDate] = useState(null);
  const [receiptData, setReceiptData] = useState(null);
  const [showInsufficientFunds, setShowInsufficientFunds] = useState(false);
  const [formData, setFormData] = useState({
    accountName: '',
    accountNumber: '',
    routingNumber: '',
    swiftCode: '',
    amount: '',
    bankName: '',
    note: '',
    fromAccount: ''
  });
  const [balance, setBalance] = useState({ checking: null, savings: null });
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const transactionSubmissionInProgress = useRef(false);

  const refreshUserAccount = async (accountId = userSession?.id) => {
    if (!accountId) throw new Error('Your account could not be verified. Please sign in again.');

    const { data, error } = await supabase
      .from('accounts')
      .select('checking_account_balance, savings_account_balance, status, id, full_name, email')
      .eq('id', accountId)
      .maybeSingle();

    if (error) {
      setAccountStatusError('We could not verify your account status. Transfers are unavailable until it can be checked.');
      throw error;
    }
    if (!data) {
      setAccountStatusError('We could not find your account. Please contact support.');
      throw new Error('Account profile not found');
    }

    setBalance({
      checking: data.checking_account_balance,
      savings: data.savings_account_balance
    });
    setUserAccount({
      id: data.id,
      status: data.status,
      fullName: data.full_name,
      email: data.email,
    });
    setAccountStatusError('');
    return data;
  };

  useEffect(() => {
    const session = localStorage.getItem('userSession');
    const user = session ? JSON.parse(session) : null;
    setUserSession(user);

    const loadAccount = async () => {
      try {
        if (!user?.id) {
          setAccountStatusError('Please sign in again to verify your account before transferring.');
          return;
        }
        await refreshUserAccount(user.id);
      } catch (error) {
        console.error('Could not load transfer account status:', error);
      } finally {
        setAccountStatusLoading(false);
      }
    };

    loadAccount();
  }, []);

  const canTransfer = !accountStatusLoading
    && !accountStatusError
    && ['active', 'pending'].includes(userAccount?.status);

  const handleRefreshAccountStatus = async () => {
    setAccountStatusLoading(true);
    try {
      await refreshUserAccount();
    } catch (error) {
      console.error('Unable to refresh transfer account status:', error);
      toast({
        title: 'Unable to refresh status',
        description: 'Please try again shortly.',
        variant: 'destructive'
      });
    } finally {
      setAccountStatusLoading(false);
    }
  };

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    let currentAccount;
    try {
      currentAccount = await refreshUserAccount();
    } catch (error) {
      console.error('Unable to verify account before transfer:', error);
      toast({
        title: 'Account status unavailable',
        description: 'Please try again shortly. No transfer has been submitted.',
        variant: 'destructive'
      });
      return;
    }
    if (!['active', 'pending'].includes(currentAccount.status)) return;

    if (!selectedAccount) return;
    const amount = Number(formData.amount);
    if (!Number.isFinite(amount) || amount <= 0) return;

    if (amount < 10) {
      alert('Minimum transfer amount is $10.');
      return;
    }

    const availableBalance = Number(balance?.[selectedAccount] ?? 0);
    if (amount > availableBalance) {
      setShowInsufficientFunds(true);
      return;
    }

    setTransferPin('');
    openConfirmModal();
  }

  {/* // Confirm Transfer modal + handlers */}

  const openConfirmModal = () => {
    // enable the confirm modal and re-enable button states if needed
    setShowConfirmModal(true);
    // Keep the PIN modal closed until the transfer details are confirmed.
    setShowPinModal(false);
  };

  const closeConfirmModal = () => {
    setShowConfirmModal(false);
    // re-enable the proceed button if it was disabled
    const btn = document.getElementById('proceedTransferBtn');
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Proceed to Transfer';
    }
  };

  const handleConfirmTransfer = async () => {
    if (!userSession?.email) {
      alert('User session not found. Please login again.');
      return;
    }
    const confirmBtn = document.getElementById('confirmTransactionBtn');

    // Revalidate the transfer details before requesting the PIN.
    const amount = parseFloat(formData.amount);
    if (!selectedAccount || !Number.isFinite(amount) || amount < 10) {
      alert('Please select an account and enter a valid amount.');
      closeConfirmModal();
      if (confirmBtn) {
        confirmBtn.disabled = false;
        confirmBtn.textContent = 'Confirm & Continue';
      }
      return;
    }
    const availableBalance = Number(balance?.[selectedAccount] ?? 0);
    if (amount > availableBalance) {
      setShowConfirmModal(false);
      setShowInsufficientFunds(true);
      return;
    }
    // disable confirm button to prevent multiple clicks
    if (confirmBtn) {
      confirmBtn.disabled = true;
      confirmBtn.textContent = 'Continue...';
    }

    if (confirmBtn) {
      confirmBtn.disabled = false;
      confirmBtn.textContent = 'Confirm & Continue';
    }
    setTransferPin('');
    setShowConfirmModal(false);
    setShowPinModal(true);
  };

  const handlePinSubmit = async () => {
   if (transferPin.length !== 4) {
      alert('Please enter your 4-digit transfer PIN.');
      return;
    }

    if (!userSession?.email) {
      alert('User session not found. Please login again.');
      return;
    }

    try {
      const { data: { user: authenticatedUser }, error: authError } = await supabase.auth.getUser();
      if (authError || !authenticatedUser) {
        throw new Error('Your sign-in session has expired. Please log in again.');
      }

      if (!userSession.id || authenticatedUser.id !== userSession.id) {
        await supabase.auth.signOut();
        localStorage.removeItem('userSession');
        setUserSession(null);
        alert('Your signed-in account does not match this profile. Please log in again before transferring.');
        navigate('/login', { replace: true });
        return;
      }

      let currentAccount;
      try {
        currentAccount = await refreshUserAccount(authenticatedUser.id);
      } catch (statusError) {
        console.error('Unable to verify account status before transfer:', statusError);
        setTransferPin('');
        setShowPinModal(false);
        toast({
          title: 'Account status unavailable',
          description: 'Please try again shortly. No transfer has been submitted.',
          variant: 'destructive'
        });
        return;
      }
      if (!['active', 'pending'].includes(currentAccount.status)) {
        setTransferPin('');
        setShowPinModal(false);
        return;
      }

      const amount = parseFloat(formData.amount);

      if (transactionSubmissionInProgress.current) return;
      transactionSubmissionInProgress.current = true;

      const { data: transaction, error: transferError } = await supabase.rpc('process_transfer', {
        p_from_account: selectedAccount,
        p_amount: amount,
        p_account_name: formData.accountName,
        p_account_number: formData.accountNumber?.trim(),
        p_routing_number: formData.routingNumber?.trim(),
        p_swift_code: formData.swiftCode?.trim(),
        p_bank_name: formData.bankName,
        p_note: formData.note,
        p_transfer_pin: transferPin,
      });
      if (transferError) {
        if (transferError.message?.toLowerCase().includes('account is not active')) {
          try {
            await refreshUserAccount(authenticatedUser.id);
          } catch (statusError) {
            console.error('Could not refresh account status after transfer was declined:', statusError);
          }
          setTransferPin('');
          setShowPinModal(false);
          transactionSubmissionInProgress.current = false;
          return;
        }
        if (transferError.message?.toLowerCase().includes('insufficient funds')) {
          const { data: refreshedAccount, error: balanceRefreshError } = await supabase
            .from('accounts')
            .select('checking_account_balance, savings_account_balance')
            .eq('id', userSession.id)
            .maybeSingle();

          if (balanceRefreshError) {
            console.error('Could not refresh account balances after a rejected transfer:', balanceRefreshError);
          } else if (refreshedAccount) {
            setBalance({
              checking: refreshedAccount.checking_account_balance,
              savings: refreshedAccount.savings_account_balance,
            });
          }

          setTransferPin('');
          setShowPinModal(false);
          setShowConfirmModal(false);
          setShowInsufficientFunds(true);
          transactionSubmissionInProgress.current = false;
          return;
        }
        throw transferError;
      }
      setTransferPin('');
      if (!transaction) {
        transactionSubmissionInProgress.current = false;
        alert('The transfer PIN is incorrect or temporarily locked. Please try again or contact support.');
        return;
      }

      const estimatedBalance = {
        ...balance,
        [selectedAccount]: Number(balance[selectedAccount] ?? 0) - amount,
      };
      setBalance(estimatedBalance);
      void fetchAccountBalances(authenticatedUser.id)
        .then(setBalance)
        .catch((balanceError) => {
          console.error('Transfer submitted, but the latest account balance could not be refreshed:', balanceError);
          toast({
            title: transaction.status === 'pending' ? 'Transfer pending' : 'Transfer completed',
            description: 'The latest balance could not be loaded. Refresh your dashboard to see the updated amount.',
          });
        });
      transactionSubmissionInProgress.current = false;

      setReceiptData({
        accountName: formData.accountName,
        accountNumber: formData.accountNumber,
        bankName: formData.bankName,
        routingNumber: formData.routingNumber,
        swiftCode: formData.swiftCode,
        amount: amount,
        note: formData.note,
        fromAccount: selectedAccount
      });

      setFormData({
        accountName: '',
        accountNumber: '',
        routingNumber: '',
        swiftCode: '',
        bankName: '',
        amount: '',
        note: '',
        fromAccount: ''
      });

      setSelectedAccount('');

      if (transaction.status === 'pending') {
        setPendingTxId(transaction.reference || transaction.id);
        setPendingTxDate(transaction.created_at);
        setShowPendingReceipt(true);
        setShowPinModal(false);
        return;
      }

      proceedToProgress();
      if (transaction?.status === 'completed') {
        sendTransactionSuccessEmail({
          user_name: userAccount?.fullName,
          user_email: transaction.email || userAccount?.email || userSession.email,
          transaction_type: 'Transfer',
          transaction_status: 'Successful',
          amount: transaction.amount,
          currency: 'USD',
          recipient_name: transaction.account_name,
          masked_account: transaction.account_number,
          transaction_id: transaction.id || transaction.reference,
          transaction_date: transaction.created_at,
          description: transaction.note,
          balance: '',
        }).catch((emailError) => {
          console.error('Transfer succeeded, but its confirmation email could not be sent:', emailError);
        });
      }
      setTimeout(() => {
        setShowPinModal(false);
        setShowProgress(true);
      }, 3000);
    } catch (error) {
      setTransferPin('');
      transactionSubmissionInProgress.current = false;
      console.error('Error processing transfer:', error);
      alert(error?.message || 'Failed to process transfer. Please try again.');
    }
  }

  const proceedToProgress = () => {
    setShowPinModal(false);
    setShowProgress(true);
  };

  const handleProgressComplete = () => {
    setShowProgress(false);
    setShowReceipt(true);
  };

  const handleReceiptClose = () => {
    setShowReceipt(false);
    navigate('/dashboard');
  };

  return (
    <div className="banking-workspace-page min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="bg-card border-b px-4 py-4 flex items-center">
        <Button variant="ghost" size="icon" onClick={() => navigate('/dashboard')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="ml-3 text-lg font-semibold text-foreground">Transfer Money</h1>
      </header>

      {/* Form */}
      <div className="p-4 pb-24">
        {showProgress ? (
          <TransactionProgress type="transfer" onComplete={handleProgressComplete} />
        ) : showReceipt ? (
           <TransactionReceipt 
            type="transfer" 
            formData={receiptData} 
            onClose={handleReceiptClose}
          />
        ) : (showPendingReceipt ? (
          <PendingTransactionReceipt 
            type="transfer" 
            formData={receiptData} 
            transactionId={pendingTxId}
            transactionDate={pendingTxDate}
            onClose={() => {
              setShowPendingReceipt(false);
              navigate('/dashboard');
            }}
          />
        ) : (
          <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Send className="h-5 w-5 text-primary" />
              Send Money
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {accountStatusLoading && (
                <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-4 text-sm" role="status">
                  <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <p className="text-muted-foreground">Verifying your account status before enabling transfers…</p>
                </div>
              )}
              {accountStatusError && (
                <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm" role="alert">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
                  <div>
                    <p className="text-foreground">{accountStatusError}</p>
                    <Button type="button" variant="outline" size="sm" className="mt-3" onClick={handleRefreshAccountStatus} disabled={accountStatusLoading}>
                      <RefreshCw className={`mr-2 h-4 w-4${accountStatusLoading ? ' animate-spin' : ''}`} aria-hidden="true" />
                      Check again
                    </Button>
                  </div>
                </div>
              )}
              {!accountStatusLoading && !accountStatusError && userAccount?.status === 'pending' && (
                <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4" role="status">
                  <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-foreground">Transfer pending review</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Your account is under review. You can submit a transfer request after confirming your transfer PIN. The amount will be held until the request is approved or declined.
                    </p>
                    <Button type="button" variant="outline" size="sm" className="mt-3" onClick={handleRefreshAccountStatus} disabled={accountStatusLoading}>
                      <RefreshCw className={`mr-2 h-4 w-4${accountStatusLoading ? ' animate-spin' : ''}`} aria-hidden="true" />
                      Check status
                    </Button>
                  </div>
                </div>
              )}
              {!accountStatusLoading && !accountStatusError && userAccount?.status === 'blocked' && (
                <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4" role="alert">
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-foreground">Transfer declined</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Transfers are currently unavailable for this account. Contact support for assistance. No transfer has been submitted.
                    </p>
                    <Button type="button" variant="outline" size="sm" className="mt-3" onClick={handleRefreshAccountStatus} disabled={accountStatusLoading}>
                      <RefreshCw className={`mr-2 h-4 w-4${accountStatusLoading ? ' animate-spin' : ''}`} aria-hidden="true" />
                      Check status
                    </Button>
                  </div>
                </div>
              )}
              <fieldset disabled={!canTransfer} className="min-w-0 space-y-4">
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label htmlFor="accountName">Account Name</Label>
                  <Input
                    id="accountName"
                    placeholder="Recipient's full name"
                    value={formData.accountName}
                    onChange={(e) => handleInputChange('accountName', e.target.value)}
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="accountNumber">Account Number</Label>
                  <Input
                    id="accountNumber"
                    placeholder="1234567890"
                    value={formData.accountNumber}
                    onChange={(e) => handleInputChange('accountNumber', e.target.value)}
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="bankName">Bank Name</Label>
                  <Input
                    id="bankName"
                    placeholder="Bank name"
                    value={formData.bankName}
                    onChange={(e) => handleInputChange('bankName', e.target.value)}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="routingNumber">Routing Number</Label>
                    <Input
                      id="routingNumber"
                      placeholder="021000021"
                      value={formData.routingNumber}
                      onChange={(e) => handleInputChange('routingNumber', e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="swiftCode">SWIFT Code</Label>
                    <Input
                      id="swiftCode"
                      placeholder="ABCDUS33"
                      value={formData.swiftCode}
                      onChange={(e) => handleInputChange('swiftCode', e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="fromAccount">Transfer From</Label>
                  <Select value={selectedAccount} onValueChange={setSelectedAccount} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Select account" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="checking">
                        Checking Account - ${balance?.checking?.toLocaleString() || '0'}
                      </SelectItem>
                      <SelectItem value="savings">
                        Savings Account - ${balance?.savings?.toLocaleString() || '0'}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="amount">Amount ($)</Label>
                  <Input
                    id="amount"
                    type="number"
                    placeholder="0.00"
                    value={formData.amount}
                    onChange={(e) => handleInputChange('amount', e.target.value)}
                    required
                  />
                  {selectedAccount && (
                    <p className="text-xs text-muted-foreground mt-1  selected-acc-bal">
                      Available: ${selectedAccount === 'checking' 
                        ? balance?.checking?.toLocaleString() 
                        : balance?.savings?.toLocaleString()}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="note">Note (Optional)</Label>
                  <Textarea
                    id="note"
                    placeholder="Payment description..."
                    value={formData.note}
                    onChange={(e) => handleInputChange('note', e.target.value)}
                    rows={3}
                  />
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={!selectedAccount || !canTransfer} id="proceedTransferBtn">
                Proceed to Transfer
              </Button>
              </fieldset>
            </form>
          </CardContent>
        </Card>
      ) )} 
      </div>

      <Dialog open={showInsufficientFunds} onOpenChange={setShowInsufficientFunds}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="items-center text-center">
            <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-500">
              <CircleAlert className="h-6 w-6" aria-hidden="true" />
            </div>
            <DialogTitle className="text-xl">Not enough available funds</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              This transfer has not been submitted. Add funds to your account or lower the transfer amount.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 rounded-xl border bg-muted/30 p-4">
            <div className="flex items-center justify-between gap-4 text-sm">
              <span className="text-muted-foreground">Transfer amount</span>
              <span className="font-semibold">${(Number(formData.amount) || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div className="flex items-center justify-between gap-4 text-sm">
              <span className="text-muted-foreground">From account</span>
              <span className="font-medium">{selectedAccount === 'checking' ? 'Checking' : 'Savings'}</span>
            </div>
            <div className="flex items-center justify-between gap-4 border-t pt-3 text-sm">
              <span className="text-muted-foreground">Available balance</span>
              <span className="font-semibold">${Number(balance?.[selectedAccount] ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setShowInsufficientFunds(false)}>
              Adjust transfer
            </Button>
            <Button
              type="button"
              onClick={() => navigate('/dashboard', { state: { activeTab: 'deposit' } })}
            >
              <ArrowDownToLine className="mr-2 h-4 w-4" />
              Go to Deposit
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm Transfer Details  */}
      {/* // Confirm dialog UI */}
      <Dialog open={showConfirmModal} onOpenChange={setShowConfirmModal}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Confirm Transfer Details</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="text-sm text-muted-foreground">
              Review the transfer details below before confirming. Your 4-digit transfer PIN will be required.
            </div>

            <div className="grid grid-cols-1 gap-2">
              <div className="flex justify-between">
                <span className="text-xs text-muted-foreground">From</span>
                <span className="font-medium">{selectedAccount === 'checking' ? 'Checking Account' : 'Savings Account'}</span>
              </div>

              <div className="flex justify-between">
                <span className="text-xs text-muted-foreground">Available Balance</span>
                <span className="font-medium">
                  ${selectedAccount === 'checking' ? (balance?.checking ?? 0).toLocaleString() : (balance?.savings ?? 0).toLocaleString()}
                </span>
              </div>

              <div className="flex justify-between">
                <span className="text-xs text-muted-foreground">Recipient</span>
                <span className="font-medium">{formData.accountName || '-'}</span>
              </div>

              <div className="flex justify-between">
                <span className="text-xs text-muted-foreground">Account Number</span>
                <span className="font-medium">{formData.accountNumber || '-'}</span>
              </div>

              <div className="flex justify-between">
                <span className="text-xs text-muted-foreground">Bank</span>
                <span className="font-medium">{formData.bankName || '-'}</span>
              </div>

              <div className="flex justify-between">
                <span className="text-xs text-muted-foreground">Routing / SWIFT</span>
                <span className="font-medium">{formData.routingNumber || '-'} {formData.swiftCode ? `/ ${formData.swiftCode}` : ''}</span>
              </div>

              <div className="flex justify-between">
                <span className="text-xs text-muted-foreground">Amount</span>
                <span className="font-semibold">${(parseFloat(formData.amount || 0)).toFixed(2)}</span>
              </div>

              {formData.note && (
                <div>
                  <span className="text-xs text-muted-foreground">Note</span>
                  <div className="mt-1 text-sm">{formData.note}</div>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="w-full" onClick={closeConfirmModal}>
                Cancel
              </Button>
              <Button className="w-full" onClick={handleConfirmTransfer} id="confirmTransactionBtn">
                Confirm & Continue
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Security PIN Modal */}
      <Dialog open={showPinModal} onOpenChange={setShowPinModal}>
        <DialogContent className="alturas-auth-dialog sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm transfer PIN</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-center">
            <p className="text-sm text-muted-foreground">
              Enter your 4-digit transfer PIN to authorize this transaction.
            </p>
            <SecurityPinField id="transfer-confirmation-pin" label="Transfer PIN" length={4} value={transferPin} onChange={setTransferPin} />
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">Forgot your PIN?</p>
              <Button
                className="text-sm hover:underline hover:bg-secondary hover:text-primary"
                variant="ghost"
                size="sm"
                onClick={() => navigate('/contact')}
              >
                Contact support
              </Button>
            </div>
            <Button 
              className="w-full" 
              disabled={transferPin.length !== 4}
              onClick={handlePinSubmit}
            >
              Confirm Transfer
            </Button>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
};

export default Transfer;