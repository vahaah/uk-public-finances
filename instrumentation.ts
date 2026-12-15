export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { submitIndexNowOnBoot } = await import("@/lib/indexnow-boot");
  await submitIndexNowOnBoot();
}
