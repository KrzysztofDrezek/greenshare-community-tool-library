"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import {
  archiveAdminEquipment,
  createAdminEquipment,
  getAdminEquipment,
  updateAdminEquipment,
  type AdminEquipmentInput,
  type AdminEquipmentRecord,
} from "@/actions/admin-equipment";
import { getAdminLibraries, type AdminLibrary } from "@/actions/admin-libraries";
import { previewAdminStockTransfer, transferAdminStock, type TransferStockPreview } from "@/actions/transfer-stock";

// GreenShare — Admin Equipment Management.
// Community listings are read-only here and must use Equipment Approvals.

type FormValues = Omit<AdminEquipmentInput, "totalStock" | "dailyPricePence"> & {
  totalStock: string;
  dailyPrice: string;
};

const EQUIPMENT_TYPES: { value: NonNullable<AdminEquipmentInput["equipmentType"]>; label: string }[] = [
  { value: "tool", label: "Tool" },
  { value: "sustainability_equipment", label: "Sustainability Equipment" },
];

function equipmentTypeLabel(value: AdminEquipmentInput["equipmentType"]): string {
  return value === "sustainability_equipment" ? "Sustainability Equipment" : "Tool";
}

const CATEGORIES: { value: AdminEquipmentInput["category"]; label: string }[] = [
  { value: "power_tools", label: "Power Tools" },
  { value: "garden", label: "Garden Equipment" },
  { value: "generators", label: "Generators" },
  { value: "compressors", label: "Compressors" },
  { value: "batteries_chargers", label: "Batteries & Chargers" },
  { value: "solar_energy", label: "Solar Energy" },
];

const POWER_SOURCES: { value: AdminEquipmentInput["powerSource"]; label: string }[] = [
  { value: "battery", label: "Battery" },
  { value: "corded", label: "Corded" },
  { value: "petrol", label: "Petrol" },
  { value: "diesel", label: "Diesel" },
  { value: "solar", label: "Solar" },
  { value: "manual", label: "Manual" },
];

const EMPTY_FORM: FormValues = {
  name: "",
  description: "",
  brand: "",
  model: "",
  category: "power_tools",
  equipmentType: "tool",
  subcategory: "",
  powerSource: "corded",
  condition: "A",
  batteryPlatform: "",
  batteryIncluded: false,
  currentLocationId: "",
  totalStock: "1",
  dailyPrice: "5.00",
};

function message(error: unknown): string {
  return error instanceof Error ? error.message : "An unexpected error occurred.";
}

function money(pence: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
  }).format(pence / 100);
}

function toForm(item: AdminEquipmentRecord): FormValues {
  return {
    name: item.name,
    description: item.description,
    brand: item.brand,
    model: item.model,
    category: item.category,
    equipmentType: item.equipmentType ?? (item.category === "solar_energy" ? "sustainability_equipment" : "tool"),
    subcategory: item.subcategory,
    powerSource: item.powerSource,
    condition: item.condition,
    batteryPlatform: item.batteryPlatform,
    batteryIncluded: item.batteryIncluded,
    currentLocationId: item.currentLocationId,
    totalStock: String(item.totalStock),
    dailyPrice: (item.dailyPricePence / 100).toFixed(2),
  };
}

function parseForm(form: FormValues): AdminEquipmentInput {
  const stock = Number(form.totalStock);
  const price = Number(form.dailyPrice);
  const pricePence = Math.round(price * 100);

  if (!form.totalStock.trim() || !Number.isSafeInteger(stock) || stock < 1 || stock > 50) {
    throw new Error("Stock must be a whole number between 1 and 50.");
  }
  if (!form.dailyPrice.trim() || !Number.isFinite(price) ||
      !Number.isSafeInteger(pricePence) || pricePence < 0 || pricePence > 50000 ||
      Math.abs(price * 100 - pricePence) > 0.000001) {
    throw new Error("Daily price must be between £0 and £500, with up to two decimal places.");
  }
  if (!form.equipmentType || !EQUIPMENT_TYPES.some((item) => item.value === form.equipmentType)) {
    throw new Error("Please select an equipment type.");
  }
  return {
    name: form.name.trim(),
    description: form.description.trim(),
    brand: form.brand.trim(),
    model: form.model.trim(),
    category: form.category,
    equipmentType: form.equipmentType,
    subcategory: form.subcategory.trim(),
    powerSource: form.powerSource,
    condition: form.condition,
    batteryPlatform: form.batteryPlatform.trim(),
    batteryIncluded: form.batteryIncluded,
    currentLocationId: form.currentLocationId,
    totalStock: stock,
    dailyPricePence: pricePence,
  };
}

const inputClass = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100";
const labelClass = "mb-1.5 block text-sm font-semibold text-slate-700";

export default function AdminEquipmentPage() {
  const { loading: authLoading, isAuthenticated, isAdmin } = useAuth();
  const [equipment, setEquipment] = useState<AdminEquipmentRecord[]>([]);
  const [libraries, setLibraries] = useState<AdminLibrary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [ownershipFilter, setOwnershipFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormValues>(EMPTY_FORM);
  const [transferItem, setTransferItem] = useState<AdminEquipmentRecord | null>(null);
  const [transferPreview, setTransferPreview] = useState<TransferStockPreview | null>(null);
  const [transferDestination, setTransferDestination] = useState("");
  const [transferQuantity, setTransferQuantity] = useState("1");
  const [transferLoading, setTransferLoading] = useState(false);
  const [transferError, setTransferError] = useState("");

  useEffect(() => {
    if (!transferItem) return;
    function escapeTransfer(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy && !transferLoading) setTransferItem(null);
    }
    window.addEventListener("keydown", escapeTransfer);
    return () => window.removeEventListener("keydown", escapeTransfer);
  }, [transferItem, busy, transferLoading]);

  useEffect(() => {
    if (!showForm) return;
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) setShowForm(false);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [showForm, busy]);

  useEffect(() => {
    if (authLoading || !isAuthenticated || !isAdmin) return;
    let cancelled = false;
    const user = auth.currentUser;
    if (!user) return;

    void user.getIdToken()
      .then((token) => Promise.all([getAdminEquipment(token), getAdminLibraries(token)]))
      .then(([items, points]) => {
        if (cancelled) return;
        setEquipment(items);
        setLibraries(points);
        setLoading(false);
        setError("");
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setError(message(cause));
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [authLoading, isAuthenticated, isAdmin]);

  const locationNames = useMemo(
    () => new Map(libraries.map((point) => [point.id, `${point.name}, ${point.city}`])),
    [libraries]
  );

  const visibleEquipment = useMemo(() => {
    const term = search.trim().toLowerCase();
    return equipment.filter((item) =>
      (showArchived || item.active) &&
      (ownershipFilter === "all" || item.ownership === ownershipFilter) &&
      [item.id, item.name, item.brand, item.model, item.category,
        item.equipmentType ?? "",
        item.subcategory, item.currentLocationId,
        locationNames.get(item.currentLocationId) ?? ""]
        .some((value) => value.toLowerCase().includes(term))
    );
  }, [equipment, search, showArchived, ownershipFilter, locationNames]);

  async function refresh() {
    setLoading(true);
    setError("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again.");
      const token = await user.getIdToken();
      const [items, points] = await Promise.all([
        getAdminEquipment(token), getAdminLibraries(token),
      ]);
      setEquipment(items);
      setLibraries(points);
    } catch (cause) {
      setError(message(cause));
    } finally {
      setLoading(false);
    }
  }

  function addEquipment() {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      currentLocationId: libraries.find((point) => point.active)?.id ?? "",
    });
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function editEquipment(item: AdminEquipmentRecord) {
    if (!item.active || item.ownership !== "greenshare") return;
    setEditingId(item.id);
    setForm(toForm(item));
    setError("");
    setSuccess("");
    setShowForm(true);
  }

  function setField<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function openTransfer(item: AdminEquipmentRecord) {
    if (busy || transferLoading || item.ownership !== "greenshare" ||
        !item.active || item.approvalStatus !== "approved") return;
    setTransferItem(item);
    setTransferPreview(null);
    setTransferQuantity("1");
    setTransferDestination(libraries.find((point) => point.active && point.id !== item.currentLocationId)?.id ?? "");
    setTransferError("");
    setError("");
    setSuccess("");
    setTransferLoading(true);
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again.");
      const preview = await previewAdminStockTransfer(await user.getIdToken(), item.id);
      setTransferPreview(preview);
      if (preview.maximumTransferable === 0) {
        setTransferError("No units can be transferred: existing reservations use the full stock capacity.");
      }
    } catch (cause) {
      setTransferError(message(cause));
    } finally {
      setTransferLoading(false);
    }
  }

  async function submitTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || transferLoading || !transferItem || !transferPreview) return;
    const quantity = Number(transferQuantity);
    if (!Number.isSafeInteger(quantity) || quantity < 1 ||
        quantity > transferPreview.maximumTransferable) {
      setTransferError(`Choose between 1 and ${transferPreview.maximumTransferable} transferable unit(s).`);
      return;
    }
    if (!transferDestination || transferDestination === transferPreview.sourceLocationId ||
        !libraries.some((point) => point.id === transferDestination && point.active)) {
      setTransferError("Choose a different active collection point.");
      return;
    }
    const destinationName = locationNames.get(transferDestination) ?? transferDestination;
    const sourceName = locationNames.get(transferPreview.sourceLocationId) ?? transferPreview.sourceLocationId;
    if (!window.confirm(`Transfer ${quantity} unit(s) of "${transferItem.name}" from ${sourceName} to ${destinationName}? This changes live inventory.`)) return;
    setBusy(true);
    setTransferError("");
    setError("");
    setSuccess("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again.");
      const token = await user.getIdToken();
      const result = await transferAdminStock(token, {
        equipmentId: transferItem.id,
        destinationLocationId: transferDestination,
        quantity,
      });
      const [items, points] = await Promise.all([
        getAdminEquipment(token), getAdminLibraries(token),
      ]);
      setEquipment(items);
      setLibraries(points);
      setTransferItem(null);
      setTransferPreview(null);
      setSuccess(`Transferred ${result.transferredQuantity} unit(s) of "${transferItem.name}" to ${destinationName}. ${result.remainingQuantity} unit(s) remain at the source${result.sourceArchived ? " (source record archived)" : ""}.`);
    } catch (cause) {
      setTransferError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    let input: AdminEquipmentInput;
    try {
      input = parseForm(form);
    } catch (cause) {
      setError(message(cause));
      return;
    }
    if (!window.confirm(editingId
      ? `Save changes to "${form.name}"? This may affect current stock and future reservations.`
      : `Add "${form.name}" as approved GreenShare equipment?`)) return;

    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again.");
      const token = await user.getIdToken();
      if (editingId) {
        await updateAdminEquipment(token, editingId, input);
      } else {
        await createAdminEquipment(token, input);
      }
      const items = await getAdminEquipment(token);
      setEquipment(items);
      setShowForm(false);
      setEditingId(null);
      setSuccess(editingId ? "Equipment updated successfully." : "Equipment created successfully.");
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  async function archive(item: AdminEquipmentRecord) {
    if (busy || !item.active || item.ownership !== "greenshare") return;
    if (!window.confirm(
      `Archive "${item.name}"? It will disappear from the public catalogue. ` +
      "This is blocked if any active reservations exist."
    )) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const user = auth.currentUser;
      if (!user) throw new Error("Please sign in again.");
      const token = await user.getIdToken();
      await archiveAdminEquipment(token, item.id);
      setEquipment(await getAdminEquipment(token));
      setSuccess(`"${item.name}" has been archived.`);
    } catch (cause) {
      setError(message(cause));
    } finally {
      setBusy(false);
    }
  }

  if (authLoading) {
    return <main className="p-10 text-slate-600">Checking administrator access...</main>;
  }
  if (!isAuthenticated || !isAdmin) {
    return (
      <main className="min-h-screen bg-slate-50 px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Administrator access required</h1>
        <p className="mt-3 text-slate-600">Only Administrators can manage inventory.</p>
        <Link href="/" className="mt-5 inline-block font-semibold text-emerald-700 underline">Back to GreenShare</Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900">
      <div className="mx-auto max-w-6xl">
        <Link href="/" className="text-sm font-semibold text-emerald-700 hover:underline">← Back to Dashboard</Link>
        <header className="mt-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700">GreenShare Administration</p>
            <h1 className="mt-2 text-3xl font-bold">Equipment & Inventory</h1>
            <p className="mt-2 text-slate-600">Manage GreenShare-owned equipment and review community listings.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void refresh()} disabled={loading || busy}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold hover:bg-slate-100 disabled:opacity-50">Refresh</button>
            <button type="button" onClick={addEquipment} disabled={busy || loading || libraries.every((item) => !item.active)}
              className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">+ Add Equipment</button>
          </div>
        </header>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-white p-4 shadow-sm"><p className="text-sm text-slate-500">Total records</p><p className="mt-1 text-2xl font-bold">{equipment.length}</p></div>
          <div className="rounded-xl bg-white p-4 shadow-sm"><p className="text-sm text-slate-500">Active equipment</p><p className="mt-1 text-2xl font-bold">{equipment.filter((item) => item.active).length}</p></div>
          <div className="rounded-xl bg-white p-4 shadow-sm"><p className="text-sm text-slate-500">Community listings</p><p className="mt-1 text-2xl font-bold">{equipment.filter((item) => item.ownership === "community").length}</p></div>
        </div>

        {success && <p role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">{success}</p>}
        {error && !showForm && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}

        <section className="mt-6 rounded-2xl bg-white p-5 shadow-sm sm:p-7">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <label htmlFor="equipment-search" className={labelClass}>Search inventory</label>
              <input id="equipment-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)}
                placeholder="Name, brand, category, location..." className={inputClass}/>
            </div>
            <div>
              <label htmlFor="ownership" className={labelClass}>Ownership</label>
              <select id="ownership" value={ownershipFilter} onChange={(event) => setOwnershipFilter(event.target.value)} className={inputClass}>
                <option value="all">All ownership types</option>
                <option value="greenshare">GreenShare</option>
                <option value="community">Community</option>
              </select>
            </div>
            <div className="flex items-end">
              <label className="flex cursor-pointer items-center gap-2 pb-3 text-sm font-medium text-slate-700">
                <input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} className="h-4 w-4 accent-emerald-700"/>
                Show archived equipment
              </label>
            </div>
          </div>

          <p className="mt-5 text-sm text-slate-500">Showing {visibleEquipment.length} of {equipment.length} equipment records.</p>
          {loading ? <p className="mt-6 text-slate-500">Loading equipment...</p> : (
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {visibleEquipment.map((item) => {
                const editable = item.active && item.ownership === "greenshare" && item.approvalStatus === "approved";
                return (
                  <article key={item.id} className="rounded-xl border border-slate-200 p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-lg font-bold text-slate-900">{item.name}</h2>
                        <p className="mt-1 text-sm text-slate-500">{[item.brand, item.model].filter(Boolean).join(" ") || "No brand / model"}</p>
                      </div>
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${item.active ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
                        {item.active ? "Active" : "Archived / Inactive"}
                      </span>
                    </div>
                    <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                      <div><dt className="text-slate-500">Equipment type</dt><dd className="font-semibold">{equipmentTypeLabel(item.equipmentType)}</dd></div>
                      <div><dt className="text-slate-500">Ownership</dt><dd className="font-semibold capitalize">{item.ownership || "Unknown"}</dd></div>
                      <div><dt className="text-slate-500">Approval</dt><dd className="font-semibold">{item.approvalStatus.replaceAll("_", " ")}</dd></div>
                      <div><dt className="text-slate-500">Stock</dt><dd className="font-semibold">{item.totalStock}</dd></div>
                      <div><dt className="text-slate-500">Daily price</dt><dd className="font-semibold">{money(item.dailyPricePence)}</dd></div>
                      <div className="col-span-2"><dt className="text-slate-500">Collection point</dt><dd className="font-semibold">{locationNames.get(item.currentLocationId) ?? item.currentLocationId ?? "Unknown"}</dd></div>
                    </dl>
                    <p className="mt-3 text-xs text-slate-500">ID: {item.id}</p>
                    {editable ? (
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                        <button type="button" disabled={busy} onClick={() => editEquipment(item)}
                          className="rounded-lg border border-emerald-700 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50">Edit</button>
                        <button type="button" disabled={busy || transferLoading} onClick={() => void openTransfer(item)}
                          className="rounded-lg border border-sky-200 px-4 py-2 text-sm font-semibold text-sky-800 hover:bg-sky-50 disabled:opacity-50">Transfer Stock</button>
                        <button type="button" disabled={busy} onClick={() => void archive(item)}
                          className="rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">Archive</button>
                      </div>
                    ) : item.ownership === "community" ? (
                      <div className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-600">
                        Community listings are managed through <Link href="/admin/approvals" className="font-semibold text-emerald-700 underline">Equipment Approvals</Link>.
                      </div>
                    ) : null}
                  </article>
                );
              })}
              {visibleEquipment.length === 0 && <p className="text-slate-500">No matching equipment.</p>}
            </div>
          )}
        </section>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6" role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby="equipment-form-title"
            className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-7">
              <h2 id="equipment-form-title" className="text-xl font-bold">{editingId ? "Edit Equipment" : "Add GreenShare Equipment"}</h2>
              <button type="button" aria-label="Close dialog" disabled={busy} onClick={() => setShowForm(false)}
                className="rounded-lg px-3 py-1 text-xl text-slate-600 hover:bg-slate-100 disabled:opacity-50">×</button>
            </div>
            <form onSubmit={(event) => void save(event)} className="overflow-y-auto px-5 py-5 sm:px-7">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="item-name" className={labelClass}>Equipment name *</label>
                  <input id="item-name" required minLength={3} maxLength={100} value={form.name} onChange={(event) => setField("name", event.target.value)} className={inputClass}/>
                </div>
                <div>
                  <label htmlFor="item-brand" className={labelClass}>Brand</label>
                  <input id="item-brand" maxLength={100} value={form.brand} onChange={(event) => setField("brand", event.target.value)} className={inputClass}/>
                </div>
                <div>
                  <label htmlFor="item-model" className={labelClass}>Model</label>
                  <input id="item-model" maxLength={100} value={form.model} onChange={(event) => setField("model", event.target.value)} className={inputClass}/>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="item-description" className={labelClass}>Description</label>
                  <textarea id="item-description" rows={3} maxLength={2000} value={form.description} onChange={(event) => setField("description", event.target.value)} className={inputClass}/>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="item-equipment-type" className={labelClass}>Equipment type *</label>
                  <select
                    id="item-equipment-type"
                    required
                    value={form.equipmentType ?? "tool"}
                    onChange={(event) => setField("equipmentType", event.target.value as NonNullable<AdminEquipmentInput["equipmentType"]>)}
                    className={inputClass}
                  >
                    {EQUIPMENT_TYPES.map((item) => (
                      <option key={item.value} value={item.value}>{item.label}</option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-slate-500">
                    Primary assessment classification. Choose the more specific category below.
                  </p>
                </div>
                <div>
                  <label htmlFor="item-category" className={labelClass}>Category *</label>
                  <select id="item-category" value={form.category} onChange={(event) => setField("category", event.target.value as AdminEquipmentInput["category"])} className={inputClass}>
                    {CATEGORIES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="item-subcategory" className={labelClass}>Subcategory *</label>
                  <input id="item-subcategory" required maxLength={100} value={form.subcategory} onChange={(event) => setField("subcategory", event.target.value)} className={inputClass}/>
                </div>
                <div>
                  <label htmlFor="item-power" className={labelClass}>Power source *</label>
                  <select id="item-power" value={form.powerSource} onChange={(event) => setField("powerSource", event.target.value as AdminEquipmentInput["powerSource"])} className={inputClass}>
                    {POWER_SOURCES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="item-condition" className={labelClass}>Condition *</label>
                  <select id="item-condition" value={form.condition} onChange={(event) => setField("condition", event.target.value as AdminEquipmentInput["condition"])} className={inputClass}>
                    <option value="A">A — Excellent</option><option value="B">B — Good</option><option value="C">C — Used</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="item-platform" className={labelClass}>Battery platform</label>
                  <input id="item-platform" maxLength={100} value={form.batteryPlatform} onChange={(event) => setField("batteryPlatform", event.target.value)} className={inputClass}/>
                </div>
                <div className="flex items-center pt-5">
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700">
                    <input type="checkbox" checked={form.batteryIncluded} onChange={(event) => setField("batteryIncluded", event.target.checked)} className="h-4 w-4 accent-emerald-700"/>
                    Battery included
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="item-location" className={labelClass}>Collection point *</label>
                  <select id="item-location" required value={form.currentLocationId} onChange={(event) => setField("currentLocationId", event.target.value)} className={inputClass}>
                    <option value="">Select collection point</option>
                    {libraries.filter((point) => point.active || point.id === form.currentLocationId).map((point) => (
                      <option key={point.id} value={point.id}>{point.name}, {point.city}{point.active ? "" : " (archived)"}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="item-stock" className={labelClass}>Total stock (1–50) *</label>
                  <input id="item-stock" required type="number" min={1} max={50} step={1} value={form.totalStock} onChange={(event) => setField("totalStock", event.target.value)} className={inputClass}/>
                </div>
                <div>
                  <label htmlFor="item-price" className={labelClass}>Daily price (£) *</label>
                  <input id="item-price" required type="number" min={0} max={500} step={0.01} value={form.dailyPrice} onChange={(event) => setField("dailyPrice", event.target.value)} className={inputClass}/>
                </div>
              </div>
              <p className="mt-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                Stock reductions are checked against all existing reservations. For partial transfers between locations, use Transfer Stock on the equipment card. Editing the collection point directly remains subject to existing reservation safeguards.
              </p>
              {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
              <div className="sticky bottom-0 mt-5 flex justify-end gap-3 border-t border-slate-200 bg-white py-4">
                <button type="button" disabled={busy} onClick={() => setShowForm(false)} className="rounded-lg border border-slate-300 px-4 py-2.5 font-semibold hover:bg-slate-50 disabled:opacity-50">Cancel</button>
                <button type="submit" disabled={busy} className="rounded-lg bg-emerald-700 px-5 py-2.5 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
                  {busy ? "Saving..." : editingId ? "Save Changes" : "Add Equipment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {transferItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6" role="presentation">
          <div role="dialog" aria-modal="true" aria-labelledby="stock-transfer-title"
            className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-7">
              <h2 id="stock-transfer-title" className="text-xl font-bold">Transfer Stock</h2>
              <button type="button" aria-label="Close transfer dialog" disabled={busy || transferLoading}
                onClick={() => setTransferItem(null)}
                className="rounded-lg px-3 py-1 text-xl text-slate-600 hover:bg-slate-100 disabled:opacity-50">×</button>
            </div>
            <form onSubmit={(event) => void submitTransfer(event)} className="overflow-y-auto px-5 py-5 sm:px-7">
              <p className="text-lg font-semibold text-slate-900">{transferItem.name}</p>
              <p className="mt-1 text-sm text-slate-600">
                Source: {locationNames.get(transferItem.currentLocationId) ?? transferItem.currentLocationId}
              </p>
              {transferLoading ? (
                <p className="mt-5 text-slate-600" role="status">Checking reserved stock and availability...</p>
              ) : transferPreview ? (
                <>
                  <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-slate-100 p-3"><p className="text-xs text-slate-600">Total stock</p><p className="mt-1 text-2xl font-bold">{transferPreview.sourceQuantity}</p></div>
                    <div className="rounded-xl bg-slate-100 p-3"><p className="text-xs text-slate-600">Peak reserved</p><p className="mt-1 text-2xl font-bold">{transferPreview.maximumReservedAtOnce}</p></div>
                    <div className="rounded-xl bg-emerald-50 p-3"><p className="text-xs text-emerald-800">Transferable</p><p className="mt-1 text-2xl font-bold text-emerald-800">{transferPreview.maximumTransferable}</p></div>
                  </div>
                  <div className="mt-5">
                    <label htmlFor="transfer-destination" className={labelClass}>Destination collection point *</label>
                    <select id="transfer-destination" required value={transferDestination}
                      onChange={(event) => setTransferDestination(event.target.value)} className={inputClass}>
                      <option value="">Select destination</option>
                      {libraries.filter((point) => point.active && point.id !== transferPreview.sourceLocationId).map((point) => (
                        <option key={point.id} value={point.id}>{point.name}, {point.city}</option>
                      ))}
                    </select>
                  </div>
                  <div className="mt-4">
                    <label htmlFor="transfer-quantity" className={labelClass}>Quantity to transfer *</label>
                    <input id="transfer-quantity" required type="number" min={1}
                      max={transferPreview.maximumTransferable} step={1} value={transferQuantity}
                      onChange={(event) => setTransferQuantity(event.target.value)} className={inputClass}
                      disabled={transferPreview.maximumTransferable === 0}/>
                  </div>
                  {Number.isSafeInteger(Number(transferQuantity)) &&
                    Number(transferQuantity) >= 1 &&
                    Number(transferQuantity) <= transferPreview.maximumTransferable && (
                      <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                        <p className="font-semibold">Transfer preview</p>
                        <p className="mt-2">Source after transfer: <strong>{transferPreview.sourceQuantity - Number(transferQuantity)} unit(s)</strong></p>
                        <p className="mt-1">Destination receives: <strong>{transferQuantity} unit(s)</strong> as a separate inventory record</p>
                        {Number(transferQuantity) === transferPreview.sourceQuantity &&
                          <p className="mt-2 font-medium text-amber-800">The source equipment record will be archived.</p>}
                      </div>
                    )}
                  <p className="mt-4 text-xs text-slate-600">
                    The maximum is based on occupied Morning/Afternoon booking slots. The server checks
                    stock again inside the transfer transaction. Community-owned equipment cannot be transferred here.
                  </p>
                </>
              ) : null}
              {transferError && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{transferError}</p>}
              <div className="mt-6 flex justify-end gap-3 border-t border-slate-200 pt-4">
                <button type="button" disabled={busy || transferLoading} onClick={() => setTransferItem(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 font-semibold hover:bg-slate-50 disabled:opacity-50">Cancel</button>
                <button type="submit" disabled={busy || transferLoading || !transferPreview ||
                    transferPreview.maximumTransferable === 0 || !transferDestination}
                  className="rounded-lg bg-emerald-700 px-5 py-2.5 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
                  {busy ? "Transferring..." : "Confirm Transfer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
