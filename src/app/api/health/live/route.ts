import { successResponse } from "@/server/http/api-response";
import { connection } from "next/server";

export async function GET(): Promise<Response> {
  await connection();
  return successResponse({ status: "alive" }, "Service is alive.");
}
