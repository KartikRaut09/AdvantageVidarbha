import { NextResponse } from "next/server";
import {
  getRequestById,
  listAlerts,
  listInventory,
  listSuppliers,
} from "@/server/repositories/store";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const request = await getRequestById(id);
    if (!request) {
      return NextResponse.json({ error: "Breakdown request not found" }, { status: 404 });
    }

    const [alerts, suppliers, inventory] = await Promise.all([
      listAlerts({ requestId: id }),
      listSuppliers(),
      listInventory(),
    ]);

    const suppliersById = new Map(suppliers.map((s) => [s.id, s]));
    const itemsById = new Map(inventory.map((i) => [i.id, i]));

    const enrichedAlerts = alerts.map((alert) => ({
      ...alert,
      supplier: suppliersById.get(alert.supplier_id) ?? null,
      item: itemsById.get(alert.inventory_item_id) ?? null,
    }));

    const claimedSupplier = request.claimed_supplier_id
      ? suppliersById.get(request.claimed_supplier_id) ?? null
      : null;
    const claimedItem = request.claimed_item_id
      ? itemsById.get(request.claimed_item_id) ?? null
      : null;

    return NextResponse.json({
      request,
      alerts: enrichedAlerts,
      claimedSupplier,
      claimedItem,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch request details";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
