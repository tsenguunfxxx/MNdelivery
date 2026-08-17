import { ShieldCheck, Users } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { FilterSelect } from "@/components/dashboard/filter-field";
import {
  ListToolbar,
  type ToolbarTab,
} from "@/components/dashboard/list-toolbar";
import { Pagination } from "@/components/dashboard/pagination";
import { Card } from "@/components/ui/card";
import type { UserRole, UserStatus } from "@/generated/prisma/enums";
import { requireAdmin } from "@/lib/auth/guards";
import {
  DEFAULT_PAGE_SIZE,
  parsePage,
  parseQuery,
} from "@/lib/services/pagination";
import { countUsersByRole, listUsers } from "@/lib/services/user";
import { cn } from "@/lib/utils";
import { formatDate, formatDateTime, formatPhone } from "@/lib/utils/format";
import { USER_ROLE_LABEL, USER_STATUS_LABEL } from "@/lib/utils/labels";
import { readEnumParam, readParam } from "@/lib/utils/search-params";
import { UserRowActions } from "./user-actions";

export const metadata: Metadata = { title: "Хэрэглэгчид" };

const ROLE_TABS: (UserRole | "ALL")[] = ["ALL", "ADMIN", "SHOP", "DRIVER"];
const USER_STATUSES: UserStatus[] = ["ACTIVE", "INACTIVE"];

const ROLE_COLOR: Record<UserRole, string> = {
  ADMIN: "bg-violet-50 text-violet-700 ring-violet-600/20",
  SHOP: "bg-sky-50 text-sky-700 ring-sky-600/20",
  DRIVER: "bg-amber-50 text-amber-700 ring-amber-600/20",
};

export default async function AdminUsersPage(props: PageProps<"/admin/users">) {
  const session = await requireAdmin();

  const searchParams = await props.searchParams;
  const query = parseQuery(readParam(searchParams, "q"));
  const role = readEnumParam(searchParams, "role", ROLE_TABS) ?? "ALL";
  const status = readEnumParam(searchParams, "status", USER_STATUSES);
  const page = parsePage(readParam(searchParams, "page"));

  const [result, counts] = await Promise.all([
    listUsers({
      query,
      role,
      status: status ?? "ALL",
      page,
      pageSize: DEFAULT_PAGE_SIZE,
    }),
    countUsersByRole(),
  ]);

  const buildHref = (nextRole: UserRole | "ALL") => {
    const search = new URLSearchParams();
    if (query) search.set("q", query);
    if (status) search.set("status", status);
    if (nextRole !== "ALL") search.set("role", nextRole);
    const qs = search.toString();
    return qs ? `/admin/users?${qs}` : "/admin/users";
  };

  const tabs: ToolbarTab[] = ROLE_TABS.map((key) => ({
    key,
    label: key === "ALL" ? "Бүгд" : USER_ROLE_LABEL[key],
    count: counts[key],
    href: buildHref(key),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Хэрэглэгчид</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Системд бүртгэлтэй бүх админ, дэлгүүр, жолоочийн нэвтрэх бүртгэл
          </p>
        </div>
      </div>

      {/* Нууц үгийн талаарх тайлбар — админд яагаад харагдахгүйг тодруулна */}
      <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        <p className="leading-relaxed">
          Нууц үг нь bcrypt-ээр <strong>эргэлт буцалтгүй</strong> хадгалагддаг
          тул хэн ч (админ ч, систем ч) түүнийг буцааж унших боломжгүй. Хэрэв
          хэрэглэгч нууц үгээ мартсан бол{" "}
          <strong>&laquo;Нууц үг шинэчлэх&raquo;</strong> товчоор шинэ нууц үг
          тохируулж дамжуулна уу.
        </p>
      </div>

      <Card className="gap-0 overflow-hidden p-0">
        <ListToolbar
          tabs={tabs}
          activeKey={role}
          query={query}
          searchPlaceholder="Нэр, имэйл, утас, дэлгүүр"
          hidden={{ role: role === "ALL" ? undefined : role }}
          resetHref={
            query || status
              ? role === "ALL"
                ? "/admin/users"
                : `/admin/users?role=${role}`
              : undefined
          }
          filters={
            <FilterSelect
              name="status"
              label="Нэвтрэх эрх"
              value={status ?? ""}
              options={USER_STATUSES.map((value) => ({
                value,
                label: USER_STATUS_LABEL[value],
              }))}
            />
          }
        />

        {result.items.length === 0 ? (
          <div className="px-5 py-16 text-center">
            <Users className="text-muted-foreground mx-auto size-8" />
            <p className="mt-3 text-sm font-medium">Хэрэглэгч олдсонгүй</p>
          </div>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[940px] text-sm">
              <thead>
                <tr className="text-muted-foreground border-b text-left text-xs">
                  <th className="px-5 py-3 font-medium">Хэрэглэгч</th>
                  <th className="px-5 py-3 font-medium">Имэйл</th>
                  <th className="px-5 py-3 font-medium">Утас</th>
                  <th className="px-5 py-3 font-medium">Эрх</th>
                  <th className="px-5 py-3 font-medium">Харьяалал</th>
                  <th className="px-5 py-3 font-medium">Төлөв</th>
                  <th className="px-5 py-3 font-medium">Сүүлд нэвтэрсэн</th>
                  <th className="px-5 py-3 text-right font-medium">Үйлдэл</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((user) => (
                  <tr key={user.id} className="border-b last:border-0">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="bg-accent text-muted-foreground flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-semibold">
                          {user.imageUrl ? (
                            <Image
                              src={user.imageUrl}
                              alt={user.name}
                              width={72}
                              height={72}
                              className="size-full object-cover"
                            />
                          ) : (
                            user.name.charAt(0).toUpperCase()
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{user.name}</p>
                          <p className="text-muted-foreground text-xs">
                            {formatDate(user.createdAt)}-нд бүртгэгдсэн
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span className="font-mono text-xs">{user.email}</span>
                      {user.id === session.user.id && (
                        <span className="text-muted-foreground ml-1.5 text-xs">
                          (та)
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 tabular-nums">
                      {user.phone ? formatPhone(user.phone) : "—"}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset",
                          ROLE_COLOR[user.role],
                        )}
                      >
                        {USER_ROLE_LABEL[user.role]}
                      </span>
                    </td>
                    <td className="text-muted-foreground px-5 py-3">
                      {user.shopName ?? (user.driverId ? "Жолооч" : "—")}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-2 py-1 text-xs font-medium ring-1 ring-inset",
                          user.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                            : "bg-neutral-100 text-neutral-600 ring-neutral-500/20",
                        )}
                      >
                        {USER_STATUS_LABEL[user.status]}
                      </span>
                    </td>
                    <td className="text-muted-foreground px-5 py-3 text-xs tabular-nums">
                      {user.lastLoginAt
                        ? formatDateTime(user.lastLoginAt)
                        : "Хэзээ ч үгүй"}
                    </td>
                    <td className="px-5 py-3">
                      <UserRowActions
                        user={user}
                        isSelf={user.id === session.user.id}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {result.items.length > 0 && (
          <Pagination
            page={result.page}
            pageCount={result.pageCount}
            total={result.total}
            pageSize={result.pageSize}
            basePath="/admin/users"
            params={{
              q: query || undefined,
              role: role === "ALL" ? undefined : role,
              status,
            }}
          />
        )}
      </Card>
    </div>
  );
}
