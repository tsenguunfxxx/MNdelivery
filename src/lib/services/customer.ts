import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma/client";
import {
  buildPaginated,
  DEFAULT_PAGE_SIZE,
  type Paginated,
} from "@/lib/services/pagination";

export type CustomerListItem = {
  id: string;
  name: string;
  phone: string;
  createdAt: Date;
  orderCount: number;
  totalSpent: number;
  lastAddress: string | null;
  lastOrderAt: Date | null;
};

/**
 * Дэлгүүрийн хэрэглэгчид.
 * `shopId` session-оос ирнэ — өөр дэлгүүрийн хэрэглэгч харагдахгүй.
 */
export async function listCustomers({
  shopId,
  query = "",
  page = 1,
  pageSize = DEFAULT_PAGE_SIZE,
}: {
  shopId: string;
  query?: string;
  page?: number;
  pageSize?: number;
}): Promise<Paginated<CustomerListItem>> {
  const where: Prisma.CustomerWhereInput = {
    shopId,
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" as const } },
            { phone: { contains: query } },
          ],
        }
      : {}),
  };

  const [total, customers] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        name: true,
        phone: true,
        createdAt: true,
        _count: { select: { orders: true } },
        // Хамгийн сүүлийн захиалгаас хаяг, огноог авна
        orders: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: {
            createdAt: true,
            address: {
              select: { district: true, khoroo: true, building: true },
            },
          },
        },
      },
    }),
  ]);

  // Нийт зарцуулсан дүнг нэг groupBy-аар (хэрэглэгч бүрт query явуулахгүй)
  const customerIds = customers.map((customer) => customer.id);
  const spentGroups =
    customerIds.length > 0
      ? await prisma.order.groupBy({
          by: ["customerId"],
          where: {
            shopId,
            customerId: { in: customerIds },
            status: { notIn: ["CANCELLED", "FAILED", "RETURNED"] },
          },
          _sum: { totalAmount: true },
        })
      : [];

  const spentByCustomer = new Map(
    spentGroups.map((group) => [group.customerId, group._sum.totalAmount ?? 0]),
  );

  const items: CustomerListItem[] = customers.map((customer) => {
    const lastOrder = customer.orders[0];
    const address = lastOrder?.address;

    return {
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      createdAt: customer.createdAt,
      orderCount: customer._count.orders,
      totalSpent: spentByCustomer.get(customer.id) ?? 0,
      lastAddress: address
        ? `${address.district}, ${address.khoroo}, ${address.building}`
        : null,
      lastOrderAt: lastOrder?.createdAt ?? null,
    };
  });

  return buildPaginated(items, total, page, pageSize);
}
