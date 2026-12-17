type StartupEnvironment = { NODE_ENV?: string; SEED_DEMO_DATA?: string };

export function isDemoSeedingEnabled(environment: StartupEnvironment): boolean {
  const configured = environment.SEED_DEMO_DATA?.trim().toLowerCase();
  if (configured && configured !== "true" && configured !== "false") {
    throw new Error("SEED_DEMO_DATA must be either true or false.");
  }

  const enabled =
    configured === undefined ? environment.NODE_ENV === "development" : configured === "true";
  if (enabled && environment.NODE_ENV !== "development") {
    throw new Error("SEED_DEMO_DATA can only be enabled when NODE_ENV=development.");
  }

  return enabled;
}
