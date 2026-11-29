import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { ArrowDownToLine, Banknote, Check, CircleAlert, ExternalLink, Loader2, Menu, X } from 'lucide-react';
import AdminSidebar from '@/components/AdminSidebar';
import supabase from '@/lib/supabaseClient';
import '@/components/AdminWorkspace.css';

const AdminPendingDeposits = () => {
  const { toast } = useToast(); const [sidebarOpen, setSidebarOpen] = useState(false); const [deposits, setDeposits] = useState([]); const [selected, setSelected] = useState(null); const [note, setNote] = useState(''); const [loading, setLoading] = useState(true); const [reviewing, setReviewing] = useState(false); const [images, setImages] = useState({});
  const load = async () => { setLoading(true); const { data, error } = await supabase.from('deposits').select('*, accounts!deposits_account_id_fkey(full_name, email, account_number)').eq('status', 'pending').order('submitted_at', { ascending: false }); if (error) toast({ title: 'Unable to load deposits', description: error.message, variant: 'destructive' }); else setDeposits(data || []); setLoading(false); };
  useEffect(() => { load(); }, []);
  const openDeposit = async (deposit) => { setSelected(deposit); setNote(deposit.admin_note || ''); const paths = [deposit.front_image_path, deposit.back_image_path]; const signed = await Promise.all(paths.map((path) => supabase.storage.from('cheque-images').createSignedUrl(path, 600))); setImages({ front: signed[0].data?.signedUrl, back: signed[1].data?.signedUrl }); };
  const review = async (decision) => { if (!selected || reviewing) return; setReviewing(true); const { data, error } = await supabase.rpc('review_cheque_deposit', { p_deposit_id: selected.id, p_decision: decision, p_admin_note: note }); if (error) toast({ title: 'Review failed', description: error.message, variant: 'destructive' }); else { toast({ title: `Deposit ${decision}`, description: 'The deposit and transaction history were updated atomically.' }); setSelected(null); setDeposits((current) => current.filter((deposit) => deposit.id !== data.id)); } setReviewing(false); };
  return (
    <div className="admin-workspace flex min-h-screen bg-background">
      <AdminSidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <main className="admin-workspace-main min-w-0 flex-1">
        <div className="admin-workspace-content">
          <header className="admin-workspace-page-heading">
            <div className="admin-deposits-heading">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="admin-deposits-menu lg:hidden"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open admin navigation"
              >
                <Menu className="h-5 w-5" />
              </Button>
              <div>
                <h1><ArrowDownToLine aria-hidden="true" /> Pending deposits</h1>
                <p>Review cheque submissions before they affect account balances.</p>
              </div>
            </div>
            <Badge variant="secondary" className="admin-deposits-count">
              {deposits.length} awaiting review
            </Badge>
          </header>

          <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.95fr)]">
            <Card>
              <CardHeader className="admin-deposits-card-header">
                <div>
                  <CardTitle>Review queue</CardTitle>
                  <p className="text-sm text-muted-foreground">Select a submission to check its details and images.</p>
                </div>
                <span className="admin-deposits-header-count">{deposits.length}</span>
              </CardHeader>
              <CardContent className="admin-deposits-queue">
                {loading ? (
                  <div className="admin-deposits-state" role="status">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Loading pending deposits…</span>
                  </div>
                ) : deposits.length === 0 ? (
                  <div className="admin-deposits-state">
                    <span className="admin-deposits-empty-icon"><CircleAlert aria-hidden="true" /></span>
                    <strong>Queue is clear</strong>
                    <span>There are no pending cheque deposits to review.</span>
                  </div>
                ) : (
                  <div className="admin-deposit-list">
                    {deposits.map((deposit) => (
                      <button
                        type="button"
                        key={deposit.id}
                        onClick={() => openDeposit(deposit)}
                        className={`admin-deposit-item${selected?.id === deposit.id ? ' is-selected' : ''}`}
                        aria-pressed={selected?.id === deposit.id}
                      >
                        <span className="admin-deposit-item-icon"><Banknote aria-hidden="true" /></span>
                        <span className="admin-deposit-item-main">
                          <strong>{deposit.accounts?.full_name || deposit.account_holder_name}</strong>
                          <small>{deposit.accounts?.account_number || deposit.account_number} · Cheque {deposit.cheque_number}</small>
                          <small>{new Date(deposit.submitted_at).toLocaleDateString()}</small>
                        </span>
                        <span className="admin-deposit-item-summary">
                          <strong>{Number(deposit.amount).toLocaleString()} {deposit.currency}</strong>
                          <Badge variant="secondary">Pending</Badge>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {selected ? (
              <Card className="admin-deposit-review-card">
                <CardHeader className="admin-deposits-card-header">
                  <div>
                    <CardTitle>Cheque review</CardTitle>
                    <p className="text-sm text-muted-foreground">Review the submitted information before deciding.</p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setSelected(null)}
                    aria-label="Close cheque review"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </CardHeader>
                <CardContent className="admin-deposit-review-content">
                  <dl className="admin-deposit-details">
                    <div><dt>Bank</dt><dd>{selected.bank_name}</dd></div>
                    <div><dt>Issue date</dt><dd>{selected.issue_date}</dd></div>
                    <div><dt>Submitted</dt><dd>{new Date(selected.submitted_at).toLocaleString()}</dd></div>
                    <div><dt>Account holder</dt><dd>{selected.account_holder_name}</dd></div>
                  </dl>

                  <div className="admin-cheque-images">
                    {['front', 'back'].map((side) => (
                      <div className="admin-cheque-image-panel" key={side}>
                        <p>{side} of cheque</p>
                        {images[side] ? (
                          <a href={images[side]} target="_blank" rel="noreferrer">
                            <img src={images[side]} alt={`${side} of cheque`} />
                            <span><ExternalLink aria-hidden="true" /> Open full image</span>
                          </a>
                        ) : (
                          <div className="admin-cheque-image-placeholder">Image preview</div>
                        )}
                      </div>
                    ))}
                  </div>

                  <Textarea
                    aria-label="Admin note or rejection reason"
                    placeholder="Add an internal note or rejection reason…"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    rows={3}
                  />
                  <div className="admin-deposit-review-actions">
                    <Button variant="destructive" onClick={() => review('rejected')} disabled={reviewing}>
                      {reviewing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <X className="mr-2 h-4 w-4" />}
                      Reject deposit
                    </Button>
                    <Button onClick={() => review('approved')} disabled={reviewing}>
                      {reviewing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                      Approve deposit
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card className="admin-deposit-review-empty hidden lg:block">
                <CardContent>
                  <span className="admin-deposits-empty-icon"><Banknote aria-hidden="true" /></span>
                  <strong>Select a deposit to review</strong>
                  <span>The submission details and cheque images will appear here.</span>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
export default AdminPendingDeposits;