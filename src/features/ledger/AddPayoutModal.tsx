// ============================================================================
// ACE Educational Hub — Add / Edit Ledger Payout Modal
// Allows recording received / withdrawn distribution amounts for 55% & 45% partners
// ============================================================================

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, DollarSign, Calendar, CreditCard, Check, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatCurrency } from '@/lib/utils';
import {
  addLedgerPayout,
  updateLedgerPayout,
  type LedgerPayout,
  type PartnerShareType,
} from './ledgerService';
import { useAuth } from '@/features/auth/AuthContext';
import { toast } from 'sonner';

interface AddPayoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  monthLabel: string;
  defaultPartner?: PartnerShareType;
  entitledAmount?: number;
  remainingAmount?: number;
  initialData?: LedgerPayout | null;
}

export function AddPayoutModal({
  isOpen,
  onClose,
  onSuccess,
  monthLabel,
  defaultPartner = 'partner_55',
  entitledAmount = 0,
  remainingAmount = 0,
  initialData,
}: AddPayoutModalProps) {
  const { user } = useAuth();
  const [partner, setPartner] = useState<PartnerShareType>(
    initialData?.partner || defaultPartner
  );
  const [partnerName, setPartnerName] = useState(
    initialData?.partnerName ||
      (defaultPartner === 'partner_55' ? 'Partner A (55% Share)' : 'Partner B (45% Share)')
  );
  const [amount, setAmount] = useState<string>(
    initialData?.amount ? String(initialData.amount) : ''
  );
  const [date, setDate] = useState<string>(
    initialData?.date || new Date().toISOString().slice(0, 10)
  );
  const [paymentMethod, setPaymentMethod] = useState<string>(
    initialData?.paymentMethod || 'cash'
  );
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handlePartnerChange = (newPartner: PartnerShareType) => {
    setPartner(newPartner);
    if (!initialData) {
      setPartnerName(
        newPartner === 'partner_55' ? 'Partner A (55% Share)' : 'Partner B (45% Share)'
      );
    }
  };

  const handleFillRemaining = () => {
    if (remainingAmount > 0) {
      setAmount(String(remainingAmount));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      toast.error('Please enter a valid received amount');
      return;
    }

    setIsSubmitting(true);
    try {
      const parts = monthLabel.trim().split(/\s+/);
      const monthName = parts[0] || 'November';
      const year = parseInt(parts[1], 10) || new Date().getFullYear();

      if (initialData) {
        await updateLedgerPayout(initialData.id, {
          partner,
          partnerName: partnerName.trim(),
          amount: numAmount,
          date,
          paymentMethod,
          notes: notes.trim(),
        });
        toast.success(`Payout record updated successfully`);
      } else {
        await addLedgerPayout(
          {
            month: monthLabel,
            year,
            monthName,
            partner,
            partnerName: partnerName.trim(),
            amount: numAmount,
            date,
            paymentMethod,
            notes: notes.trim(),
          },
          user?.uid || 'admin',
          user?.displayName || user?.email || 'Administrator'
        );
        toast.success(
          `Received amount of ${formatCurrency(numAmount)} recorded for ${partnerName}`
        );
      }

      onSuccess();
      onClose();
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || 'Failed to save payout record');
    } finally {
      setIsSubmitting(false);
    }
  };

  const modalContent = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-blue-600 to-indigo-700 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-xs shadow-inner">
              <DollarSign className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {initialData ? 'Edit Received Amount' : 'Add Received Amount'}
              </h2>
              <p className="text-xs text-blue-100 font-medium">{monthLabel} Ledger Distribution</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Partner Share Selection */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Select Partner Share *</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handlePartnerChange('partner_55')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex flex-col items-center gap-0.5 ${
                  partner === 'partner_55'
                    ? 'border-blue-600 bg-blue-50/80 text-blue-700 ring-2 ring-blue-500/20 shadow-xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>55% Share</span>
                <span className="text-[10px] font-normal text-slate-400">Major Partner</span>
              </button>

              <button
                type="button"
                onClick={() => handlePartnerChange('partner_45')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all flex flex-col items-center gap-0.5 ${
                  partner === 'partner_45'
                    ? 'border-indigo-600 bg-indigo-50/80 text-indigo-700 ring-2 ring-indigo-500/20 shadow-xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span>45% Share</span>
                <span className="text-[10px] font-normal text-slate-400">Minor Partner</span>
              </button>
            </div>
          </div>

          {/* Partner Name */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Partner / Payee Name *</label>
            <Input
              value={partnerName}
              onChange={(e) => setPartnerName(e.target.value)}
              required
              className="h-9 text-xs"
            />
          </div>

          {/* Amount */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Received / Withdrawn Amount (PKR) *
              </label>
              {remainingAmount > 0 && !initialData && (
                <button
                  type="button"
                  onClick={handleFillRemaining}
                  className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-1"
                >
                  <Sparkles className="h-3 w-3" />
                  Fill Remaining ({formatCurrency(remainingAmount)})
                </button>
              )}
            </div>
            <Input
              type="number"
              min="1"
              step="100"
              placeholder="e.g. 50000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="h-10 text-sm font-bold text-emerald-700"
            />
            {entitledAmount > 0 && (
              <p className="text-[11px] text-slate-400">
                Calculated Share for {monthLabel}:{' '}
                <span className="font-semibold text-slate-700">
                  {formatCurrency(entitledAmount)}
                </span>
              </p>
            )}
          </div>

          {/* Date & Payment Method */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-blue-600" />
                Date *
              </label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <CreditCard className="h-3.5 w-3.5 text-blue-600" />
                Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="cash">Cash In Hand</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cheque">Cheque</option>
                <option value="online">Online / EasyPaisa / JazzCash</option>
              </select>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Remarks / Transaction Ref</label>
            <Input
              placeholder="e.g. Paid via HBL Bank, Cheque #4920"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="h-9 text-xs"
            />
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-9 text-xs"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-9 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2"
            >
              {isSubmitting ? (
                'Saving...'
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  {initialData ? 'Update Amount' : 'Record Received Amount'}
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
