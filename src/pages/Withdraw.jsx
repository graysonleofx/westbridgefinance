import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import TransactionProgress from '@/components/TransactionProgress';
import PendingTransactionProgress from '../components/PendingTransactionProgress.jsx';
import TransactionReceipt from '@/components/TransactionReceipt.jsx';
import PendingTransactionReceipt from '@/components/PenndingTransactionReceipt.jsx';
import { ArrowLeft, ArrowUpFromLine } from 'lucide-react';
import SecurityPinField from '@/components/SecurityPinField';
import supabase from '../lib/supabaseClient';
import fetchAccountBalances from '@/lib/accountBalances';
import { useToast } from '@/hooks/use-toast';
import { sendTransactionSuccessEmail } from '@/services/emailService';
import '@/components/BankPages.css';

const Withdraw = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [showPinModal, setShowPinModal] = useState(false);
  const [showProgress, setShowProgress] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [transferPin, setTransferPin] = useState('');
  const [userSession, setUserSession] = useState(null);
  const [selectedAccount, setSelectedAccount] = useState('');
  const [userAccount, setUserAccount] = useState(null);
  const [showPendingReceipt, setShowPendingReceipt] = useState(false);
  const [pendingTxId, setPendingTxId] = useState(null);
  const [pendingTxDate, setPendingTxDate] = useState(null);
  const [receiptData, setReceiptData] = useState(null);
  const [showLockedModal, setShowLockedModal] = useState(false);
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
  const transactionSubmissionInProgress = useRef(false);

  useEffect(() => {
    const session = localStorage.getItem('userSession');
    if (session) {
      setUserSession(JSON.parse(session));
    }

    const fetchBalances = async () => {
      if (session) {
        const user = JSON.parse(session);
        const { data, error } = await supabase
        .from('accounts')
        .select('checking_account_balance, savings_account_balance, status, id, full_name, email')
        .eq('email', user?.email);
        // .single()

        // console.log(data);

        if(data && data.length > 0) {
          setBalance({
            checking: data[0].checking_account_balance,
            savings: data[0].savings_account_balance
          });
          setUserAccount({
            id: data[0].id,
            status: data[0].status,
            fullName: data[0].full_name,
            email: data[0].email,
          });
        } else {
          setBalance({ checking: 0, savings: 0 });
          setUserAccount(null);
        }
        if (error) {
          console.error('Error fetching balances:', error);
        }
      }
    };

    fetchBalances();
  }, []);

  const handleInputChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedAccount) return;
    if (parseFloat(formData.amount) <= 0) return;

    const proceedBtn = document.getElementById('proceedWithdrawBtn');
    // Disable button to prevent multiple clicks
    if (proceedBtn) {
      proceedBtn.disabled = true;
      proceedBtn.textContent = 'Processing...';
    }

    // Validate balance
    const amount = parseFloat(formData.amount);
    if (
      (selectedAccount === 'checking' && amount > balance.checking) ||
      (selectedAccount === 'savings' && amount > balance.savings)
    ) {
      alert('Insufficient funds.');
      document.getElementById('amount').style.borderColor = 'red';
      document.getElementById('amount').style.borderWidth = '2px';
      setShowPinModal(false);
      setShowProgress(false);
      setShowReceipt(false);
      return;
    } else if( amount < 10 ) {
      alert('Minimum withdrawal is $10.');
      document.getElementById('amount').style.borderColor = 'red';
      document.getElementById('amount').style.borderWidth = '2px';
      setShowPinModal(false);
      setShowProgress(false);
      setShowReceipt(false);
      return;
    }else {
      document.getElementById('amount').style.borderColor = '';
      document.getElementById('amount').style.borderWidth = '';
      setTransferPin('');

    }
  };

  {/* // Confirm Transfer modal + handlers */}
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const openConfirmModal = () => {
    // enable the confirm modal and re-enable button states if needed
    setShowConfirmModal(true);
    // Keep the PIN modal closed until the withdrawal details are confirmed.
    setShowPinModal(false);
  };

  const closeConfirmModal = () => {
    setShowConfirmModal(false);
    // re-enable the proceed button
    document.getElementById('proceedWithdrawBtn').disabled = false;
    document.getElementById('proceedWithdrawBtn').textContent = 'Proceed to Withdraw';
  }
  const handleConfirmWithdrawal = async () => {
    if (!userSession?.email) {
      alert('User session not found. Please login again.');
      return;
    }
    const confirmBtn = document.getElementById('confirmTransactionBtn');

    const amount = parseFloat(formData.amount);
    // Validate withdrawal details again before requesting the PIN.
    if (!selectedAccount || isNaN(amount) || amount <= 0) {
      alert('Invalid withdrawal details. Please check and try again.');
      closeConfirmModal();
      if (confirmBtn) {
        confirmBtn.disabled = false;
        confirmBtn.textContent = 'Confirm & Continue';
      }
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

  // inject a small script so the existing form submit opens the confirm modal
  // Replace the form submission behavior to show confirmation first.
  useEffect(() => {
    const form = document.querySelector('form');
    if (!form) return;
    const onSubmit = (e) => {
      // Intercept the form submission so confirmation happens first.
      e.preventDefault();

      // Basic client-side validations
      if (!selectedAccount) {
        alert('Please select an account to transfer from.');
        return;
      }
      const amount = parseFloat(formData.amount);
      if (isNaN(amount) || amount <= 0) {
        alert('Please enter a valid amount.');
        document.getElementById('amount').style.borderColor = 'red';
        document.getElementById('amount').style.borderWidth = '2px';
        return;
      }
      // show confirmation modal
      openConfirmModal();
    };

    form.addEventListener('submit', onSubmit);
    return () => form.removeEventListener('submit', onSubmit);
  }, [formData, selectedAccount, balance, userSession]);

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
        alert('Your signed-in account does not match this profile. Please log in again before withdrawing.');
        navigate('/login', { replace: true });
        return;
      }

      const amount = parseFloat(formData.amount);

      if (userAccount?.status === 'blocked') {
        setTransferPin('');
        setShowPinModal(false);
        setShowProgress(false);
        setShowReceipt(false);
        setShowPendingReceipt(false);
        setShowLockedModal(true);
        return;
      }

      if (transactionSubmissionInProgress.current) return;
      transactionSubmissionInProgress.current = true;

      const { data: transaction, error: withdrawalError } = await supabase.rpc('process_withdrawal', {
        p_from_account: selectedAccount,
        p_amount: amount,
        p_account_name: formData.accountName,
        p_account_number: formData.accountNumber?.trim(),
        p_routing_number: formData.routingNumber?.trim(),
        p_swift_code: formData.swiftCode?.trim(),
        p_bank_name: formData.bankName,
        p_note: formData.note || null,
        p_transfer_pin: transferPin,
      });
      if (withdrawalError) throw withdrawalError;
      setTransferPin('');
      if (!transaction) {
        transactionSubmissionInProgress.current = false;
        alert('The transfer PIN is incorrect or temporarily locked. Please try again or contact support.');
        return;
      }

      const estimatedBalance = {
        ...balance,
        [selectedAccount]: Number(balance[selectedAccount] ?? 0) - amount
      };

      setBalance(estimatedBalance);
      void fetchAccountBalances(authenticatedUser.id)
        .then(setBalance)
        .catch((balanceError) => {
          console.error('Withdrawal submitted, but the latest account balance could not be refreshed:', balanceError);
          toast({
            title: transaction.status === 'pending' ? 'Withdrawal pending' : 'Withdrawal completed',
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
        amount,
        note: formData.note,
        fromAccount: selectedAccount
      });

      setFormData({
        accountName: '',
        accountNumber: '',
        bankName: '',
        routingNumber: '',
        swiftCode: '',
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
          transaction_type: 'Withdrawal',
          transaction_status: 'Successful',
          amount: transaction.amount,
          currency: 'USD',
          withdrawal_method: transaction.bank_name
            ? `Bank Withdrawal - ${transaction.bank_name}`
            : 'Bank Withdrawal',
          masked_destination: transaction.account_number,
          transaction_id: transaction.id || transaction.reference,
          transaction_date: transaction.created_at,
          description: transaction.note,
          balance: '',
        }).catch((emailError) => {
          console.error('Withdrawal succeeded, but its confirmation email could not be sent:', emailError);
        });
      }
      setTimeout(() => {
        setShowProgress(false);
        setShowReceipt(true);
      }, 3000);

    } catch (err) {
      setTransferPin('');
      transactionSubmissionInProgress.current = false;
      console.error('Error in withdrawal:', err);
      alert(err?.message || 'Withdrawal failed. Please try again.');
    }
  };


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
        <h1 className="ml-3 text-lg font-semibold text-foreground">Withdraw Funds</h1>
      </header>

      {/* Form */}
      <div className="p-4 pb-24">
        {showProgress ? (
          <TransactionProgress type="withdrawal" onComplete={handleProgressComplete} /> 
        ) : showReceipt ? (
          <TransactionReceipt 
            type="withdrawal" 
            formData={receiptData} 
            onClose={handleReceiptClose}
          />
        ) : (showPendingReceipt ? (
          <PendingTransactionReceipt 
            type="withdrawal" 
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
              <ArrowUpFromLine className="h-5 w-5 text-primary" />
              Withdraw to Bank
            </CardTitle>
          </CardHeader>
          <CardContent>
            {userAccount?.status === 'pending' && (
              <div className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
                <p className="font-semibold text-foreground">Withdrawal requests require review</p>
                <p className="mt-1 text-muted-foreground">
                  After you confirm your transfer PIN, your request will remain pending until an administrator reviews it. The amount will be held and released if declined.
                </p>
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4">
                <div>
                  <Label htmlFor="accountName">Account Name</Label>
                  <Input
                    id="accountName"
                    placeholder="Your full name"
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
                  <Label htmlFor="fromAccount">Withdraw From</Label>
                  <Select value={selectedAccount} onValueChange={setSelectedAccount} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Select account" />
                    </SelectTrigger>
                    <SelectContent>
                      {/* <SelectItem value="checking">
                        Checking Account - ${balance?.checking || '0'}
                      </SelectItem>
                      <SelectItem value="savings">
                        Savings Account - ${balance?.savings || '0'}
                      </SelectItem> */}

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
                    placeholder="Withdrawal description..."
                    value={formData.note}
                    onChange={(e) => handleInputChange('note', e.target.value)}
                    rows={3}
                  />
                </div>
              </div>

              <Button type="submit" className="w-full mt-2" id="proceedWithdrawBtn">
                Proceed to Withdraw
              </Button>
            </form>
          </CardContent>
        </Card>
        ))}
      </div>

      {/* Confirm Transfer Details  */}
      {/* // Confirm dialog UI */}
      <Dialog open={showConfirmModal} onOpenChange={setShowConfirmModal}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Confirm Withdraw Details</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="text-sm text-muted-foreground">
              Review the withdrawal details below before confirming. A 6-digit security PIN is required.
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
              <Button className="w-full" onClick={handleConfirmWithdrawal} id="confirmTransactionBtn">
                Confirm & Continue
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showPinModal} onOpenChange={setShowPinModal}>
        <DialogContent className="alturas-auth-dialog sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm transfer PIN</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-center">
            <p className="text-sm text-muted-foreground">
              Enter your 4-digit transfer PIN to authorize this withdrawal.
            </p>
            <SecurityPinField id="withdraw-confirmation-pin" label="Transfer PIN" length={4} value={transferPin} onChange={setTransferPin} />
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
              Confirm Withdrawal
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showLockedModal} onOpenChange={setShowLockedModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-center">Account Locked</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-center">
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4">
              <p className="text-lg font-semibold text-foreground">
                Your account has been locked.
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Please contact support and report this issue.
              </p>
            </div>
            <Button
              className="w-full"
              onClick={() => {
                setShowLockedModal(false);
                navigate('/dashboard', { state: { openSupport: true } });
              }}
            >
              Contact Support
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Withdraw;