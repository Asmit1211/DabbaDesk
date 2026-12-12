"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, ExternalLink, MessageCircle, MoreVertical, Pencil, Plus, Search, UserMinus, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useLang } from "@/components/lang";
import { cookFetch, useLive } from "@/components/use-live";
import type { Customer, Route } from "@/lib/data";
import { cn } from "@/lib/utils";

type Data = { customers: Customer[]; routes: Route[]; origin: string };

export default function CustomersPage() {
  const { t, lang } = useLang();
  const [data, setData] = useState<Data | null>(null);
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Customer | "new" | null>(null);

  const load = useCallback(async () => setData(await cookFetch<Data>("/api/cook/customers")), []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
    load();
  }, [load]);
  useLive((e) => e.kind === "customer" && load());

  const routeById = useMemo(() => new Map(data?.routes.map((r) => [r.id, r])), [data]);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (data?.customers ?? []).filter(
      (c) => !needle || c.name.toLowerCase().includes(needle) || c.phone.includes(needle) || c.address.toLowerCase().includes(needle),
    );
  }, [data, q]);

  const link = (c: Customer) => `${data?.origin ?? ""}/c/${c.token}`;
  const waText = (c: Customer) =>
    c.lang === "hi"
      ? `नमस्ते ${c.name} जी 🙏\nअब टिफिन छोड़ना हो तो बस इस लिंक पर टैप करें:\n${link(c)}`
      : `Hi ${c.name} 🙏\nTo skip a tiffin, just tap this link — no need to message me:\n${link(c)}`;

  async function setActive(c: Customer, active: boolean) {
    await cookFetch(`/api/cook/customers/${c.id}`, { method: "PATCH", body: JSON.stringify({ active }) });
    load();
  }

  const activeCount = data?.customers.filter((c) => c.active).length ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("customers")}</h1>
          <p className="text-muted-foreground">
            {activeCount} {t("active").toLowerCase()}
          </p>
        </div>
        <Button onClick={() => setEditing("new")}>
          <Plus /> {t("addCustomer")}
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="pl-9" placeholder={t("search")} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <Card className="py-0">
        <CardContent className="px-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">{t("name")}</TableHead>
                <TableHead className="hidden md:table-cell">{t("address")}</TableHead>
                <TableHead>{t("route")}</TableHead>
                <TableHead>{t("plan")}</TableHead>
                <TableHead className="w-24 pr-4 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((c) => {
                const r = routeById.get(c.route_id);
                return (
                  <TableRow key={c.id} className={cn(!c.active && "opacity-50")}>
                    <TableCell className="pl-4">
                      <p className="font-medium">{c.name}</p>
                      <p className="text-xs text-muted-foreground">
                        +91 {c.phone} · {c.lang === "hi" ? "हिंदी" : "EN"}
                      </p>
                    </TableCell>
                    <TableCell className="hidden max-w-64 truncate text-sm text-muted-foreground md:table-cell">{c.address}</TableCell>
                    <TableCell>
                      {r && (
                        <span className="flex items-center gap-1.5 text-sm">
                          <span className="size-2 rounded-full" style={{ background: r.color }} />
                          {lang === "hi" ? r.name_hi : r.name}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {!!c.lunch && <Badge variant="secondary">{t("lunch")}</Badge>}
                        {!!c.dinner && <Badge variant="secondary">{t("dinner")}</Badge>}
                        {!c.active && <Badge variant="outline">{t("paused")}</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <div className="flex justify-end gap-1">
                        <Button asChild variant="ghost" size="icon" aria-label={t("shareLink")} className="text-success">
                          <a href={`https://wa.me/91${c.phone}?text=${encodeURIComponent(waText(c))}`} target="_blank" rel="noreferrer">
                            <MessageCircle />
                          </a>
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label="More">
                              <MoreVertical />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => {
                                navigator.clipboard.writeText(link(c));
                                toast.success(t("copied"));
                              }}
                            >
                              <Copy /> {t("copyLink")}
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <a href={`/c/${c.token}`} target="_blank" rel="noreferrer">
                                <ExternalLink /> /c/{c.token}
                              </a>
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setEditing(c)}>
                              <Pencil /> {lang === "hi" ? "बदलें" : "Edit"}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {c.active ? (
                              <DropdownMenuItem variant="destructive" onClick={() => setActive(c, false)}>
                                <UserMinus /> {lang === "hi" ? "हटाएं" : "Remove"}
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem onClick={() => setActive(c, true)}>
                                <UserPlus /> {lang === "hi" ? "वापस जोड़ें" : "Restore"}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {editing && data && (
        <CustomerDialog
          customer={editing === "new" ? null : editing}
          routes={data.routes}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
            toast.success(t("saved"));
          }}
        />
      )}
    </div>
  );
}

function CustomerDialog({
  customer,
  routes,
  onClose,
  onSaved,
}: {
  customer: Customer | null;
  routes: Route[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, lang } = useLang();
  const [form, setForm] = useState({
    name: customer?.name ?? "",
    phone: customer?.phone ?? "",
    address: customer?.address ?? "",
    route_id: String(customer?.route_id ?? routes[0]?.id ?? 1),
    lunch: customer ? !!customer.lunch : true,
    dinner: customer ? !!customer.dinner : false,
    veg_note: customer?.veg_note ?? "",
    lang: customer?.lang ?? "en",
  });
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const valid = form.name.trim() && form.phone.replace(/\D/g, "").length >= 10 && form.address.trim() && (form.lunch || form.dinner);

  async function save() {
    setBusy(true);
    try {
      const body = JSON.stringify({ ...form, route_id: Number(form.route_id) });
      if (customer) await cookFetch(`/api/cook/customers/${customer.id}`, { method: "PATCH", body });
      else await cookFetch("/api/cook/customers", { method: "POST", body });
      onSaved();
    } catch (e) {
      toast.error(String((e as Error).message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{customer ? customer.name : t("addCustomer")}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="n">{t("name")}</Label>
            <Input id="n" value={form.name} onChange={(e) => set("name", e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="p">{t("phone")}</Label>
            <Input id="p" inputMode="numeric" placeholder="98XXXXXXXX" value={form.phone} onChange={(e) => set("phone", e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="a">{t("address")}</Label>
            <Input id="a" value={form.address} onChange={(e) => set("address", e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>{t("route")}</Label>
              <Select value={form.route_id} onValueChange={(v) => set("route_id", v)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {routes.map((r) => (
                    <SelectItem key={r.id} value={String(r.id)}>
                      {lang === "hi" ? r.name_hi : r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Language</Label>
              <Select value={form.lang} onValueChange={(v) => set("lang", v as "en" | "hi")}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="hi">हिंदी</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>{t("plan")}</Label>
            <div className="flex gap-5">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={form.lunch} onCheckedChange={(v) => set("lunch", !!v)} /> {t("lunch")}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={form.dinner} onCheckedChange={(v) => set("dinner", !!v)} /> {t("dinner")}
              </label>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="v">{t("note")}</Label>
            <Input id="v" placeholder="No onion-garlic, less spicy…" value={form.veg_note} onChange={(e) => set("veg_note", e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {t("cancel")}
          </Button>
          <Button onClick={save} disabled={!valid || busy}>
            {t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
