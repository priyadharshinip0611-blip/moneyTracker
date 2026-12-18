import React, { useEffect, useState } from 'react';
import { Paperclip, Trash2, X } from 'lucide-react';
import { useDuoTrack } from '../../context/DuoTrackContext';
import { PAYMENT_METHODS } from '../../lib/constants';
import { getTodayIso } from '../../lib/formatters';
import type {
  PaymentMethod,
  SplitType,
  Transaction,
  TransactionType,
  TransactionVisibility,
} from '../../types/finance';

interface TransactionModalProps {
  isOpen: boolean;
  editingTx: Transaction | null;
  onClose: () => void;
}

export function TransactionModal({ isOpen, editingTx, onClose }: TransactionModalProps) {
  const { myCategories, profile, isPaired, addTransaction, updateTransaction } = useDuoTrack();

  const [type, setType] = useState<TransactionType>('expense');
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [visibility, setVisibility] = useState<TransactionVisibility>(
    profile?.settings.defaultVisibility ?? 'personal',
  );
  const [splitType, setSplitType] = useState<SplitType>('none');
  const [customPartnerShare, setCustomPartnerShare] = useState('');
  const [notes, setNotes] = useState('');
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | undefined>(undefined);
  const [receiptName, setReceiptName] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filteredCategories = myCategories.filter((c) => c.type === type);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (editingTx) {
      setType(editingTx.type);
      setTitle(editingTx.title);
      setAmount(String(editingTx.amount));
      setCategoryId(editingTx.categoryId);
      setDate(editingTx.date);
      setPaymentMethod(editingTx.paymentMethod);
      setVisibility(editingTx.visibility);
      setSplitType(editingTx.splitType);
      setCustomPartnerShare(
        editingTx.customPartnerShare !== undefined ? String(editingTx.customPartnerShare) : '',
      );
      setNotes(editingTx.notes);
      setReceiptDataUrl(editingTx.receiptDataUrl);
      setReceiptName(editingTx.receiptName);
    } else {
      setType('expense');
      setTitle('');
      setAmount('');
      const firstExpense = myCategories.find((c) => c.type === 'expense');
      setCategoryId(firstExpense?.id ?? '');
      setDate(getTodayIso());
      setPaymentMethod('Card');
      setVisibility(profile?.settings.defaultVisibility ?? 'personal');
      setSplitType('none');
      setCustomPartnerShare('');
      setNotes('');
      setReceiptDataUrl(undefined);
      setReceiptName(undefined);
    }
  }, [isOpen, editingTx, myCategories, profile?.settings.defaultVisibility]);

  useEffect(() => {
    if (!isOpen) return;
    if (!filteredCategories.some((c) => c.id === categoryId)) {
      setCategoryId(filteredCategories[0]?.id ?? '');
    }
  }, [type, filteredCategories, categoryId, isOpen]);

  if (!isOpen) return null;

  const handleReceiptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Receipt file must be under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      if (file.type.startsWith('image/')) {
        const img = new Image();
        img.onload = () => {
          const maxDim = 900;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            setReceiptDataUrl(canvas.toDataURL('image/jpeg', 0.72));
            setReceiptName(file.name);
          }
        };
        img.src = result;
      } else {
        setReceiptDataUrl(result);
        setReceiptName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const numericAmount = Number.parseFloat(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a valid amount greater than 0.');
      return;
    }
    const cat = filteredCategories.find((c) => c.id === categoryId) ?? filteredCategories[0];
    setSaving(true);
    try {
      const payload = {
        title: title.trim() || cat?.name || 'Transaction',
        amount: Math.round(numericAmount * 100) / 100,
        type,
        categoryId: cat?.id ?? 'uncategorized',
        categoryName: cat?.name ?? 'Uncategorized',
        categoryColor: cat?.color ?? '#64748b',
        date,
        paymentMethod,
        visibility: type === 'income' ? 'personal' : visibility,
        splitType: type === 'expense' && isPaired ? splitType : 'none',
        ...(type === 'expense' && isPaired && splitType === 'custom'
          ? { customPartnerShare: Math.max(0, Number.parseFloat(customPartnerShare) || 0) }
          : {}),
        notes: notes.trim(),
        ...(receiptDataUrl ? { receiptDataUrl, receiptName } : { receiptDataUrl: undefined, receiptName: undefined }),
      };
      if (editingTx) {
        await updateTransaction(editingTx.id, payload);
      } else {
        await addTransaction(payload);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save transaction.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 sm:p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">
            {editingTx ? 'Edit Transaction' : 'New Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Type Switch */}
          <div className="grid grid-cols-2 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`rounded-lg py-2 text-xs font-semibold capitalize transition cursor-pointer ${
                  type === t
                    ? t === 'expense'
                      ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Amount ({profile?.settings.currency ?? 'USD'})
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                autoFocus
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-base font-semibold tabular-nums outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Title / Merchant
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === 'expense' ? 'e.g. Trader Joe’s, Rent, Coffee' : 'e.g. Monthly Salary, Freelance'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              >
                {filteredCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-sm outline-none focus:border-emerald-500"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {type === 'expense' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Expense Tag
                </label>
                <div className="grid grid-cols-2 rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                  {(['personal', 'shared'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        setVisibility(v);
                        if (v === 'personal') setSplitType('none');
                      }}
                      className={`rounded-lg py-1.5 text-xs font-semibold capitalize transition cursor-pointer ${
                        visibility === v
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      {v === 'shared' ? 'Couple Shared' : 'Personal'}
                    </button>
                  ))}
                </div>
              </div>

              {isPaired && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Split Option
                  </label>
                  <select
                    value={splitType}
                    onChange={(e) => {
                      const val = e.target.value as SplitType;
                      setSplitType(val);
                      if (val !== 'none') setVisibility('shared');
                    }}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 text-xs font-medium outline-none focus:border-emerald-500"
                  >
                    <option value="none">No Split (My Expense)</option>
                    <option value="50-50">Equal Split (50/50)</option>
                    <option value="custom">Custom Split Amount</option>
                    <option value="paid-for-partner">Paid 100% for Partner</option>
                  </select>
                </div>
              )}
            </div>
          )}

          {type === 'expense' && isPaired && splitType === 'custom' && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Partner’s Share ({profile?.settings.currency ?? 'USD'})
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={customPartnerShare}
                onChange={(e) => setCustomPartnerShare(e.target.value)}
                placeholder="Enter partner's portion of this expense"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 text-sm tabular-nums outline-none focus:border-emerald-500"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Notes (optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add context or receipt notes..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2 text-sm outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Receipt Attachment (optional)
            </label>
            {receiptDataUrl ? (
              <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs">
                <span className="inline-flex items-center gap-2 truncate font-medium">
                  <Paperclip className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                  <span className="truncate">{receiptName || 'Receipt attached'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setReceiptDataUrl(undefined);
                    setReceiptName(undefined);
                  }}
                  className="text-rose-500 hover:text-rose-600 p-1 cursor-pointer"
                  title="Remove receipt"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 py-2.5 text-xs font-medium text-slate-500 hover:border-emerald-500 hover:text-emerald-600 cursor-pointer transition">
                <Paperclip className="h-3.5 w-3.5" />
                <span>Attach receipt image (auto-compressed)</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleReceiptChange}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {error && <p className="text-xs text-rose-500">{error}</p>}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-emerald-500 to-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-emerald-500/20 hover:opacity-95 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : editingTx ? 'Save Changes' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
