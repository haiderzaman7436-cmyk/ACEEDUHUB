import { useEffect, useState, useMemo, useCallback } from 'react';
import {
  Plus,
  Minus,
  Edit2,
  Trash2,
  Boxes,
  History,
  X,
  Save,
  Loader2,
  ArrowUpCircle,
  ArrowDownCircle,
  AlertTriangle,
  PackageCheck,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type Column } from '@/components/common/DataTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import {
  getSchoolSupplies,
  addSchoolSupply,
  updateSchoolSupply,
  deleteSchoolSupply,
  adjustSchoolSupplyStock,
  getSchoolSupplyLogs,
} from './schoolSupplyService';
import type { SchoolSupplyItem, SchoolSupplyLog } from '@/types';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/AuthContext';

const CATEGORIES = [
  'Furniture',
  'Classroom Supplies',
  'Electronics & Fans',
  'Lab Equipment',
  'Sports',
  'Cleaning',
  'Office & Printing',
  'General',
];

const UNITS = ['pcs', 'sets', 'boxes', 'packs', 'bottles', 'kg', 'liters', 'rolls'];

type ItemFormState = {
  name: string;
  category: string;
  unit: string;
  availableQuantity: number;
  notes: string;
};

const defaultItemForm: ItemFormState = {
  name: '',
  category: 'General',
  unit: 'pcs',
  availableQuantity: 0,
  notes: '',
};

export default function SchoolSuppliesPage() {
  const { user } = useAuth();
  const actorName = user?.email ? user.email.split('@')[0] : user?.displayName || 'admin';

  const [items, setItems] = useState<SchoolSupplyItem[]>([]);
  const [logs, setLogs] = useState<SchoolSupplyLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'items' | 'history'>('items');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [historyTypeFilter, setHistoryTypeFilter] = useState<'all' | 'add' | 'deduct'>('all');

  // Add / Edit Item Modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<ItemFormState>(defaultItemForm);
  const [isSaving, setIsSaving] = useState(false);

  // Stock Addition / Deduction Modal
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [adjustType, setAdjustType] = useState<'add' | 'deduct'>('add');
  const [adjustItem, setAdjustItem] = useState<SchoolSupplyItem | null>(null);
  const [adjustQty, setAdjustQty] = useState<number>(1);
  const [adjustReason, setAdjustReason] = useState('');
  const [isAdjusting, setIsAdjusting] = useState(false);

  // Per-item history modal
  const [itemHistoryTarget, setItemHistoryTarget] = useState<SchoolSupplyItem | null>(null);

  // Delete confirmation
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SchoolSupplyItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [itemsData, logsData] = await Promise.all([
        getSchoolSupplies(),
        getSchoolSupplyLogs(undefined, 300),
      ]);
      setItems(itemsData);
      setLogs(logsData);
    } catch {
      toast.error('Failed to load school supplies.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // ── Summary Stats ──────────────────────────────────────────────────────────
  const totalItems = items.length;
  const totalUnits = useMemo(
    () => items.reduce((sum, i) => sum + (i.availableQuantity || 0), 0),
    [items],
  );
  const outOfStockCount = useMemo(
    () => items.filter((i) => i.availableQuantity <= 0).length,
    [items],
  );
  const totalDeductions = useMemo(
    () => logs.filter((l) => l.type === 'deduct').length,
    [logs],
  );

  // ── Item CRUD Handlers ─────────────────────────────────────────────────────
  const handleAddClick = () => {
    setForm(defaultItemForm);
    setIsEditing(false);
    setEditId(null);
    setIsFormOpen(true);
  };

  const handleEditClick = (item: SchoolSupplyItem) => {
    setForm({
      name: item.name,
      category: item.category || 'General',
      unit: item.unit || 'pcs',
      availableQuantity: item.availableQuantity,
      notes: item.notes || '',
    });
    setIsEditing(true);
    setEditId(item.id);
    setIsFormOpen(true);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Please enter an item name.');
      return;
    }
    setIsSaving(true);
    try {
      if (isEditing && editId) {
        await updateSchoolSupply(
          editId,
          {
            name: form.name,
            category: form.category,
            unit: form.unit,
            notes: form.notes,
          },
          actorName,
        );
        toast.success('Item updated successfully.');
      } else {
        await addSchoolSupply(form, actorName);
        toast.success('School item added successfully.');
      }
      setIsFormOpen(false);
      loadData();
    } catch {
      toast.error('Failed to save item.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteClick = (item: SchoolSupplyItem) => {
    setDeleteTarget(item);
    setIsDeleteOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteSchoolSupply(deleteTarget.id, deleteTarget.name, actorName);
      toast.success('Item deleted.');
      loadData();
    } catch {
      toast.error('Failed to delete item.');
    } finally {
      setIsDeleting(false);
      setIsDeleteOpen(false);
      setDeleteTarget(null);
    }
  };

  // ── Stock Addition / Deduction Handlers ────────────────────────────────────
  const openAdjustModal = (item: SchoolSupplyItem, type: 'add' | 'deduct') => {
    setAdjustItem(item);
    setAdjustType(type);
    setAdjustQty(1);
    setAdjustReason('');
    setAdjustModalOpen(true);
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustItem) return;

    if (adjustQty <= 0) {
      toast.error('Quantity must be greater than 0.');
      return;
    }

    if (adjustType === 'deduct') {
      if (adjustQty > adjustItem.availableQuantity) {
        toast.error(`Cannot deduct more than available (${adjustItem.availableQuantity} ${adjustItem.unit || 'pcs'}).`);
        return;
      }
      if (!adjustReason.trim()) {
        toast.error('Please mention the reason for deduction.');
        return;
      }
    }

    setIsAdjusting(true);
    try {
      await adjustSchoolSupplyStock({
        itemId: adjustItem.id,
        type: adjustType,
        quantity: adjustQty,
        reason: adjustReason,
        performedBy: actorName,
      });
      toast.success(
        adjustType === 'add'
          ? `Added ${adjustQty} ${adjustItem.unit || 'pcs'} to ${adjustItem.name}.`
          : `Deducted ${adjustQty} ${adjustItem.unit || 'pcs'} from ${adjustItem.name}.`,
      );
      setAdjustModalOpen(false);
      loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update stock.';
      toast.error(msg);
    } finally {
      setIsAdjusting(false);
    }
  };

  // ── Filtered Data ──────────────────────────────────────────────────────────
  const filteredItems = useMemo(() => {
    if (!categoryFilter) return items;
    return items.filter((i) => (i.category || 'General') === categoryFilter);
  }, [items, categoryFilter]);

  const filteredLogs = useMemo(() => {
    if (historyTypeFilter === 'all') return logs;
    return logs.filter((l) => l.type === historyTypeFilter);
  }, [logs, historyTypeFilter]);

  const selectedItemLogs = useMemo(() => {
    if (!itemHistoryTarget) return [];
    return logs.filter((l) => l.itemId === itemHistoryTarget.id);
  }, [logs, itemHistoryTarget]);

  // ── Table Columns ──────────────────────────────────────────────────────────
  const itemColumns: Column<SchoolSupplyItem>[] = [
    {
      key: 'name',
      header: 'Item Name',
      sortable: true,
      cell: (item) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Boxes className="h-4 w-4" />
          </div>
          <div>
            <p className="font-semibold text-slate-800">{item.name}</p>
            {item.notes && (
              <p className="text-[11px] text-slate-400 truncate max-w-[220px]">{item.notes}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortable: true,
      cell: (item) => (
        <Badge variant="outline" className="text-xs font-medium">
          {item.category || 'General'}
        </Badge>
      ),
    },
    {
      key: 'availableQuantity',
      header: 'Available Quantity',
      sortable: true,
      align: 'center',
      cell: (item) => {
        const qty = item.availableQuantity;
        const unit = item.unit || 'pcs';
        return (
          <Badge
            variant={qty === 0 ? 'destructive' : qty <= 5 ? 'warning' : 'success'}
            className="text-xs font-bold px-3 py-1"
          >
            {qty} {unit}
          </Badge>
        );
      },
    },
    {
      key: 'stockActions',
      header: 'Add / Deduct',
      align: 'center',
      cell: (item) => (
        <div className="flex items-center justify-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => openAdjustModal(item, 'add')}
            className="h-8 gap-1 border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800 text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={item.availableQuantity <= 0}
            onClick={() => openAdjustModal(item, 'deduct')}
            className="h-8 gap-1 border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 hover:text-rose-800 text-xs font-semibold disabled:opacity-40"
          >
            <Minus className="h-3.5 w-3.5" />
            Deduct
          </Button>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      cell: (item) => (
        <div className="flex items-center justify-end gap-1">
          <button
            onClick={() => setItemHistoryTarget(item)}
            title="View Add/Deduct History"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600 transition-colors"
          >
            <History className="h-4 w-4" />
          </button>
          <button
            onClick={() => handleEditClick(item)}
            title="Edit Item"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-600 transition-colors"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => handleDeleteClick(item)}
            title="Delete Item"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  const logColumns: Column<SchoolSupplyLog>[] = [
    {
      key: 'createdAt',
      header: 'Date & Time',
      sortable: true,
      cell: (log) => (
        <div className="text-xs text-slate-600">
          <div className="font-medium text-slate-800">
            {log.createdAt.toLocaleDateString()}
          </div>
          <div className="text-[11px] text-slate-400">
            {log.createdAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>
      ),
    },
    {
      key: 'itemName',
      header: 'Item Name',
      sortable: true,
      cell: (log) => <span className="font-semibold text-slate-800">{log.itemName}</span>,
    },
    {
      key: 'type',
      header: 'Action',
      sortable: true,
      cell: (log) =>
        log.type === 'add' ? (
          <Badge variant="success" className="gap-1 text-xs">
            <ArrowUpCircle className="h-3.5 w-3.5" />
            +{log.quantity} Added
          </Badge>
        ) : (
          <Badge variant="destructive" className="gap-1 text-xs">
            <ArrowDownCircle className="h-3.5 w-3.5" />
            -{log.quantity} Deducted
          </Badge>
        ),
    },
    {
      key: 'previousQuantity',
      header: 'Stock Change',
      align: 'center',
      cell: (log) => (
        <span className="text-xs font-mono text-slate-600">
          {log.previousQuantity} &rarr; <strong className="text-slate-900">{log.newQuantity}</strong>
        </span>
      ),
    },
    {
      key: 'reason',
      header: 'Reason / Details',
      cell: (log) => (
        <span className="text-xs text-slate-700">
          {log.reason || <span className="text-slate-400 italic">No reason noted</span>}
        </span>
      ),
    },
    {
      key: 'performedBy',
      header: 'User',
      cell: (log) => (
        <Badge variant="secondary" className="text-xs font-medium">
          {log.performedBy}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="School Supplies & Stock"
        description="Manage all school items, track available quantities, and record additions or deductions with reasons."
        action={{
          label: 'Add School Item',
          icon: <Plus className="h-4 w-4" />,
          onClick: handleAddClick,
        }}
      />

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-slate-200/80 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Item Types</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totalItems}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Boxes className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Available Units</p>
              <p className="text-2xl font-bold text-emerald-600 mt-1">{totalUnits}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <PackageCheck className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Out of Stock Items</p>
              <p className="text-2xl font-bold text-rose-600 mt-1">{outOfStockCount}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200/80 shadow-xs">
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Deductions Logged</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">{totalDeductions}</p>
            </div>
            <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <History className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* View Switcher Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setActiveTab('items')}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === 'items'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Boxes className="h-4 w-4" />
          All School Items ({items.length})
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
            activeTab === 'history'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <History className="h-4 w-4" />
          Addition &amp; Deduction History ({logs.length})
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'items' ? (
        <DataTable
          data={filteredItems}
          columns={itemColumns}
          searchField="name"
          searchPlaceholder="Search school items by name..."
          paginationKey="school_supplies_items"
          isLoading={isLoading}
          filterComponent={
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          }
        />
      ) : (
        <DataTable
          data={filteredLogs}
          columns={logColumns}
          searchField="itemName"
          searchPlaceholder="Search history by item name..."
          paginationKey="school_supplies_logs"
          isLoading={isLoading}
          filterComponent={
            <select
              value={historyTypeFilter}
              onChange={(e) => setHistoryTypeFilter(e.target.value as 'all' | 'add' | 'deduct')}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All Actions</option>
              <option value="add">Additions Only (+)</option>
              <option value="deduct">Deductions Only (-)</option>
            </select>
          }
        />
      )}

      {/* Add / Edit Item Modal (does NOT close on backdrop click) */}
      {isFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" />
          <Card className="relative w-full max-w-lg z-10 animate-scale-in">
            <CardHeader className="p-0 px-6 pt-6 pb-4 flex flex-row items-center justify-between border-b border-slate-100">
              <CardTitle className="text-base font-bold">
                {isEditing ? 'Edit School Item' : 'Add School Item'}
              </CardTitle>
              <button
                onClick={() => setIsFormOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </CardHeader>
            <form onSubmit={handleFormSubmit}>
              <CardContent className="p-6 space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Item Name *</label>
                  <Input
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Student Chairs, Whiteboard Markers, Ceiling Fans"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Category</label>
                    <select
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="flex h-10 w-full rounded-xl border border-[hsl(var(--input))] bg-[hsl(var(--card))] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))]"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">Unit</label>
                    <select
                      value={form.unit}
                      onChange={(e) => setForm({ ...form, unit: e.target.value })}
                      className="flex h-10 w-full rounded-xl border border-[hsl(var(--input))] bg-[hsl(var(--card))] px-3 text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))]"
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {!isEditing && (
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-700">
                      Available Quantity *
                    </label>
                    <Input
                      type="number"
                      min={0}
                      value={form.availableQuantity}
                      onChange={(e) =>
                        setForm({ ...form, availableQuantity: Math.max(0, Number(e.target.value)) })
                      }
                      required
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">Notes (Optional)</label>
                  <Input
                    value={form.notes}
                    onChange={(e) => setForm({ ...form, notes: e.target.value })}
                    placeholder="Room number, brand, or extra info..."
                  />
                </div>
              </CardContent>
              <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsFormOpen(false)}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={isSaving} className="gap-2">
                  {isSaving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {isEditing ? 'Save Changes' : 'Add Item'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Add / Deduct Stock Modal (does NOT close on backdrop click) */}
      {adjustModalOpen && adjustItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" />
          <Card className="relative w-full max-w-md z-10 animate-scale-in shadow-2xl">
            <CardHeader className="p-0 px-6 pt-5 pb-4 flex flex-row items-center justify-between border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                {adjustType === 'add' ? (
                  <div className="h-8 w-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Plus className="h-4 w-4" />
                  </div>
                ) : (
                  <div className="h-8 w-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
                    <Minus className="h-4 w-4" />
                  </div>
                )}
                <div>
                  <CardTitle className="text-base font-bold">
                    {adjustType === 'add' ? 'Add Stock' : 'Deduct Stock'}
                  </CardTitle>
                  <p className="text-xs text-slate-500">{adjustItem.name}</p>
                </div>
              </div>
              <button
                onClick={() => setAdjustModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </CardHeader>

            <form onSubmit={handleAdjustSubmit}>
              <CardContent className="p-6 space-y-4">
                <div
                  className={`rounded-xl p-3.5 text-xs space-y-1.5 ${
                    adjustType === 'add' ? 'bg-emerald-50/80' : 'bg-rose-50/80'
                  }`}
                >
                  <div className="flex justify-between">
                    <span className="text-slate-600">Current Available:</span>
                    <span className="font-bold text-slate-900">
                      {adjustItem.availableQuantity} {adjustItem.unit || 'pcs'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">After {adjustType === 'add' ? 'Addition' : 'Deduction'}:</span>
                    <span
                      className={`font-bold ${
                        adjustType === 'add' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {adjustType === 'add'
                        ? adjustItem.availableQuantity + (adjustQty || 0)
                        : Math.max(0, adjustItem.availableQuantity - (adjustQty || 0))}{' '}
                      {adjustItem.unit || 'pcs'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    Quantity to {adjustType === 'add' ? 'Add' : 'Deduct'} *
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={adjustType === 'deduct' ? adjustItem.availableQuantity : undefined}
                    value={adjustQty}
                    onChange={(e) => setAdjustQty(Math.max(1, Number(e.target.value)))}
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-slate-700">
                    {adjustType === 'deduct'
                      ? 'Reason for Deduction * (Required)'
                      : 'Reason / Note (Optional)'}
                  </label>
                  <textarea
                    rows={3}
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                    required={adjustType === 'deduct'}
                    placeholder={
                      adjustType === 'deduct'
                        ? 'e.g. Damaged/Broken, Issued to Grade 6, Used in Science Lab, Lost...'
                        : 'e.g. Newly purchased, Returned from room 4...'
                    }
                    className="w-full rounded-xl border border-[hsl(var(--input))] bg-[hsl(var(--card))] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[hsl(var(--ring))]"
                  />
                </div>
              </CardContent>

              <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setAdjustModalOpen(false)}
                  disabled={isAdjusting}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isAdjusting}
                  variant={adjustType === 'deduct' ? 'destructive' : 'default'}
                  className="gap-2"
                >
                  {isAdjusting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {adjustType === 'add' ? 'Confirm Addition' : 'Confirm Deduction'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Per-Item History Modal (does NOT close on backdrop click) */}
      {itemHistoryTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" />
          <Card className="relative w-full max-w-2xl max-h-[85vh] flex flex-col z-10 animate-scale-in shadow-2xl">
            <CardHeader className="p-0 px-6 pt-5 pb-4 flex flex-row items-center justify-between border-b border-slate-100 shrink-0">
              <div>
                <CardTitle className="text-base font-bold">
                  Stock History — {itemHistoryTarget.name}
                </CardTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Current Available: {itemHistoryTarget.availableQuantity}{' '}
                  {itemHistoryTarget.unit || 'pcs'}
                </p>
              </div>
              <button
                onClick={() => setItemHistoryTarget(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </CardHeader>
            <CardContent className="p-6 overflow-y-auto space-y-3">
              {selectedItemLogs.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  No addition or deduction logs recorded for this item yet.
                </p>
              ) : (
                selectedItemLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-slate-200/80 p-3.5 bg-slate-50/50"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {log.type === 'add' ? (
                          <Badge variant="success" className="text-xs">
                            +{log.quantity} Added
                          </Badge>
                        ) : (
                          <Badge variant="destructive" className="text-xs">
                            -{log.quantity} Deducted
                          </Badge>
                        )}
                        <span className="text-xs font-mono text-slate-500">
                          ({log.previousQuantity} &rarr; {log.newQuantity})
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">
                        <span className="font-semibold">Reason:</span>{' '}
                        {log.reason || 'No reason provided'}
                      </p>
                    </div>
                    <div className="text-right text-[11px] text-slate-500 shrink-0">
                      <div className="font-semibold text-slate-700">{log.performedBy}</div>
                      <div>
                        {log.createdAt.toLocaleDateString()}{' '}
                        {log.createdAt.toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
            <div className="flex justify-end border-t border-slate-100 px-6 py-3 shrink-0">
              <Button variant="outline" onClick={() => setItemHistoryTarget(null)}>
                Close
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={isDeleteOpen}
        onClose={() => {
          setIsDeleteOpen(false);
          setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
        title="Delete School Item"
        description={`Are you sure you want to delete "${deleteTarget?.name}"? This action cannot be undone.`}
        confirmLabel="Delete Item"
        isDestructive
        isLoading={isDeleting}
      />
    </div>
  );
}
