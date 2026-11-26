// ============================================================================
// ACE Educational Hub — Charity Record Modal (Add / Edit)
// Independent student charity details recording
// ============================================================================

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Heart, Check, Phone, User, GraduationCap, DollarSign, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CLASS_OPTIONS } from '@/lib/constants';
import { formatCurrency } from '@/lib/utils';
import { addCharityRecord, updateCharityRecord, type CharityRecord, getMonthLabel } from './charityService';
import { useAuth } from '@/features/auth/AuthContext';
import { toast } from 'sonner';

interface CharityModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  initialData?: CharityRecord | null;
}

export function CharityModal({ isOpen, onClose, onSuccess, initialData }: CharityModalProps) {
  const { user } = useAuth();
  const [studentName, setStudentName] = useState(initialData?.studentName || '');
  const [guardianName, setGuardianName] = useState(initialData?.guardianName || '');
  const [className, setClassName] = useState(initialData?.className || 'Nursery');
  const [phone, setPhone] = useState(initialData?.phone || '');
  const [amount, setAmount] = useState<string>(initialData?.amount ? String(initialData.amount) : '');
  const [date, setDate] = useState<string>(initialData?.date || new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<CharityRecord['category']>(initialData?.category || 'fee_support');
  const [status, setStatus] = useState<CharityRecord['status']>(initialData?.status || 'active');
  const [reason, setReason] = useState(initialData?.reason || '');
  const [notes, setNotes] = useState(initialData?.notes || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim()) {
      toast.error('Student Name is required');
      return;
    }
    const numAmount = Number(amount);
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      toast.error('Please enter a valid charity amount');
      return;
    }

    setIsSubmitting(true);
    try {
      if (initialData) {
        await updateCharityRecord(initialData.id, {
          studentName: studentName.trim(),
          guardianName: guardianName.trim(),
          className,
          phone: phone.trim(),
          amount: numAmount,
          date,
          month: getMonthLabel(date),
          category,
          status,
          reason: reason.trim(),
          notes: notes.trim(),
        });
        toast.success('Charity record updated successfully');
      } else {
        await addCharityRecord(
          {
            studentName: studentName.trim(),
            guardianName: guardianName.trim(),
            className,
            phone: phone.trim(),
            amount: numAmount,
            date,
            month: getMonthLabel(date),
            category,
            status,
            reason: reason.trim(),
            notes: notes.trim(),
          },
          user?.uid || 'admin',
          user?.displayName || user?.email || 'Administrator'
        );
        toast.success(`Charity grant of ${formatCurrency(numAmount)} recorded for ${studentName}`);
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || 'Failed to save charity record');
    } finally {
      setIsSubmitting(false);
    }
  };

  const modalContent = (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-rose-500 to-pink-600 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur-xs shadow-inner">
              <Heart className="h-5 w-5 fill-white text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {initialData ? 'Edit Charity Record' : 'Record Student Charity / Scholarship'}
              </h2>
              <p className="text-xs text-rose-100">
                Independent aid tracking — Not linked to student billing or invoices
              </p>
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
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Student & Guardian */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-rose-500" />
                Student Name *
              </label>
              <Input
                placeholder="e.g. Muhammad Ali"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                required
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Father / Guardian Name</label>
              <Input
                placeholder="e.g. Rayasat Ali"
                value={guardianName}
                onChange={(e) => setGuardianName(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Class & Contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <GraduationCap className="h-3.5 w-3.5 text-rose-500" />
                Class / Grade *
              </label>
              <select
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                className="w-full h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                {CLASS_OPTIONS.map((c) => (
                  <option key={c.id + c.label} value={c.label}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-rose-500" />
                Phone / WhatsApp
              </label>
              <Input
                placeholder="0300-1234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Charity Amount & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <DollarSign className="h-3.5 w-3.5 text-emerald-600" />
                Charity Amount Provided (PKR) *
              </label>
              <Input
                type="number"
                min="0"
                step="50"
                placeholder="e.g. 1500"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="h-9 text-xs font-bold text-emerald-700"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-rose-500" />
                Disbursement Date *
              </label>
              <Input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="h-9 text-xs"
              />
            </div>
          </div>

          {/* Assistance Category & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Assistance Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as any)}
                className="w-full h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                <option value="fee_support">Monthly Fee Support</option>
                <option value="orphan_fund">Orphan Support Fund</option>
                <option value="full_scholarship">Full Scholarship / 100% Aid</option>
                <option value="books_uniform">Books &amp; Uniform Grant</option>
                <option value="other">General / Financial Relief</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500"
              >
                <option value="active">Active Grant</option>
                <option value="completed">Completed / Disbursed</option>
                <option value="paused">Paused / Under Review</option>
              </select>
            </div>
          </div>

          {/* Reason / Scholarship Title */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Reason / Assistance Purpose</label>
            <Input
              placeholder="e.g. Father deceased, needy family, academic excellence"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-9 text-xs"
            />
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700">Notes / Internal Remarks</label>
            <textarea
              rows={2}
              placeholder="Optional remarks regarding approvals or special conditions..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting} className="h-9 text-xs">
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="h-9 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white flex items-center gap-2"
            >
              {isSubmitting ? (
                'Saving...'
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  {initialData ? 'Update Record' : 'Record Charity'}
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
