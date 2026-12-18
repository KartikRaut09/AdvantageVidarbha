import { NextResponse } from "next/server";
import { z } from "zod";
import {
  claimAlertAtomic,
  declineAlert,
  listAlerts,
  listInventory,
  listRequests,
  listSuppliers,
} from "@/server/repositories/store";

const AlertActionSchema = z.object({
  action: z.enum(["claim", "decline"]),
  requestId: z.string().uuid(),
  alertId: z.string().uuid(),
  supplierId: z.string().uuid(),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const supplierId = searchParams.get("supplierId") ?? undefined;
    const requestId = searchParams.get("requestId") ?? undefined;

    const [alerts, requests, suppliers, inventory] = await Promise.all([
      listAlerts({ supplierId, requestId }),
      listRequests(),
      listSuppliers(),
      listInventory(),
    ]);

    const requestsById = new Map(requests.map((r) => [r.id, r]));
    const suppliersById = new Map(suppliers.map((s) => [s.id, s]));
    const itemsById = new Map(inventory.map((i) => [i.id, i]));

    const enriched = alerts.map((alert) => ({
      ...alert,
      request: requestsById.get(alert.request_id) ?? null,
      supplier: suppliersById.get(alert.supplier_id) ?? null,
      item: itemsById.get(alert.inventory_item_id) ?? null,
    }));

    return NextResponse.json({ alerts: enriched });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load alerts" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const json = (await request.json()) as unknown;
    const body = AlertActionSchema.parse(json);

    if (body.action === "claim") {
      const result = await claimAlertAtomic({
        requestId: body.requestId,
        alertId: body.alertId,
        supplierId: body.supplierId,
      });
      return NextResponse.json(result, { status: result.claimed ? 200 : 409 });
    }

    const declined = await declineAlert(body.alertId, body.supplierId);
    if (!declined) {
      return NextResponse.json(
        { error: "Alert not found or already resolved" },
        { status: 409 }
      );
    }
    return NextResponse.json({ declined: true });
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid alert action payload", details: err.issues },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to respond to alert" },
      { status: 500 }
    );
  }
}

