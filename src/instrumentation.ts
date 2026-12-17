export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { seedDemoDataOnStartup } = await import("@/server/seed/seed-demo-data");
  await seedDemoDataOnStartup();
}
