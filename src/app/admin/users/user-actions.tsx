"use client";

import {
  Copy,
  KeyRound,
  Loader2,
  Pencil,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { UserListItem } from "@/lib/services/user";
import { INITIAL_FORM_STATE } from "@/lib/utils/form";
import {
  deleteDriverAction,
  deleteShopAction,
  resetUserPasswordAction,
  updateUserAction,
} from "./actions";

/** Мөрийн үйлдлүүд: засах, нууц үг шинэчлэх, устгах. */
export function UserRowActions({
  user,
  isSelf,
}: {
  user: UserListItem;
  isSelf: boolean;
}) {
  return (
    <div className="flex items-center justify-end gap-1">
      <EditUserDialog user={user} isSelf={isSelf} />
      <ResetPasswordDialog user={user} />
      <DeleteUserDialog user={user} isSelf={isSelf} />
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Мэдээлэл засах
// ─────────────────────────────────────────────────────────────

function EditUserDialog({
  user,
  isSelf,
}: {
  user: UserListItem;
  isSelf: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (formData: FormData) => {
    startTransition(async () => {
      const result = await updateUserAction(INITIAL_FORM_STATE, formData);

      if (result.ok) {
        toast.success(result.message ?? "Хадгалагдлаа.");
        setErrors({});
        setError(null);
        setOpen(false);
        return;
      }

      setErrors(result.fieldErrors ?? {});
      setError(result.error ?? null);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" title="Засах" aria-label="Засах">
          <Pencil className="size-4" />
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Хэрэглэгч засах</DialogTitle>
          <DialogDescription>
            Нэр, имэйл, утас болон нэвтрэх эрхийг шинэчилнэ.
          </DialogDescription>
        </DialogHeader>

        <form action={submit} className="space-y-4" noValidate>
          <input type="hidden" name="id" value={user.id} />

          {error && (
            <p className="border-destructive/25 bg-destructive/8 text-destructive rounded-lg border px-3 py-2.5 text-sm">
              {error}
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor={`name-${user.id}`}>Нэр</Label>
            <Input
              id={`name-${user.id}`}
              name="name"
              defaultValue={user.name}
              className="h-10"
              required
            />
            {errors.name && (
              <p className="text-destructive text-xs">{errors.name}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor={`email-${user.id}`}>Нэвтрэх имэйл</Label>
            <Input
              id={`email-${user.id}`}
              name="email"
              type="email"
              defaultValue={user.email}
              className="h-10"
              required
            />
            {errors.email && (
              <p className="text-destructive text-xs">{errors.email}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`phone-${user.id}`}>Утас</Label>
              <Input
                id={`phone-${user.id}`}
                name="phone"
                inputMode="numeric"
                maxLength={8}
                defaultValue={user.phone ?? ""}
                className="h-10"
              />
              {errors.phone && (
                <p className="text-destructive text-xs">{errors.phone}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor={`status-${user.id}`}>Нэвтрэх эрх</Label>
              <select
                id={`status-${user.id}`}
                name="status"
                defaultValue={user.status}
                disabled={isSelf}
                className="border-input bg-background h-10 w-full rounded-lg border px-2.5 text-sm disabled:opacity-50"
              >
                <option value="ACTIVE">Идэвхтэй</option>
                <option value="INACTIVE">Идэвхгүй</option>
              </select>
              {isSelf && (
                <p className="text-muted-foreground text-xs">
                  Өөрийн эрхээ хаах боломжгүй.
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button type="submit" disabled={pending}>
              {pending && <Loader2 className="size-4 animate-spin" />}
              Хадгалах
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ─────────────────────────────────────────────────────────────
// Нууц үг шинэчлэх
// ─────────────────────────────────────────────────────────────

/** Санамсаргүй, уншихад хялбар нууц үг үүсгэнэ. */
function generatePassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const all = upper + lower + digits;

  const values = new Uint32Array(10);
  crypto.getRandomValues(values);

  // Эхний 3 тэмдэгт нь төрөл бүрээс — шаардлага хангахыг баталгаажуулна
  const chars = [
    upper[values[0] % upper.length],
    lower[values[1] % lower.length],
    digits[values[2] % digits.length],
    ...Array.from(values.slice(3), (value) => all[value % all.length]),
  ];

  return chars.join("") + "!";
}

function ResetPasswordDialog({ user }: { user: UserListItem }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [issued, setIssued] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (formData: FormData) => {
    const value = String(formData.get("newPassword") ?? "");

    startTransition(async () => {
      const result = await resetUserPasswordAction(
        INITIAL_FORM_STATE,
        formData,
      );

      if (result.ok) {
        toast.success(result.message ?? "Нууц үг шинэчлэгдлээ.");
        setIssued(value);
        setError(null);
        return;
      }

      setError(result.fieldErrors?.newPassword ?? result.error ?? "Алдаа гарлаа.");
    });
  };

  const close = (next: boolean) => {
    setOpen(next);
    if (!next) {
      setPassword("");
      setIssued(null);
      setError(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          title="Нууц үг шинэчлэх"
          aria-label="Нууц үг шинэчлэх"
        >
          <KeyRound className="size-4" />
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Нууц үг шинэчлэх</DialogTitle>
          <DialogDescription>{user.email}</DialogDescription>
        </DialogHeader>

        {issued ? (
          <IssuedPassword password={issued} onDone={() => close(false)} />
        ) : (
          <form action={submit} className="space-y-4" noValidate>
            <input type="hidden" name="id" value={user.id} />

            <p className="bg-accent/50 text-muted-foreground rounded-lg px-3 py-2.5 text-xs leading-relaxed">
              Хуучин нууц үгийг харах боломжгүй — систем түүнийг эргэлт
              буцалтгүй (bcrypt) хэлбэрээр хадгалдаг. Шинэ нууц үг тохируулж,
              хэрэглэгчид дамжуулна уу.
            </p>

            {error && <p className="text-destructive text-sm">{error}</p>}

            <div className="space-y-2">
              <Label htmlFor={`pw-${user.id}`}>Шинэ нууц үг</Label>
              <div className="flex gap-2">
                <Input
                  id={`pw-${user.id}`}
                  name="newPassword"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  minLength={8}
                  className="h-10"
                  placeholder="8+ тэмдэгт"
                  required
                />
                <Button
                  type="button"
                  variant="secondary"
                  className="h-10 shrink-0"
                  onClick={() => setPassword(generatePassword())}
                >
                  Санамсаргүй
                </Button>
              </div>
            </div>

            <DialogFooter>
              <Button type="submit" disabled={pending}>
                {pending && <Loader2 className="size-4 animate-spin" />}
                Шинэчлэх
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Шинэ нууц үгийг НЭГ УДАА харуулна. */
function IssuedPassword({
  password,
  onDone,
}: {
  password: string;
  onDone: () => void;
}) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(password);
      toast.success("Хуулагдлаа.");
    } catch {
      toast.error("Хуулж чадсангүй. Гараар тэмдэглэнэ үү.");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" />
        <p>
          Энэ нууц үг зөвхөн ОДОО харагдана. Цонхыг хаасны дараа дахин харах
          боломжгүй.
        </p>
      </div>

      <div className="flex items-center gap-2">
        <code className="bg-accent flex-1 truncate rounded-lg px-3 py-2.5 font-mono text-sm">
          {password}
        </code>
        <Button type="button" variant="secondary" onClick={copy}>
          <Copy className="size-4" />
          Хуулах
        </Button>
      </div>

      <DialogFooter>
        <Button type="button" onClick={onDone}>
          Ойлголоо
        </Button>
      </DialogFooter>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Устгах
// ─────────────────────────────────────────────────────────────

function DeleteUserDialog({
  user,
  isSelf,
}: {
  user: UserListItem;
  isSelf: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  // Зөвхөн дэлгүүр, жолоочийг устгана. ADMIN бүртгэлийг энэ хуудаснаас
  // устгахгүй — систем эзэнгүй үлдэх эрсдэлтэй.
  const target =
    user.role === "DRIVER" && user.driverId
      ? { kind: "driver" as const, id: user.driverId }
      : user.role === "SHOP" && user.shopId
        ? { kind: "shop" as const, id: user.shopId }
        : null;

  if (!target || isSelf) {
    return (
      <Button
        variant="ghost"
        size="icon"
        disabled
        title={
          isSelf
            ? "Өөрийн бүртгэлийг устгах боломжгүй"
            : "Админ бүртгэлийг энд устгах боломжгүй"
        }
        aria-label="Устгах"
      >
        <Trash2 className="size-4 opacity-30" />
      </Button>
    );
  }

  const blockedCount =
    target.kind === "driver" ? user.relatedDeliveryCount : user.relatedOrderCount;
  const blockedLabel = target.kind === "driver" ? "хүргэлт" : "захиалга";

  const confirm = () => {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("id", target.id);

      const result =
        target.kind === "driver"
          ? await deleteDriverAction(INITIAL_FORM_STATE, formData)
          : await deleteShopAction(INITIAL_FORM_STATE, formData);

      if (result.ok) {
        toast.success(result.message ?? "Устгагдлаа.");
        setOpen(false);
      } else {
        toast.error(result.error ?? "Устгах боломжгүй.");
      }
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          title="Устгах"
          aria-label="Устгах"
          className="text-destructive hover:text-destructive"
        >
          <Trash2 className="size-4" />
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {target.kind === "driver" ? "Жолооч устгах" : "Дэлгүүр устгах"}
          </DialogTitle>
          <DialogDescription>
            &laquo;{user.name}&raquo; ({user.email}) бүртгэлийг бүрмөсөн
            устгах гэж байна. Энэ үйлдлийг буцаах боломжгүй.
          </DialogDescription>
        </DialogHeader>

        {blockedCount > 0 ? (
          <div className="space-y-4">
            <div className="border-destructive/25 bg-destructive/8 text-destructive flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" />
              <p>
                Энэ бүртгэл {blockedCount} {blockedLabel}ийн түүхтэй тул устгах
                боломжгүй. Санхүү, аудитын мөрдөх чадварыг хамгаалахын тулд
                оронд нь <strong>идэвхгүй болгоно</strong> уу.
              </p>
            </div>

            <DialogFooter>
              <Button type="button" onClick={() => setOpen(false)}>
                Ойлголоо
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
            >
              Болих
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirm}
              disabled={pending}
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              Бүрмөсөн устгах
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
